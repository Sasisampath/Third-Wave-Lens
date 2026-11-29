const assert = require("node:assert/strict");
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const CHROME_PATH =
  process.env.CHROMIUM_EXECUTABLE_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function createTestServer(port) {
  return import("../dist/server/app.js").then(async ({ createApp }) => {
    const { loadConfig } = await import("../dist/server/config/env.js");
    const { PostgresDatabase } = await import("../dist/server/db/pool.js");
    const { CafeRepository } = await import("../dist/server/db/repository.js");
    const { GeminiBaristaService } = await import(
      "../dist/server/services/geminiBarista.js"
    );

    const config = loadConfig({ PORT: String(port), NODE_ENV: "production" });
    const db = new PostgresDatabase(config);
    const repo = new CafeRepository(db);
    const barista = new GeminiBaristaService(config);
    const app = createApp({ config, db, repo, barista });

    return new Promise((resolve) => {
      const server = app.listen(port, "127.0.0.1", () => {
        resolve({
          url: `http://127.0.0.1:${port}`,
          close: () =>
            new Promise((done) => {
              server.close(async () => {
                await db.close();
                done();
              });
            })
        });
      });
    });
  });
}

async function setupBrowserFixtures(
  page,
  { incompatible = false, denyCamera = false, initFailure = false } = {}
) {
  await page.addInitScript(
    ({ incompatible, denyCamera, initFailure }) => {
      const state = {
        runCalls: 0,
        pauses: 0,
        resumes: 0,
        recenters: 0,
        stops: 0,
        activeTracks: [],
        initFailure,
        incompatible,
        modules: [],
        xrScene: null
      };

      const fakeTrack = () => {
        const track = {
          kind: "video",
          readyState: "live",
          stop() {
            this.readyState = "ended";
          },
          getSettings: () => ({ facingMode: "environment" }),
          addEventListener() {},
          removeEventListener() {}
        };
        state.activeTracks.push(track);
        return track;
      };

      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async () => {
            if (denyCamera) {
              throw new DOMException("Permission denied", "NotAllowedError");
            }
            const t = fakeTrack();
            return {
              getTracks: () => [t],
              getVideoTracks: () => [t]
            };
          }
        }
      });

      window.__TWL_TEST_AR__ = state;
      window.__TWL_EMIT__ = ({
        status = "NORMAL",
        reason = "",
        hits = [],
        points = [],
        cameraPos = [0, 1.32, 0],
        lookAt = [0, 0.78, -0.75]
      } = {}) => {
        if (state.xrScene) {
          state.xrScene.camera.position.set(...cameraPos);
          state.xrScene.camera.lookAt(...lookAt);
          state.xrScene.camera.updateMatrixWorld(true);
        }
        state.nextHits = hits;
        for (const mod of state.modules) {
          mod.onUpdate?.({
            processCpuResult: {
              reality: {
                trackingStatus: status,
                trackingReason: reason,
                worldPoints: points
              }
            }
          });
        }
      };

      // Stub XR8 before dynamic xr.js load so tests use deterministic camera/pose fixtures
      // while exercising real Three.js math, reticle, models, and React UI state.
      window.XR8 = {
        initialize: async () => {
          if (state.initFailure) {
            throw new Error("Simulated XR8 init failure");
          }
        },
        loadChunk: async () => {},
        run: async () => {
          state.runCalls += 1;
          const THREE = window.THREE;
          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(60, 390 / 844, 0.05, 50);
          const renderer = { dispose: () => { state.stops += 1; } };
          state.xrScene = { scene, camera, renderer };
          let stream;
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
          } catch (error) {
            for (const mod of state.modules) mod.onException?.(error);
            return;
          }
          // XR8 Threejs calls setSize with drawing-buffer pixels during startup.
          const canvas = document.querySelector("canvas");
          canvas.style.width = canvas.width + "px";
          canvas.style.height = canvas.height + "px";
          for (const mod of state.modules) {
            mod.onCameraStatusChange?.({ status: "hasVideo", stream });
            mod.onStart?.({ canvas: document.querySelector("canvas") });
          }
        },
        stop: () => {
          state.stops += 1;
        },
        pause: () => {
          state.pauses += 1;
        },
        resume: () => {
          state.resumes += 1;
        },
        clearCameraPipelineModules: () => {
          state.modules = [];
        },
        addCameraPipelineModules: (mods) => {
          state.modules.push(...mods);
        },
        XrConfig: {
          camera: () => ({ BACK: "back" }),
          device: () => ({ MOBILE: "mobile" })
        },
        XrDevice: {
          isDeviceBrowserCompatible: () => !state.incompatible
        },
        GlTextureRenderer: { pipelineModule: () => ({ name: "gl" }) },
        Threejs: {
          pipelineModule: () => ({ name: "three" }),
          xrScene: () => state.xrScene
        },
        XrController: {
          configure: () => {},
          pipelineModule: () => ({ name: "ctrl" }),
          recenter: () => {
            state.recenters += 1;
          },
          updateCameraProjectionMatrix: () => {},
          hitTest: () => state.nextHits || []
        }
      };
    },
    { incompatible, denyCamera, initFailure }
  );
}

