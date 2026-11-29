import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config/env.js";
import { resolveAppRoot } from "../config/paths.js";
import { PostgresDatabase } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(resolveAppRoot(__dirname), "db", "migrations");

export async function runMigrations(db: PostgresDatabase): Promise<string[]> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const appliedResult = await db.query<{ filename: string }>(
    "SELECT filename FROM schema_migrations ORDER BY filename ASC"
  );
  const applied = new Set(appliedResult.rows.map((r) => r.filename));

  const entries = await fs.readdir(MIGRATIONS_DIR);
  const sqlFiles = entries.filter((f) => f.endsWith(".sql")).sort();

  const newlyApplied: string[] = [];

  for (const file of sqlFiles) {
    if (applied.has(file)) {
      continue;
    }
    const fullPath = path.join(MIGRATIONS_DIR, file);
    const sql = await fs.readFile(fullPath, "utf8");

    await db.withTransaction(async (tx) => {
      await tx.query(sql);
      await tx.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [file]
      );
    });

    newlyApplied.push(file);
  }

  return newlyApplied;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig();
  const db = new PostgresDatabase(config);
  runMigrations(db)
    .then((applied) => {
      console.log(
        applied.length > 0
          ? `Applied migrations: ${applied.join(", ")}`
          : "All migrations are already up to date."
      );
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await db.close();
    });
}
