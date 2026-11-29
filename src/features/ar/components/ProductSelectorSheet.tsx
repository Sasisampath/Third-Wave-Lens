import type { ARProductId, ARProductInfo } from "../types.ts";

interface ProductSelectorSheetProps {
  products: ARProductInfo[];
  selectedId: ARProductId;
  tabletopReady: boolean;
  onSelect: (id: ARProductId) => void;
  onContinue: () => void;
  onBackToScan: () => void;
}

export function ProductSelectorSheet({
  products,
  selectedId,
  tabletopReady,
  onSelect,
  onContinue,
  onBackToScan
}: ProductSelectorSheetProps) {
  const selected = products.find((p) => p.id === selectedId) ?? products[0];

  return (
    <section
      className="twl-ar-sheet"
      aria-labelledby="twl-ar-choose-heading"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <h2 id="twl-ar-choose-heading" className="twl-ar-sheet-title">
          Choose your coffee
        </h2>
        <span style={{ fontSize: "0.75rem", color: "#5f5044", fontWeight: 600 }}>
          {selected?.servingLabel}
        </span>
      </div>

      <p className="twl-ar-sheet-copy">
        Switch items anytime while keeping your active table scan.
      </p>

      <div className="twl-ar-product-list" role="radiogroup" aria-label="AR coffee selection">
        {products.map((product) => {
          const isSelected = product.id === selectedId;
          return (
            <button
              key={product.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`twl-ar-product-card ${isSelected ? "is-selected" : ""}`}
              onClick={() => onSelect(product.id)}
            >
              {product.imageUrl && (
                <img src={product.imageUrl} alt={product.name} />
              )}
              <strong>{product.name}</strong>
              <span>
                {product.priceLabel ?? product.temperatureLabel}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="twl-ar-btn-copper"
        disabled={!tabletopReady}
        onClick={onContinue}
      >
        {tabletopReady
          ? `Place ${selected?.name ?? "Coffee"}`
          : "Recovering tabletop tracking…"}
      </button>

      <button
        type="button"
        className="twl-ar-btn-secondary"
        onClick={onBackToScan}
      >
        Rescan Table
      </button>
    </section>
  );
}
