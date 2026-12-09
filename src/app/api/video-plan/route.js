import { NextResponse } from "next/server";
import { extractProviderText, parseVideoPlan } from "../../../lib/video-plan.mjs";

export const runtime = "nodejs";
export const maxDuration = 60;

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 5;
const requestHits = new Map();

const SYSTEM = `Ты — сценарист, научный редактор и аудиопродюсер NEXORA. Верни ТОЛЬКО валидный JSON без Markdown:
{
 "title":"заголовок до 100 символов",
 "hook":"сильное начало",
 "voiceover":"полный связный текст диктора на русском для заданной длительности",
 "voiceDirection":"темп, интонация, паузы и произношение терминов",
 "scenes":[{"id":1,"duration":30,"narration":"фрагмент дикторского текста этой сцены","caption":"короткая экранная надпись","visualPrompt":"подробный англоязычный prompt для одного кинематографичного изображения, без текста и логотипов","motion":"slow push in","audioCue":"конкретный негромкий звуковой акцент"}],
 "factCheck":[]
}
ПРАВИЛА:
- Создай ровно столько сцен, сколько указано в запросе. Для каждой сцены — новый визуальный момент, narration, caption и visualPrompt.
- Суммарная длительность сцен должна быть примерно равна запрошенной; сервер точно подгонит общую длительность.
- narration всех сцен вместе должна соответствовать voiceover по смыслу и порядку.
- Для Shorts: быстрое начало, понятные короткие фразы и динамичная история.
- Для длинного видео: полноценная структура с введением, главами, переходами, объяснениями и заключением; не растягивай один факт повторениями.
- Не выдумывай даты, числа, цитаты, имена исследователей, открытия и источники. Различай факт, гипотезу и предположение; сомнительные детали добавляй в factCheck.
- visualPrompt — на английском, без текста, субтитров и логотипов. Звуковые подсказки должны быть негромкими.`; 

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
  const record = requestHits.get(ip) || { count: 0, start: now };
  if (now - record.start > WINDOW_MS) { record.count = 0; record.start = now; }
  record.count += 1;
  requestHits.set(ip, record);
  if (record.count > MAX_REQUESTS) return fail("Слишком много запросов на создание сценариев. Подожди минуту и попробуй снова.", 429);

  let body;
  try {
    const raw = await req.text();
    if (raw.length > 6000) return fail("Запрос слишком большой.", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Не удалось прочитать запрос.", 400);
  }

  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  const videoType = body?.videoType === "long" ? "long" : "short";
  const requestedDuration = Number(body?.durationSeconds);
  const durationSeconds = videoType === "short" ? Math.max(20, Math.min(90, Number.isFinite(requestedDuration) ? requestedDuration : 45)) : Math.max(180, Math.min(1200, Number.isFinite(requestedDuration) ? requestedDuration : 300));
  const sceneCount = Math.min(16, Math.max(3, Math.ceil(durationSeconds / 45)));
  if (!topic) return fail("Укажи тему видео.", 400);
  if (topic.length > 1200) return fail("Тема слишком длинная.", 400);

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const configuredModel = process.env.CLOUDFLARE_MODEL;
  const model = !configuredModel || configuredModel === "@cf/meta/llama-3.1-8b-instruct-fp8-fast"
    ? "@cf/qwen/qwen3.8-27b"
    : configuredModel;
  if (!accountId || !token) return fail("Текстовый AI не настроен. Проверь серверные CLOUDFLARE_ACCOUNT_ID и CLOUDFLARE_API_TOKEN.", 503);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Создай план NEXORA для темы: ${topic}. Тип: ${videoType === "short" ? "YouTube Shorts, вертикальный 9:16" : "длинное YouTube-видео, горизонтальный 16:9"}. Целевая длительность: ${durationSeconds} секунд. Создай ровно ${sceneCount} сцен, с разными визуальными моментами и логичной структурой.` }
        ],
        max_tokens: Math.min(5600, 1900 + sceneCount * 230),
        temperature: 0.35,
        chat_template_kwargs: { enable_thinking: false }
      }),
      signal: controller.signal,
      cache: "no-store"
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.success === false) {
      console.error("Video plan provider error", { status: response.status, errors: data?.errors });
      if (response.status === 401 || response.status === 403) return fail("Cloudflare отклонил доступ. Проверь Workers AI Read/Run у токена.", 502);
      if (response.status === 429) return fail("Достигнут лимит Workers AI. Попробуй позже.", 429);
      return fail("Текстовый AI временно не смог создать план.", 502);
    }

    const rawText = extractProviderText(data);
    if (!rawText) {
      const result = data?.result && typeof data.result === "object" ? data.result : {};
      console.error("Workers AI returned no text", {
        status: response.status,
        topLevelKeys: Object.keys(data || {}),
        resultKeys: Object.keys(result),
        providerSuccess: data?.success,
        providerErrors: data?.errors
      });
      return fail("Cloudflare вернул пустой текст вместо сценария. Это ошибка ответа AI-провайдера, а не темы ролика. Попробуй ещё раз; если повторится — пришли время ошибки.", 502);
    }
    const plan = parseVideoPlan(rawText, durationSeconds);
    if (!plan) {
      console.error("Video plan validation failed", {
        responseLength: rawText.length,
        responseStart: rawText.slice(0, 240)
      });
      return fail(`AI ответил, но сценарий не прошёл проверку структуры. Требуется ${sceneCount} сцен(ы), заголовок, хук и полный текст диктора. Попробуй ещё раз.`, 502);
    }
    if (plan.scenes.length !== sceneCount) return fail(`AI вернул ${plan.scenes.length} сцен вместо ${sceneCount}. Повтори запрос или выбери меньшую длительность.`, 502);
    return NextResponse.json({ plan, model, videoType, durationSeconds }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error?.name === "AbortError") return fail("AI не успел подготовить сценарий за 55 секунд. Попробуй ещё раз или выбери меньшую длительность. Если создаёшь длинное видео, начни с 3–5 минут.", 504);
    console.error("Video plan network error", error?.message);
    return fail("Не удалось связаться с AI-провайдером.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
