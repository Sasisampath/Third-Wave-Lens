import type { ReactNode } from "react";

interface CameraPermissionViewProps {
  productName: string;
  alternative: ReactNode;
  onEnableCamera: () => void;
  onExit: () => void;
}

export function CameraPermissionView({
  productName,
  alternative,
  onEnableCamera,
  onExit
}: CameraPermissionViewProps) {


  return (
    <main className="twl-ar-permission-screen" aria-label="Camera Permission">
      <div className="twl-ar-permission-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#8a796b"
            }}
          >
            Third Wave Lens · Spatial AR
          </span>
          <button
            type="button"
            className="twl-ar-btn-secondary"
            style={{ width: "auto", minHeight: 34, padding: "6px 12px" }}
            onClick={onExit}
          >
            Close
          </button>
        </div>

        <h1 className="twl-ar-sheet-title" style={{ fontSize: "1.6rem" }}>
          See {productName} on your café table
        </h1>

        <p className="twl-ar-sheet-copy">
          Third Wave Lens needs rear camera access to scan your café tabletop
          and anchor a true-to-scale 3D drink in your real surroundings. Video
          stays on your device and is never recorded or uploaded.
        </p>

        <button type="button" className="twl-ar-btn-copper" onClick={onEnableCamera}>
          Enable Camera
        </button>
        {alternative}

        <button
          type="button"
          className="twl-ar-btn-secondary"
          onClick={onExit}
        >
          Back to Product Details
        </button>
      </div>
    </main>
  );
}
