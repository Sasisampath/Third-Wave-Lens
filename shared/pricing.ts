import type { DrinkCustomisation, MenuItem } from "./types.ts";

export function calculateUnitPriceInr(
  item: MenuItem,
  customisation: DrinkCustomisation = {}
): number {
  let price = item.priceInr;
  const opts = item.customisationOptions;

  if (customisation.size && opts.sizes?.length) {
    const matchedSize = opts.sizes.find(
      (choice) => choice.label === customisation.size
    );
    if (matchedSize) {
      price += matchedSize.priceDeltaInr;
    }
  }

  if (customisation.milk && opts.milkOptions?.length) {
    const matchedMilk = opts.milkOptions.find(
      (choice) => choice.label === customisation.milk
    );
    if (matchedMilk) {
      price += matchedMilk.priceDeltaInr;
    }
  }

  if (customisation.sweetness && customisation.sweetness.includes("+₹30")) {
    price += 30;
  }

  if (customisation.extraShot && typeof opts.extraShotPriceInr === "number") {
    price += opts.extraShotPriceInr;
  }

  return Math.max(0, price);
}
