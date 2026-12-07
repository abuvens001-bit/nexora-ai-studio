import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const allowedDurations = new Set([5, 10]);
const allowedRatios = new Set(["720:1280", "1280:720"]);

function fail(message, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req) {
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
  if (!apiKey) return fail("Реальная генерация видео ещё не подключена. Добавь RUNWAYML_API_SECRET в Vercel Environment Variables.", 503);

  let body;
  try {
    const raw = await req.text();
    if (raw.length > 10_000) return fail("Запрос слишком большой.", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Не удалось прочитать запрос.", 400);
  }

  const promptText = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  const duration = Number(body?.duration || 5);
  const ratio = body?.ratio === "1280:720" ? "1280:720" : "720:1280";

  if (promptText.length < 20) return fail("Опиши сцену подробнее — минимум 20 символов.");
  if (promptText.length > 1800) return fail("Промпт слишком длинный — максимум 1800 символов.");
  if (!allowedDurations.has(duration)) return fail("Поддерживаемая длительность: 5 или 10 секунд.");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch("https://api.dev.runwayml.com/v1/text_to_video", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-Runway-Version": "2024-11-06"
      },
      body: JSON.stringify({
        model: "seedance2_5",
        promptText,
        ratio,
        duration,
        generateAudio: true
      }),
      signal: controller.signal,
      cache: "no-store"
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.error("Runway video creation failed", { status: response.status, detail: data?.error || data?.message });
      if (response.status === 401 || response.status === 403) return fail("Runway не принял API-ключ. Проверь RUNWAYML_API_SECRET.", 502);
      if (response.status === 429) return fail("Лимит запросов Runway достигнут. Попробуй позже.", 503);
      return fail(data?.error?.message || data?.message || "Провайдер не смог начать генерацию видео.", 502);
    }

    const taskId = data?.id;
    if (typeof taskId !== "string" || !taskId) {
      console.error("Runway returned an unexpected create response", { keys: Object.keys(data || {}) });
      return fail("Провайдер вернул неожиданный ответ без ID задачи.", 502);
    }
    return NextResponse.json({ taskId, status: "PENDING", model: "seedance2_5" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error?.name === "AbortError") return fail("Время ожидания ответа Runway истекло. Проверь статус позже и не запускай повторно сразу.", 504);
    console.error("Runway video creation network error", { message: error?.message });
    return fail("Не удалось связаться с Runway.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
