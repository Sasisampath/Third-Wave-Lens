import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector3
} from "three";
import type { Scene, Texture } from "three";
import type { TabletopCandidate } from "../types.ts";

/**
 * 22 cm world-space tabletop reticle using the warm Third Wave Lens SVG ring.
 */
export class TabletopReticle {
  private readonly geometry = new PlaneGeometry(0.22, 0.22);
  private readonly material = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false
  });
  private readonly mesh = new Mesh(this.geometry, this.material);
  private texture: Texture | null = null;
  private disposed = false;
  private readonly reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  constructor(private readonly scene: Scene, onError: () => void) {
    this.mesh.name = "TabletopReticle";
    this.mesh.visible = false;
    this.mesh.renderOrder = 10;
    scene.add(this.mesh);

    new TextureLoader().load(
      `${import.meta.env.BASE_URL}assets/ar/tabletop-reticle.svg`,
      (texture) => {
        if (this.disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = SRGBColorSpace;
        this.texture = texture;
        this.material.map = texture;
        this.material.needsUpdate = true;
      },
      undefined,
      () => {
        if (!this.disposed) onError();
      }
    );
  }

  isReady(): boolean {
    return Boolean(this.texture && !this.disposed);
  }

  update(
    candidate: TabletopCandidate | null,
    pulse = false,
    now = 0
  ): void {
    this.material.opacity =
      pulse && !this.reducedMotion.matches
        ? 0.84 + Math.sin(now / 650) * 0.08
        : 0.95;

    this.mesh.visible = Boolean(candidate && this.texture);
    if (!candidate) return;

    const normal = new Vector3(
      candidate.normal.x,
      candidate.normal.y,
      candidate.normal.z
    ).normalize();

    this.mesh.quaternion.copy(
      new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal)
    );
    this.mesh.position.set(
      candidate.position.x + normal.x * 0.003,
      candidate.position.y + normal.y * 0.003,
      candidate.position.z + normal.z * 0.003
    );
  }

  dispose(): void {
    this.disposed = true;
    this.scene.remove(this.mesh);
    this.texture?.dispose();
    this.material.dispose();
    this.geometry.dispose();
  }
}
