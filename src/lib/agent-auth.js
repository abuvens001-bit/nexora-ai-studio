import { timingSafeEqual } from "node:crypto";

function equalSecret(provided, expected) {
  const a = Buffer.from(provided || "");
  const b = Buffer.from(expected || "");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function authorizeAgent(request) {
  const expected = process.env.NEXORA_AGENT_TOKEN;
  if (!expected || expected.length < 32) {
    return { ok: false, status: 503, error: "Agent integration is not configured." };
  }

  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  const provided = match?.[1] || "";

  if (!equalSecret(provided, expected)) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  return { ok: true };
}

export function agentError(auth) {
  return Response.json(
    { error: auth.error },
    {
      status: auth.status,
      headers: {
        "Cache-Control": "no-store",
        "WWW-Authenticate": auth.status === 401 ? 'Bearer realm="NEXORA AI Studio"' : undefined
      }
    }
  );
}
