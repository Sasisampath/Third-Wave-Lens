import { Quaternion, Raycaster, Vector2, Vector3 } from "three";
import type { PerspectiveCamera } from "three";
import type { Hit, Point3, TabletopCandidate, WorldPoint } from "../types.ts";

export const TABLETOP_AIM = { x: 0.5, y: 0.56 };

const UP = new Vector3(0, 1, 0);
const MIN_UP_DOT = 0.966; // ~15 deg tolerance from true horizontal (rejects vertical walls)
const MIN_DISTANCE_M = 0.2;
const MAX_DISTANCE_M = 2.2;
const MIN_DROP_BELOW_CAMERA_M = 0.12;
const MAX_DROP_BELOW_CAMERA_M = 1.45;
const MIN_TABLE_POINTS = 10;
const MIN_TABLE_HULL_AREA_M2 = 0.035; // ~19x19 cm patch suitable for compact cafe tables
const BAND_TOLERANCE_M = 0.03;

const isFinitePoint = (p: Point3): boolean =>
  [p.x, p.y, p.z].every(Number.isFinite);

const cross2D = (a: Point3, b: Point3, c: Point3): number =>
  (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);

function convexHullXZ(points: Point3[]): Point3[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z);
  const lower: Point3[] = [];
  const upper: Point3[] = [];

  for (const p of sorted) {
    while (
      lower.length > 1 &&
      cross2D(lower[lower.length - 2], lower[lower.length - 1], p) <= 0
    ) {
      lower.pop();
    }
    lower.push(p);
  }

  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    while (
      upper.length > 1 &&
      cross2D(upper[upper.length - 2], upper[upper.length - 1], p) <= 0
    ) {
      upper.pop();
    }
    upper.push(p);
  }

  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

function insideTabletopHull(point: Point3, polygon: Point3[]): boolean {
  if (polygon.length < 3) return false;
  let twiceArea = 0;

  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    twiceArea += a.x * b.z - b.x * a.z;
    const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (edgeLen > 0 && cross2D(a, b, point) / edgeLen < 0.015) {
      return false;
    }
  }

  return Math.abs(twiceArea) / 2 >= MIN_TABLE_HULL_AREA_M2;
}

/**
 * Elevated horizontal tabletop surface estimator.
 *
 * Adapted from Thiri's ground estimator specifically for seated/standing cafe tables:
 * - Never assumes a floor at y=0.
 * - Rejects vertical walls, upward/flat aim rays, and feature-point-only hits.
 * - When multiple horizontal bands exist (e.g. elevated table + lower floor),
 *   prefers the highest well-supported horizontal band under the aim ray.
 * - Requires 4 consecutive consistent measurements (never a wall-clock timer).
 */
export class TabletopPlacement {
  private readonly raycaster = new Raycaster();
  private readonly target = new Vector2(
    TABLETOP_AIM.x * 2 - 1,
    1 - TABLETOP_AIM.y * 2
  );
  private consecutive = 0;
  private last: TabletopCandidate | null = null;

  reset(): void {
    this.consecutive = 0;
    this.last = null;
  }

  estimate(
    camera: PerspectiveCamera,
    hits: Hit[],
    worldPoints: WorldPoint[],
    now: number
  ): TabletopCandidate | null {
    camera.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this.target, camera);
    const ray = this.raycaster.ray;

    // Must be aiming downward toward a tabletop
    if (ray.direction.y > -0.15) {
      this.reset();
      return null;
    }

    let candidate: TabletopCandidate | null = null;

