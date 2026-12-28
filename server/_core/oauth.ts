import crypto from "node:crypto";
import type { Express, Request, Response } from "express";
import { parse as parseCookieHeader } from "cookie";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { COOKIE_NAME, OAUTH_STATE_COOKIE, SEVEN_DAYS_MS } from "@shared/const";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";
import { sdk } from "./sdk";
import { getUserByEmail, getUserByOpenId, upsertUser } from "../db";
import { sendWelcomeConfirmationEmail } from "../auth/providers";

const APPLE_JWKS = createRemoteJWKSet(
  new URL("https://appleid.apple.com/auth/keys")
);

function getRequestOrigin(req: Request): string {
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto =
    typeof protoHeader === "string"
      ? protoHeader.split(",")[0].trim()
      : req.protocol || "https";
  const host =
    req.headers["x-forwarded-host"] || req.headers.host || "localhost:3000";
  const resolvedHost = Array.isArray(host) ? host[0] : host;
  return `${proto}://${resolvedHost}`;
}

function getOAuthStateCookieName(isSecure?: boolean): string {
  return isSecure ? OAUTH_STATE_COOKIE : "oauth_state";
}

function redirectWithAuthError(res: Response, code: string) {
  res.redirect(302, `/?auth_error=${encodeURIComponent(code)}`);
}

async function issueSocialSessionCookie(
  req: Request,
  res: Response,
  openId: string,
  name: string | null,
  sv = 0
) {
  const token = await sdk.createSessionToken(openId, { name: name ?? "", sv });
  res.cookie(COOKIE_NAME, token, {
    ...getSessionCookieOptions(req),
    maxAge: SEVEN_DAYS_MS,
  });
}

/**
 * Legacy callback + Social Authentication routes (Google OAuth 2.0 & Sign in with Apple).
 */
