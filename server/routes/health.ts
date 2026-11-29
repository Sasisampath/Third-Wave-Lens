import { Router } from "express";
import type { HealthStatus } from "../../shared/types.js";
import type { AppConfig } from "../config/env.js";
import type { CafeRepository, DatabaseGateway } from "../db/repository.js";
import { getGeminiAuthMode } from "../services/geminiBarista.js";

export function createHealthRouter(
  config: AppConfig,
  db: DatabaseGateway,
  repo: CafeRepository
): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const dbMode = db.getMode();
    let connected = false;
    let latencyMs: number | undefined;
    let dbError: string | undefined;

    if (dbMode !== "unconfigured") {
      try {
        const ping = await repo.checkHealth();
        connected = true;
        latencyMs = ping.latencyMs;
      } catch (err) {
        dbError = err instanceof Error ? err.message : "Database check failed";
      }
    } else {
      dbError = "No CLOUD_SQL_CONNECTION_NAME or DATABASE_URL configured.";
    }

    const authMode = getGeminiAuthMode(config);
    const payload: HealthStatus = {
      status: connected ? "ok" : "degraded",
      service: "third-wave-lens-api",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: {
        connected,
        mode: dbMode,
        latencyMs,
        error: dbError
      },
      gemini: {
        configured: authMode !== "unconfigured",
        authMode,
        model: config.geminiModel
      }
    };

    res.status(connected ? 200 : 503).json(payload);
  });

  return router;
}
