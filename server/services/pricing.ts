export { calculateUnitPriceInr } from "../../shared/pricing.js";

export function generateOrderReference(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TWL-${year}${month}${day}-${suffix}`;
}
