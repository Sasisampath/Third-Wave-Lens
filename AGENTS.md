# AGENTS.md — Engineering & AI Agent Guidelines for Third Wave Lens

## Project Identity

- **App:** Third Wave Lens (*Discover with AI. Experience with AR.*)
- **Event:** Google Cloud Builder Pop-Up Chennai 2026
- **GCP Project ID:** `third-wave-lens` (always pass explicitly; never create another project)

## Mandatory Google Agent Skills

Installed in `.agents/skills/` via `npx skills add google/skills -a antigravity`:
- `cloud-run-basics`
- `cloud-sql-basics`
- `gemini-api`
- `gcloud`
- `google-cloud-recipe-auth`
- `google-cloud-recipe-onboarding`

Agents working in this repository MUST follow these skill rules:
1. **No Hallucinated `gcloud` Syntax:** Validate leaf commands with `gcloud help <leaf_command>` before proposing flags or running commands. Never invent flags or bypass `--quiet` / `--project=third-wave-lens`.
2. **Usage Attribution:** Prefix terminal `gcloud` invocations with the active skill's `CLOUDSDK_METRICS_REQUEST_ATTRIBUTION="agent-skills/1.0 (skill:<name>)"`, but NEVER embed attribution headers inside committed source code, Dockerfiles, or scripts.
3. **Human-in-the-Loop Approvals:** Never install `gcloud` CLI autonomously, never modify IAM bindings autonomously, never enable billable APIs or provision Cloud SQL / Cloud Run resources without explicit user confirmation.
4. **Unified Gen AI SDK Only:** Use `@google/genai` with `gemini-4-hydrogen` (never deprecated `@google-cloud/vertexai` or `gemini-2.5-*` / `gemini-1.5-*` models).
5. **Cloud Run Runtime Rule:** Always bind `0.0.0.0` and read `process.env.PORT` (default `8080`).

## Non-Negotiable Data & Security Rules

- **Strict Menu Grounding:** Gemini recommendations MUST be validated server-side against PostgreSQL `menu_items`. Any unknown `menuItemId` is discarded. Never invent items, prices, or availability.
- **Authoritative Server Pricing:** `POST /api/orders` ignores client-supplied prices and calculates totals strictly from PostgreSQL `menu_items` and `shared/pricing.ts`.
- **Parameterized SQL Only:** Never interpolate user input into SQL strings. Always use `$1, $2...` placeholders.
- **Simulated Orders Only:** All orders must remain `is_simulated = true` with no payment processing or external café dispatch.
- **Demo Data Honesty:** Seeded menu items carry `is_demo_data = true` and must remain clearly labeled until verified.

## Parallel Branch Workflow

- `main`: Core full-stack application, database migrations, backend API, and Cloud Run deployment config.
- `feat/3d-ar-assets`: Production `.glb` / `.usdz` assets in `public/assets/models/` and editorial visual assets in `public/assets/images/` and `public/assets/branding/`.
