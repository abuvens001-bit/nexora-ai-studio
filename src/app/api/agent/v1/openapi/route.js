import { NextResponse } from "next/server";

export const runtime = "nodejs";

const document = {
  openapi: "3.1.0",
  info: {
    title: "NEXORA AI Studio Agent API",
    version: "1.0.0",
    description:
      "A narrowly scoped API for an explicitly authorized ChatGPT integration. It can check service health and request text-based NEXORA content generation. It cannot access account settings, project files, credentials, billing, or deployment controls."
  },
  servers: [{ url: "https://nexora-ai-studio-indol.vercel.app" }],
  security: [{ bearerAuth: [] }],
  paths: {
    "/api/agent/v1/health": {
      get: {
        operationId: "checkNexoraAgentHealth",
        summary: "Check NEXORA AI Studio connection",
        responses: {
          "200": {
            description: "Connection is active",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    service: { type: "string" },
                    status: { type: "string" },
                    version: { type: "string" },
                    capabilities: { type: "array", items: { type: "string" } },
                    generationModes: { type: "array", items: { type: "string" } },
                    note: { type: "string" }
                  }
                }
              }
            }
          },
          "401": { description: "Missing or invalid bearer token" },
          "503": { description: "Integration is not configured" }
        }
      }
    },
    "/api/agent/v1/generate": {
      post: {
        operationId: "generateNexoraContent",
        summary: "Generate text or a video production brief",
        description:
          "Creates text with the configured Cloudflare Workers AI provider. Video mode creates a production brief and storyboard, not a rendered video.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["prompt"],
                properties: {
                  prompt: { type: "string", minLength: 1, maxLength: 8000 },
                  mode: {
                    type: "string",
                    enum: ["general", "video", "script", "ideas", "research", "titles", "seo"],
                    default: "general"
                  }
                }
              }
            }
          }
        },
        responses: {
          "200": {
            description: "Generated content",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    model: { type: "string" }
                  }
                }
              }
            }
          },
          "400": { description: "Invalid request" },
          "401": { description: "Missing or invalid bearer token" },
          "413": { description: "Request too large" },
          "502": { description: "AI provider error" },
          "503": { description: "AI provider or integration is not configured" },
          "504": { description: "Generation timed out" }
        }
      }
    }
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "NEXORA_AGENT_TOKEN"
      }
    }
  }
};

export async function GET() {
  return NextResponse.json(document, {
    headers: { "Cache-Control": "public, max-age=300" }
  });
}
