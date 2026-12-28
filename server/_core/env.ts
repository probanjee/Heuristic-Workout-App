import { z } from "zod";

export const ENV = {
  appId: process.env.VITE_APP_ID || "kinetiq",
  cookieSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "dev-local-jwt-secret-change-in-production"
      : ""),
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  blobReadWriteToken: process.env.BLOB_READ_WRITE_TOKEN ?? "",
  aiGatewayApiKey: process.env.AI_GATEWAY_API_KEY ?? "",
  openAiApiKey: process.env.OPENAI_API_KEY ?? "",
  openAiBaseUrl: process.env.OPENAI_BASE_URL ?? "",
  openAiModel: process.env.OPENAI_MODEL ?? "",
  geminiApiKey:
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    "",
  geminiModel: process.env.GEMINI_MODEL ?? "",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  appleClientId: process.env.APPLE_CLIENT_ID ?? "",
  appleTeamId: process.env.APPLE_TEAM_ID ?? "",
  appleKeyId: process.env.APPLE_KEY_ID ?? "",
  applePrivateKey: process.env.APPLE_PRIVATE_KEY ?? "",
  authMode: process.env.AUTH_MODE ?? "mock",
  authOtpMode: process.env.AUTH_OTP_MODE ?? "mock",
  authEmailMode: process.env.AUTH_EMAIL_MODE ?? "",
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure:
    process.env.SMTP_SECURE === "true" || process.env.SMTP_PORT === "465",
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || "",
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? "",
  twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  resendFromEmail: process.env.RESEND_FROM_EMAIL ?? "",
  turnstileSecret: process.env.TURNSTILE_SECRET ?? "",
  turnstileHostnames: process.env.TURNSTILE_HOSTNAMES ?? "",
};

const prodEnvSchema = z.object({
  databaseUrl: z
    .string()
    .min(1, "DATABASE_URL is required in production"),
  cookieSecret: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters in production"),
});

export function validateProductionEnv(): string[] {
  if (!ENV.isProduction) return [];
  const parsed = prodEnvSchema.safeParse({
    databaseUrl: ENV.databaseUrl,
    cookieSecret: ENV.cookieSecret,
  });
  const errors = parsed.success
    ? []
    : parsed.error.issues.map(issue => issue.message);
  if (
    ENV.authMode === "mock" ||
    ENV.authOtpMode === "mock" ||
    ENV.authEmailMode === "mock"
  ) {
    errors.push(
      "Mock auth modes (AUTH_MODE/AUTH_OTP_MODE/AUTH_EMAIL_MODE=mock) are disabled in production"
    );
  }
  return errors;
}
