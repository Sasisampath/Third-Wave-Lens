import type { HealthStatus } from "../../shared/types.ts";

interface WelcomeScreenProps {
  health: HealthStatus | null;
  onStartAiBarista: () => void;
  onExploreMenu: () => void;
}

export function WelcomeScreen({
  health,
  onStartAiBarista,
  onExploreMenu
}: WelcomeScreenProps) {
  return (
    <div className="screen-content">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <span className="pill pill-cloud">Powered by Google Cloud</span>
        <span className="pill pill-demo">Chennai 2026 Concept</span>
      </div>

      <div className="hero-card">
        <span
          style={{
            fontSize: "0.72rem",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#E4C4A2",
            fontWeight: 700
          }}
        >
          Third Wave Lens · The Café Companion
        </span>

        <h1 className="display-heading" style={{ color: "#FBF7F2" }}>
          Discover with AI.
          <br />
          Experience with AR.
        </h1>

        <p className="body-muted">
          Tell our Gemini-powered barista your mood, taste, and budget, preview
          crafted coffee in interactive 3D, and place it on your café table
          before you order.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
            marginTop: 4
          }}
        >
          <div
            style={{
              background: "rgba(255,255,255,0.08)",
              borderRadius: 12,
              padding: "10px 8px",
              textAlign: "center",
              fontSize: "0.75rem"
            }}
          >
            <strong style={{ display: "block", fontSize: "0.85rem" }}>Gemini</strong>
            AI Barista
          </div>
          <div
            style={{
              background: "rgba(255,255,255,0.08)",
              borderRadius: 12,
              padding: "10px 8px",
              textAlign: "center",
              fontSize: "0.75rem"
            }}
          >
            <strong style={{ display: "block", fontSize: "0.85rem" }}>WebXR</strong>
            Table AR
          </div>
          <div
            style={{
              background: "rgba(255,255,255,0.08)",
              borderRadius: 12,
              padding: "10px 8px",
              textAlign: "center",
              fontSize: "0.75rem"
            }}
          >
            <strong style={{ display: "block", fontSize: "0.85rem" }}>Cloud SQL</strong>
            Live Menu
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <button
          type="button"
          className="btn-copper"
          onClick={onStartAiBarista}
        >
          Find my perfect coffee
        </button>

        <button
          type="button"
          className="btn-secondary"
          onClick={onExploreMenu}
        >
          Explore the menu
        </button>
      </div>

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <span className="field-label" style={{ marginBottom: 0 }}>
            Live Cloud Status
          </span>
          <span className={`pill ${health?.database.connected ? "pill-sage" : "pill-demo"}`}>
            {health?.database.connected ? "PostgreSQL Connected" : "Checking Cloud SQL"}
          </span>
        </div>
        <p className="body-muted" style={{ fontSize: "0.82rem" }}>
          Independent hackathon concept inspired by Third Wave Coffee for the
          Google Cloud Builder Pop-Up Chennai 2026. Menu items and prices are
          demonstration data.
        </p>
      </div>
    </div>
  );
}
