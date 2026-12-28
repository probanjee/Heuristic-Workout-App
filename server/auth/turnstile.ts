import type { IncomingMessage } from "node:http";
import { TRPCError } from "@trpc/server";
import { ENV } from "../_core/env";

export type TurnstileAction =
  | "signup"
  | "reset_request"
  | "reset_confirm"
  | "phone_otp"
  | "email_resend";

function extractClientIp(req?: IncomingMessage | { headers?: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }): string | undefined {
  const fwd = req?.headers?.["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req?.socket?.remoteAddress;
}

function getExpectedHostnames(): Set<string> {
  const raw = ENV.turnstileHostnames
    .split(",")
    .map(h => h.trim().toLowerCase())
    .filter(Boolean);
  return new Set(
    ENV.isProduction
      ? raw.filter(h => h !== "localhost" && h !== "127.0.0.1")
      : raw
  );
}

export async function verifyTurnstileToken(input: {
  token?: string;
  expectedAction: TurnstileAction;
  req?: IncomingMessage | { headers?: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } };
}): Promise<void> {
  const secret = ENV.turnstileSecret.trim();
  const expectedHostnames = getExpectedHostnames();

  // Local dev / unit tests without TURNSTILE_SECRET bypass cleanly; production fails closed.
  if (!secret) {
    if (ENV.isProduction) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Bot verification is not configured on the server.",
      });
    }
    return;
  }

  if (
    expectedHostnames.size === 0 ||
    typeof input.token !== "string" ||
    input.token.length === 0 ||
    input.token.length > 2048
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Complete the verification check and try again.",
    });
  }

  let result: {
    success?: boolean;
    action?: string;
    hostname?: string;
  };
  try {
    const body = new URLSearchParams({
      secret,
      response: input.token,
    });
    const clientIp = extractClientIp(input.req);
    if (clientIp) body.set("remoteip", clientIp);

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(10_000),
        body,
      }
    );
    if (!response.ok) {
      throw new Error(`siteverify HTTP ${response.status}`);
    }
    result = (await response.json()) as typeof result;
  } catch {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Bot verification failed. Please retry.",
    });
  }

  if (
    result.success !== true ||
    result.action !== input.expectedAction ||
    !result.hostname ||
    !expectedHostnames.has(result.hostname.toLowerCase())
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Bot verification check did not pass. Please retry.",
    });
  }
}