    // 1. Prefer verified engine horizontal surface hits within tabletop distance
    for (const hit of hits) {
      if (
        !["ESTIMATED_SURFACE", "DETECTED_SURFACE"].includes(hit.type) ||
        !isFinitePoint(hit.position) ||
        !hit.rotation
      ) {
        continue;
      }
      const q = new Quaternion(
        hit.rotation.x,
        hit.rotation.y,
        hit.rotation.z,
        hit.rotation.w
      );
      if (
        ![q.x, q.y, q.z, q.w].every(Number.isFinite) ||
        Math.abs(q.length() - 1) > 0.05
      ) {
        continue;
      }

      const normal = UP.clone().applyQuaternion(q).normalize();
      const hitVec = new Vector3(hit.position.x, hit.position.y, hit.position.z);
      const distance = camera.position.distanceTo(hitVec);
      const drop = camera.position.y - hit.position.y;

      if (
        normal.dot(UP) < MIN_UP_DOT ||
        distance < MIN_DISTANCE_M ||
        distance > MAX_DISTANCE_M ||
        drop < MIN_DROP_BELOW_CAMERA_M ||
        drop > MAX_DROP_BELOW_CAMERA_M
      ) {
        continue;
      }

      candidate = {
        position: { ...hit.position },
        normal: { x: normal.x, y: normal.y, z: normal.z },
        source: "engine-surface",
        updatedAt: now,
        support: 1
      };
      break;
    }

    // 2. Fallback to confident SLAM world-point bands (handles elevated tables without y=0)
    if (!candidate) {
      const points = worldPoints
        .filter((p) => {
          if (p.confidence < 0.4 || !isFinitePoint(p.position)) return false;
          const drop = camera.position.y - p.position.y;
          if (drop < MIN_DROP_BELOW_CAMERA_M || drop > MAX_DROP_BELOW_CAMERA_M) {
            return false;
          }
          const dist = camera.position.distanceTo(
            new Vector3(p.position.x, p.position.y, p.position.z)
          );
          return dist >= MIN_DISTANCE_M && dist <= MAX_DISTANCE_M;
        })
        .slice(0, 300)
        .map((p) => p.position);

      if (points.length >= MIN_TABLE_POINTS) {
        // Group candidate horizontal bands across all points via 2 cm vertical buckets
        // so point ordering never skips an elevated tabletop band.
        const evaluatedHeights = new Set<number>();
        const bands: Array<{ height: number; support: Point3[] }> = [];

        for (const pt of points) {
          const bucketY = Math.round(pt.y * 50) / 50;
          if (evaluatedHeights.has(bucketY)) continue;
          evaluatedHeights.add(bucketY);

          const band = points.filter(
            (p) => Math.abs(p.y - bucketY) <= BAND_TOLERANCE_M
          );
          if (band.length >= MIN_TABLE_POINTS) {
            const meanY =
              band.reduce((sum, p) => sum + p.y, 0) / band.length;
            bands.push({ height: meanY, support: band });
          }
        }

        // Prefer highest elevated tabletop band whose hull contains the aim intersection
        bands.sort((a, b) => b.height - a.height || b.support.length - a.support.length);

        for (const band of bands) {
          const t = (band.height - ray.origin.y) / ray.direction.y;
          if (t < MIN_DISTANCE_M || t > MAX_DISTANCE_M) continue;
          const point = ray.at(t, new Vector3());
          if (insideTabletopHull(point, convexHullXZ(band.support))) {
            candidate = {
              position: { x: point.x, y: band.height, z: point.z },
              normal: { x: 0, y: 1, z: 0 },
              source: "slam-tabletop-cloud",
              updatedAt: now,
              support: band.support.length
            };
            break;
          }
        }
      }
    }

    if (!candidate) {
      this.reset();
      return null;
    }

    const samePlane =
      this.last !== null &&
      Math.abs(this.last.position.y - candidate.position.y) < 0.04 &&
      Math.hypot(
        this.last.position.x - candidate.position.x,
        this.last.position.z - candidate.position.z
      ) < 0.45 &&
      this.last.source === candidate.source;

    this.consecutive = samePlane ? this.consecutive + 1 : 1;
    this.last = candidate;

    return this.consecutive >= 4 ? candidate : null;
  }
}
