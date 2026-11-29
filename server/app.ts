import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AppConfig } from "./config/env.js";
import { resolveAppRoot } from "./config/paths.js";
import type { CafeRepository, DatabaseGateway } from "./db/repository.js";
import { createHealthRouter } from "./routes/health.js";
import { createMenuRouter } from "./routes/menu.js";
import { createOrdersRouter } from "./routes/orders.js";
import { createRecommendationsRouter } from "./routes/recommendations.js";
import type { GeminiBaristaService } from "./services/geminiBarista.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolveAppRoot(__dirname);

function setAssetMimeHeaders(res: Response, filePath: string): void {
  if (filePath.endsWith(".glb")) {
    res.setHeader("Content-Type", "model/gltf-binary");
  } else if (filePath.endsWith(".usdz")) {
    res.setHeader("Content-Type", "model/vnd.usdz+zip");
  } else if (filePath.endsWith(".wasm")) {
    res.setHeader("Content-Type", "application/wasm");
  } else if (filePath.endsWith(".js") || filePath.endsWith(".mjs")) {
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  } else if (filePath.endsWith(".svg")) {
    res.setHeader("Content-Type", "image/svg+xml");
  }
}

export function createApp(deps: {
  config: AppConfig;
  db: DatabaseGateway;
  repo: CafeRepository;
  barista: GeminiBaristaService;
}): express.Express {
  const app = express();
  app.disable("x-powered-by");

  app.use(express.json({ limit: "256kb" }));

  // Minimal security headers suitable for mobile web + AR Model Viewer
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  // API Routes
  app.use("/api/health", createHealthRouter(deps.config, deps.db, deps.repo));
  app.use("/api/menu", createMenuRouter(deps.repo));
  app.use(
    "/api/recommendations",
    createRecommendationsRouter(deps.repo, deps.barista)
  );
  app.use("/api/orders", createOrdersRouter(deps.repo));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  // Static assets, self-hosted AR runtime binaries, and third-party licenses
  const publicDir = path.join(ROOT_DIR, "public");
  for (const mountPath of ["/assets", "/vendor", "/licenses"]) {
    const dir = path.join(publicDir, mountPath.slice(1));
    if (fs.existsSync(dir)) {
      app.use(
        mountPath,
        express.static(dir, {
          setHeaders: setAssetMimeHeaders,
          maxAge: deps.config.nodeEnv === "production" ? "1h" : 0
        })
      );
    }
  }

  // Built React client (served in Cloud Run / production)
  const clientDistDir = path.join(ROOT_DIR, "dist", "client");
  if (fs.existsSync(clientDistDir)) {
    app.use(
      express.static(clientDistDir, {
        setHeaders: setAssetMimeHeaders,
        maxAge: deps.config.nodeEnv === "production" ? "1h" : 0
      })
    );

    // Prevent SPA routing from ever intercepting API, binary models, WASM, or licenses
    app.use(["/assets", "/vendor", "/licenses"], (_req, res) => {
      res.status(404).type("text/plain").send("Asset not found.");
    });

    app.get(/^(?!\/(api|assets|vendor|licenses)\/).*/, (_req, res) => {
      res.sendFile("index.html", { root: clientDistDir });
    });
  }

  // Centralized error handler (never leaks raw stack traces in production)
  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      console.error("[API Error]", err);
      const message =
        deps.config.nodeEnv === "production"
          ? "An internal server error occurred."
          : err instanceof Error
            ? err.message
            : "Internal server error.";
      res.status(500).json({ error: message });
    }
  );

  return app;
}
