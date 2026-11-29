import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ARProductId } from "../types.ts";
import {
  buildCoffeeModel,
  disposeThreeObject
} from "../models/procedural-coffee.ts";

interface CachedCoffeeEntry {
  wrapper: THREE.Group;
  modelRoot: THREE.Object3D;
  shadowMesh: THREE.Mesh;
  materialBaseOpacity: Map<THREE.Material, { transparent: boolean; opacity: number }>;
}

function createContactShadowTexture(): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const center = size / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const r = Math.hypot((x - center) / center, (y - center) / center);
      const alpha = Math.max(0, 1 - r) ** 2 * 115;
      const idx = (y * size + x) * 4;
      data[idx] = 20;
      data[idx + 1] = 14;
      data[idx + 2] = 10;
      data[idx + 3] = Math.round(alpha);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Manages tabletop coffee model loading, contact shadows, ghost preview opacity,
 * user rotation around local Y, session caching, and full GPU disposal.
 */
export class CoffeeModelManager {
  readonly anchor = new THREE.Group();
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<ARProductId, CachedCoffeeEntry>();
  private readonly pendingLoads = new Map<ARProductId, Promise<CachedCoffeeEntry>>();
  private readonly shadowTexture = createContactShadowTexture();
  private activeId: ARProductId | null = null;
  private isPreview = true;
  private yawRadians = 0;
  private disposed = false;

  constructor(private readonly scene: THREE.Scene) {
    this.anchor.name = "ThirdWaveCoffeeAnchor";
    this.anchor.visible = false;
    this.scene.add(this.anchor);
  }

  async ensure(productId: ARProductId, glbUrl?: string): Promise<void> {
    if (this.disposed) return;

    let entry = this.cache.get(productId);
    if (!entry) {
      let pending = this.pendingLoads.get(productId);
      if (!pending) {
        pending = this.loadOrBuild(productId, glbUrl);
        this.pendingLoads.set(productId, pending);
      }
      entry = await pending;
      this.pendingLoads.delete(productId);
      if (this.disposed) {
        disposeThreeObject(entry.wrapper);
        return;
      }
      this.cache.set(productId, entry);
    }

    for (const [id, cached] of this.cache) {
      cached.wrapper.visible = id === productId;
    }

    this.activeId = productId;
    entry.wrapper.rotation.y = this.yawRadians;
    this.applyPreviewStyle(entry);
  }

  private async loadOrBuild(
    productId: ARProductId,
    glbUrl?: string
  ): Promise<CachedCoffeeEntry> {
    let modelRoot: THREE.Object3D | null = null;

    if (glbUrl) {
      try {
        const gltf = await this.loader.loadAsync(glbUrl);
        modelRoot = gltf.scene;
        modelRoot.name = `CoffeeModel:${productId}`;
      } catch {
        // Fallback cleanly to identical procedural PBR builder
        modelRoot = null;
      }
    }

    if (!modelRoot) {
      if (productId === "cappuccino" || productId === "iced-latte" || productId === "butter-croissant") {
        modelRoot = buildCoffeeModel(productId);
      } else {
        throw new Error(`Model unavailable for ${productId}. Please choose another product.`);
      }
    }

      // Align base strictly to y = 0 and preserve glTF alphaMode BLEND / PBR sorting
      modelRoot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(modelRoot);
      if (Number.isFinite(box.min.y)) {
        modelRoot.position.y -= box.min.y;
      }

    const size = box.getSize(new THREE.Vector3());
    const footprint = Math.max(size.x, size.z, 0.08) * 1.45;

    const shadowGeo = new THREE.PlaneGeometry(footprint, footprint);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTexture,
      transparent: true,
      depthWrite: false
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.name = "CoffeeContactShadow";
    shadowMesh.position.y = 0.001;
    shadowMesh.renderOrder = 1;

    const wrapper = new THREE.Group();
    wrapper.name = `CoffeeWrapper:${productId}`;
    wrapper.add(shadowMesh);
    wrapper.add(modelRoot);
    wrapper.visible = false;
    this.anchor.add(wrapper);

    const materialBaseOpacity = new Map<
      THREE.Material,
      { transparent: boolean; opacity: number }
    >();
    modelRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat && !materialBaseOpacity.has(mat)) {
            materialBaseOpacity.set(mat, {
              transparent: mat.transparent,
              opacity: mat.opacity
            });
          }
        }
      }
    });

    return { wrapper, modelRoot, shadowMesh, materialBaseOpacity };
  }

  private applyPreviewStyle(entry: CachedCoffeeEntry): void {
    for (const [mat, base] of entry.materialBaseOpacity) {
      if (this.isPreview) {
        mat.transparent = true;
        mat.opacity = Math.min(base.opacity, 0.72);
      } else {
        mat.transparent = base.transparent;
        mat.opacity = base.opacity;
      }
      mat.needsUpdate = true;
    }
    entry.shadowMesh.visible = !this.isPreview;
  }

  setPreview(preview: boolean): void {
    this.isPreview = preview;
    if (!this.activeId) return;
    const entry = this.cache.get(this.activeId);
    if (entry) this.applyPreviewStyle(entry);
  }

  setRotation(yawRadians: number): void {
    this.yawRadians = yawRadians;
    if (!this.activeId) return;
    const entry = this.cache.get(this.activeId);
    if (entry) entry.wrapper.rotation.y = yawRadians;
  }

  setPose(position: THREE.Vector3, rotation: THREE.Quaternion, alpha: number): void {
    if (alpha >= 0.999) {
      this.anchor.position.copy(position);
      this.anchor.quaternion.copy(rotation);
      return;
    }
    this.anchor.position.lerp(position, alpha);
    this.anchor.quaternion.slerp(rotation, alpha);
  }

  setVisible(visible: boolean): void {
    this.anchor.visible = visible;
  }

  getActiveModel(): THREE.Object3D | null {
    if (!this.activeId) return null;
    return this.cache.get(this.activeId)?.modelRoot ?? null;
  }

  hasLoaded(productId: ARProductId): boolean {
    return this.cache.has(productId);
  }

  dispose(): void {
    this.disposed = true;
    for (const entry of this.cache.values()) {
      this.anchor.remove(entry.wrapper);
      disposeThreeObject(entry.wrapper);
    }
    this.cache.clear();
    this.shadowTexture.dispose();
    this.scene.remove(this.anchor);
  }
}
