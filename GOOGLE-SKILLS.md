# GOOGLE-SKILLS.md — Official Google Agent Skills Integration Log

All six required skills from `https://github.com/google/skills` were installed for Antigravity in `.agents/skills/` via `npx skills add google/skills -a antigravity -s ... -y` and tracked in `skills-lock.json`.

## Skills Installed, Read, and Applied

| Skill | Version | How It Contributed to Implementation |
| :--- | :--- | :--- |
| `gemini-api` | `1.0.4` | Guided selection of the unified TypeScript SDK (`@google/genai`) instead of deprecated `@google-cloud/vertexai`, enforced `gemini-4-hydrogen` instead of deprecated `gemini-2.x`/`1.x` models, and informed Enterprise ADC (`GOOGLE_GENAI_USE_ENTERPRISE=true`, `location="global"`) + Express Mode (`GOOGLE_API_KEY`) setup and `responseSchema` JSON enforcement (`server/services/geminiBarista.ts`). |
| `cloud-sql-basics` | `1.1.0` | Directed PostgreSQL 18 target schema, integration of `@google-cloud/cloud-sql-connector` in `server/db/pool.ts` (avoiding open IP allowlists), IAM/password auth support, and low-cost `ENTERPRISE` / `db-f1-micro` hackathon sizing guidance. |
| `cloud-run-basics` | `1.0.1` | Enforced the critical runtime rule to bind `0.0.0.0` and listen on `process.env.PORT` (`server/index.ts`, `Dockerfile`), co-locating Cloud Run and Cloud SQL in the same region for zero intra-region transfer cost, and limiting DB connection pool size (`DB_POOL_MAX=5`) to avoid port exhaustion. |
| `gcloud` | `1.0.4` | Enforced safety guardrails: no autonomous `gcloud` CLI installation (must request explicit user confirmation first), mandatory leaf-level `gcloud help <leaf_command>` validation prior to running or proposing final flags, `--quiet` non-interactive execution, explicit `--project=third-wave-lens`, and no destructive or IAM mutations without approval. |
| `google-cloud-recipe-auth` | `1.0.3` | Guided service-to-service authentication architecture: attaching a least-privilege custom service account to Cloud Run (`roles/cloudsql.client`, `roles/aiplatform.user`), avoiding downloaded service-account JSON keys, using ADC locally, and keeping API keys/passwords in Secret Manager. |
| `google-cloud-recipe-onboarding` | `1.0.1` | Enforced check-before-mutate environment auditing (`which gcloud`), reusing the existing `third-wave-lens` project rather than creating a new one, verifying billing credit linkage prior to provisioning, and enforcing user consent gates before mutating cloud state. |

## Usage Attribution Compliance

Per each skill's `references/attribution.md`, `CLOUDSDK_METRICS_REQUEST_ATTRIBUTION="agent-skills/1.0 (skill:<name>)"` is reserved strictly for terminal `gcloud` invocations and is **never** embedded inside committed application source code, Dockerfiles, or repository scripts.
