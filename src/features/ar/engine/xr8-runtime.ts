import * as THREE from "three";
import { TabletopPlacementController } from "./placement-controller.ts";
import { TabletopReticle } from "./reticle.ts";
import { TABLETOP_AIM, TabletopPlacement } from "./tabletop-placement.ts";
import { deriveScanState, initialARSnapshot } from "./tracking.ts";
import type {
  ARProductId,
  ARProductInfo,
  ARScreenStep,
  ARSessionSnapshot,
  CameraUpdate,
  PlacedCoffee,
  Reality,
  TabletopCandidate,
  XR8Engine,
  XrScene
} from "../types.ts";

export const AR_ENGINE_VERSION = "1.0.0";

let runtimePromise: Promise<XR8Engine> | null = null;
let activeOwner: TabletopARSession | null = null;

function loadXR8Runtime(): Promise<XR8Engine> {
  if (runtimePromise) return runtimePromise;
  window.THREE = THREE;

  runtimePromise = new Promise<XR8Engine>((resolve, reject) => {
    if (window.XR8) {
      resolve(window.XR8);
      return;
    }

    const script = document.createElement("script");
    script.src = `${import.meta.env.BASE_URL}vendor/8thwall/xr.js`;
    script.async = true;
    script.dataset.preloadChunks = "slam";

    const cleanup = () => {
      clearTimeout(timeout);
      window.removeEventListener("xrloaded", loaded);
      script.onload = null;
      script.onerror = null;
    };

    const loaded = () => {
      if (window.XR8) {
        cleanup();
        resolve(window.XR8);
      }
    };

    const failed = () => {
      cleanup();
      script.remove();
      reject(
        new Error(
          "The spatial AR runtime could not be loaded. Check your connection and try again."
        )
      );
    };

    // Failure timeout only; never advances surface scanning.
    const timeout = window.setTimeout(failed, 30000);
    window.addEventListener("xrloaded", loaded);
    script.onload = loaded;
    script.onerror = failed;
    document.head.append(script);
  }).catch((err) => {
    runtimePromise = null;
    throw err;
  });

  return runtimePromise;
}

/**
 * Single owner of the 8th Wall SLAM pipeline, rear camera stream, Three.js scene,
 * tabletop placement controller, and GPU/camera resource disposal.
 */
export class TabletopARSession {
  private snapshot: ARSessionSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly productsById: Map<ARProductId, ARProductInfo>;
  private disposed = false;
  private stopping = false;
  private xr: XR8Engine | null = null;
  private xrScene: XrScene | null = null;
  private reticle: TabletopReticle | null = null;
  private estimator = new TabletopPlacement();
  private placementController: TabletopPlacementController | null = null;
  private step: ARScreenStep = "scan";
  private candidate: TabletopCandidate | null = null;
  private savedSurface: TabletopCandidate | null = null;
  private hadTracking = false;
  private lastFrame = 0;
  private lastEstimate = 0;
  private watchdog: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private streams = new Set<MediaStream>();
  private trackListeners = new Map<MediaStreamTrack, () => void>();
  private sceneLights: THREE.Light[] = [];
  private video: HTMLVideoElement | null = null;
  private updates = 0;
  private poses = 0;
  private phase = "loading runtime";
  private exception = "";

  // Only local, non-identifying counters are displayed by the opt-in diagnostics.
  diagnostics() {
    const v = this.video;
    const track = [...this.streams][0]?.getVideoTracks()[0];
    return {
      phase: this.phase, camera: this.snapshot.cameraStatus,
      track: track ? track.readyState + (track.muted ? " (muted)" : "") : "—",
      video: v ? `${v.videoWidth}×${v.videoHeight}, ready ${v.readyState}, ${v.currentTime.toFixed(2)}s` : "waiting",
      decodedFrames: v?.getVideoPlaybackQuality?.().totalVideoFrames ?? "unavailable",
      updates: this.updates, realityUpdates: this.poses,
      tracking: this.snapshot.trackingStatus + " " + this.snapshot.trackingReason,
      buffer: `${this.canvas.width}×${this.canvas.height}`,
      viewport: `${this.canvas.clientWidth}×${this.canvas.clientHeight}`,
      error: this.exception || this.snapshot.error || "—"
    };
  }

