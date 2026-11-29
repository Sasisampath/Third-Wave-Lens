import { Connector, AuthTypes, IpAddressTypes } from "@google-cloud/cloud-sql-connector";
import { Pool, type PoolConfig, type QueryResult, type QueryResultRow } from "pg";
import type { AppConfig } from "../config/env.js";
import type { DatabaseGateway, QueryExecutor } from "./repository.js";

export class PostgresDatabase implements DatabaseGateway {
  private pool: Pool | null = null;
  private connector: Connector | null = null;
  private initPromise: Promise<Pool> | null = null;

  constructor(private readonly config: AppConfig) {}

  getMode(): "cloud-sql-connector" | "postgres-url" | "unconfigured" {
    if (this.config.cloudSqlConnectionName) {
      return "cloud-sql-connector";
    }
    if (this.config.databaseUrl) {
      return "postgres-url";
    }
    return "unconfigured";
  }

  async getPool(): Promise<Pool> {
    if (this.pool) {
      return this.pool;
    }
    if (!this.initPromise) {
      this.initPromise = this.createPool();
    }
    return this.initPromise;
  }

  private async createPool(): Promise<Pool> {
    if (this.config.cloudSqlConnectionName) {
      this.connector = new Connector();
      const clientOpts = await this.connector.getOptions({
        instanceConnectionName: this.config.cloudSqlConnectionName,
        ipType: IpAddressTypes.PUBLIC,
        authType: this.config.dbIamAuth ? AuthTypes.IAM : AuthTypes.PASSWORD
      });

      const poolConfig: PoolConfig = {
        ...clientOpts,
        user: this.config.dbUser,
        database: this.config.dbName,
        max: this.config.dbPoolMax,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000
      };

      if (!this.config.dbIamAuth && this.config.dbPassword) {
        poolConfig.password = this.config.dbPassword;
      }

      this.pool = new Pool(poolConfig);
      return this.pool;
    }

    if (this.config.databaseUrl) {
      this.pool = new Pool({
        connectionString: this.config.databaseUrl,
        max: this.config.dbPoolMax,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000
      });
      return this.pool;
    }

    throw new Error(
      "Database is not configured. Set CLOUD_SQL_CONNECTION_NAME (Cloud SQL) or DATABASE_URL (PostgreSQL)."
    );
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const pool = await this.getPool();
    return pool.query<T>(text, params);
  }

  async withTransaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    const pool = await this.getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const txExecutor: QueryExecutor = {
        query: <R extends QueryResultRow = QueryResultRow>(
          text: string,
          params: unknown[] = []
        ) => client.query<R>(text, params)
      };
      const result = await fn(txExecutor);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
    if (this.connector) {
      this.connector.close();
      this.connector = null;
    }
    this.initPromise = null;
  }
}
