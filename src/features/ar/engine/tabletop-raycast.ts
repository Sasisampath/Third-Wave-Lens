import { Plane, Quaternion, Raycaster, Vector2, Vector3 } from "three";
import type { PerspectiveCamera } from "three";
import { TABLETOP_AIM } from "./tabletop-placement.ts";
import type { TabletopCandidate } from "../types.ts";

const UP = new Vector3(0, 1, 0);

export interface TabletopPose {
  position: Vector3;
  rotation: Quaternion;
  support: TabletopCandidate;
}

/**
 * Casts the aim ray against a fresh measured horizontal tabletop plane.
 * Never invents an arbitrary y=0 floor.
 */
export class TabletopRaycast {
  private readonly raycaster = new Raycaster();
  private readonly target = new Vector2(
    TABLETOP_AIM.x * 2 - 1,
    1 - TABLETOP_AIM.y * 2
  );
  private readonly plane = new Plane();

  cast(
    camera: PerspectiveCamera,
    support: TabletopCandidate | null,
    now: number
  ): TabletopPose | null {
    if (!support || now - support.updatedAt > 350) return null;

    const normal = new Vector3(
      support.normal.x,
      support.normal.y,
      support.normal.z
    ).normalize();
    const origin = new Vector3(
      support.position.x,
      support.position.y,
      support.position.z
    );

    if (
      ![origin.x, origin.y, origin.z, normal.x, normal.y, normal.z].every(
        Number.isFinite
      ) ||
      normal.dot(UP) < 0.966
    ) {
      return null;
    }

    camera.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this.target, camera);
    const ray = this.raycaster.ray;
    if (ray.direction.dot(normal) > -0.15) return null;

    this.plane.setFromNormalAndCoplanarPoint(normal, origin);
    const point = ray.intersectPlane(this.plane, new Vector3());
    if (!point || ![point.x, point.y, point.z].every(Number.isFinite)) {
      return null;
    }

    const distance = point.distanceTo(camera.position);
    if (
      distance < 0.2 ||
      distance > 2.2 ||
      point.distanceTo(origin) > 0.3 ||
      camera.position.clone().sub(point).dot(normal) < 0.12
    ) {
      return null;
    }

    return {
      position: point,
      rotation: new Quaternion().setFromUnitVectors(UP, normal),
      support
    };
  }
}