  private recordException(error: unknown) {
    // Keep arbitrary exception text, URLs, stream/device IDs and stacks off the overlay.
    this.exception = error instanceof Error &&
      ["Error", "TypeError", "RangeError", "NotAllowedError", "NotReadableError", "SecurityError"].includes(error.name)
      ? error.name : "XR8 exception";
  }

  constructor(
    private readonly canvas: HTMLCanvasElement,
    products: ARProductInfo[],
    initialProductId: ARProductId = "cappuccino"
  ) {
    this.productsById = new Map(products.map((p) => [p.id, p]));
    const resolvedId = this.productsById.has(initialProductId)
      ? initialProductId
      : (products[0]?.id ?? "cappuccino");

    this.snapshot = {
      ...initialARSnapshot,
      selectedProductId: resolvedId,
      step: "scan"
    };
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ARSessionSnapshot => this.snapshot;

  private publish(patch: Partial<ARSessionSnapshot>): void {
    if (this.disposed) return;
    const changed = Object.entries(patch).some(
      ([k, v]) => this.snapshot[k as keyof ARSessionSnapshot] !== v
    );
    if (!changed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l());
  }

  private live(): boolean {
    return !this.disposed && !this.stopping && activeOwner === this;
  }

  private clearSurface(reason: "tracking" | "background" | "stale" = "tracking"): void {
    void reason;
    this.candidate = null;
    this.savedSurface = null;
    this.estimator.reset();
    this.reticle?.update(null);
    this.placementController?.trackingLost();
    this.syncPlacementSummary();
  }

  private syncPlacementSummary(): void {
    if (this.placementController) {
      this.publish(this.placementController.getSummary());
    }
  }

  setStep(nextStep: ARScreenStep): void {
    if (nextStep === this.step) return;
    this.step = nextStep;
    this.publish({ step: nextStep });

    if (nextStep === "scan") {
      this.savedSurface = null;
      this.placementController?.leave();
    } else if (nextStep === "place" || nextStep === "explore") {
      const product = this.productsById.get(this.snapshot.selectedProductId);
      if (product && this.xrScene) {
        this.placementController ??= new TabletopPlacementController(
          this.xrScene.scene,
          () => this.syncPlacementSummary()
        );
        this.placementController.enter(product);
        this.syncPlacementSummary();
      }
    } else {
      this.placementController?.leave();
    }
  }

  selectProduct(id: ARProductId): void {
    if (!this.live() || !this.productsById.has(id)) return;
    this.publish({ selectedProductId: id });
    if (this.step === "place" || this.step === "explore") {
      const product = this.productsById.get(id);
      if (product) {
        this.placementController?.enter(product);
        this.syncPlacementSummary();
      }
    }
  }

  confirmTabletopScan(): TabletopCandidate | null {
    if (
      !this.live() ||
      this.snapshot.scanState !== "READY" ||
      !this.snapshot.candidateValid ||
      this.snapshot.paused ||
      performance.now() - this.lastFrame > 350
    ) {
      return null;
    }
    const candidate = this.savedSurface ?? this.candidate;
    if (!candidate) return null;
    this.savedSurface = {
      ...candidate,
      position: { ...candidate.position },
      normal: { ...candidate.normal }
    };
    return structuredClone(this.savedSurface);
  }

  placeCoffee(): PlacedCoffee | null {
    if (!this.freshTracking()) {
      this.placementController?.trackingLost();
      this.syncPlacementSummary();
      return null;
    }
    const placed = this.placementController?.confirm(performance.now()) ?? null;
    if (placed) {
      this.reticle?.update(null);
      this.setStep("explore");
    }
    this.syncPlacementSummary();
    return placed;
  }

  rotateCoffee(deltaDegrees: number): void {
    if (!this.live()) return;
    this.placementController?.rotateBy(deltaDegrees);
    this.syncPlacementSummary();
  }

  repositionCoffee(): void {
    if (!this.live()) return;
    this.savedSurface = null;
    this.placementController?.reposition();
    this.reticle?.update(null);
    this.setStep("place");
    this.syncPlacementSummary();
  }

  rescanTable(): void {
    if (!this.live()) return;
    this.placementController?.reposition();
    this.clearSurface();
    this.setStep("scan");
    this.publish({
      scanState: "SCANNING",
      candidateValid: false,
      placementMode: "none"
    });
  }

  recenter(): void {
    if (!this.live()) return;
    this.repositionCoffee();
    this.clearSurface();
    try {
      this.xr?.XrController.recenter?.();
    } catch {
      // Continue cleanly with rescan
    }
    this.setStep("scan");
    this.publish({
      scanState: "SCANNING",
      candidateValid: false,
      placementMode: "none"
    });
  }

  private freshTracking(): boolean {
    return (
      this.live() &&
      this.snapshot.trackingStatus === "NORMAL" &&
      this.snapshot.trackingReason !== "INITIALIZING" &&
      !this.snapshot.paused &&
      this.snapshot.cameraStatus === "hasVideo" &&
      performance.now() - this.lastFrame <= 350
    );
  }

  private resize = (): void => {
    const bounds = (this.canvas.parentElement ?? this.canvas).getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(bounds.width * scale));
    const height = Math.max(1, Math.round(bounds.height * scale));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  };

