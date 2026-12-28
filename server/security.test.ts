import { describe, expect, it } from "vitest";
import { SECURITY_HEADERS, applySecurityHeaders } from "./security";
import { getSessionCookieOptions } from "./_core/cookies";
import { ENV, validateProductionEnv } from "./_core/env";

describe("security header policy", () => {
  it("applies the baseline browser protections including CSP report-only", () => {
    const headers = new Map<string, string>();
    applySecurityHeaders({
      setHeader(name, value) {
        headers.set(name, String(value));
        return this;
      },
    } as any);

    expect(Object.fromEntries(headers)).toEqual(SECURITY_HEADERS);
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Content-Security-Policy-Report-Only")).toContain(
      "frame-ancestors 'none'"
    );
  });

  it("uses SameSite=lax cookies and only trusts x-forwarded-proto behind a proxy", () => {
    const origVercel = process.env.VERCEL;
    const origTrust = process.env.TRUST_PROXY;
    delete process.env.VERCEL;
    delete process.env.TRUST_PROXY;

    const untrusted = getSessionCookieOptions({
      protocol: "http",
      headers: { "x-forwarded-proto": "https" },
    } as any);
    expect(untrusted).toEqual({
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: false,
    });

    process.env.VERCEL = "1";
    const trusted = getSessionCookieOptions({
      protocol: "http",
      headers: { "x-forwarded-proto": "https" },
    } as any);
    expect(trusted.sameSite).toBe("lax");
    expect(trusted.secure).toBe(true);

    if (origVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = origVercel;
    if (origTrust === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = origTrust;
  });

  it("fails closed on missing secrets or mock auth modes in production", () => {
    const origProd = ENV.isProduction;
    const origDb = ENV.databaseUrl;
    const origSecret = ENV.cookieSecret;
    const origAuthMode = ENV.authMode;
    ENV.isProduction = true;
    ENV.databaseUrl = "";
    ENV.cookieSecret = "short";
    ENV.authMode = "mock";
    try {
      const issues = validateProductionEnv();
      expect(issues.some(i => i.includes("DATABASE_URL"))).toBe(true);
      expect(issues.some(i => i.includes("JWT_SECRET"))).toBe(true);
      expect(issues.some(i => i.includes("Mock auth modes"))).toBe(true);
    } finally {
      ENV.isProduction = origProd;
      ENV.databaseUrl = origDb;
      ENV.cookieSecret = origSecret;
      ENV.authMode = origAuthMode;
    }
  });
});
