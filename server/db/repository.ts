import type { QueryResult, QueryResultRow } from "pg";
import type {
  CreateOrderInput,
  MenuItem,
  OrderItemRecord,
  OrderRecord,
  PreferenceInput,
  RecommendationItem
} from "../../shared/types.js";
import { calculateUnitPriceInr, generateOrderReference } from "../services/pricing.js";

export interface QueryExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

export interface DatabaseGateway extends QueryExecutor {
  withTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T>;
  getMode(): "cloud-sql-connector" | "postgres-url" | "unconfigured";
}

interface MenuItemRow extends QueryResultRow {
  id: string;
  slug: string;
  name: string;
  category: MenuItem["category"];
  temperature: MenuItem["temperature"];
  intensity: MenuItem["intensity"];
  sweetness_level: MenuItem["sweetnessLevel"];
  price_inr: number;
  currency: string;
  short_tagline: string;
  description: string;
  tasting_notes: string[];
  allergens: string[];
  calories_kcal: number | null;
  serving_size_label: string;
  image_path: string;
  model_glb_path: string;
  model_usdz_path: string;
  dimensions_cm: MenuItem["dimensionsCm"];
  customisation_options: MenuItem["customisationOptions"];
  is_available: boolean;
  is_demo_data: boolean;
  data_source_note: string;
}

function mapMenuItemRow(row: MenuItemRow): MenuItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    temperature: row.temperature,
    intensity: row.intensity,
    sweetnessLevel: row.sweetness_level,
    priceInr: row.price_inr,
    currency: row.currency,
    shortTagline: row.short_tagline,
    description: row.description,
    tastingNotes: row.tasting_notes ?? [],
    allergens: row.allergens ?? [],
    caloriesKcal: row.calories_kcal,
    servingSizeLabel: row.serving_size_label,
    imagePath: row.image_path,
    modelGlbPath: row.model_glb_path,
    modelUsdzPath: row.model_usdz_path,
    dimensionsCm: row.dimensions_cm ?? { width: 9, depth: 9, height: 10 },
    customisationOptions: row.customisation_options ?? {},
    isAvailable: row.is_available,
    isDemoData: row.is_demo_data,
    dataSourceNote: row.data_source_note
  };
}

export interface MenuFilter {
  category?: string;
  temperature?: string;
  maxPriceInr?: number;
  onlyAvailable?: boolean;
}

export class CafeRepository {
  constructor(private readonly db: DatabaseGateway) {}

  async checkHealth(): Promise<{ latencyMs: number }> {
    const start = Date.now();
    await this.db.query("SELECT 1 AS ok");
    return { latencyMs: Date.now() - start };
  }

