# Third Wave Lens

**Discover with AI. Experience with AR.**

> Independent hackathon concept inspired by Third Wave Coffee for **Google Cloud Builder Pop-Up Chennai 2026** (Problem Statement: *The Café Companion* · Category: *Discovery + Smarter Ordering*).
> **Powered by Google Cloud**

---

## Overview

Third Wave Lens transforms a café menu into a mobile-first spatial companion without requiring customers to install a native mobile app:

1. **Welcome** (`Screen 01`) — Warm café editorial entry with live Cloud SQL health status.
2. **AI Barista** (`Screen 02`) — Capture mood, temperature, strength, sweetness, budget, and natural-language cravings (e.g., *"I want something cold, less sweet and under ₹300."*).
3. **Personalised Recommendations** (`Screen 03`) — Gemini (`@google/genai` with `gemini-4-hydrogen`) selects and ranks only verified menu items stored in Cloud SQL PostgreSQL.
4. **Product Details & Customisation** (`Screen 04`) — Tasting notes, server-verified customisation pricing (size, milk, sweetness, ice level, extra espresso shot), and 3D stage.
5. **AR Table Experience** (`Screen 05`) — Google `<model-viewer>` integration supporting `.glb` (Android WebXR / Scene Viewer) and `.usdz` (iOS Quick Look) at 1:1 café-table scale.
6. **Simulated Order Confirmation** (`Screen 06`) — Persists a simulated order (`TWL-YYYYMMDD-XXXX`) to PostgreSQL (`orders` + `order_items`) with no real payment or café dispatch.

> **Demonstration Data Notice:** The seeded menu (`Cappuccino`, `Iced Latte`, `Butter Croissant`) uses unverified demonstration prices, calories, and descriptions until an official café menu is verified.

---

## Tech Stack

- **Frontend:** React 19, Vite, TypeScript, Google Model Viewer (`@google/model-viewer`)
- **Backend:** Node.js 22, Express 5, TypeScript, Zod validation
- **AI:** Official Google Gen AI SDK (`@google/genai`) targeting `gemini-4-hydrogen`
- **Database:** PostgreSQL via `@google-cloud/cloud-sql-connector` (Cloud SQL) or `DATABASE_URL` (local/Auth Proxy)
- **Deployment:** Google Cloud Run (multi-stage `Dockerfile`, listens on `0.0.0.0:$PORT`)

---

## Repository Structure

```text
Third-Wave-Lens/
├── db/migrations/          # Idempotent PostgreSQL schema & demo menu seed
├── public/assets/
│   ├── branding/           # Brand emblems & lockups
│   ├── images/             # Product visuals (SVG placeholders + photo contract)
│   └── models/             # 3D/AR asset handoff directory (.glb / .usdz)
├── server/                 # Express API, Cloud SQL pool, Gemini Barista service
├── shared/                 # Shared TypeScript types & pricing calculator
├── src/                    # Mobile-first React UI (Screens 01–06)
├── tests/                  # Automated unit & API integration tests
├── .agents/skills/         # Installed Google Agent Skills
├── .env.example            # Environment variable template (no secrets)
└── Dockerfile              # Production Cloud Run container build
```

---

## Local Development

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment:**

   ```bash
   cp .env.example .env
   ```

   Update `DATABASE_URL` (pointing to local PostgreSQL or Cloud SQL Auth Proxy) and Gemini configuration (`GOOGLE_CLOUD_PROJECT`, `GOOGLE_GENAI_USE_ENTERPRISE=true` with ADC, or `GOOGLE_API_KEY` for Express Mode).

3. **Run database migrations:**

   ```bash
   npm run migrate
   ```

4. **Start frontend + backend dev servers:**

   ```bash
   npm run dev
   ```

   - Frontend: `http://localhost:5173` (proxies `/api` to `:8080`)
   - API: `http://localhost:8080/api/health`

5. **Run tests and production build check:**

   ```bash
   npm run typecheck
   npm test
   npm run build
   npm run test:ar
   ```

---

## Spatial AR Experience (`feature/spatial-ar`)

The spatial AR module lives in `src/features/ar/` and uses `@8thwall/engine-binary@1.0.0` + `three@0.183.2` for elevated tabletop SLAM tracking, plus three PBR 3D assets (`cappuccino`, `iced-latte`, `butter-croissant`) in `.glb` and `.usdz` formats under `public/assets/models/`.

- **Standalone AR Demo:** Open `/ar-demo` or `/?arDemo=1`
- **Integration & Physical-Device Guide:** See [AR-INTEGRATION.md](AR-INTEGRATION.md)
- **Third-Party Licenses:** Retained in `public/licenses/` (`8thwall-engine-LICENSE.txt`, `three-LICENSE.txt`, `NOTICE.txt`)

---

## Backend API Endpoints

- `GET /api/health` — Reports server uptime, PostgreSQL/Cloud SQL connectivity, and Gemini auth mode.
- `GET /api/menu` — Lists available menu items from PostgreSQL (supports `category`, `temperature`, `maxPrice`).
- `GET /api/menu/:id` — Retrieves a single menu item by UUID or slug.
- `POST /api/recommendations` — Validates customer preferences, persists `customer_preferences`, generates structured recommendations via `@google/genai`, verifies returned IDs against PostgreSQL `menu_items`, persists `recommendations`, and degrades gracefully on Gemini errors.
- `POST /api/orders` — Validates items, calculates authoritative prices server-side from PostgreSQL `menu_items`, and persists simulated `orders` + `order_items` inside a transaction.
- `GET /api/orders/:id` — Retrieves a simulated order by UUID or `orderReference`.

---

## Parallel Development & Asset Handoff

Use dedicated feature branches when working in parallel:

- `main` — Core full-stack application, migrations, Cloud SQL, Gemini API, and Cloud Run setup.
- `feat/3d-ar-assets` — 3D modeling, `.glb` / `.usdz` optimization, and visual design polish in `public/assets/`.

See [public/assets/models/README.md](public/assets/models/README.md) for exact filenames, real-world table dimensions, and drop-in AR activation behavior.

---

## Google Cloud Cost Control & Post-Event Cleanup

- **Project ID:** `third-wave-lens` (reused; do not create duplicate projects)
- **Recommended Hackathon Topology:**
  - **Cloud Run** in `asia-south1` (scale-to-zero `min-instances=0`, `0.00 / GiB` intra-region transfer to Cloud SQL in the same region).
  - **Cloud SQL for PostgreSQL** (`POSTGRES_18`, Enterprise edition, shared-core `db-f1-micro`, single-zone, 10 GB SSD, no HA standby) connected via `@google-cloud/cloud-sql-connector` with a least-privilege service account (`roles/cloudsql.client`, `roles/aiplatform.user`).
  - **Secret Manager** for DB passwords or API keys (never commit `.env` or JSON keys).
- **Post-Event Cleanup:** After the Chennai 2026 showcase, delete the Cloud Run service, Cloud SQL instance, Secret Manager secrets, and Artifact Registry images so no ongoing charges accrue. Always validate exact `gcloud` delete flags with `gcloud help <leaf_command>` before executing cleanup.
