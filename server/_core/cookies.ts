import type { CookieOptions, Request } from "express";

function isSecureRequest(req: Request) {
  if (req.protocol === "https") return true;

  // Only trust x-forwarded-proto when running behind a known reverse proxy
  // (Vercel sets VERCEL=1; self-hosted deployments can opt in via TRUST_PROXY=true).
  const trustProxy =
    process.env.VERCEL === "1" || process.env.TRUST_PROXY === "true";
  if (!trustProxy) return false;

  const forwardedProto = req.headers["x-forwarded-proto"];
  if (!forwardedProto) return false;

  const protoList = Array.isArray(forwardedProto)
    ? forwardedProto
    : forwardedProto.split(",");

  return protoList.some(proto => proto.trim().toLowerCase() === "https");
}

export function getSessionCookieOptions(req: Request): CookieOptions {
  const secure = isSecureRequest(req);

  return {
    httpOnly: true,
    path: "/",
    // Same-origin app + API: "lax" blocks cross-site POST CSRF without breaking OAuth callbacks.
    sameSite: "lax",
    secure,
  };
}
