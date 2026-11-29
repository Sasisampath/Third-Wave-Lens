import type { ARProductInfo } from "../types.ts";

/**
 * Local AR demonstration fixtures used ONLY when rendering the standalone
 * AR demo without a live backend connection. Prices are intentionally omitted
 * here because authoritative pricing comes exclusively from Cloud SQL.
 */
export const AR_DEMO_PRODUCTS: ARProductInfo[] = [
  {
    id: "cappuccino",
    slug: "cappuccino",
    name: "Cappuccino",
    subtitle: "Velvety microfoam & double espresso in porcelain",
    servingLabel: "240 ml · Hot",
    temperatureLabel: "Hot",
    modelGlbUrl: "/assets/models/cappuccino.glb",
    modelUsdzUrl: "/assets/models/cappuccino.usdz",
    imageUrl: "/assets/images/cappuccino.svg",
    dimensionsCm: { width: 14.2, depth: 14.2, height: 8.8 }
  },
  {
    id: "iced-latte",
    slug: "iced-latte",
    name: "Iced Latte",
    subtitle: "Layered chilled milk, espresso swirl & crystal ice",
    servingLabel: "330 ml · Chilled",
    temperatureLabel: "Cold",
    modelGlbUrl: "/assets/models/iced-latte.glb",
    modelUsdzUrl: "/assets/models/iced-latte.usdz",
    imageUrl: "/assets/images/iced-latte.svg",
    dimensionsCm: { width: 8.8, depth: 8.8, height: 14.8 }
  },
  {
    id: "butter-croissant",
    slug: "butter-croissant",
    name: "Butter Croissant",
    subtitle: "Flaky laminated pastry on stoneware plate",
    servingLabel: "95 g · Bakery",
    temperatureLabel: "Room",
    modelGlbUrl: "/assets/models/butter-croissant.glb",
    modelUsdzUrl: "/assets/models/butter-croissant.usdz",
    imageUrl: "/assets/images/butter-croissant.svg",
    dimensionsCm: { width: 15.6, depth: 15.6, height: 6.2 }
  }
];
