import "dotenv/config";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "../server/_core/oauth";
import { registerStorageProxy } from "../server/_core/storageProxy";
import { appRouter } from "../server/routers";
import { createContext } from "../server/_core/context";
import { applySecurityHeaders } from "../server/security";
import { handleReminderCallback } from "../server/scheduled/reminders";
import { handleStreakAlertCallback } from "../server/scheduled/streaks";
import { getDatabaseProviderInfo, pingDatabase } from "../server/db";
import { hasConfiguredLlmProvider } from "../server/_core/llm";
import { ENV } from "../server/_core/env";

const app = express();
app.disable("x-powered-by");

app.use((_request: Request, response: Response, next: NextFunction) => {
  applySecurityHeaders(response);
  next();
});

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ limit: "1mb", extended: true }));

registerStorageProxy(app);
registerOAuthRoutes(app);

app.get("/api/health", async (_request: Request, response: Response) => {
  const dbInfo = getDatabaseProviderInfo();
  const connected = dbInfo.configured ? await pingDatabase() : false;
  response.json({
    ok: true,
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
