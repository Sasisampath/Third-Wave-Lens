import { useEffect, useState } from "react";
import "@google/model-viewer";
import type { MenuItem } from "../../shared/types.ts";

interface ModelViewerStageProps {
  item: Pick<MenuItem, "name" | "modelGlbPath" | "modelUsdzPath" | "imagePath" | "dimensionsCm">;
  arMode?: boolean;
  height?: number;
}

export function ModelViewerStage({
  item,
  arMode = false,
  height = 290
}: ModelViewerStageProps) {
  const [hasGlbAsset, setHasGlbAsset] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    setHasGlbAsset(null);

    fetch(item.modelGlbPath, { method: "HEAD" })
      .then((res) => {
        if (!cancelled) {
          const contentType = res.headers.get("content-type") ?? "";
          setHasGlbAsset(res.ok && !contentType.includes("text/html"));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasGlbAsset(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [item.modelGlbPath]);

  return (
    <div className="viewer-box" style={{ height }}>
      {hasGlbAsset ? (
        <model-viewer
          src={item.modelGlbPath}
          ios-src={item.modelUsdzPath}
          poster={item.imagePath}
          alt={`3D model of ${item.name}`}
          ar={arMode}
          ar-modes="scene-viewer quick-look"
          ar-scale="fixed"
          camera-controls
          auto-rotate
          shadow-intensity="1"
          touch-action="pan-y"
        >
          {arMode && (
            <button slot="ar-button" className="ar-floating-btn" type="button">
              Place on Café Table (AR)
            </button>
          )}
        </model-viewer>
      ) : (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            textAlign: "center",
            gap: 10
          }}
        >
          <img
            src={item.imagePath}
            alt={item.name}
            style={{
              width: "76%",
              maxHeight: height - 92,
              objectFit: "contain",
              borderRadius: 16
            }}
          />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
            <span className="pill pill-cloud">
              3D / AR Contract Ready · {item.dimensionsCm.width}×{item.dimensionsCm.depth}×
              {item.dimensionsCm.height} cm
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