  async listMenuItems(filter: MenuFilter = {}): Promise<MenuItem[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter.onlyAvailable !== false) {
      conditions.push("is_available = true");
    }
    if (filter.category) {
      params.push(filter.category);
      conditions.push(`category = $${params.length}`);
    }
    if (filter.temperature) {
      params.push(filter.temperature);
      conditions.push(`temperature = $${params.length}`);
    }
    if (typeof filter.maxPriceInr === "number") {
      params.push(filter.maxPriceInr);
      conditions.push(`price_inr <= $${params.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await this.db.query<MenuItemRow>(
      `SELECT id, slug, name, category, temperature, intensity, sweetness_level,
              price_inr, currency, short_tagline, description, tasting_notes,
              allergens, calories_kcal, serving_size_label, image_path,
              model_glb_path, model_usdz_path, dimensions_cm,
              customisation_options, is_available, is_demo_data, data_source_note
       FROM menu_items
       ${whereClause}
       ORDER BY price_inr ASC, name ASC`,
      params
    );

    return result.rows.map(mapMenuItemRow);
  }

  async getMenuItemByIdOrSlug(idOrSlug: string): Promise<MenuItem | null> {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        idOrSlug
      );

    const queryText = isUuid
      ? `SELECT id, slug, name, category, temperature, intensity, sweetness_level,
                price_inr, currency, short_tagline, description, tasting_notes,
                allergens, calories_kcal, serving_size_label, image_path,
                model_glb_path, model_usdz_path, dimensions_cm,
                customisation_options, is_available, is_demo_data, data_source_note
         FROM menu_items
         WHERE id = $1
         LIMIT 1`
      : `SELECT id, slug, name, category, temperature, intensity, sweetness_level,
                price_inr, currency, short_tagline, description, tasting_notes,
                allergens, calories_kcal, serving_size_label, image_path,
                model_glb_path, model_usdz_path, dimensions_cm,
                customisation_options, is_available, is_demo_data, data_source_note
         FROM menu_items
         WHERE slug = $1
         LIMIT 1`;

    const result = await this.db.query<MenuItemRow>(queryText, [idOrSlug]);
    return result.rows[0] ? mapMenuItemRow(result.rows[0]) : null;
  }

  async savePreferences(input: PreferenceInput): Promise<string> {
    const result = await this.db.query<{ id: string }>(
      `INSERT INTO customer_preferences (
        temperature_pref,
        strength_pref,
        sweetness_pref,
        max_budget_inr,
        mood,
        free_text_prompt
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id`,
      [
        input.temperature,
        input.strength,
        input.sweetness,
        input.maxBudgetInr,
        input.mood || null,
        input.freeTextPrompt || null
      ]
    );
    return result.rows[0].id;
  }

  async saveRecommendations(
    preferenceId: string,
    items: RecommendationItem[],
    modelUsed: string,
    source: "gemini" | "fallback"
  ): Promise<void> {
    await this.db.withTransaction(async (tx) => {
      for (const rec of items) {
        await tx.query(
          `INSERT INTO recommendations (
            preference_id,
            menu_item_id,
            rank,
            reason,
            match_score,
            suggested_customisation,
            model_used,
            generation_source
          )
          VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)`,
          [
            preferenceId,
            rec.menuItem.id,
            rec.rank,
            rec.reason,
            rec.matchScore,
            JSON.stringify(rec.suggestedCustomisation ?? {}),
            modelUsed,
            source
          ]
        );
      }
    });
  }

  async createSimulatedOrder(input: CreateOrderInput): Promise<OrderRecord> {
    return this.db.withTransaction(async (tx) => {
      const ids = Array.from(new Set(input.items.map((item) => item.menuItemId)));
      const menuResult = await tx.query<MenuItemRow>(
        `SELECT id, slug, name, category, temperature, intensity, sweetness_level,
                price_inr, currency, short_tagline, description, tasting_notes,
                allergens, calories_kcal, serving_size_label, image_path,
                model_glb_path, model_usdz_path, dimensions_cm,
                customisation_options, is_available, is_demo_data, data_source_note
         FROM menu_items
         WHERE id = ANY($1::uuid[])`,
        [ids]
      );

      const menuById = new Map<string, MenuItem>();
      for (const row of menuResult.rows) {
        menuById.set(row.id, mapMenuItemRow(row));
      }

      const resolvedLines: Array<{
        menuItemId: string;
        itemNameSnapshot: string;
        quantity: number;
        unitPriceInr: number;
        lineTotalInr: number;
        customisation: OrderItemRecord["customisation"];
      }> = [];

      let totalInr = 0;

      for (const requested of input.items) {
        const menuItem = menuById.get(requested.menuItemId);
        if (!menuItem) {
          throw new OrderValidationError(
            `Menu item '${requested.menuItemId}' was not found.`
          );
        }
        if (!menuItem.isAvailable) {
          throw new OrderValidationError(
            `Menu item '${menuItem.name}' is currently unavailable.`
          );
        }
        const unitPriceInr = calculateUnitPriceInr(
          menuItem,
          requested.customisation
        );
        const lineTotalInr = unitPriceInr * requested.quantity;
        totalInr += lineTotalInr;

        resolvedLines.push({
          menuItemId: menuItem.id,
          itemNameSnapshot: menuItem.name,
          quantity: requested.quantity,
          unitPriceInr,
          lineTotalInr,
          customisation: requested.customisation ?? {}
        });
      }

      const orderReference = generateOrderReference();
      const orderInsert = await tx.query<{
        id: string;
        order_reference: string;
        customer_name: string;
        table_label: string | null;
        status: OrderRecord["status"];
        total_inr: number;
        currency: string;
        is_simulated: boolean;
        notes: string | null;
        created_at: Date | string;
      }>(
        `INSERT INTO orders (
          order_reference,
          customer_name,
          table_label,
          status,
          total_inr,
          currency,
          is_simulated,
          notes
        )
        VALUES ($1, $2, $3, 'SIMULATED_CONFIRMED', $4, 'INR', true, $5)
        RETURNING id, order_reference, customer_name, table_label, status,
                  total_inr, currency, is_simulated, notes, created_at`,
        [
          orderReference,
          input.customerName.trim() || "Café Guest",
          input.tableLabel?.trim() || null,
          totalInr,
          input.notes?.trim() || null
        ]
      );

      const orderRow = orderInsert.rows[0];
      const savedItems: OrderItemRecord[] = [];

      for (const line of resolvedLines) {
        const itemInsert = await tx.query<{ id: string }>(
          `INSERT INTO order_items (
            order_id,
            menu_item_id,
            item_name_snapshot,
            quantity,
            unit_price_inr,
            customisation,
            line_total_inr
          )
          VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
          RETURNING id`,
          [
            orderRow.id,
            line.menuItemId,
            line.itemNameSnapshot,
            line.quantity,
            line.unitPriceInr,
            JSON.stringify(line.customisation),
            line.lineTotalInr
          ]
        );

        savedItems.push({
          id: itemInsert.rows[0].id,
          menuItemId: line.menuItemId,
          itemNameSnapshot: line.itemNameSnapshot,
          quantity: line.quantity,
          unitPriceInr: line.unitPriceInr,
          lineTotalInr: line.lineTotalInr,
          customisation: line.customisation
        });
      }

      return {
        id: orderRow.id,
        orderReference: orderRow.order_reference,
        customerName: orderRow.customer_name,
        tableLabel: orderRow.table_label,
        status: orderRow.status,
        totalInr: orderRow.total_inr,
        currency: orderRow.currency,
        isSimulated: orderRow.is_simulated,
        notes: orderRow.notes,
        createdAt: new Date(orderRow.created_at).toISOString(),
        items: savedItems
      };
    });
  }

  async getOrderByIdOrReference(idOrRef: string): Promise<OrderRecord | null> {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        idOrRef
      );

    const orderResult = await this.db.query<{
      id: string;
      order_reference: string;
      customer_name: string;
      table_label: string | null;
      status: OrderRecord["status"];
      total_inr: number;
      currency: string;
      is_simulated: boolean;
      notes: string | null;
      created_at: Date | string;
    }>(
      isUuid
        ? `SELECT id, order_reference, customer_name, table_label, status,
                  total_inr, currency, is_simulated, notes, created_at
           FROM orders
           WHERE id = $1
           LIMIT 1`
        : `SELECT id, order_reference, customer_name, table_label, status,
                  total_inr, currency, is_simulated, notes, created_at
           FROM orders
           WHERE order_reference = $1
           LIMIT 1`,
      [idOrRef]
    );

    const orderRow = orderResult.rows[0];
    if (!orderRow) {
      return null;
    }

    const itemsResult = await this.db.query<{
      id: string;
      menu_item_id: string;
      item_name_snapshot: string;
      quantity: number;
      unit_price_inr: number;
      line_total_inr: number;
      customisation: OrderItemRecord["customisation"];
    }>(
      `SELECT id, menu_item_id, item_name_snapshot, quantity,
              unit_price_inr, line_total_inr, customisation
       FROM order_items
       WHERE order_id = $1
       ORDER BY id ASC`,
      [orderRow.id]
    );

    return {
      id: orderRow.id,
      orderReference: orderRow.order_reference,
      customerName: orderRow.customer_name,
      tableLabel: orderRow.table_label,
      status: orderRow.status,
      totalInr: orderRow.total_inr,
      currency: orderRow.currency,
      isSimulated: orderRow.is_simulated,
      notes: orderRow.notes,
      createdAt: new Date(orderRow.created_at).toISOString(),
      items: itemsResult.rows.map((item) => ({
        id: item.id,
        menuItemId: item.menu_item_id,
        itemNameSnapshot: item.item_name_snapshot,
        quantity: item.quantity,
        unitPriceInr: item.unit_price_inr,
        lineTotalInr: item.line_total_inr,
        customisation: item.customisation ?? {}
      }))
    };
  }
}

export class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderValidationError";
  }
}
