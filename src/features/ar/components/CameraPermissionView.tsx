import type { CameraErrorKind } from "../hooks/useCameraPermission.ts";

interface CameraPermissionViewProps {
  productName: string;
  requesting: boolean;
  error: string | null;
  errorKind: CameraErrorKind | null;
  onEnableCamera: () => void;
  onExit: () => void;
}

export function CameraPermissionView({
  productName,
  requesting,
  error,
  errorKind,
  onEnableCamera,
  onExit
}: CameraPermissionViewProps) {
  const isUnsupported = errorKind === "unsupported" || errorKind === "insecure";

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

        {error && (
          <div
            role="alert"
            style={{
              background: "#fdecec",
              color: "#8f2424",
              border: "1px solid #f4c7c7",
              borderRadius: 14,
              padding: "12px 14px",
              fontSize: "0.84rem",
              lineHeight: 1.45
            }}
          >
            {error}
          </div>
        )}

        {!isUnsupported && (
          <button
            type="button"
            className="twl-ar-btn-copper"
            disabled={requesting}
            onClick={onEnableCamera}
          >
            {requesting
              ? "Requesting Camera..."
              : error
                ? "Try Camera Again"
                : "Enable Camera"}
          </button>
        )}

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
