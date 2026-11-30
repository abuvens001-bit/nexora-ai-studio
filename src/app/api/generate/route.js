import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;
const hits = new Map();

const instructions = {
  script: "Ты сценарист YouTube-канала NEXORA. Пиши живо, понятно, с сильным началом, логичной структурой и без выдуманных фактов. Если факт не уверен, отметь это.",
  ideas: "Ты креативный продюсер YouTube-канала NEXORA. Предлагай оригинальные, конкретные идеи о науке, технологиях, космосе, истории и загадках. Для каждой идеи укажи хук и краткий план.",
  research: "Ты исследователь и фактчекер. Разделяй подтверждённые факты, вероятные выводы и неизвестное. Не выдумывай источники и ссылки. Укажи, что требует дополнительной проверки.",
  titles: "Ты YouTube-редактор. Предложи привлекательные, но честные заголовки, без ложных обещаний и кликбейта, который искажает содержание.",
  general: "Ты полезный AI-помощник внутри NEXORA AI STUDIO. Отвечай точно, структурированно и на языке пользователя."
};

function error(message, status) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return error("Запрос отклонён проверкой источника.", 403);
    } catch {
      return error("Некорректный источник запроса.", 403);
    }
  }

  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const now = Date.now();
  const record = hits.get(ip) || { count: 0, start: now };
  if (now - record.start > WINDOW_MS) {
    record.count = 0;
    record.start = now;
  }
  record.count += 1;
  hits.set(ip, record);
  if (record.count > MAX_REQUESTS) {
    return error("Слишком много запросов. Подожди минуту и попробуй снова.", 429);
  }

  let body;
  try {
    const raw = await req.text();
    if (raw.length > 12_000) return error("Запрос слишком большой. Сократи текст.", 413);
    body = JSON.parse(raw);
  } catch {
    return error("Не удалось прочитать запрос.", 400);
  }

  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  const mode = typeof body?.mode === "string" ? body.mode : "general";
  if (!prompt) return error("Напиши запрос.", 400);
  if (prompt.length > 8_000) return error("Запрос слишком длинный (максимум 8000 символов).", 400);
  if (!Object.hasOwn(instructions, mode)) return error("Неизвестный режим генерации.", 400);

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  // Use the active fast FP8 variant by default; it is intended for lower-latency generation.
  const model = process.env.CLOUDFLARE_MODEL || "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
  if (!accountId || !token) return error("AI пока не настроен: проверь CLOUDFLARE_ACCOUNT_ID и CLOUDFLARE_API_TOKEN в Vercel.", 503);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  const startedAt = Date.now();
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: [
            { role: "system", content: instructions[mode] },
            { role: "user", content: prompt }
          ],
          max_tokens: 900,
          temperature: 0.7
        }),
        signal: controller.signal,
        cache: "no-store"
      }
    );

    const data = await response.json().catch(() => null);
    if (!response.ok || data?.success === false) {
      console.error("Workers AI request failed", {
        status: response.status,
        errors: data?.errors,
        elapsedMs: Date.now() - startedAt
      });
      if (response.status === 401 || response.status === 403) return error("Cloudflare отклонил доступ. Проверь API-токен и разрешения Workers AI.", 502);
      if (response.status === 429) return error("У AI-провайдера временно достигнут лимит запросов.", 503);
      return error("Провайдер AI временно не смог обработать запрос.", 502);
    }

    const text = data?.result?.response || data?.result?.output_text || data?.result?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) return error("AI вернул пустой ответ. Попробуй изменить запрос.", 502);
    console.info("Workers AI request completed", { model, elapsedMs: Date.now() - startedAt });
    return NextResponse.json({ text: text.trim(), model }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err?.name === "AbortError") {
      console.error("Workers AI request timed out", { model, elapsedMs: Date.now() - startedAt });
      return error("AI не успел ответить за 25 секунд. Попробуй более короткий запрос.", 504);
    }
    console.error("Workers AI network error", { model, elapsedMs: Date.now() - startedAt, message: err?.message });
    return error("Не удалось связаться с AI-провайдером.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
