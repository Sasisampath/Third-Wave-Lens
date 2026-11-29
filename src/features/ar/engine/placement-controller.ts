import { Quaternion, Vector3 } from "three";
import type { PerspectiveCamera, Scene } from "three";
import { CoffeeModelManager } from "../models/model-loader.ts";
import { derivePlacementPhase } from "./tracking.ts";
import { TabletopRaycast, type TabletopPose } from "./tabletop-raycast.ts";
import type {
  ARProductId,
  ARProductInfo,
  PlacedCoffee,
  PlacementPhase,
  TabletopCandidate
} from "../types.ts";

export interface PlacementSummary {
  placementPhase: PlacementPhase;
  hasPlacedCoffee: boolean;
  canPlaceCoffee: boolean;
  rotationDeg: number;
  placementError: string | null;
}

export const emptyPlacementSummary: PlacementSummary = {
  placementPhase: "SEARCHING",
  hasPlacedCoffee: false,
  canPlaceCoffee: false,
  rotationDeg: 0,
  placementError: null
};

/**
 * Runs inside the single XR8 frame loop. Owns preview smoothing, jump rejection,
 * user rotation, anchored world placement, repositioning, and tracking-loss recovery.
 */
export class TabletopPlacementController {
  private readonly modelManager: CoffeeModelManager;
  private readonly ray = new TabletopRaycast();
  private summary: PlacementSummary = { ...emptyPlacementSummary };
  private active = false;
  private productId: ARProductId | null = null;
  private glbUrl: string | undefined;
  private placed: PlacedCoffee | null = null;
  private pose: TabletopPose | null = null;
  private target: TabletopPose | null = null;
  private lastFrame = 0;
  private lastSample = -1;
  private lastStableTime = 0;
  private stableSamples = 0;
  private hadTracking = false;
  private repositioning = false;
  private lastCamera = new Vector3();
  private lastRotation = new Quaternion();
  private cameraKnown = false;
  private initializedPose = false;
  private yawRadians = 0;
  private error: string | null = null;

  constructor(scene: Scene, private readonly onModelReady?: () => void) {
    this.modelManager = new CoffeeModelManager(scene);
  }

  getSummary(): PlacementSummary {
    return this.summary;
  }

  enter(product: ARProductInfo): void {
    this.active = true;
    const switching = this.productId !== product.id;
    this.productId = product.id;
    this.glbUrl = product.modelGlbUrl;

    if (switching) {
      // Keep placed world position if already placed on table while swapping product!
      const previousPlaced = this.placed;
      if (!previousPlaced) {
        this.resetState();
      } else {
        this.placed = null;
        this.repositioning = false;
        this.error = null;
      }

      void this.modelManager
        .ensure(product.id, product.modelGlbUrl)
        .then(() => {
          if (previousPlaced && this.productId === product.id) {
            const rootObject = this.modelManager.getActiveModel();
            if (rootObject) {
              this.modelManager.setPose(
                previousPlaced.worldPosition,
                previousPlaced.worldRotation,
                1
              );
              this.modelManager.setPreview(false);
              this.modelManager.setVisible(true);
              this.modelManager.anchor.updateMatrixWorld(true);
              this.placed = {
                productId: product.id,
                worldPosition: rootObject.getWorldPosition(new Vector3()),
                worldRotation: rootObject.getWorldQuaternion(new Quaternion()),
                worldScale: rootObject.getWorldScale(new Vector3()),
                yawRadians: this.yawRadians,
                rootObject
              };
              this.stableSamples = 4;
              this.updateSummary(true, false, false);
            }
          }
          this.onModelReady?.();
        })
        .catch(() => {
          this.error = "Unable to load 3D product model. Try another selection.";
          this.updateSummary(false, false, false);
          this.onModelReady?.();
        });
    }

    this.modelManager.setPreview(!this.placed);
    if (!this.placed) {
      this.modelManager.setVisible(false);
      this.updateSummary(false, false, false);
    }
  }

  leave(): void {
    this.active = false;
    this.modelManager.setVisible(false);
  }

  private resetState(): void {
    this.repositioning = false;
    this.placed = null;
    this.pose = null;
    this.target = null;
    this.initializedPose = false;
    this.stableSamples = 0;
    this.lastSample = -1;
    this.cameraKnown = false;
    this.lastFrame = 0;
    this.lastStableTime = 0;
  }

  rotateBy(deltaDegrees: number): void {
    const nextDeg = ((this.summary.rotationDeg + deltaDegrees) % 360 + 360) % 360;
    this.yawRadians = (nextDeg * Math.PI) / 180;
    this.modelManager.setRotation(this.yawRadians);
    this.summary = { ...this.summary, rotationDeg: nextDeg };

    if (this.placed) {
      this.modelManager.anchor.updateMatrixWorld(true);
      this.placed = {
        ...this.placed,
        yawRadians: this.yawRadians,
        worldRotation: this.placed.rootObject.getWorldQuaternion(new Quaternion())
      };
    }
  }

  reposition(): void {
    this.resetState();
    this.repositioning = true;
    this.error = null;
    if (this.productId) {
      void this.modelManager.ensure(this.productId, this.glbUrl);
    }
    this.modelManager.setPreview(true);
    this.modelManager.setVisible(false);
    this.updateSummary(true, false, false);
  }

