import crypto from "node:crypto";
import { put } from "@vercel/blob";
import { ENV } from "./_core/env";

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const key = appendHashSuffix(normalizeKey(relKey));

  // Primary: Vercel Blob storage when BLOB_READ_WRITE_TOKEN is configured.
  if (ENV.blobReadWriteToken) {
    const body =
      typeof data === "string"
        ? data
        : Buffer.isBuffer(data)
          ? data
          : Buffer.from(data);

    const blob = await put(key, body, {
      access: "public",
      contentType,
      token: ENV.blobReadWriteToken,
    });

    return { key: blob.pathname, url: blob.url };
  }

  // Secondary legacy path if Forge storage keys are explicitly present.
  if (ENV.forgeApiUrl && ENV.forgeApiKey) {
    const forgeUrl = ENV.forgeApiUrl.replace(/\/+$/, "");
    const presignUrl = new URL("v1/storage/presign/put", `${forgeUrl}/`);
    presignUrl.searchParams.set("path", key);

    const presignResp = await fetch(presignUrl, {
      headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
    });

    if (!presignResp.ok) {
      const msg = await presignResp.text().catch(() => presignResp.statusText);
      throw new Error(`Storage presign failed (${presignResp.status}): ${msg}`);
    }

    const { url: s3Url } = (await presignResp.json()) as { url: string };
    if (!s3Url) throw new Error("Storage backend returned empty presign URL");

    const blob =
      typeof data === "string"
        ? new Blob([data], { type: contentType })
        : new Blob([data as BlobPart], { type: contentType });

    const uploadResp = await fetch(s3Url, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: blob,
    });

    if (!uploadResp.ok) {
      throw new Error(`Storage upload failed (${uploadResp.status})`);
    }

    return { key, url: `/fitness-storage/${key}` };
  }

  // Local / unprovisioned fallback: return an inline data URL for small WebP/PNG/JPEG assets.
  if (typeof data !== "string" && contentType.startsWith("image/")) {
    const base64 = Buffer.from(data).toString("base64");
    return { key, url: `data:${contentType};base64,${base64}` };
  }

  throw new Error(
    "Storage is not configured. Provision a Vercel Blob store (BLOB_READ_WRITE_TOKEN)."
  );
}

export async function storageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  return { key, url: `/fitness-storage/${key}` };
}
