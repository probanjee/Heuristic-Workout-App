import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { registerOAuthRoutes } from "./_core/oauth";
import { ENV } from "./_core/env";

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.urlencoded({ extended: true }));
  registerOAuthRoutes(app);
  const server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

describe("social authentication routes", () => {
  const origGoogleId = ENV.googleClientId;
  const origGoogleSecret = ENV.googleClientSecret;
  const origAppleId = ENV.appleClientId;

  afterEach(() => {
    ENV.googleClientId = origGoogleId;
    ENV.googleClientSecret = origGoogleSecret;
    ENV.appleClientId = origAppleId;
  });

  it("redirects safely with an explicit error code when Google/Apple credentials are absent", async () => {
    ENV.googleClientId = "";
    ENV.googleClientSecret = "";
    ENV.appleClientId = "";

    await withServer(async baseUrl => {
      const gRes = await fetch(`${baseUrl}/api/auth/google`, {
        redirect: "manual",
      });
      expect(gRes.status).toBe(302);
      expect(gRes.headers.get("location")).toBe(
        "/?auth_error=google_not_configured"
      );

      const aRes = await fetch(`${baseUrl}/api/auth/apple`, {
        redirect: "manual",
      });
      expect(aRes.status).toBe(302);
      expect(aRes.headers.get("location")).toBe(
        "/?auth_error=apple_not_configured"
      );
    });
  });

  it("sets state cookie and redirects to Google OAuth when configured", async () => {
    ENV.googleClientId = "test-google-client.apps.googleusercontent.com";
    ENV.googleClientSecret = "test-google-secret";

    await withServer(async baseUrl => {
      const res = await fetch(`${baseUrl}/api/auth/google`, {
        redirect: "manual",
      });
      expect(res.status).toBe(302);
      const location = res.headers.get("location") ?? "";
      expect(location).toContain("https://accounts.google.com/o/oauth2/v2/auth");
      expect(location).toContain(
        encodeURIComponent(`${baseUrl}/api/auth/google/callback`)
      );
      expect(res.headers.get("set-cookie")).toContain("oauth_state=");
    });
  });
});