  private orientationChanged = (): void => {
    this.resize();
  };

  private contextLost = (event: Event): void => {
    event.preventDefault();
    this.fail(
      "The 3D camera display was interrupted. Tap Retry to start again.",
      "engine"
    );
  };

  private visibilityChanged = (): void => {
    if (!this.live() || !this.xr) return;
    this.clearSurface("background");
    if (document.visibilityState === "hidden") {
      try {
        this.xr.pause();
        this.publish({
          scanState: "TRACKING_LOST",
          paused: true,
          candidateValid: false,
          placementMode: "none"
        });
      } catch {
        this.fail(
          "The AR session could not pause safely. Tap Retry to start again.",
          "camera"
        );
      }
    } else {
      if (
        this.streams.size &&
        ![...this.streams].some((s) =>
          s.getVideoTracks().some((t) => t.readyState === "live")
        )
      ) {
        this.fail(
          "Your camera paused in the background. Tap Retry when you’re ready.",
          "camera"
        );
        return;
      }
      try {
        this.lastFrame = performance.now();
        this.xr.resume();
        this.publish({
          scanState: "SCANNING",
          paused: false,
          candidateValid: false,
          trackingStatus: "UNKNOWN",
          trackingReason: "INITIALIZING"
        });
      } catch {
        this.fail(
          "Your camera could not resume. Tap Retry to start again.",
          "camera"
        );
      }
    }
  };

  private pageHide = (): void => {
    this.publish({
      scanState: "ERROR",
      error: "Your AR session ended. Tap Retry to reopen.",
      errorKind: "camera",
      candidateValid: false
    });
    this.release();
  };

