import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
  getUserByEmail: vi.fn().mockResolvedValue(undefined),
  upsertUser: vi.fn().mockResolvedValue(undefined),
  getUserByOpenId: vi.fn().mockResolvedValue({
    id: 1,
    openId: "google_sub_123",
    email: "athlete@gmail.com",
    name: "Google Athlete",
  }),
}));

const providerMocks = vi.hoisted(() => ({
  sendWelcomeConfirmationEmail: vi
    .fn()
    .mockResolvedValue({ providerMessageId: "welcome-1" }),
}));

vi.mock("./db", () => dbMocks);
vi.mock("./auth/providers", () => providerMocks);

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

describe("Google OAuth welcome confirmation email", () => {
  const origGoogleId = ENV.googleClientId;
  const origGoogleSecret = ENV.googleClientSecret;

  afterEach(() => {
    ENV.googleClientId = origGoogleId;
    ENV.googleClientSecret = origGoogleSecret;
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("sends a welcome confirmation email after Google sign-in succeeds", async () => {
    ENV.googleClientId = "test-google-client.apps.googleusercontent.com";
    ENV.googleClientSecret = "test-google-secret";

    const realFetch = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("oauth2.googleapis.com/token")) {
          return new Response(JSON.stringify({ access_token: "tok_123" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.includes("openidconnect.googleapis.com/v1/userinfo")) {
          return new Response(
            JSON.stringify({
              sub: "sub_123",
              email: "athlete@gmail.com",
              email_verified: true,
              name: "Google Athlete",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        return realFetch(input, init);
      })
    );

    await withServer(async baseUrl => {
      const res = await fetch(
        `${baseUrl}/api/auth/google/callback?code=authcode&state=state_abc`,
        {
          redirect: "manual",
          headers: { Cookie: "oauth_state=state_abc" },
        }
      );
      expect(res.status).toBe(302);
      expect(res.headers.get("location")).toBe("/");
      expect(providerMocks.sendWelcomeConfirmationEmail).toHaveBeenCalledWith(
        "athlete@gmail.com",
        "Google Athlete",
        "google"
      );
    });
  });
});
