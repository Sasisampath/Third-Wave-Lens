import { useMemo, useState } from "react";
import { calculateUnitPriceInr } from "../../shared/pricing.ts";
import type { DrinkCustomisation, MenuItem } from "../../shared/types.ts";
import { ModelViewerStage } from "../components/ModelViewerStage.tsx";

interface ProductDetailScreenProps {
  item: MenuItem;
  initialCustomisation?: DrinkCustomisation;
  isSubmittingOrder: boolean;
  orderError: string | null;
  onOpenAr: (customisation: DrinkCustomisation) => void;
  onConfirmOrder: (payload: {
    customerName: string;
    tableLabel: string;
    quantity: number;
    customisation: DrinkCustomisation;
  }) => void;
}

export function ProductDetailScreen({
  item,
  initialCustomisation,
  isSubmittingOrder,
  orderError,
  onOpenAr,
  onConfirmOrder
}: ProductDetailScreenProps) {
  const opts = item.customisationOptions;

  const [customisation, setCustomisation] = useState<DrinkCustomisation>({
    size: initialCustomisation?.size ?? opts.sizes?.[0]?.label,
    milk: initialCustomisation?.milk ?? opts.milkOptions?.[0]?.label,
    sweetness:
      initialCustomisation?.sweetness ?? opts.sweetnessOptions?.[0],
    iceLevel:
      initialCustomisation?.iceLevel ??
      (opts.allowIceLevel ? opts.iceLevels?.[0] : undefined),
    servingStyle:
      initialCustomisation?.servingStyle ?? opts.servingStyles?.[0],
    extraShot: initialCustomisation?.extraShot ?? false,
    notes: initialCustomisation?.notes ?? ""
  });

  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState("Chennai Guest");
  const [tableLabel, setTableLabel] = useState("Table 04");

  const unitPriceInr = useMemo(
    () => calculateUnitPriceInr(item, customisation),
    [item, customisation]
  );
  const totalInr = unitPriceInr * quantity;

  return (
    <div className="screen-content">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span className="pill pill-sage">Screen 04 · Product &amp; 3D</span>
        {item.isDemoData && <span className="pill pill-demo">Unverified Demo Data</span>}
      </div>

      <ModelViewerStage item={item} arMode={false} height={270} />

      <button
        type="button"
        className="btn-copper"
        onClick={() => onOpenAr(customisation)}
      >
        View in Spatial AR on Your Table
      </button>

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <h2 className="display-heading" style={{ fontSize: "1.5rem" }}>
            {item.name}
          </h2>
          <span className="price-tag">₹{unitPriceInr}</span>
        </div>

        <p className="body-muted">{item.description}</p>

        <div className="chip-grid">
          {item.tastingNotes.map((note) => (
            <span key={note} className="pill pill-cloud">
              {note}
            </span>
          ))}
          {item.caloriesKcal && (
            <span className="pill pill-cloud">~{item.caloriesKcal} kcal (demo)</span>
          )}
        </div>

        <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--ink-muted)" }}>
          {item.dataSourceNote}
        </p>
      </div>

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h3 className="section-heading">Customise Your Order</h3>

        {opts.sizes && opts.sizes.length > 0 && (
          <div>
            <span className="field-label">Size</span>
            <div className="chip-grid">
              {opts.sizes.map((choice) => (
                <button
                  key={choice.label}
                  type="button"
                  className={`chip ${customisation.size === choice.label ? "active" : ""}`}
                  onClick={() =>
                    setCustomisation((c) => ({ ...c, size: choice.label }))
                  }
                >
                  {choice.label}
                  {choice.priceDeltaInr > 0 ? ` (+₹${choice.priceDeltaInr})` : ""}
                </button>
              ))}
            </div>
          </div>
        )}

        {opts.milkOptions && opts.milkOptions.length > 0 && (
          <div>
            <span className="field-label">Milk</span>
            <div className="chip-grid">
              {opts.milkOptions.map((choice) => (
                <button
                  key={choice.label}
                  type="button"
                  className={`chip ${customisation.milk === choice.label ? "active" : ""}`}
                  onClick={() =>
                    setCustomisation((c) => ({ ...c, milk: choice.label }))
                  }
                >
                  {choice.label}
                  {choice.priceDeltaInr > 0 ? ` (+₹${choice.priceDeltaInr})` : ""}
                </button>
              ))}
            </div>
          </div>
        )}

        {opts.sweetnessOptions && opts.sweetnessOptions.length > 0 && (
          <div>
            <span className="field-label">Sweetness</span>
            <div className="chip-grid">
              {opts.sweetnessOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`chip ${customisation.sweetness === option ? "active" : ""}`}
                  onClick={() =>
                    setCustomisation((c) => ({ ...c, sweetness: option }))
                  }
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}

        {opts.allowIceLevel && opts.iceLevels && opts.iceLevels.length > 0 && (
          <div>
            <span className="field-label">Ice Level</span>
            <div className="chip-grid">
              {opts.iceLevels.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`chip ${customisation.iceLevel === option ? "active" : ""}`}
                  onClick={() =>
                    setCustomisation((c) => ({ ...c, iceLevel: option }))
                  }
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}

        {opts.servingStyles && opts.servingStyles.length > 0 && (
          <div>
            <span className="field-label">Serving Style</span>
            <div className="chip-grid">
              {opts.servingStyles.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`chip ${customisation.servingStyle === option ? "active" : ""}`}
                  onClick={() =>
                    setCustomisation((c) => ({ ...c, servingStyle: option }))
                  }
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}

        {typeof opts.extraShotPriceInr === "number" &&
          opts.extraShotPriceInr > 0 && (
            <div>
              <span className="field-label">Espresso Boost</span>
              <button
                type="button"
                className={`chip ${customisation.extraShot ? "active" : ""}`}
                onClick={() =>
                  setCustomisation((c) => ({ ...c, extraShot: !c.extraShot }))
                }
              >
                + Extra Espresso Shot (+₹{opts.extraShotPriceInr})
              </button>
            </div>
          )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label className="field-label" htmlFor="guest-name">
              Name
            </label>
            <input
              id="guest-name"
              className="text-input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="table-label">
              Table
            </label>
            <input
              id="table-label"
              className="text-input"
              value={tableLabel}
              onChange={(e) => setTableLabel(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span className="field-label" style={{ marginBottom: 0 }}>
            Quantity
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              −
            </button>
            <strong>{quantity}</strong>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setQuantity((q) => Math.min(10, q + 1))}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {orderError && <div className="status-banner error">{orderError}</div>}

      <div className="status-banner info">
        Simulated demo order only — no real payment is processed and nothing is
        sent to an actual café POS.
      </div>

      <button
        type="button"
        className="btn-primary"
        disabled={isSubmittingOrder}
        onClick={() =>
          onConfirmOrder({
            customerName,
            tableLabel,
            quantity,
            customisation
          })
        }
      >
        {isSubmittingOrder
          ? "Saving Simulated Order..."
          : `Confirm Simulated Order · ₹${totalInr}`}
      </button>
    </div>
  );
}
