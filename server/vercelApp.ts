import "dotenv/config";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./_core/oauth";
import { registerStorageProxy } from "./_core/storageProxy";
import { appRouter } from "./routers";
import { createContext } from "./_core/context";
import { applySecurityHeaders } from "./security";
import { handleReminderCallback } from "./scheduled/reminders";
import { handleStreakAlertCallback } from "./scheduled/streaks";
import { getDatabaseProviderInfo, pingDatabase } from "./db";
import { hasConfiguredLlmProvider } from "./_core/llm";
import { ENV, validateProductionEnv } from "./_core/env";
import { apiRateLimiter } from "./rateLimit";

const envWarnings = validateProductionEnv();
if (envWarnings.length > 0) {
  console.error("[Env] Production configuration issues:", envWarnings);
}

const app = express();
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
          : !ENV.isProduction,
      google: Boolean(ENV.googleClientId && ENV.googleClientSecret),
      emailSmtp: Boolean(ENV.smtpHost && ENV.smtpUser && ENV.smtpPass),
    },
    llm: {
      configured: hasConfiguredLlmProvider(),
    },
  });
});

app.post("/api/scheduled/reminders", handleReminderCallback);
app.post("/api/scheduled/streak-alerts", handleStreakAlertCallback);

app.use(
  "/api/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
  })
);

app.use("/api/trpc", (_request: Request, response: Response) => {
  response.status(404).json({
    error: { message: "Unknown tRPC procedure", code: "NOT_FOUND" },
  });
});

export default app;
