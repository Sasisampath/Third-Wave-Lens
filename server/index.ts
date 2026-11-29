import { loadConfig } from "./config/env.js";
import { PostgresDatabase } from "./db/pool.js";
import { CafeRepository } from "./db/repository.js";
import { GeminiBaristaService } from "./services/geminiBarista.js";
import { createApp } from "./app.js";

async function startServer(): Promise<void> {
  const config = loadConfig();
  const db = new PostgresDatabase(config);
  const repo = new CafeRepository(db);
  const barista = new GeminiBaristaService(config);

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
      await db.close();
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