export function registerOAuthRoutes(app: Express) {
  app.get("/api/auth/callback", (_req: Request, res: Response) => {
    res.redirect(302, "/");
  });

  app.get("/api/auth/google", (req: Request, res: Response) => {
    if (!ENV.googleClientId || !ENV.googleClientSecret) {
      redirectWithAuthError(res, "google_not_configured");
      return;
    }

    const nonce = crypto.randomUUID();
    const cookieOpts = getSessionCookieOptions(req);
    const stateCookieName = getOAuthStateCookieName(cookieOpts.secure);
    res.cookie(stateCookieName, nonce, {
      ...cookieOpts,
      maxAge: 10 * 60 * 1000,
    });

    const redirectUri = `${getRequestOrigin(req)}/api/auth/google/callback`;
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", ENV.googleClientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", nonce);
    authUrl.searchParams.set("prompt", "select_account");

    res.redirect(302, authUrl.toString());
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    if (!ENV.googleClientId || !ENV.googleClientSecret) {
      redirectWithAuthError(res, "google_not_configured");
      return;
    }

    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const cookieOpts = getSessionCookieOptions(req);
    const stateCookieName = getOAuthStateCookieName(cookieOpts.secure);
    const cookies = parseCookieHeader(req.headers.cookie || "");
    const storedState = cookies[stateCookieName] ?? cookies[OAUTH_STATE_COOKIE];

    if (!code || !state || !storedState || state !== storedState) {
      redirectWithAuthError(res, "google_state_mismatch");
      return;
    }

    try {
      const redirectUri = `${getRequestOrigin(req)}/api/auth/google/callback`;
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: ENV.googleClientId,
          client_secret: ENV.googleClientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      if (!tokenResponse.ok) {
        redirectWithAuthError(res, "google_token_exchange_failed");
        return;
      }

      const tokenJson = (await tokenResponse.json()) as {
        access_token?: string;
      };
      if (!tokenJson.access_token) {
        redirectWithAuthError(res, "google_token_missing");
        return;
      }

      const userInfoResponse = await fetch(
        "https://openidconnect.googleapis.com/v1/userinfo",
        {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        }
      );
      if (!userInfoResponse.ok) {
        redirectWithAuthError(res, "google_profile_failed");
        return;
      }

      const profile = (await userInfoResponse.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
      };
      if (!profile.sub) {
        redirectWithAuthError(res, "google_identity_missing");
        return;
      }

      const normalizedEmail = profile.email?.trim().toLowerCase() ?? null;
      const existingByEmail = normalizedEmail
        ? await getUserByEmail(normalizedEmail)
        : undefined;
      const openId = existingByEmail?.openId ?? `google_${profile.sub}`;

      await upsertUser({
        openId,
        name: profile.name?.trim() || existingByEmail?.name || "Athlete",
        email: normalizedEmail,
        loginMethod: "google",
        emailVerifiedAt: profile.email_verified ? new Date() : undefined,
        lastSignedIn: new Date(),
      });

      const saved = await getUserByOpenId(openId);
      if (!saved) {
        redirectWithAuthError(res, "database_unavailable");
        return;
      }

      res.clearCookie(stateCookieName, cookieOpts);
      await issueSocialSessionCookie(
        req,
        res,
        saved.openId,
        saved.name,
        saved.sessionVersion ?? 0
      );
      if (saved.email) {
        try {
          await sendWelcomeConfirmationEmail(
            saved.email,
            saved.name || "Athlete",
            "google"
          );
        } catch (mailError) {
          console.warn(
            "[Auth Email] Google welcome email failed:",
            mailError instanceof Error ? mailError.message : "unknown error"
          );
        }
      }
      res.redirect(302, "/");
    } catch {
      redirectWithAuthError(res, "google_auth_error");
    }
  });

  app.get("/api/auth/apple", (req: Request, res: Response) => {
    if (!ENV.appleClientId) {
      redirectWithAuthError(res, "apple_not_configured");
      return;
    }

    const nonce = crypto.randomUUID();
    const cookieOpts = getSessionCookieOptions(req);
    const stateCookieName = getOAuthStateCookieName(cookieOpts.secure);
    res.cookie(stateCookieName, nonce, {
      ...cookieOpts,
      maxAge: 10 * 60 * 1000,
    });

    const redirectUri = `${getRequestOrigin(req)}/api/auth/apple/callback`;
    const authUrl = new URL("https://appleid.apple.com/auth/authorize");
    authUrl.searchParams.set("client_id", ENV.appleClientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "id_token");
    authUrl.searchParams.set("response_mode", "form_post");
    authUrl.searchParams.set("scope", "name email");
    authUrl.searchParams.set("state", nonce);

    res.redirect(302, authUrl.toString());
  });

  app.post("/api/auth/apple/callback", async (req: Request, res: Response) => {
    if (!ENV.appleClientId) {
      redirectWithAuthError(res, "apple_not_configured");
      return;
    }

    const body = (req.body ?? {}) as Record<string, string | undefined>;
    const idToken = body.id_token || "";
    const state = body.state || "";
    const cookieOpts = getSessionCookieOptions(req);
    const stateCookieName = getOAuthStateCookieName(cookieOpts.secure);
    const cookies = parseCookieHeader(req.headers.cookie || "");
    const storedState = cookies[stateCookieName] ?? cookies[OAUTH_STATE_COOKIE];

    if (!idToken || !state || !storedState || state !== storedState) {
      redirectWithAuthError(res, "apple_state_mismatch");
      return;
    }

    try {
      const { payload } = await jwtVerify(idToken, APPLE_JWKS, {
        issuer: "https://appleid.apple.com",
        audience: ENV.appleClientId,
      });

      const sub = typeof payload.sub === "string" ? payload.sub : "";
      if (!sub) {
        redirectWithAuthError(res, "apple_identity_missing");
        return;
      }

      const email =
        typeof payload.email === "string"
          ? payload.email.trim().toLowerCase()
          : null;
      let parsedName: string | null = null;
      if (typeof body.user === "string") {
        try {
          const parsedUser = JSON.parse(body.user) as {
            name?: { firstName?: string; lastName?: string };
          };
          const full = [parsedUser.name?.firstName, parsedUser.name?.lastName]
            .filter(Boolean)
            .join(" ")
            .trim();
          if (full) parsedName = full;
        } catch {
          // Optional Apple user payload
        }
      }

      const existingByEmail = email ? await getUserByEmail(email) : undefined;
      const openId = existingByEmail?.openId ?? `apple_${sub}`;

      await upsertUser({
        openId,
        name: parsedName || existingByEmail?.name || "Athlete",
        email,
        loginMethod: "apple",
        emailVerifiedAt: email ? new Date() : undefined,
        lastSignedIn: new Date(),
      });

      const saved = await getUserByOpenId(openId);
      if (!saved) {
        redirectWithAuthError(res, "database_unavailable");
        return;
      }

      res.clearCookie(stateCookieName, cookieOpts);
      await issueSocialSessionCookie(
        req,
        res,
        saved.openId,
        saved.name,
        saved.sessionVersion ?? 0
      );
      res.redirect(302, "/");
    } catch {
      redirectWithAuthError(res, "apple_auth_error");
    }
  });
}
