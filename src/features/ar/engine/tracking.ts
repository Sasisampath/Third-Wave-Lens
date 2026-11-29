import type { ARSessionSnapshot, PlacementPhase, ScanState } from "../types.ts";

export const initialARSnapshot: ARSessionSnapshot = {
  selectedProductId: "cappuccino",
  step: "scan",
  scanState: "INITIALIZING",
  placementPhase: "SEARCHING",
  cameraStatus: "not-started",
  trackingStatus: "UNKNOWN",
  trackingReason: "",
  candidateValid: false,
  placementMode: "none",
  hasPlacedCoffee: false,
  canPlaceCoffee: false,
  rotationDeg: 0,
  canRecenter: false,
  paused: false,
  error: null,
  errorKind: null
};

export const scanMessages: Record<ScanState, string> = {
  INITIALIZING: "Starting spatial camera…",
  SCANNING: "Slowly move your phone to scan your table.",
  SEARCHING: "Keep panning across the tabletop surface.",
  READY: "Tabletop detected. Choose your coffee.",
  TRACKING_LOST: "Tracking paused. Aim back at your café table.",
  UNSUPPORTED: "Spatial AR tracking is unavailable on this browser or device.",
  ERROR: "We couldn’t run the AR camera."
};

export function deriveScanState(
  status: string,
  hasValidTabletop: boolean,
  previouslyTracked: boolean
): ScanState {
  if (status === "NORMAL") {
    return hasValidTabletop ? "READY" : "SEARCHING";
  }
  return previouslyTracked ? "TRACKING_LOST" : "SCANNING";
}

export function derivePlacementPhase(input: {
  error: boolean;
  tracking: boolean;
  previouslyTracked: boolean;
  placed: boolean;
  repositioning: boolean;
  candidate: boolean;
  settled: boolean;
}): PlacementPhase {
  if (input.error) return "ERROR";
  if (!input.tracking) {
    if (input.previouslyTracked || input.placed) return "TRACKING_LOST";
    return input.repositioning ? "REPOSITIONING" : "SEARCHING";
  }
  if (input.placed) return "PLACED";
  if (!input.candidate) {
    return input.repositioning ? "REPOSITIONING" : "SEARCHING";
  }
  return input.settled ? "READY_TO_PLACE" : "PREVIEWING";
}
