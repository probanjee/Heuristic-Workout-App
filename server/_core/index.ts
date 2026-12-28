import "dotenv/config";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { applySecurityHeaders } from "../security";
import { handleReminderCallback } from "../scheduled/reminders";
import { handleStreakAlertCallback } from "../scheduled/streaks";
import { getDatabaseProviderInfo, pingDatabase } from "../db";
import { hasConfiguredLlmProvider } from "./llm";
import { ENV, validateProductionEnv } from "./env";
import { apiRateLimiter } from "../rateLimit";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const envErrors = validateProductionEnv();
  if (envErrors.length > 0) {
    console.error("[Env] Production validation failed:", envErrors);
    process.exit(1);
  }
  const app = express();
  const server = createServer(app);
  app.disable("x-powered-by");
  app.use((_request: Request, response: Response, next: NextFunction) => {
    applySecurityHeaders(response);
    next();
  });
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ limit: "1mb", extended: true }));
  app.use("/api/", apiRateLimiter);
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.get("/api/health", async (_request: Request, response: Response) => {
    const dbInfo = getDatabaseProviderInfo();
    const connected = dbInfo.configured ? await pingDatabase() : false;
    const status = dbInfo.configured && !connected ? 503 : 200;
    response.status(status).json({
      ok: status === 200,
      database: {
        ...dbInfo,
        connected,
      },
      storage: ENV.blobReadWriteToken ? "vercel-blob" : "inline-fallback",
      auth: {
        mode: "postgres-jwt",
        email: true,
        phoneOtp:
          ENV.authMode === "production" && ENV.authOtpMode === "production"
            ? Boolean(
                ENV.twilioAccountSid &&
                  ENV.twilioAuthToken &&
                  ENV.twilioPhoneNumber
              )
            : true,
        google: Boolean(ENV.googleClientId && ENV.googleClientSecret),
        apple: Boolean(ENV.appleClientId),
        emailSmtp: Boolean(ENV.smtpHost && ENV.smtpUser && ENV.smtpPass),
      },
      llm: {
        configured: hasConfiguredLlmProvider(),
      },
    });
  });
  // Heartbeat callback boundary: intentionally disabled until deployment and activation approval.
  app.post("/api/scheduled/reminders", handleReminderCallback);
  app.post("/api/scheduled/streak-alerts", handleStreakAlertCallback);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // Never allow an API request to fall through to the HTML application shell.
  app.use("/api/trpc", (_request: Request, response: Response) => {
    response.status(404).json({
      error: { message: "Unknown tRPC procedure", code: "NOT_FOUND" },
    });
  });
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
