import { afterEach, describe, expect, it, vi } from "vitest";
import { ENV } from "../_core/env";
import { verifyTurnstileToken } from "./turnstile";

describe("Cloudflare Turnstile siteverify guard", () => {
  const origSecret = ENV.turnstileSecret;
  const origHosts = ENV.turnstileHostnames;
  const origProd = ENV.isProduction;

  afterEach(() => {
    ENV.turnstileSecret = origSecret;
    ENV.turnstileHostnames = origHosts;
    ENV.isProduction = origProd;
    vi.restoreAllMocks();
  });

  it("skips verification in local dev when TURNSTILE_SECRET is unset, and fails closed in production", async () => {
    ENV.turnstileSecret = "";
    ENV.isProduction = false;
    await expect(
      verifyTurnstileToken({ expectedAction: "signup" })
    ).resolves.toBeUndefined();

    ENV.isProduction = true;
    await expect(
      verifyTurnstileToken({ expectedAction: "signup" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("requires success, matching action, and allowlisted hostname", async () => {
    ENV.turnstileSecret = "test-secret";
    ENV.turnstileHostnames = "heuristic-workout-app-seven.vercel.app";
    ENV.isProduction = true;

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          action: "signup",
          hostname: "heuristic-workout-app-seven.vercel.app",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      verifyTurnstileToken({
        token: "tok-valid",
        expectedAction: "signup",
        req: { headers: { "x-forwarded-for": "203.0.113.5" } },
      })
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      expect.objectContaining({ method: "POST" })
    );

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          action: "wrong_action",
          hostname: "heuristic-workout-app-seven.vercel.app",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    await expect(
      verifyTurnstileToken({ token: "tok-wrong", expectedAction: "signup" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          action: "signup",
          hostname: "localhost",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    await expect(
      verifyTurnstileToken({ token: "tok-local", expectedAction: "signup" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
