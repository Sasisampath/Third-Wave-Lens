import type {
  DrinkCustomisation,
  MenuItem,
  RecommendationResponse
} from "../../shared/types.ts";

interface RecommendationsScreenProps {
  mode: "recommendations" | "menu";
  recommendationData: RecommendationResponse | null;
  menuItems: MenuItem[];
  isLoading: boolean;
  error: string | null;
  onSelectProduct: (
    item: MenuItem,
    suggestedCustomisation?: DrinkCustomisation
  ) => void;
  onOpenBarista: () => void;
}

export function RecommendationsScreen({
  mode,
  recommendationData,
  menuItems,
  isLoading,
  error,
  onSelectProduct,
  onOpenBarista
}: RecommendationsScreenProps) {
  const isAiMode = mode === "recommendations" && recommendationData !== null;

  return (
    <div className="screen-content">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span className="pill pill-sage">
          {isAiMode ? "Screen 03 · Personalised Picks" : "Café Menu · Cloud SQL"}
        </span>
        <span className="pill pill-demo">Demo Menu Data</span>
      </div>

      <div>
        <h2 className="display-heading" style={{ fontSize: "1.55rem" }}>
          {isAiMode ? "Crafted for your mood" : "Curated Demonstration Menu"}
        </h2>
        <p className="body-muted" style={{ marginTop: 6 }}>
          {isAiMode
            ? recommendationData.summary
            : "Live demonstration items served directly from Cloud SQL PostgreSQL. Tap any item to view 3D, place in AR, or customise."}
        </p>
      </div>

      {isAiMode && recommendationData.fallbackNotice && (
        <div className="status-banner info">
          <strong>Gemini Fallback Mode:</strong> {recommendationData.fallbackNotice}
        </div>
      )}

      {error && <div className="status-banner error">{error}</div>}
      {isLoading && <div className="card">Loading menu from Cloud SQL...</div>}

      {isAiMode ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {recommendationData.recommendations.map((rec) => (
            <article
              key={rec.menuItem.id}
              className="card"
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="pill pill-sage">
                  #{rec.rank} Pick · {rec.matchScore}% Match
                </span>
                <span className="price-tag">₹{rec.menuItem.priceInr}</span>
              </div>

              <div className="product-visual">
                <img src={rec.menuItem.imagePath} alt={rec.menuItem.name} />
              </div>

              <div>
                <h3 className="section-heading">{rec.menuItem.name}</h3>
                <p className="body-muted" style={{ marginTop: 4 }}>
                  {rec.reason}
                </p>
              </div>

              <div className="chip-grid">
                <span className="pill pill-cloud">{rec.menuItem.temperature.toUpperCase()}</span>
                <span className="pill pill-cloud">{rec.menuItem.servingSizeLabel}</span>
                {rec.menuItem.tastingNotes.slice(0, 2).map((note) => (
                  <span key={note} className="pill pill-cloud">
                    {note}
                  </span>
                ))}
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  onSelectProduct(rec.menuItem, rec.suggestedCustomisation)
                }
              >
                Explore 3D &amp; Customise
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {menuItems.map((item) => (
            <article
              key={item.id}
              className="card"
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="pill pill-cloud">
                  {item.temperature === "room" ? "BAKERY" : `${item.temperature.toUpperCase()} COFFEE`}
                </span>
                <span className="price-tag">₹{item.priceInr}</span>
              </div>

              <div className="product-visual">
                <img src={item.imagePath} alt={item.name} />
              </div>

              <div>
                <h3 className="section-heading">{item.name}</h3>
                <p className="body-muted" style={{ marginTop: 4 }}>
                  {item.shortTagline}
                </p>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => onSelectProduct(item)}
              >
                View 3D, AR &amp; Order
              </button>
            </article>
          ))}
        </div>
      )}

      <button type="button" className="btn-secondary" onClick={onOpenBarista}>
        Refine Preferences with AI Barista
      </button>
    </div>
  );
}