  trackingLost(): void {
    this.stableSamples = 0;
    this.lastSample = -1;
    this.lastStableTime = 0;
    this.pose = null;
    this.cameraKnown = false;
    this.modelManager.setVisible(false);
    this.updateSummary(false, false, false);
  }

  update(
    camera: PerspectiveCamera,
    candidate: TabletopCandidate | null,
    tracking: boolean,
    now: number
  ): void {
    if (!this.active) {
      this.modelManager.setVisible(false);
      return;
    }

    const elapsed = this.lastFrame ? now - this.lastFrame : 150;
    const suddenJump =
      this.cameraKnown &&
      elapsed < 300 &&
      (camera.position.distanceTo(this.lastCamera) > 0.65 ||
        camera.quaternion.angleTo(this.lastRotation) > Math.PI / 4);

    this.lastCamera.copy(camera.position);
    this.lastRotation.copy(camera.quaternion);
    this.cameraKnown = true;
    this.lastFrame = now;

    if (!tracking || suddenJump || this.error) {
      this.trackingLost();
      return;
    }

    this.hadTracking = true;

    // If already placed on the table, hold anchor steady and recover cleanly after brief loss
    if (this.placed) {
      if (now - this.lastStableTime >= 120) {
        this.stableSamples += 1;
        this.lastStableTime = now;
      }
      const recovered = this.stableSamples >= 4;
      this.modelManager.setVisible(recovered && this.active);
      this.updateSummary(recovered, false, false);
      return;
    }

    const modelReady = this.productId
      ? this.modelManager.hasLoaded(this.productId)
      : false;
    if (!modelReady) {
      this.modelManager.setVisible(false);
      this.updateSummary(true, false, false);
      return;
    }

    const pose = this.ray.cast(camera, candidate, now);
    if (!pose) {
      this.pose = null;
      this.stableSamples = 0;
      this.lastSample = -1;
      this.modelManager.setVisible(false);
      this.updateSummary(true, false, false);
      return;
    }

    let jumping = false;
    if (candidate && candidate.updatedAt !== this.lastSample) {
      this.lastSample = candidate.updatedAt;
      const delta = this.target
        ? pose.position.distanceTo(this.target.position)
        : 0;
      jumping = delta > 0.7;
      this.stableSamples =
        delta < 0.12 && !jumping ? this.stableSamples + 1 : 1;
      this.target = pose;
      if (jumping) this.initializedPose = false;
    }

    this.pose = pose;
    if (jumping) {
      this.modelManager.setVisible(false);
      this.updateSummary(false, false, false);
      return;
    }

    const alpha = !this.initializedPose
      ? 1
      : 1 - Math.exp(-Math.min(elapsed, 200) / 60);

    this.modelManager.setPose(pose.position, pose.rotation, alpha);
    this.initializedPose = true;
    this.modelManager.setPreview(true);
    this.modelManager.setVisible(true);

    const settled =
      this.stableSamples >= 4 &&
      this.modelManager.anchor.position.distanceTo(pose.position) < 0.02 &&
      this.modelManager.anchor.quaternion.angleTo(pose.rotation) < 0.03;

    this.updateSummary(true, true, settled);
  }

  private updateSummary(
    tracking: boolean,
    candidate: boolean,
    settled: boolean
  ): void {
    const phase = derivePlacementPhase({
      error: Boolean(this.error),
      tracking,
      previouslyTracked: this.hadTracking,
      placed: Boolean(this.placed),
      repositioning: this.repositioning,
      candidate,
      settled
    });

    this.summary = {
      placementPhase: phase,
      hasPlacedCoffee: Boolean(this.placed),
      canPlaceCoffee: phase === "READY_TO_PLACE",
      rotationDeg: this.summary.rotationDeg,
      placementError: this.error
    };
  }

  confirm(now: number): PlacedCoffee | null {
    if (
      !this.summary.canPlaceCoffee ||
      !this.pose ||
      !this.productId ||
      now - this.lastFrame > 350 ||
      now - this.pose.support.updatedAt > 350
    ) {
      return null;
    }

    const model = this.modelManager.getActiveModel();
    if (!model) return null;

    this.modelManager.anchor.updateMatrixWorld(true);
    this.placed = {
      productId: this.productId,
      worldPosition: model.getWorldPosition(new Vector3()),
      worldRotation: model.getWorldQuaternion(new Quaternion()),
      worldScale: model.getWorldScale(new Vector3()),
      yawRadians: this.yawRadians,
      rootObject: model
    };

    this.modelManager.setPreview(false);
    this.repositioning = false;
    this.stableSamples = 4;
    this.updateSummary(true, false, false);
    return this.getPlaced();
  }

  getPlaced(): PlacedCoffee | null {
    if (!this.placed) return null;
    return {
      ...this.placed,
      worldPosition: this.placed.worldPosition.clone(),
      worldRotation: this.placed.worldRotation.clone(),
      worldScale: this.placed.worldScale.clone()
    };
  }

  getReticle(): TabletopCandidate | null {
    if (
      !this.active ||
      this.placed ||
      !this.pose ||
      !["PREVIEWING", "READY_TO_PLACE"].includes(this.summary.placementPhase)
    ) {
      return null;
    }
    const p = this.modelManager.anchor.position;
    return {
      ...this.pose.support,
      position: { x: p.x, y: p.y, z: p.z },
      normal: { ...this.pose.support.normal }
    };
  }

  dispose(): void {
    this.modelManager.dispose();
    this.placed = null;
    this.pose = null;
  }
}
