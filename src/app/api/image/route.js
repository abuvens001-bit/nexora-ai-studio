import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 3;
const hits = new Map();
const MODEL = "@cf/black-forest-labs/flux-2-klein-9b";

function fail(message, status) {
  return NextResponse.json({ error: message }, { status });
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

  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const now = Date.now();
  const record = hits.get(ip) || { count: 0, start: now };
  if (now - record.start > WINDOW_MS) { record.count = 0; record.start = now; }
  record.count += 1;
  hits.set(ip, record);
  if (record.count > MAX_REQUESTS) return fail("Лимит генерации изображений: 3 запроса в минуту. Попробуй позже.", 429);

  let body;
  try {
    const raw = await req.text();
    if (raw.length > 5000) return fail("Запрос слишком большой.", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Не удалось прочитать запрос.", 400);
  }

  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return fail("Добавь описание изображения.", 400);
  if (prompt.length > 2048) return fail("Описание должно быть короче 2048 символов.", 400);

  const aspectRatio = body?.aspectRatio === "16:9" ? "16:9" : "9:16";
  const width = aspectRatio === "16:9" ? 1344 : 768;
  const height = aspectRatio === "16:9" ? 768 : 1344;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) return fail("Генератор изображений не настроен. Нужны Cloudflare Workers AI credentials на сервере.", 503);

  const enhancedPrompt = [
    prompt,
    "Create one coherent, premium-quality cinematic still for a professional educational documentary.",
    "Photorealistic materials and lighting, physically plausible details, strong subject readability, deliberate composition, natural depth, crisp focal subject, rich but realistic color grading.",
    "No captions, no typography, no letters, no logos, no watermark, no borders, no split panels, no collage, no UI elements.",
    "Keep the main subject clearly inside the frame and leave clean visual space where useful for later video captions."
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 50_000);
  try {
    // FLUX.2 [klein] expects multipart/form-data, including prompt-only requests.
    const form = new FormData();
    form.set("prompt", enhancedPrompt);
    form.set("width", String(width));
    form.set("height", String(height));
    form.set("guidance", "4");
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
        signal: controller.signal,
        cache: "no-store"
      }
    );

    const data = await response.json().catch(() => null);
    if (!response.ok || data?.success === false) {
      console.error("Workers AI image request failed", { status: response.status, errors: data?.errors });
      if (response.status === 401 || response.status === 403) return fail("Cloudflare отклонил доступ. Проверь разрешение Workers AI Read/Run у серверного токена.", 502);
      if (response.status === 429) return fail("Достигнут лимит Cloudflare Workers AI. Попробуй позже.", 503);
      return fail("Провайдер изображений временно не смог выполнить запрос.", 502);
    }

    const image = data?.result?.image;
    if (typeof image !== "string" || !image.length) return fail("Cloudflare вернул пустое изображение.", 502);
    return NextResponse.json(
      { image: `data:image/png;base64,${image}`, model: MODEL, aspectRatio },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err?.name === "AbortError") return fail("Генерация изображения заняла слишком много времени.", 504);
    console.error("Workers AI image network error", { message: err?.message });
    return fail("Не удалось связаться с Cloudflare Workers AI.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
