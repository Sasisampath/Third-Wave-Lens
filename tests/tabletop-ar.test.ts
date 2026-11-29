import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { TabletopPlacement } from "../src/features/ar/engine/tabletop-placement.ts";
import { TabletopRaycast } from "../src/features/ar/engine/tabletop-raycast.ts";
import { TabletopPlacementController } from "../src/features/ar/engine/placement-controller.ts";
import { AR_DEMO_PRODUCTS } from "../src/features/ar/fixtures/demoProducts.ts";
import {
  buildCoffeeModel,
  COFFEE_MODEL_SPECS,
  disposeThreeObject,
  type CoffeeModelId
} from "../src/features/ar/models/procedural-coffee.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeCamera(pos: [number, number, number], target: [number, number, number]) {
  const camera = new THREE.PerspectiveCamera(60, 390 / 844, 0.05, 50);
  camera.position.set(...pos);
  camera.lookAt(...target);
  camera.updateMatrixWorld(true);
  return camera;
}

test("TabletopPlacement detects elevated horizontal table (y=0.78) and rejects walls / feature points", () => {
  const estimator = new TabletopPlacement();
  const camera = makeCamera([0, 1.32, 0], [0, 0.78, -0.75]);

  // 1. FEATURE_POINT alone must never qualify
  for (let i = 0; i < 6; i += 1) {
    const res = estimator.estimate(
      camera,
      [{ type: "FEATURE_POINT", position: { x: 0, y: 0.78, z: -0.75 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }],
      [],
      1000 + i * 150
    );
    assert.equal(res, null);
  }

  // 2. Vertical wall normal (rotated 90 deg around X) must be rejected
  const wallQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  for (let i = 0; i < 6; i += 1) {
    const res = estimator.estimate(
      camera,
      [
        {
          type: "DETECTED_SURFACE",
          position: { x: 0, y: 0.78, z: -0.75 },
          rotation: { x: wallQuat.x, y: wallQuat.y, z: wallQuat.z, w: wallQuat.w }
        }
      ],
      [],
      2000 + i * 150
    );
    assert.equal(res, null);
  }

  // 3. Elevated tabletop surface requires 4 consecutive consistent samples (never 1st sample)
  const hit = {
    type: "DETECTED_SURFACE",
    position: { x: 0.02, y: 0.78, z: -0.72 },
    rotation: { x: 0, y: 0, z: 0, w: 1 }
  };
  assert.equal(estimator.estimate(camera, [hit], [], 3000), null);
  assert.equal(estimator.estimate(camera, [hit], [], 3150), null);
  assert.equal(estimator.estimate(camera, [hit], [], 3300), null);
  const confirmed = estimator.estimate(camera, [hit], [], 3450);
  assert.ok(confirmed);
  assert.equal(confirmed.source, "engine-surface");
  assert.ok(Math.abs(confirmed.position.y - 0.78) < 0.01);
});

test("TabletopPlacement SLAM point-cloud fallback prefers elevated tabletop over floor below", () => {
  const estimator = new TabletopPlacement();
  const camera = makeCamera([0, 1.35, 0], [0, 0.75, -0.7]);

  // Floor points at y=0.0 AND elevated tabletop points at y=0.75
  const worldPoints = [];
  for (let x = -0.5; x <= 0.51; x += 0.15) {
    for (let z = -1.2; z <= -0.25; z += 0.15) {
      worldPoints.push({ confidence: 0.9, position: { x, y: 0.0, z } });
      if (Math.abs(x) <= 0.36 && z >= -0.95 && z <= -0.35) {
        worldPoints.push({ confidence: 0.9, position: { x, y: 0.75, z } });
      }
    }
  }

  let candidate = null;
  for (let i = 0; i < 4; i += 1) {
    candidate = estimator.estimate(camera, [], worldPoints, 1000 + i * 140);
  }

  assert.ok(candidate);
  assert.equal(candidate.source, "slam-tabletop-cloud");
  assert.ok(
    Math.abs(candidate.position.y - 0.75) < 0.03,
    `Expected elevated table y~0.75, got ${candidate.position.y}`
  );
});

test("TabletopRaycast rejects stale surface support (>350ms)", () => {
  const raycast = new TabletopRaycast();
  const camera = makeCamera([0, 1.32, 0], [0, 0.78, -0.75]);
  const support = {
    position: { x: 0, y: 0.78, z: -0.75 },
    normal: { x: 0, y: 1, z: 0 },
    source: "engine-surface" as const,
    updatedAt: 1000,
    support: 1
  };

  assert.ok(raycast.cast(camera, support, 1200));
  assert.equal(raycast.cast(camera, support, 1500), null);
});

test("TabletopPlacementController supports elevated placement, rotation, tracking loss, and recovery", async () => {
  const scene = new THREE.Scene();
  const controller = new TabletopPlacementController(scene);
  const cappuccino = AR_DEMO_PRODUCTS[0];

  // Mock global window.matchMedia / minimal browser environment if needed is not required here
  controller.enter(cappuccino);
  // Wait microtasks for model loader fallback to procedural coffee builder
  await new Promise((r) => setTimeout(r, 20));

  const camera = makeCamera([0, 1.32, 0], [0, 0.78, -0.75]);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0, -0.12), camera);
  const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.78);
  const hitPoint = ray.ray.intersectPlane(tablePlane, new THREE.Vector3())!;

  for (let i = 0; i < 6; i += 1) {
    const now = 2000 + i * 150;
    controller.update(
      camera,
      {
        position: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
        normal: { x: 0, y: 1, z: 0 },
        source: "engine-surface",
        updatedAt: now,
        support: 1
      },
      true,
      now
    );
  }

  assert.equal(controller.getSummary().canPlaceCoffee, true);
  controller.rotateBy(45);
  assert.equal(controller.getSummary().rotationDeg, 45);

  const placed = controller.confirm(2900);
  assert.ok(placed);
  assert.ok(Math.abs(placed.worldPosition.y - 0.78) < 0.02);

  // Tracking loss hides anchor while keeping placed transform
  controller.update(camera, null, false, 3050);
  assert.equal(controller.getSummary().placementPhase, "TRACKING_LOST");

  // Recovery after 4 stable frames restores PLACED state
  for (let i = 0; i < 5; i += 1) {
    controller.update(camera, null, true, 3200 + i * 150);
  }
  assert.equal(controller.getSummary().placementPhase, "PLACED");

  controller.dispose();
});

test("Procedural 3D coffee models and exported GLB/USDZ files meet dimensions & size targets", async () => {
  const ids: CoffeeModelId[] = ["cappuccino", "iced-latte", "butter-croissant"];

  for (const id of ids) {
    const model = buildCoffeeModel(id);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const expected = COFFEE_MODEL_SPECS[id].dimensionsM;

    assert.ok(Math.abs(box.min.y) < 0.001, `${id} minY must sit at 0`);
    assert.ok(
      Math.abs(size.x - expected.width) < 0.02,
      `${id} width ${size.x} vs ${expected.width}`
    );
    assert.ok(
      Math.abs(size.y - expected.height) < 0.02,
      `${id} height ${size.y} vs ${expected.height}`
    );
    disposeThreeObject(model);

    const glbStat = await fs.stat(
      path.join(ROOT, "public/assets/models", `${id}.glb`)
    );
    const usdzStat = await fs.stat(
      path.join(ROOT, "public/assets/models", `${id}.usdz`)
    );
    assert.ok(glbStat.size > 10_000 && glbStat.size < 1_000_000);
    assert.ok(usdzStat.size > 10_000 && usdzStat.size < 1_500_000);
  }
});
