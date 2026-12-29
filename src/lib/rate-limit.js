import { createHash } from "node:crypto";

const localWindows = new Map();
const script = "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return count";

function getClientKey(request, namespace) {
  const forwarded = request.headers.get("x-vercel-forwarded-for")
    || request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")
    || "unknown";
  const ip = forwarded.split(",")[0].trim().slice(0, 80);
  const digest = createHash("sha256").update(ip).digest("hex").slice(0, 32);
  return `nexora:rate:${namespace}:${digest}`;
}

export async function isRateLimited(request, { namespace, maxRequests, windowMs }) {
  const key = getClientKey(request, namespace);
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    try {
      const response = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify([["EVAL", script, "1", key, String(windowMs)]]),
        cache: "no-store"
      });
      if (!response.ok) return true;
      const payload = await response.json();
      const count = Number(payload?.[0]?.result);
      return !Number.isFinite(count) || count > maxRequests;
    } catch {
      // Fail closed when a configured distributed limiter is unavailable.
      return true;
    }
  }

  // Development fallback only. Serverless instances do not share this map.
  const now = Date.now();
  const record = localWindows.get(key);
  if (!record || now - record.start >= windowMs) {
    localWindows.set(key, { count: 1, start: now });
    if (localWindows.size > 5000) {
      for (const [entryKey, entry] of localWindows) {
        if (now - entry.start >= windowMs) localWindows.delete(entryKey);
      }
    }
    return false;
  }
  record.count += 1;
  return record.count > maxRequests;
}
