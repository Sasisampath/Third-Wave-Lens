import "dotenv/config";

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  cloudSqlConnectionName?: string;
  databaseUrl?: string;
  dbName: string;
  dbUser: string;
  dbPassword?: string;
  dbIamAuth: boolean;
  dbPoolMax: number;
  runMigrationsOnStartup: boolean;
  googleCloudProject: string;
  googleCloudLocation: string;
  googleGenAiUseEnterprise: boolean;
  googleApiKey?: string;
  geminiModel: string;
  skipGemini: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsedPort = Number.parseInt(env.PORT ?? "8080", 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8080;

  const parsedPoolMax = Number.parseInt(env.DB_POOL_MAX ?? "5", 10);
  const dbPoolMax =
    Number.isFinite(parsedPoolMax) && parsedPoolMax > 0 ? parsedPoolMax : 5;

  return {
    port,
    host: "0.0.0.0",
    nodeEnv: env.NODE_ENV ?? "development",
    cloudSqlConnectionName: env.CLOUD_SQL_CONNECTION_NAME?.trim() || undefined,
    databaseUrl: env.DATABASE_URL?.trim() || undefined,
    dbName: env.DB_NAME?.trim() || "third_wave_lens",
    dbUser: env.DB_USER?.trim() || "postgres",
    dbPassword: env.DB_PASSWORD || undefined,
    dbIamAuth: env.DB_IAM_AUTH === "true",
    dbPoolMax,
    runMigrationsOnStartup: env.RUN_MIGRATIONS_ON_STARTUP === "true",
    googleCloudProject: env.GOOGLE_CLOUD_PROJECT?.trim() || "third-wave-lens",
    googleCloudLocation: env.GOOGLE_CLOUD_LOCATION?.trim() || "global",
    googleGenAiUseEnterprise: env.GOOGLE_GENAI_USE_ENTERPRISE !== "false",
    googleApiKey: env.GOOGLE_API_KEY?.trim() || undefined,
    geminiModel: env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen",
    skipGemini: env.SKIP_GEMINI === "true"
  };
}