  async start(): Promise<void> {
    if (this.disposed) return;
    activeOwner?.dispose();
    activeOwner = this;

    try {
      if (
        !window.isSecureContext ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof WebGLRenderingContext === "undefined"
      ) {
        this.unsupported(
          "Open Third Wave Lens over HTTPS in a mobile browser with camera and WebGL support."
        );
        return;
      }

      this.xr = await loadXR8Runtime();
      if (!this.live()) return;

      const allowedDevices = this.xr.XrConfig.device().MOBILE;
      if (!this.xr.XrDevice.isDeviceBrowserCompatible({ allowedDevices })) {
        this.unsupported(
          "Spatial camera tracking requires Safari on iOS or Chrome on a supported Android device."
        );
        return;
      }

      this.phase = "initialize";
      await this.xr.initialize();
      if (!this.live()) return;

      this.phase = "load SLAM";
      await this.xr.loadChunk("slam");
      if (!this.live()) return;

      if (document.visibilityState === "hidden") {
        this.fail("Return to Third Wave Lens and tap Retry.", "camera");
        return;
      }

      this.publish({
        canRecenter: typeof this.xr.XrController.recenter === "function"
      });

      this.xr.clearCameraPipelineModules();
      this.xr.XrController.configure({
        disableWorldTracking: false,
        enableWorldPoints: true,
        scale: "absolute"
      });

      this.xr.addCameraPipelineModules([
        this.xr.GlTextureRenderer.pipelineModule(),
        this.xr.Threejs.pipelineModule(),
        this.xr.XrController.pipelineModule(),
        {
          name: "third-wave-tabletop-ar",
          onStart: () => this.onStart(),
          onCameraStatusChange: (event) => this.onCamera(event),
          onUpdate: (event) => this.onFrame(event.processCpuResult?.reality),
          onException: (error) => {
            this.recordException(error);
            const name = error instanceof Error ? error.name : String(error);
            const denied = /notallowed|permission|denied/i.test(name);
            this.fail(
              denied
                ? "Camera access is off. Enable camera access in browser settings and try again."
                : "The AR camera could not start. Close other camera apps and tap Retry.",
              denied ? "denied" : "engine"
            );
          }
        }
      ]);

      this.resize();
      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
      window.addEventListener("resize", this.resize);
      window.addEventListener("orientationchange", this.orientationChanged);
      document.addEventListener("visibilitychange", this.visibilityChanged);
      window.addEventListener("pagehide", this.pageHide);
      this.canvas.addEventListener("webglcontextlost", this.contextLost);

      this.phase = "open rear camera";
      await this.xr.run({
        canvas: this.canvas,
        cameraConfig: { direction: this.xr.XrConfig.camera().BACK },
        allowedDevices,
        glContextConfig: { alpha: false, antialias: false }
      });

      if (!this.live()) return;
      this.lastFrame = performance.now();

      this.watchdog = window.setInterval(() => {
        if (!this.live() || this.snapshot.paused) return;
        if (
          performance.now() - this.lastFrame > 1500 &&
          this.snapshot.scanState !== "INITIALIZING"
        ) {
          this.clearSurface("stale");
          this.publish({
            scanState: "TRACKING_LOST",
            candidateValid: false,
            placementMode: "none"
          });
        }
      }, 500);
    } catch (error) {
      if (this.live()) {
        this.recordException(error);
        this.fail(
          error instanceof Error && /loaded|connection/.test(error.message)
            ? error.message
            : "The spatial AR engine could not initialize on this device.",
          "engine"
        );
      }
    }
  }

  private onCamera(event: CameraUpdate): void {
    if (!this.live()) {
      event.stream?.getTracks().forEach((t) => t.stop());
      return;
    }

    if (event.video) this.video = event.video;
    if (event.stream) {
      this.streams.add(event.stream);
      for (const track of event.stream.getVideoTracks()) {
        if (track.getSettings?.().facingMode === "user") {
          this.fail(
            "A rear-facing camera is required for tabletop AR tracking.",
            "camera"
          );
          return;
        }
        if (this.trackListeners.has(track)) continue;
        const ended = () => {
          if (this.live() && !this.snapshot.paused) {
            this.fail("Your camera stopped. Tap Retry to restart.", "camera");
          }
        };
        track.addEventListener("ended", ended);
        this.trackListeners.set(track, ended);
      }
    }

    this.publish({ cameraStatus: event.status });
    if (event.status === "failed") {
      this.fail(
        "Something went wrong with the camera. Check permissions and close other camera apps.",
        "camera"
      );
    }
  }

  private onStart(): void {
    if (!this.live() || !this.xr) return;
    this.xrScene = this.xr.Threejs.xrScene();

    // GlTextureRenderer draws the camera first into the shared framebuffer.
    this.xrScene.scene.background = null;
    this.xrScene.renderer.autoClear = false;
    this.phase = "camera pipeline started";
    const hemi = new THREE.HemisphereLight(0xfff7ec, 0x6b5241, 1.35);
    const key = new THREE.DirectionalLight(0xfff1dc, 1.45);
    key.position.set(1.2, 2.4, 1.4);
    const fill = new THREE.DirectionalLight(0xe4eef7, 0.45);
    fill.position.set(-1.4, 1.2, -0.9);
    this.xrScene.scene.add(hemi, key, fill);
    this.sceneLights.push(hemi, key, fill);

    // Typical handheld height above seated café table (camera origin only; tabletop height comes from tracking)
    this.xrScene.camera.position.set(0, 1.15, 0);
    this.xr.XrController.updateCameraProjectionMatrix({
      origin: this.xrScene.camera.position,
      facing: this.xrScene.camera.quaternion
    });

    this.reticle = new TabletopReticle(this.xrScene.scene, () =>
      this.fail("The tabletop placement indicator could not load.", "engine")
    );
    this.placementController = new TabletopPlacementController(
      this.xrScene.scene,
      () => this.syncPlacementSummary()
    );

    this.lastFrame = performance.now();
    this.publish({ scanState: "SCANNING" });
  }

