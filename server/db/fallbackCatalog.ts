import type { QueryResult, QueryResultRow } from "pg";
import type { DatabaseGateway, QueryExecutor } from "./repository.js";

/**
 * In-memory demonstration DatabaseGateway used ONLY when neither
 * CLOUD_SQL_CONNECTION_NAME nor DATABASE_URL is configured (e.g. initial
 * Cloud Run smoke deployment before Cloud SQL is attached).
 * Never used when Cloud SQL or PostgreSQL is configured.
 */
export function createDemoFallbackDatabase(): DatabaseGateway {
  const nowIso = new Date().toISOString();
  const menuRows = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "cappuccino",
      name: "Cappuccino",
      category: "hot_coffee",
      temperature: "hot",
      intensity: "balanced",
      sweetness_level: "low",
      price_inr: 240,
      currency: "INR",
      short_tagline: "Velvety microfoam over rich double-shot espresso",
      description:
        "A classic Third Wave-inspired balanced espresso crafted with freshly pulled double ristretto shots, steamed whole milk, and a silky microfoam dome.",
      tasting_notes: ["Roasted hazelnut", "Dark chocolate", "Sweet caramel"],
      allergens: ["Dairy"],
      calories_kcal: 140,
      serving_size_label: "240 ml (Regular)",
      image_path: "/assets/images/cappuccino.svg",
      model_glb_path: "/assets/models/cappuccino.glb",
      model_usdz_path: "/assets/models/cappuccino.usdz",
      dimensions_cm: { width: 14.2, depth: 14.2, height: 8.8 },
      customisation_options: {
        sizes: [
          { label: "Regular (240 ml)", priceDeltaInr: 0 },
          { label: "Large (320 ml)", priceDeltaInr: 40 }
        ],
        milkOptions: [
          { label: "Whole Milk", priceDeltaInr: 0 },
          { label: "Oat Milk", priceDeltaInr: 50 },
          { label: "Almond Milk", priceDeltaInr: 50 }
        ],
        sweetnessOptions: ["Unsweetened", "Light Raw Sugar", "Classic Sweet"],
        extraShotPriceInr: 45,
        allowIceLevel: false
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      slug: "iced-latte",
      name: "Iced Latte",
      category: "iced_coffee",
      temperature: "cold",
      intensity: "mild",
      sweetness_level: "low",
      price_inr: 260,
      currency: "INR",
      short_tagline: "Chilled espresso poured over cold milk and crystal ice",
      description:
        "Smooth double-shot espresso layered over chilled milk and clear ice cubes. Clean, refreshing, and naturally low in sweetness.",
      tasting_notes: ["Toasted almond", "Milk chocolate", "Crisp finish"],
      allergens: ["Dairy"],
      calories_kcal: 160,
      serving_size_label: "330 ml (Tall)",
      image_path: "/assets/images/products/iced-latte.webp",
      model_glb_path: "/assets/models/generated/iced-latte.glb",
      model_usdz_path: "/assets/models/generated/iced-latte.usdz",
      dimensions_cm: { width: 8.0, depth: 8.0, height: 16.1 },
      customisation_options: {
        sizes: [
          { label: "Tall (330 ml)", priceDeltaInr: 0 },
          { label: "Grande (420 ml)", priceDeltaInr: 45 }
        ],
        milkOptions: [
          { label: "Chilled Whole Milk", priceDeltaInr: 0 },
          { label: "Oat Milk", priceDeltaInr: 50 },
          { label: "Almond Milk", priceDeltaInr: 50 }
        ],
        sweetnessOptions: ["Unsweetened", "Less Sweet", "Vanilla Drizzle (+₹30)"],
        iceLevels: ["Regular Ice", "Light Ice", "Extra Ice"],
        extraShotPriceInr: 45,
        allowIceLevel: true
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      slug: "butter-croissant",
      name: "Butter Croissant",
      category: "bakery",
      temperature: "room",
      intensity: "none",
      sweetness_level: "low",
      price_inr: 210,
      currency: "INR",
      short_tagline: "Flaky golden laminated pastry baked with cultured butter",
      description:
        "Hand-laminated Viennoiserie with honeycomb crumb, crisp golden layers, and rich cultured butter aroma.",
      tasting_notes: ["Cultured butter", "Toasted brioche", "Flaky crust"],
      allergens: ["Gluten", "Dairy"],
      calories_kcal: 310,
      serving_size_label: "1 Piece (95 g)",
      image_path: "/assets/images/butter-croissant.svg",
      model_glb_path: "/assets/models/butter-croissant.glb",
      model_usdz_path: "/assets/models/butter-croissant.usdz",
      dimensions_cm: { width: 15.0, depth: 8.5, height: 5.8 },
      customisation_options: {
        sizes: [{ label: "Single Pastry (95 g)", priceDeltaInr: 0 }],
        servingStyles: ["Warmed in Oven", "Room Temperature"],
        sweetnessOptions: ["As Baked (Classic)"],
        extraShotPriceInr: 0,
        allowIceLevel: false
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    },
    {
      id: "44444444-4444-4444-8444-444444444444",
      slug: "americano",
      name: "Americano",
      category: "hot_coffee",
      temperature: "hot",
      intensity: "strong",
      sweetness_level: "unsweetened",
      price_inr: 210,
      currency: "INR",
      short_tagline: "Crisp double espresso lengthened with hot filtered water",
      description:
        "Bold, aromatic espresso pulled fresh and softened with hot water for a clean, zero-milk cup.",
      tasting_notes: ["Dark cocoa", "Roasted walnut", "Clean finish"],
      allergens: [],
      calories_kcal: 15,
      serving_size_label: "250 ml (Regular)",
      image_path: "/assets/images/products/americano.webp",
      model_glb_path: "/assets/models/generated/americano.glb",
      model_usdz_path: "/assets/models/generated/americano.usdz",
      dimensions_cm: { width: 12.4, depth: 9.0, height: 8.9 },
      customisation_options: {
        sizes: [
          { label: "Regular (250 ml)", priceDeltaInr: 0 },
          { label: "Large (340 ml)", priceDeltaInr: 35 }
        ],
        sweetnessOptions: ["Unsweetened", "Light Raw Sugar"],
        extraShotPriceInr: 45,
        allowIceLevel: false
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    },
    {
      id: "55555555-5555-4555-8555-555555555555",
      slug: "hot-chocolate",
      name: "Hot Chocolate",
      category: "specialty",
      temperature: "hot",
      intensity: "none",
      sweetness_level: "medium",
      price_inr: 250,
      currency: "INR",
      short_tagline: "Velvety melted couverture chocolate with steamed milk",
      description:
        "Rich single-origin dark chocolate folded into silky microfoamed milk for a comforting café classic.",
      tasting_notes: ["Dark couverture", "Velvety cocoa", "Toasted marshmallow"],
      allergens: ["Dairy"],
      calories_kcal: 260,
      serving_size_label: "250 ml (Regular)",
      image_path: "/assets/images/products/hot-chocolate.webp",
      model_glb_path: "/assets/models/generated/hot-chocolate.glb",
      model_usdz_path: "/assets/models/generated/hot-chocolate.usdz",
      dimensions_cm: { width: 12.9, depth: 8.6, height: 10.9 },
      customisation_options: {
        sizes: [
          { label: "Regular (250 ml)", priceDeltaInr: 0 },
          { label: "Large (330 ml)", priceDeltaInr: 45 }
        ],
        milkOptions: [
          { label: "Whole Milk", priceDeltaInr: 0 },
          { label: "Oat Milk", priceDeltaInr: 50 }
        ],
        sweetnessOptions: ["Classic Cocoa", "Less Sweet"],
        extraShotPriceInr: 0,
        allowIceLevel: false
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    },
    {
      id: "66666666-6666-4666-8666-666666666666",
      slug: "lemon-iced-tea",
      name: "Lemon Iced Tea",
      category: "specialty",
      temperature: "cold",
      intensity: "mild",
      sweetness_level: "low",
      price_inr: 220,
      currency: "INR",
      short_tagline: "Brisk brewed black tea shaken with fresh lemon and ice",
      description:
        "Bright, citrus-forward iced tea brewed light and poured over clear ice for warm Chennai afternoons.",
      tasting_notes: ["Zesty lemon", "Crisp black tea", "Refreshing finish"],
      allergens: [],
      calories_kcal: 95,
      serving_size_label: "350 ml (Tall)",
      image_path: "/assets/images/products/lemon-iced-tea.webp",
      model_glb_path: "/assets/models/generated/lemon-iced-tea.glb",
      model_usdz_path: "/assets/models/generated/lemon-iced-tea.usdz",
      dimensions_cm: { width: 7.7, depth: 7.7, height: 16.0 },
      customisation_options: {
        sizes: [
          { label: "Tall (350 ml)", priceDeltaInr: 0 },
          { label: "Grande (450 ml)", priceDeltaInr: 40 }
        ],
        sweetnessOptions: ["Less Sweet", "Unsweetened", "Classic Citrus"],
        iceLevels: ["Regular Ice", "Light Ice", "Extra Ice"],
        extraShotPriceInr: 0,
        allowIceLevel: true
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    },
    {
      id: "77777777-7777-4777-8777-777777777777",
      slug: "iced-matcha-latte",
      name: "Iced Matcha Latte",
      category: "iced_coffee",
      temperature: "cold",
      intensity: "balanced",
      sweetness_level: "low",
      price_inr: 290,
      currency: "INR",
      short_tagline: "Ceremonial matcha whisked over chilled milk and ice",
      description:
        "Vibrant stone-ground green tea whisked smooth and layered over chilled milk with gentle sweetness.",
      tasting_notes: ["Umami green tea", "Creamy milk", "Clean finish"],
      allergens: ["Dairy"],
      calories_kcal: 175,
      serving_size_label: "330 ml (Tall)",
      image_path: "/assets/images/products/iced-matcha-latte.webp",
      model_glb_path: "/assets/models/generated/iced-matcha-latte.glb",
      model_usdz_path: "/assets/models/generated/iced-matcha-latte.usdz",
      dimensions_cm: { width: 7.6, depth: 7.6, height: 14.7 },
      customisation_options: {
        sizes: [
          { label: "Tall (330 ml)", priceDeltaInr: 0 },
          { label: "Grande (420 ml)", priceDeltaInr: 50 }
        ],
        milkOptions: [
          { label: "Chilled Whole Milk", priceDeltaInr: 0 },
          { label: "Oat Milk", priceDeltaInr: 50 }
        ],
        sweetnessOptions: ["Unsweetened", "Less Sweet", "Vanilla Drizzle (+₹30)"],
        iceLevels: ["Regular Ice", "Light Ice"],
        extraShotPriceInr: 0,
        allowIceLevel: true
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    },
    {
      id: "88888888-8888-4888-8888-888888888888",
      slug: "cheesecake",
      name: "Classic Cheesecake",
      category: "bakery",
      temperature: "room",
      intensity: "none",
      sweetness_level: "medium",
      price_inr: 275,
      currency: "INR",
      short_tagline: "Creamy baked cheesecake slice on buttery biscuit crust",
      description:
        "Smooth, velvety cream-cheese bake with a lightly toasted digestive base.",
      tasting_notes: ["Cultured cream", "Vanilla bean", "Toasted biscuit"],
      allergens: ["Dairy", "Gluten"],
      calories_kcal: 380,
      serving_size_label: "1 Slice (130 g)",
      image_path: "/assets/images/products/cheesecake.webp",
      model_glb_path: "/assets/models/generated/cheesecake.glb",
      model_usdz_path: "/assets/models/generated/cheesecake.usdz",
      dimensions_cm: { width: 18.0, depth: 18.0, height: 5.6 },
      customisation_options: {
        sizes: [{ label: "Single Slice (130 g)", priceDeltaInr: 0 }],
        servingStyles: ["Chilled Slice"],
        sweetnessOptions: ["Classic Baked"],
        extraShotPriceInr: 0,
        allowIceLevel: false
      },
      is_available: true,
      is_demo_data: true,
      data_source_note:
        "Unverified demonstration data (demo fallback mode until Cloud SQL is attached)"
    }
  ];

  const orders = new Map<string, Record<string, unknown>>();
  const orderItems = new Map<string, Array<Record<string, unknown>>>();
  let seq = 1;

  const query = async <T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> => {
    const normalized = text.replace(/\s+/g, " ").trim();

    if (normalized.startsWith("SELECT 1")) {
      return { rows: [{ ok: 1 } as unknown as T], rowCount: 1 } as QueryResult<T>;
    }

    if (normalized.includes("FROM menu_items") && normalized.includes("WHERE id = ANY")) {
      const ids = params[0] as string[];
      const rows = menuRows.filter((r) => ids.includes(r.id));
      return { rows: rows as unknown as T[], rowCount: rows.length } as QueryResult<T>;
    }

    if (normalized.includes("FROM menu_items") && normalized.includes("WHERE id = $1")) {
      const rows = menuRows.filter((r) => r.id === params[0]);
      return { rows: rows as unknown as T[], rowCount: rows.length } as QueryResult<T>;
    }

    if (normalized.includes("FROM menu_items") && normalized.includes("WHERE slug = $1")) {
      const rows = menuRows.filter((r) => r.slug === params[0]);
      return { rows: rows as unknown as T[], rowCount: rows.length } as QueryResult<T>;
    }

    if (normalized.includes("FROM menu_items")) {
      return { rows: menuRows as unknown as T[], rowCount: menuRows.length } as QueryResult<T>;
    }

    if (normalized.startsWith("INSERT INTO customer_preferences")) {
      return {
        rows: [{ id: `demo-pref-${seq++}` } as unknown as T],
        rowCount: 1
      } as QueryResult<T>;
    }

    if (normalized.startsWith("INSERT INTO recommendations")) {
      return { rows: [] as unknown as T[], rowCount: 1 } as QueryResult<T>;
    }

    if (normalized.startsWith("INSERT INTO orders")) {
      const orderId = `aaaaaaaa-aaaa-4aaa-8aaa-${String(seq++).padStart(12, "0")}`;
      const record = {
        id: orderId,
        order_reference: params[0],
        customer_name: params[1],
        table_label: params[2],
        status: "SIMULATED_CONFIRMED",
        total_inr: params[3],
        currency: "INR",
        is_simulated: true,
        notes: params[4],
        created_at: nowIso
      };
      orders.set(orderId, record);
      orders.set(String(params[0]), record);
      orderItems.set(orderId, []);
      return { rows: [record as unknown as T], rowCount: 1 } as QueryResult<T>;
    }

    if (normalized.startsWith("INSERT INTO order_items")) {
      const orderId = String(params[0]);
      const lineId = `bbbbbbbb-bbbb-4bbb-8bbb-${String(seq++).padStart(12, "0")}`;
      const line = {
        id: lineId,
        menu_item_id: params[1],
        item_name_snapshot: params[2],
        quantity: params[3],
        unit_price_inr: params[4],
        customisation: JSON.parse(String(params[5])),
        line_total_inr: params[6]
      };
      orderItems.get(orderId)?.push(line);
      return { rows: [{ id: lineId } as unknown as T], rowCount: 1 } as QueryResult<T>;
    }

    if (normalized.includes("FROM orders")) {
      const found = orders.get(String(params[0]));
      return {
        rows: found ? [found as unknown as T] : [],
        rowCount: found ? 1 : 0
      } as QueryResult<T>;
    }

    if (normalized.includes("FROM order_items")) {
      const found = orderItems.get(String(params[0])) ?? [];
      return { rows: found as unknown as T[], rowCount: found.length } as QueryResult<T>;
    }

    return { rows: [] as unknown as T[], rowCount: 0 } as QueryResult<T>;
  };

  return {
    query,
    async withTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      return fn({ query });
    },
    getMode() {
      return "unconfigured";
    }
  };
}
