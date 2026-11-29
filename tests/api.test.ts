import assert from "node:assert/strict";
import test from "node:test";
import type { QueryResult, QueryResultRow } from "pg";
import request from "supertest";
import { createApp } from "../server/app.js";
import { loadConfig } from "../server/config/env.js";
import {
  CafeRepository,
  type DatabaseGateway,
  type QueryExecutor
} from "../server/db/repository.js";
import {
  GeminiBaristaService,
  type GeminiClientAdapter
} from "../server/services/geminiBarista.js";

function createInMemoryDbStub(): DatabaseGateway {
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
      description: "Demo Cappuccino",
      tasting_notes: ["Roasted hazelnut", "Dark chocolate"],
      allergens: ["Dairy"],
      calories_kcal: 140,
      serving_size_label: "240 ml (Regular)",
      image_path: "/assets/images/cappuccino.svg",
      model_glb_path: "/assets/models/cappuccino.glb",
      model_usdz_path: "/assets/models/cappuccino.usdz",
      dimensions_cm: { width: 9.5, depth: 9.5, height: 9.2 },
      customisation_options: {
        sizes: [
          { label: "Regular (240 ml)", priceDeltaInr: 0 },
          { label: "Large (320 ml)", priceDeltaInr: 40 }
        ],
        milkOptions: [{ label: "Whole Milk", priceDeltaInr: 0 }],
        sweetnessOptions: ["Unsweetened"],
        extraShotPriceInr: 45,
        allowIceLevel: false
      },
      is_available: true,
      is_demo_data: true,
      data_source_note: "Unverified demo data"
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
      short_tagline: "Chilled espresso poured over cold milk and ice",
      description: "Demo Iced Latte",
      tasting_notes: ["Toasted almond"],
      allergens: ["Dairy"],
      calories_kcal: 160,
      serving_size_label: "330 ml (Tall)",
      image_path: "/assets/images/iced-latte.svg",
      model_glb_path: "/assets/models/iced-latte.glb",
      model_usdz_path: "/assets/models/iced-latte.usdz",
      dimensions_cm: { width: 8.8, depth: 8.8, height: 14.5 },
      customisation_options: {
        sizes: [{ label: "Tall (330 ml)", priceDeltaInr: 0 }],
        milkOptions: [{ label: "Chilled Whole Milk", priceDeltaInr: 0 }],
        sweetnessOptions: ["Unsweetened", "Less Sweet"],
        iceLevels: ["Regular Ice"],
        extraShotPriceInr: 45,
        allowIceLevel: true
      },
      is_available: true,
      is_demo_data: true,
      data_source_note: "Unverified demo data"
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
        rows: [{ id: `pref-${seq++}` } as unknown as T],
        rowCount: 1
      } as QueryResult<T>;
    }

    if (normalized.startsWith("INSERT INTO recommendations")) {
      return { rows: [], rowCount: 1 } as QueryResult<T>;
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
        created_at: new Date().toISOString()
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

    throw new Error(`Unhandled query in test stub: ${normalized}`);
  };

  return {
    query,
    async withTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      return fn({ query });
    },
    getMode() {
      return "postgres-url";
    }
  };
}

function buildTestApp() {
  const config = loadConfig({ PORT: "8080", NODE_ENV: "test" });
  const db = createInMemoryDbStub();
  const repo = new CafeRepository(db);
  const mockAdapter: GeminiClientAdapter = {
    async generateRecommendationsJson() {
      return JSON.stringify({
        summary: "Cold and balanced pick under ₹300.",
        recommendations: [
          {
            menuItemId: "22222222-2222-4222-8222-222222222222",
            rank: 1,
            reason: "Chilled Iced Latte is crisp, less sweet, and ₹260.",
            matchScore: 96,
            suggestedCustomisation: {
              sweetness: "Less Sweet",
              iceLevel: "Regular Ice"
            }
          }
        ]
      });
    }
  };
  const barista = new GeminiBaristaService(config, mockAdapter);
  return createApp({ config, db, repo, barista });
}

test("API lifecycle: health, menu, recommendations, simulated order create & lookup", async () => {
  const app = buildTestApp();

  const healthRes = await request(app).get("/api/health").expect(200);
  assert.equal(healthRes.body.status, "ok");
  assert.equal(healthRes.body.database.connected, true);

  const menuRes = await request(app).get("/api/menu").expect(200);
  assert.equal(menuRes.body.count, 2);
  assert.equal(menuRes.body.items[0].slug, "cappuccino");

  const singleRes = await request(app).get("/api/menu/cappuccino").expect(200);
  assert.equal(singleRes.body.item.priceInr, 240);

  await request(app).get("/api/menu/non-existent-item").expect(404);

  const recRes = await request(app)
    .post("/api/recommendations")
    .send({
      temperature: "cold",
      sweetness: "low",
      maxBudgetInr: 300,
      freeTextPrompt: "I want something cold, less sweet and under ₹300."
    })
    .expect(200);

  assert.equal(recRes.body.source, "gemini");
  assert.equal(recRes.body.recommendations[0].menuItem.slug, "iced-latte");

  const orderRes = await request(app)
    .post("/api/orders")
    .send({
      customerName: "Aarav",
      tableLabel: "Table 2",
      items: [
        {
          menuItemId: "11111111-1111-4111-8111-111111111111",
          quantity: 2,
          customisation: {
            size: "Large (320 ml)",
            extraShot: true
          }
        }
      ]
    })
    .expect(201);

  const createdOrder = orderRes.body.order;
  assert.ok(createdOrder.orderReference.startsWith("TWL-"));
  assert.equal(createdOrder.isSimulated, true);
  // 240 + 40 (Large) + 45 (extraShot) = 325 * 2 = 650
  assert.equal(createdOrder.totalInr, 650);

  const lookupRes = await request(app)
    .get(`/api/orders/${createdOrder.orderReference}`)
    .expect(200);
  assert.equal(lookupRes.body.order.totalInr, 650);

  await request(app)
    .post("/api/orders")
    .send({
      customerName: "Bad",
      items: [{ menuItemId: "not-a-uuid", quantity: 1 }]
    })
    .expect(400);

  await request(app).get("/assets/images/cappuccino.svg").expect(200);
});
