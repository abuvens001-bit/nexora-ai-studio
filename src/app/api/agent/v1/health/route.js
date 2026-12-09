import { authorizeAgent, agentError } from "../../../../../lib/agent-auth.js";

export const runtime = "nodejs";

export async function GET(request) {
  const auth = authorizeAgent(request);
  if (!auth.ok) return agentError(auth);

  return Response.json(
    {
      service: "NEXORA AI Studio Agent API",
      status: "ok",
      version: "1",
      capabilities: ["health", "generate"],
      generationModes: ["general", "video", "script", "ideas", "research", "titles", "seo"],
      note: "Generation is synchronous and may take up to 25 seconds."
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
