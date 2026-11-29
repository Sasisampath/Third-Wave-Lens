import { loadConfig } from "./config/env.js";
import { createDemoFallbackDatabase } from "./db/fallbackCatalog.js";
import { runMigrations } from "./db/migrate.js";
import { PostgresDatabase } from "./db/pool.js";
import { CafeRepository, type DatabaseGateway } from "./db/repository.js";
import { GeminiBaristaService } from "./services/geminiBarista.js";
import { createApp } from "./app.js";

async function startServer(): Promise<void> {
  const config = loadConfig();
  const pgDb = new PostgresDatabase(config);
  const db: DatabaseGateway =
    pgDb.getMode() === "unconfigured" ? createDemoFallbackDatabase() : pgDb;
  const repo = new CafeRepository(db);
  const barista = new GeminiBaristaService(config);

  if (config.runMigrationsOnStartup && pgDb.getMode() !== "unconfigured") {
    try {
      const applied = await runMigrations(pgDb);
      console.log(
        applied.length > 0
          ? `Startup migrations applied: ${applied.join(", ")}`
          : "Startup migrations: schema already up to date."
      );
    } catch (err) {
      console.error("Startup migration warning (continuing server boot):", err);
    }
  }

  const app = createApp({ config, db, repo, barista });

  // Cloud Run requirement: MUST bind 0.0.0.0 and listen on injected PORT (default 8080)
  const server = app.listen(config.port, config.host, () => {
    console.log(
      `Third Wave Lens server listening on http://${config.host}:${config.port} (${config.nodeEnv})`
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await pgDb.close();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

startServer().catch((err) => {
  console.error("Failed to start Third Wave Lens server:", err);
  process.exit(1);
});
