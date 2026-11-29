import type { MenuItem } from "../../shared/types.ts";
import { ModelViewerStage } from "../components/ModelViewerStage.tsx";

interface ArExperienceScreenProps {
  item: MenuItem;
  onBackToProduct: () => void;
}

export function ArExperienceScreen({
  item,
  onBackToProduct
}: ArExperienceScreenProps) {
  return (
    <div className="screen-content">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="pill pill-sage">Screen 05 · Spatial AR Table View</span>
        <span className="pill pill-cloud">1:1 Scale</span>
      </div>

      <div>
        <h2 className="display-heading" style={{ fontSize: "1.55rem" }}>
          {item.name} in Augmented Reality
        </h2>
        <p className="body-muted" style={{ marginTop: 6 }}>
          Inspect real-world proportions on your café table using Google Model
          Viewer. Supports Android WebXR / Scene Viewer (<code>.glb</code>) and
          iOS Quick Look (<code>.usdz</code>).
        </p>
      </div>

      <ModelViewerStage item={item} arMode={true} height={340} />

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h3 className="section-heading">AR Asset &amp; Device Compatibility</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
          <div>
            <strong>Android AR:</strong> <code>{item.modelGlbPath}</code> (WebXR &amp; Scene Viewer)
          </div>
          <div>
            <strong>iOS Quick Look:</strong> <code>{item.modelUsdzPath}</code>
          </div>
          <div>
            <strong>Target Table Footprint:</strong> {item.dimensionsCm.width} cm ×{" "}
            {item.dimensionsCm.depth} cm × {item.dimensionsCm.height} cm
          </div>
        </div>
        <div className="status-banner info">
          When production <code>.glb</code> and <code>.usdz</code> files are added
          to <code>public/assets/models/</code> from the 3D handoff branch, the{" "}
          <strong>Place on Café Table (AR)</strong> launcher activates automatically
          on mobile devices.
        </div>
      </div>

      <button type="button" className="btn-primary" onClick={onBackToProduct}>
        Back to Customise &amp; Confirm Order
      </button>
    </div>
  );
}
