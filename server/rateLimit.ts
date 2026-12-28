import type { Request, Response, NextFunction } from "express";

type Bucket = { count: number; resetAt: number };

// ponytail: in-memory per-instance limiter. Upgrade to Cloudflare Rate Limiting
// or Upstash Redis when traffic spans multiple serverless instances.
const buckets = new Map<string, Bucket>();

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function pruneIfLarge() {
  if (buckets.size < 5000) return;
  const now = Date.now();
  buckets.forEach((bucket, key) => {
    if (bucket.resetAt <= now) buckets.delete(key);
  });
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  pruneIfLarge();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  current.count += 1;
  if (current.count > maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimitsForTest() {
  buckets.clear();
}

export function apiRateLimiter(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const ip = getClientIp(req);
  const path = req.path || "";
  const isAuth =
    path.includes("/auth/google") ||
    path.includes("auth.email.") ||
    path.includes("auth.phone.");
  const maxRequests = isAuth ? 25 : 180;
  const result = checkRateLimit(
    `${isAuth ? "auth" : "api"}:${ip}`,
    maxRequests,
    60_000
  );
  if (!result.allowed) {
    res.setHeader("Retry-After", String(result.retryAfterSec));
    res.status(429).json({
      error: "Too many requests. Please wait before trying again.",
    });
    return;
  }
  next();
}