async function emitFrames(page, payload, count = 4) {
  for (let i = 0; i < count; i += 1) {
    await page.waitForTimeout(140);
    await page.evaluate((p) => window.__TWL_EMIT__(p), payload);
  }
}

(async () => {
  const srv = await createTestServer(8095);
  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME_PATH
  });

  const report = [];

  try {
    console.log("[test:ar] 1/5 checking binary asset headers...");
    // 1. Verify Cloud Run static asset & binary serving (no SPA HTML interception)
    {
      const checks = [
        ["/vendor/8thwall/xr.js", "javascript"],
        ["/vendor/8thwall/xr-slam.js", "javascript"],
        ["/assets/models/cappuccino.glb", "model/gltf-binary"],
        ["/assets/models/cappuccino.usdz", "model/vnd.usdz+zip"],
        ["/assets/ar/tabletop-reticle.svg", "image/svg+xml"],
        ["/licenses/8thwall-engine-LICENSE.txt", "text/plain"]
      ];
      for (const [assetPath, expectedType] of checks) {
        const res = await fetch(`${srv.url}${assetPath}`);
        assert.equal(res.status, 200, `${assetPath} returned ${res.status}`);
        const ct = res.headers.get("content-type") || "";
        assert.ok(
          ct.includes(expectedType),
          `${assetPath} content-type '${ct}' did not match '${expectedType}'`
        );
      }
      report.push({ test: "static_binary_and_license_headers", status: "pass" });
    }

      console.log("[test:ar] 2/5 checking denied camera...");
      // 2. Denied camera permission handling
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await setupBrowserFixtures(page, { denyCamera: true });
      await page.goto(`${srv.url}/ar-demo`);
      await page.getByRole("button", { name: "Enable Camera" }).click();
      await page.getByRole("alert").waitFor({ state: "visible" });
      const alertText = await page.getByRole("alert").textContent();
      assert.ok(alertText.includes("Enable camera access"));
      await context.close();
      report.push({ test: "camera_permission_denied", status: "pass" });
    }

      console.log("[test:ar] 3/5 checking unsupported device...");
      // 3. Unsupported device handling
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await setupBrowserFixtures(page, { incompatible: true });
      await page.goto(`${srv.url}/ar-demo`);
      await page.getByRole("button", { name: "Enable Camera" }).click();
      await page.locator('[data-ar-state="UNSUPPORTED"]').waitFor();
      assert.equal(await page.evaluate(() => window.__TWL_TEST_AR__.runCalls), 0);
      await context.close();
      report.push({ test: "unsupported_device_honest_fallback", status: "pass" });
    }

    // Regression: DPR > 1 must not feed XR8 inline dimensions back into layout.
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
      const page = await context.newPage();
      await setupBrowserFixtures(page);
      await page.goto(`${srv.url}/ar-demo?arDebug=1`);
      await page.getByRole("button", { name: "Enable Camera" }).click();
      await page.locator('[data-ar-state="SCANNING"]').waitFor();
      assert.equal(await page.locator(".twl-ar-canvas").evaluate(c => c.clientWidth), 390);
      assert.equal(await page.locator(".twl-ar-canvas").evaluate(c => c.width), 585);
      await page.locator(".twl-ar-debug").waitFor();
      assert.equal(await page.evaluate(() => window.__TWL_TEST_AR__.activeTracks.length), 1);
      await page.getByRole("button", { name: "Use device AR viewer" }).click();
      await page.locator("model-viewer[ios-src]").waitFor({ state: "attached" });
      assert.equal(await page.evaluate(() => window.__TWL_TEST_AR__.activeTracks.some(t => t.readyState === "live")), false);
      assert.equal(await page.locator("model-viewer").getAttribute("ar-modes"), "scene-viewer quick-look");
      await context.close();
      report.push({ test: "retina_canvas_single_camera_native_handoff", status: "pass" });
    }

    // 4. Full End-to-End AR flow across mobile viewports (375x812, 390x844, 428x926)
    for (const [width, height] of [
      [375, 812],
      [390, 844],
      [428, 926]
    ]) {
      console.log(`[test:ar] 4/5 checking mobile viewport ${width}x${height}...`);
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await setupBrowserFixtures(page);
      await page.goto(`${srv.url}/ar-demo`);
      await page.getByRole("button", { name: "Enable Camera" }).click();
      await page.locator('[data-ar-state="SCANNING"]').waitFor();
      await page.waitForFunction(() => {
        const s = window.__TWL_TEST_AR__?.xrScene?.scene;
        const reticle = s?.getObjectByName("TabletopReticle");
        return Boolean(reticle && reticle.material && reticle.material.map);
      });
      console.log("[test:ar]   reticle ready, checking timer guard...");

      // Timer alone must NEVER mark tabletop READY
      await page.waitForTimeout(1600);
      const chooseBtn = page.getByRole("button", { name: /Choose your coffee/i });
      assert.equal(await chooseBtn.count(), 0);
      const scanningBtn = page.getByRole("button", { name: /Scanning tabletop/i });
      assert.equal(await scanningBtn.isDisabled(), true);

      // Emit elevated tabletop hit (y=0.78, NOT y=0)
      const tableHit = {
        type: "DETECTED_SURFACE",
        position: { x: 0, y: 0.78, z: -0.75 },
        rotation: { x: 0, y: 0, z: 0, w: 1 }
      };
      await emitFrames(page, { status: "NORMAL", hits: [tableHit] }, 5);
      console.log("[test:ar]   after frames, ar-state:", await page.locator("[data-ar-state]").getAttribute("data-ar-state"));
      await page.locator('[data-ar-state="READY"]').waitFor({ timeout: 5000 });
      assert.equal(await chooseBtn.isDisabled(), false);

      // Step 03: Choose your coffee sheet
      console.log("[test:ar]   opening choose sheet");
      await chooseBtn.click();
      await page.getByRole("heading", { name: "Choose your coffee" }).waitFor();
      await page.getByRole("radio", { name: /Iced Latte/i }).click();
      await page.getByRole("button", { name: "Place Iced Latte" }).click();
      console.log("[test:ar]   entered place step, emitting frames...");

      // Step 04: Place your coffee (wait for GLB load + settled frames)
      await emitFrames(page, { status: "NORMAL", hits: [tableHit] }, 7);
      console.log("[test:ar]   panel state:", await page.locator("[data-placement-phase]").getAttribute("data-placement-phase"), "ar-state:", await page.locator("[data-ar-state]").getAttribute("data-ar-state"));
      const placeBtn = page.getByRole("button", { name: /Place on Table/i });
      await page.waitForFunction(
        () => !document.querySelector('button.twl-ar-btn-copper')?.disabled,
        null,
        { timeout: 5000 }
      );
      await page.getByRole("button", { name: "↻ +45°" }).click();
      await placeBtn.click();

      // Step 05: Explore placed coffee + tracking loss + background/resume
      await page.getByRole("heading", { name: /Explore Iced Latte/i }).waitFor();
      assert.equal(await page.evaluate(() => window.__TWL_TEST_AR__.runCalls), 1);

      // Backgrounding pauses XR8
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          value: "hidden"
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      assert.equal(await page.evaluate(() => window.__TWL_TEST_AR__.pauses), 1);

      // Resuming requires fresh tracking
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          value: "visible"
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      assert.equal(await page.evaluate(() => window.__TWL_TEST_AR__.resumes), 1);
      assert.equal(await page.evaluate(() => window.__TWL_TEST_AR__.runCalls), 1);

      await emitFrames(page, { status: "NORMAL", hits: [tableHit] }, 5);

      // Exit AR stops all streams and disposes renderer
      await page.getByRole("button", { name: "Exit AR" }).click();
      const cleanup = await page.evaluate(() => ({
        stops: window.__TWL_TEST_AR__.stops,
        liveTracks: window.__TWL_TEST_AR__.activeTracks.filter(
          (t) => t.readyState === "live"
        ).length
      }));
      assert.ok(cleanup.stops >= 1);
      assert.equal(cleanup.liveTracks, 0);
      assert.deepEqual(errors, []);
      await context.close();
      report.push({
        test: `e2e_tabletop_ar_${width}x${height}`,
        status: "pass"
      });
    }

    console.log("[test:ar] 5/5 checking real 8th Wall WASM+SLAM init...");
    // 5. Real packaged 8th Wall binary WASM + SLAM chunk initialization check
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      const failedRequests = [];
      page.on("response", (res) => {
        if (res.status() >= 400 && !res.url().includes("/api/health")) {
          failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });
      await page.goto(srv.url);
      const versionInfo = await page.evaluate(async () => {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "/vendor/8thwall/xr.js";
          s.dataset.preloadChunks = "slam";
          const ok = () => {
            if (window.XR8) resolve();
          };
          window.addEventListener("xrloaded", ok, { once: true });
          s.onload = ok;
          s.onerror = reject;
          document.head.appendChild(s);
        });
        await window.XR8.initialize();
        await window.XR8.loadChunk("slam");
        return {
          hasXrController: Boolean(window.XR8.XrController),
          hasThreejs: Boolean(window.XR8.Threejs),
          hasVersion: typeof window.XR8.version === "function"
        };
      });
      assert.equal(versionInfo.hasXrController, true);
      assert.equal(versionInfo.hasThreejs, true);
      assert.deepEqual(failedRequests, []);
      await context.close();
      report.push({ test: "real_8thwall_wasm_slam_init", status: "pass" });
    }

    fs.writeFileSync(
      path.join(ROOT, "ar-browser-test-results.json"),
      JSON.stringify(
        {
          note: "Browser E2E tests use synthetic XR8 camera/pose fixtures for steps 2-4 and real packaged 8th Wall WASM/SLAM init in step 5. Physical smartphone testing is still required.",
          report
        },
        null,
        2
      )
    );
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
    await srv.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
