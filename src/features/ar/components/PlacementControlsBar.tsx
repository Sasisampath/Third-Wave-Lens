import type { ARProductInfo, PlacementPhase } from "../types.ts";

interface PlacementControlsBarProps {
  product: ARProductInfo;
  placementPhase: PlacementPhase;
  hasPlacedCoffee: boolean;
  canPlaceCoffee: boolean;
  rotationDeg: number;
  onPlace: () => void;
  onRotate: (deltaDegrees: number) => void;
  onReposition: () => void;
  onRescan: () => void;
  onSwitchProduct: () => void;
  onAddToOrder: () => void;
}

export function PlacementControlsBar({
  product,
  placementPhase,
  hasPlacedCoffee,
  canPlaceCoffee,
  rotationDeg,
  onPlace,
  onRotate,
  onReposition,
  onRescan,
  onSwitchProduct,
  onAddToOrder
}: PlacementControlsBarProps) {
  const lost = placementPhase === "TRACKING_LOST";
  const isPlaced = hasPlacedCoffee && !lost;

  const heading = lost
    ? "Tracking paused — aim at your table"
    : isPlaced
      ? `Explore ${product.name}`
      : canPlaceCoffee
        ? `Place ${product.name}`
        : `Aim at your café table`;

  const subtitle = lost
    ? "Move your phone slowly over a textured, well-lit tabletop to recover placement."
    : isPlaced
      ? `Walk around to view all angles (${product.dimensionsCm.width}×${product.dimensionsCm.depth}×${product.dimensionsCm.height} cm).`
      : canPlaceCoffee
        ? "Surface locked. Tap Place on Table to anchor in world space."
        : "Keep moving your phone slowly until the preview settles on the table.";

  return (
    <section
      className="twl-ar-sheet"
      aria-labelledby="twl-ar-place-heading"
      data-placement-phase={placementPhase}
      data-selected-product={product.id}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <div>
          <h2 id="twl-ar-place-heading" className="twl-ar-sheet-title">
            {heading}
          </h2>
          <p className="twl-ar-sheet-copy" style={{ marginTop: 4 }}>
            {subtitle}
          </p>
        </div>
        {product.priceLabel && (
          <strong style={{ fontSize: "1rem", color: "#1e1712", whiteSpace: "nowrap" }}>
            {product.priceLabel}
          </strong>
        )}
      </div>

      {!hasPlacedCoffee ? (
        <>
          <div className="twl-ar-action-row">
            <button
              type="button"
              className="twl-ar-btn-secondary"
              onClick={() => onRotate(-45)}
            >
              ↺ −45°
            </button>
            <button
              type="button"
              className="twl-ar-btn-secondary"
              onClick={() => onRotate(45)}
            >
              ↻ +45°
            </button>
            <button
              type="button"
              className="twl-ar-btn-secondary"
              onClick={onRescan}
            >
              Rescan
            </button>
          </div>

          <button
            type="button"
            className="twl-ar-btn-copper"
            disabled={!canPlaceCoffee}
            onClick={onPlace}
          >
            Place on Table {rotationDeg !== 0 ? `(${rotationDeg}°)` : ""}
          </button>

          <button
            type="button"
            className="twl-ar-btn-secondary"
            onClick={onSwitchProduct}
          >
            Try another coffee
          </button>
        </>
      ) : (
        <>
          <div className="twl-ar-action-row">
            <button
              type="button"
              className="twl-ar-btn-secondary"
              disabled={lost}
              onClick={() => onRotate(45)}
            >
              Rotate 45°
            </button>
            <button
              type="button"
              className="twl-ar-btn-secondary"
              onClick={onReposition}
            >
              Reposition
            </button>
            <button
              type="button"
              className="twl-ar-btn-secondary"
              onClick={onRescan}
            >
              Rescan
            </button>
          </div>

          <button
            type="button"
            className="twl-ar-btn-primary"
            disabled={lost}
            onClick={onAddToOrder}
          >
            Add {product.name} to Order
          </button>

          <button
            type="button"
            className="twl-ar-btn-secondary"
            onClick={onSwitchProduct}
          >
            Try another coffee
          </button>
        </>
      )}
    </section>
  );
}
