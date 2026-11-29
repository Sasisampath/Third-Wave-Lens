# ARCHITECTURE.md — System & Cloud Architecture

## High-Level Topology

```text
Mobile Browser (React + Vite + <model-viewer>)
        │  HTTPS
        ▼
Google Cloud Run (Express 5 + Node.js 22, 0.0.0.0:$PORT)
   ├── Static Client (dist/client) & Spatial Assets (/assets/*.glb, *.usdz, *.svg)
   ├── @google/genai (gemini-4-hydrogen, JSON Schema structured output)
   └── @google-cloud/cloud-sql-connector (mTLS IAM/Password)
        │
        ▼
Google Cloud SQL for PostgreSQL 18 (asia-south1, db-f1-micro recommended)
```

## Database Architecture (`db/migrations/`)

Five normalized relational tables with UUID primary keys (`pgcrypto`) and foreign-key integrity:

1. `menu_items`: Authoritative catalog (`Cappuccino`, `Iced Latte`, `Butter Croissant`), pricing in INR, customisation schema (`JSONB`), 3D asset paths (`.glb`, `.usdz`), physical dimensions (`dimensions_cm`), and `is_demo_data` flag.
2. `customer_preferences`: Records each AI Barista request (`temperature_pref`, `strength_pref`, `sweetness_pref`, `max_budget_inr`, `mood`, `free_text_prompt`).
3. `recommendations`: Persists ranked recommendations (`preference_id` → `menu_item_id`), `reason`, `match_score`, `suggested_customisation`, `model_used`, and `generation_source` (`gemini` or `fallback`).
4. `orders`: Simulated orders (`order_reference`, `customer_name`, `table_label`, `status`, `total_inr`, `is_simulated = true`).
5. `order_items`: Line items (`order_id` → `menu_item_id`), authoritative unit/line prices, quantity, and selected `customisation` JSONB.

## Gemini Grounding & Failure Handling (`server/services/geminiBarista.ts`)

1. Backend fetches only `is_available = true` rows from PostgreSQL `menu_items`.
2. Sends customer preferences + database catalog to `gemini-4-hydrogen` via `@google/genai` with `responseMimeType: "application/json"` and an explicit `responseSchema`.
3. Parses output with Zod and filters every `menuItemId` against the database result map—unknown IDs are rejected so Gemini can never invent items, prices, or availability.
4. If Gemini credentials are absent, rate-limited, or fail validation, the backend falls back cleanly to `buildFallbackRecommendations` using the exact same database rows and returns `source: "fallback"` with a transparent `fallbackNotice`.

## Security, Least Privilege & Cost Controls

- **Runtime Identity:** Attach a dedicated Cloud Run service account (never use long-lived JSON key files) with only `roles/cloudsql.client`, `roles/aiplatform.user`, and `roles/secretmanager.secretAccessor` (if secrets are stored in Secret Manager).
- **Credentials:** Kept strictly server-side; `.env` and `*service-account*.json` are gitignored.
- **SQL Injection Protection:** 100% parameterized queries (`$1, $2...`) and Zod input validation at every route boundary.
- **Connection Pooling:** `DB_POOL_MAX=5` per Cloud Run container instance to prevent connection/port exhaustion (`cloud-run-basics/references/networking.md`).
- **Low-Cost Hackathon Sizing:**
  - Cloud SQL: Enterprise Edition, `POSTGRES_18`, `db-f1-micro` (shared-core, single-zone, 10 GB storage), co-located in the same region as Cloud Run (`asia-south1`) for `$0.00 / GiB` intra-region transfer.
  - Cloud Run: `min-instances=0` (scales to zero when idle).
