import { NextResponse } from "next/server";
import { extractProviderText, parseVideoPlan } from "../../../lib/video-plan.mjs";

export const runtime = "nodejs";
export const maxDuration = 30;

const SYSTEM = `Ты — сценарист, научный редактор и аудиопродюсер NEXORA Shorts. Верни ТОЛЬКО валидный JSON без Markdown и комментариев:
{
 "title":"заголовок до 80 символов",
 "hook":"сильный хук до 12 слов",
 "voiceover":"цельный текст диктора на русском, примерно 25-35 секунд",
 "voiceDirection":"как читать текст: темп, интонация, паузы и произношение имён/терминов",
 "scenes":[
  {"id":1,"duration":9,"narration":"точный фрагмент общей озвучки этой сцены","caption":"короткая экранная надпись","visualPrompt":"подробный англоязычный prompt для фотореалистичного изображения 9:16, один ясный момент, без текста и логотипов","motion":"slow push in","audioCue":"конкретный негромкий звуковой эффект или музыкальный акцент, синхронизированный с кадром"},
  {"id":2,"duration":9,"narration":"...","caption":"...","visualPrompt":"...","motion":"slow pan","audioCue":"..."},
  {"id":3,"duration":9,"narration":"...","caption":"...","visualPrompt":"...","motion":"slow pull back","audioCue":"..."}
 ],
 "factCheck":["конкретное утверждение, которое требует дополнительной проверки; если спорных утверждений нет — пустой массив"]
}
ОБЯЗАТЕЛЬНЫЕ ПРАВИЛА ФАКТОВ:
- Сначала мысленно выдели главные проверяемые утверждения темы и проверь логическую и научную корректность ответа. Не подменяй объяснение красивой, но ложной историей.
- Не соглашайся с ошибочной предпосылкой пользователя: мягко исправь её в сценарии.
- Не выдумывай даты, числа, цитаты, имена исследователей, эксперименты, открытия, исследования и источники.
- Не называй факт проверенным, если у тебя нет основания это утверждать. Не придумывай URL и названия публикаций.
- Различай установленный факт, научную гипотезу и предположение. Для спорных/неуверенных деталей используй осторожную формулировку и добавляй конкретный пункт в factCheck.
- Объясняй причины корректно: не смешивай корреляцию и причинность, не упрощай до ошибки, не используй ложные аналогии.
- Если тема научная, используй точные термины, но сразу объясняй их простыми словами.
ПРАВИЛА СЦЕНАРИЯ И АУДИО:
- Ровно 3 сцены, каждая 6-12 секунд; суммарно 25-35 секунд.
- voiceover — единый текст, narration трёх сцен вместе должен передавать тот же текст в том же порядке, без пропусков и повторов.
- Пиши для широкой аудитории YouTube Shorts: понятно с первого прослушивания, живо, без канцелярита и длинных предложений.
- Начинай с интриги или неожиданного факта, не трать первые секунды на приветствие.
- У каждой сцены должен быть свой визуальный момент и конкретная звуковая подсказка (audioCue): атмосферный фон, короткий эффект или акцент. Не предлагай громкие/резкие звуки.
- voiceDirection должен задавать естественную дикторскую подачу и паузы.
- visualPrompt — на английском, без надписей, субтитров и логотипов; текст накладывается отдельно.
- Не вставляй в озвучку фразы вроде «согласно источникам», если источник реально не указан.
- Не заполняй factCheck общими фразами. Добавляй только то, что действительно нужно проверить перед публикацией.`;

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

  let body;
  try {
    const raw = await req.text();
    if (raw.length > 6000) return fail("Запрос слишком большой.", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Не удалось прочитать запрос.", 400);
  }

  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  if (!topic) return fail("Укажи тему видео.", 400);
  if (topic.length > 1200) return fail("Тема слишком длинная.", 400);

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const model = process.env.CLOUDFLARE_MODEL || "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
  if (!accountId || !token) return fail("Текстовый AI не настроен. Проверь серверные CLOUDFLARE_ACCOUNT_ID и CLOUDFLARE_API_TOKEN.", 503);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Создай план NEXORA Shorts по теме: ${topic}. Вертикальное видео 9:16. Сделай сильное начало и визуальную историю с нарастанием интереса.` }
        ],
        max_tokens: 1800,
        temperature: 0.35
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
    const plan = parseVideoPlan(rawText);
    if (!plan) {
      console.error("Video plan validation failed", {
        responseLength: rawText.length,
        responseStart: rawText.slice(0, 240)
      });
      return fail("AI ответил, но сценарий не прошёл проверку структуры. Повтори попытку: модель должна вернуть заголовок, хук, озвучку и ровно 3 сцены.", 502);
    }
    return NextResponse.json({ plan, model }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error?.name === "AbortError") return fail("AI не успел подготовить план за 25 секунд.", 504);
    console.error("Video plan network error", error?.message);
    return fail("Не удалось связаться с AI-провайдером.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
