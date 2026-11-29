import type * as THREE from "three";
import type { CoffeeModelId } from "./models/procedural-coffee.ts";

export type ARProductId = CoffeeModelId | "americano" | "hot-chocolate" | "lemon-iced-tea" | "iced-matcha-latte" | "cheesecake";

export interface ARProductInfo {
  id: ARProductId;
  slug: ARProductId;
  name: string;
  subtitle: string;
  servingLabel: string;
  temperatureLabel: string;
  modelGlbUrl: string;
  modelUsdzUrl: string;
  imageUrl?: string;
  dimensionsCm: { width: number; depth: number; height: number };
  priceLabel?: string; // Optional display string passed from backend API (never hardcoded in AR engine)
}

export type ARScreenStep = "permission" | "scan" | "choose" | "place" | "explore";

export type ScanState =
  | "INITIALIZING"
  | "SCANNING"
  | "SEARCHING"
  | "READY"
  | "TRACKING_LOST"
  | "UNSUPPORTED"
  | "ERROR";

export type PlacementPhase =
  | "SEARCHING"
  | "PREVIEWING"
  | "READY_TO_PLACE"
  | "PLACED"
  | "TRACKING_LOST"
  | "REPOSITIONING"
  | "ERROR";

export type Point3 = { x: number; y: number; z: number };
export type Rotation = Point3 & { w: number };
export type WorldPoint = { id?: number; confidence: number; position: Point3 };
export type Reality = {
  trackingStatus?: string;
  trackingReason?: string;
  position?: Point3;
  rotation?: Rotation;
  worldPoints?: WorldPoint[];
  lighting?: { exposure?: number };
};
export type Hit = {
  type: string;
  position: Point3;
  rotation?: Rotation;
  distance?: number;
};
export type TabletopCandidate = {
  position: Point3;
  normal: Point3;
  source: "engine-surface" | "slam-tabletop-cloud";
  updatedAt: number;
  support: number;
};

export interface PlacedCoffee {
  productId: ARProductId;
  worldPosition: THREE.Vector3;
  worldRotation: THREE.Quaternion;
  worldScale: THREE.Vector3;
  yawRadians: number;
  rootObject: THREE.Object3D;
}

export interface ARSessionSnapshot {
  selectedProductId: ARProductId;
  step: ARScreenStep;
  scanState: ScanState;
  placementPhase: PlacementPhase;
  cameraStatus: string;
  trackingStatus: string;
  trackingReason: string;
  candidateValid: boolean;
  placementMode: string;
  hasPlacedCoffee: boolean;
  canPlaceCoffee: boolean;
  rotationDeg: number;
  canRecenter: boolean;
  paused: boolean;
  error: string | null;
  errorKind: "camera" | "denied" | "engine" | null;
}

export type XrScene = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
};

export type CameraUpdate = {
  status: string;
  stream?: MediaStream;
  video?: HTMLVideoElement;
};

export type Pipeline = {
  name: string;
  onStart?: (event: { canvas: HTMLCanvasElement }) => void;
  onUpdate?: (event: { processCpuResult?: { reality?: Reality } }) => void;
  onCameraStatusChange?: (event: CameraUpdate) => void;
  onException?: (error: unknown) => void;
};

export type XR8Engine = {
  initialize: () => Promise<void>;
  loadChunk: (chunk: "slam") => Promise<void>;
  run: (options: {
    canvas: HTMLCanvasElement;
    cameraConfig: { direction: string };
    allowedDevices: string;
    glContextConfig?: WebGLContextAttributes;
  }) => void | Promise<void>;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  clearCameraPipelineModules: () => void;
  addCameraPipelineModules: (modules: Pipeline[]) => void;
  XrConfig: {
    camera: () => { BACK: string };
    device: () => { MOBILE: string };
  };
  XrDevice: {
    isDeviceBrowserCompatible: (options: { allowedDevices: string }) => boolean;
  };
  GlTextureRenderer: { pipelineModule: () => Pipeline };
  Threejs: { pipelineModule: () => Pipeline; xrScene: () => XrScene };
  XrController: {
    configure: (options: {
      disableWorldTracking: boolean;
      enableWorldPoints: boolean;
      scale: "absolute";
    }) => void;
    pipelineModule: () => Pipeline;
    recenter?: () => void;
    updateCameraProjectionMatrix: (options: {
      origin: THREE.Vector3;
      facing: THREE.Quaternion;
    }) => void;
    hitTest: (x: number, y: number, types?: string[]) => Hit[];
  };
};

declare global {
  interface Window {
    XR8?: XR8Engine;
    THREE?: typeof THREE;
  }
}
