import { useState } from "react";
import type { OrderRecord } from "../../shared/types.ts";
import { api } from "../api/client.ts";

interface OrderConfirmationScreenProps {
  order: OrderRecord;
  onOrderRefreshed: (order: OrderRecord) => void;
  onStartNewOrder: () => void;
}

export function OrderConfirmationScreen({
  order,
  onOrderRefreshed,
  onStartNewOrder
}: OrderConfirmationScreenProps) {
  const [verifying, setVerifying] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const handleVerifyFromDb = async () => {
    setVerifying(true);
    setVerifyMsg(null);
    try {
      const result = await api.getOrder(order.orderReference);
      onOrderRefreshed(result.order);
      setVerifyMsg(
        `Verified from PostgreSQL: ${result.order.orderReference} (${result.order.status})`
      );
    } catch (err) {
      setVerifyMsg(
        err instanceof Error ? err.message : "Failed to verify order."
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="screen-content">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="pill pill-sage">Screen 06 · Simulated Order</span>
        <span className="pill pill-demo">{order.status}</span>
      </div>

      <div className="hero-card">
        <span
          style={{
            fontSize: "0.75rem",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#E4C4A2",
            fontWeight: 700
          }}
        >
          Order Reference
        </span>
        <h2 className="display-heading" style={{ color: "#FBF7F2", fontSize: "1.9rem" }}>
          {order.orderReference}
        </h2>
        <p className="body-muted">
          Saved for <strong>{order.customerName}</strong>
          {order.tableLabel ? ` · ${order.tableLabel}` : ""}.
        </p>
      </div>

      <div className="status-banner info">
        <strong>Simulation Notice:</strong> This order is persisted to Cloud SQL
        for demonstration purposes only. No payment was processed and no order was
        transmitted to Third Wave Coffee.
      </div>

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 className="section-heading">Order Summary</h3>
        {order.items.map((line) => (
          <div
            key={line.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 10,
              paddingBottom: 10,
              borderBottom: "1px solid var(--border-warm)"
            }}
          >
            <div>
              <strong>
                {line.quantity} × {line.itemNameSnapshot}
              </strong>
              <div style={{ fontSize: "0.8rem", color: "var(--ink-secondary)", marginTop: 4 }}>
                {[
                  line.customisation.size,
                  line.customisation.milk,
                  line.customisation.sweetness,
                  line.customisation.iceLevel,
                  line.customisation.servingStyle,
                  line.customisation.extraShot ? "Extra Espresso Shot" : null
                ]
                  .filter(Boolean)
                  .join(" · ") || "Standard preparation"}
              </div>
            </div>
            <strong>₹{line.lineTotalInr}</strong>
          </div>
        ))}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="field-label" style={{ marginBottom: 0 }}>
            Simulated Total
          </span>
          <span className="price-tag">₹{order.totalInr}</span>
        </div>
      </div>

      {verifyMsg && <div className="status-banner success">{verifyMsg}</div>}

      <button
        type="button"
        className="btn-secondary"
        disabled={verifying}
        onClick={handleVerifyFromDb}
      >
        {verifying ? "Checking Database..." : "Verify Saved Order via GET /api/orders/:id"}
      </button>

      <button type="button" className="btn-primary" onClick={onStartNewOrder}>
        Discover Another Coffee
      </button>
    </div>
  );
}
