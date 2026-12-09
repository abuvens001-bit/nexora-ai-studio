import { authorizeAgent, agentError } from "../../../../../lib/agent-auth.js";
import { POST as generateWithStudio } from "../../../generate/route.js";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request) {
  const auth = authorizeAgent(request);
  if (!auth.ok) return agentError(auth);

  let raw;
  try {
    raw = await request.text();
  } catch {
    return Response.json({ error: "Could not read request body." }, { status: 400 });
  }

  if (raw.length > 12_000) {
    return Response.json({ error: "Request body is too large." }, { status: 413 });
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!body || typeof body.prompt !== "string" || !body.prompt.trim()) {
    return Response.json({ error: "A non-empty prompt is required." }, { status: 400 });
  }

  const forwarded = new Request(new URL("/api/generate", request.url), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      prompt: body.prompt,
      mode: typeof body.mode === "string" ? body.mode : "general"
    })
  });

  const result = await generateWithStudio(forwarded);
  const payload = await result.json().catch(() => ({ error: "Generation failed." }));

  return Response.json(payload, {
    status: result.status,
    headers: { "Cache-Control": "no-store" }
  });
}