  private onFrame(reality?: Reality): void {
    this.updates++;
    if (reality) this.poses++;
    if (!this.live() || !reality || !this.xrScene || this.snapshot.paused) {
      return;
    }

    const now = performance.now();
    this.lastFrame = now;
    const status = reality.trackingStatus ?? "UNKNOWN";
    const reason = reality.trackingReason ?? "";

    if (status !== "NORMAL" || reason === "INITIALIZING") {
      this.clearSurface();
      this.publish({
        scanState: deriveScanState(
          reason === "INITIALIZING" ? "LIMITED" : status,
          false,
          this.hadTracking
        ),
        trackingStatus: status,
        trackingReason: reason,
        candidateValid: false,
        placementMode: "none"
      });
      return;
    }

    this.hadTracking = true;

    if (now - this.lastEstimate >= 120) {
      this.lastEstimate = now;
      const hits = this.xr!.XrController.hitTest(TABLETOP_AIM.x, TABLETOP_AIM.y);
      this.candidate = this.estimator.estimate(
        this.xrScene.camera,
        hits,
        reality.worldPoints ?? [],
        now
      );
    }

    const visible = this.savedSurface ?? this.candidate;
    const valid = Boolean(
      visible &&
        (this.savedSurface || now - visible.updatedAt < 350) &&
        this.snapshot.cameraStatus === "hasVideo" &&
        this.reticle?.isReady()
    );

    this.placementController?.update(
      this.xrScene.camera,
      this.candidate,
      this.snapshot.cameraStatus === "hasVideo",
      now
    );

    const inPlaceMode = this.step === "place" || this.step === "explore";
    const indicator = inPlaceMode
      ? (this.placementController?.getReticle() ?? null)
      : valid
        ? visible
        : null;

    this.reticle?.update(indicator, inPlaceMode, now);
    this.syncPlacementSummary();

    this.publish({
      scanState: deriveScanState(status, valid, this.hadTracking),
      trackingStatus: status,
      trackingReason: reason,
      candidateValid: valid,
      placementMode: valid && visible ? visible.source : "none"
    });
  }

  private unsupported(message: string): void {
    this.publish({
      scanState: "UNSUPPORTED",
      error: message,
      errorKind: "engine",
      candidateValid: false
    });
    this.release();
  }

  private fail(message: string, kind: "camera" | "denied" | "engine"): void {
    if (!this.live()) return;
    this.clearSurface();
    this.publish({
      scanState: "ERROR",
      error: message,
      errorKind: kind,
      candidateValid: false,
      placementMode: "none"
    });
    this.release();
  }

  private release(): void {
    this.stopping = true;
    if (this.watchdog !== null) {
      clearInterval(this.watchdog);
      this.watchdog = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("orientationchange", this.orientationChanged);
    document.removeEventListener("visibilitychange", this.visibilityChanged);
    window.removeEventListener("pagehide", this.pageHide);
    this.canvas.removeEventListener("webglcontextlost", this.contextLost);

    this.trackListeners.forEach((listener, track) =>
      track.removeEventListener("ended", listener)
    );
    this.trackListeners.clear();

    if (activeOwner === this) {
      try {
        this.xr?.stop();
        this.xr?.clearCameraPipelineModules();
      } catch {
        // Still release camera tracks and GPU memory below
      }
      activeOwner = null;
    }

    this.streams.forEach((stream) =>
      stream.getTracks().forEach((track) => track.stop())
    );
    this.streams.clear();

    this.placementController?.dispose();
    this.placementController = null;
    this.reticle?.dispose();
    this.reticle = null;

    for (const light of this.sceneLights) {
      this.xrScene?.scene.remove(light);
      light.dispose?.();
    }
    this.sceneLights = [];
    if (this.xrScene) {
      this.xrScene.scene.environment = null;
    }
    this.video = null;

    this.xrScene?.renderer.dispose();
    this.xrScene = null;
    this.candidate = null;
    this.savedSurface = null;
    this.estimator.reset();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.release();
    this.listeners.clear();
  }
}
