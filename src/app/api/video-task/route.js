import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 15;

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return fail("Запрос отклонён проверкой источника.", 403);
    } catch {
      return fail("Некорректный источник запроса.", 403);
    }
  }

  const apiKey = process.env.RUNWAYML_API_SECRET;
  if (!apiKey) return fail("RUNWAYML_API_SECRET не настроен в Vercel.", 503);
  const taskId = new URL(req.url).searchParams.get("id") || "";
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(taskId)) return fail("Некорректный ID задачи.");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`https://api.dev.runwayml.com/v1/tasks/${encodeURIComponent(taskId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-Runway-Version": "2024-11-06"
      },
      signal: controller.signal,
      cache: "no-store"
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.error("Runway task lookup failed", { status: response.status, taskId });
      return fail(response.status === 404 ? "Задача не найдена." : "Не удалось получить статус генерации.", response.status === 404 ? 404 : 502);
    }

    const status = String(data?.status || "UNKNOWN").toUpperCase();
    const output = data?.output || {};
    const findVideoUrl = (value, depth = 0) => {
      if (depth > 5 || value == null) return null;
      if (typeof value === "string") return /^https:\/\//i.test(value) && /\.(mp4|mov|webm)(\?|$)/i.test(value) ? value : null;
      if (Array.isArray(value)) {
        for (const item of value) {
          const found = findVideoUrl(item, depth + 1);
          if (found) return found;
        }
        return null;
      }
      if (typeof value === "object") {
        for (const key of ["url", "video_url", "videoUrl", "uri"]) {
          const found = findVideoUrl(value[key], depth + 1);
          if (found) return found;
        }
        for (const [key, nested] of Object.entries(value)) {
          if (["url", "video_url", "videoUrl", "uri"].includes(key)) continue;
          const found = findVideoUrl(nested, depth + 1);
          if (found) return found;
        }
      }
      return null;
    };
    const videoUrl = findVideoUrl(output);
    return NextResponse.json({
      taskId,
      status,
      videoUrl: status === "SUCCEEDED" || status === "COMPLETED" ? videoUrl : null,
      failure: status === "FAILED" ? (data?.failure || data?.error || "Генерация завершилась с ошибкой.") : null
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error?.name === "AbortError") return fail("Не удалось получить статус вовремя.", 504);
    console.error("Runway task poll network error", { message: error?.message });
    return fail("Ошибка соединения при проверке статуса.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
