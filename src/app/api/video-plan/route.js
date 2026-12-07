import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const SYSTEM = `Ты режиссёр и научный редактор NEXORA. Верни только валидный JSON без markdown:
{
 "title":"короткий заголовок",
 "hook":"хук до 12 слов",
 "voiceover":"цельный русский текст диктора на 25-45 секунд",
 "scenes":[
  {"id":1,"duration":8,"narration":"фрагмент дикторского текста для сцены","caption":"короткая экранная надпись","visualPrompt":"подробный англоязычный prompt для фотореалистичного кинематографичного изображения 9:16; один ясный момент, без текста и логотипов","motion":"slow push in"},
  {"id":2,"duration":8,"narration":"...","caption":"...","visualPrompt":"...","motion":"slow pan"},
  {"id":3,"duration":8,"narration":"...","caption":"...","visualPrompt":"...","motion":"slow pull back"}
 ],
 "factCheck":["что проверить перед публикацией"]
}
Правила:
- Сделай ровно 3 сцены, каждая 6-12 секунд.
- Суммарная длительность примерно 25-35 секунд.
- Сцены должны визуально различаться и развивать одну историю.
- Не добавляй надписи внутрь visualPrompt; текст будет наложен отдельно.
- Не выдумывай даты, цифры, цитаты, научные результаты и источники.
- Если тема содержит конкретное спорное утверждение, сформулируй осторожно и внеси проверку в factCheck.
- Дикторский текст должен быть естественным, динамичным, без длинных предложений.
- Сохраняй хронологию и причинно-следственные связи.`;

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

    const rawText = data?.result?.response || data?.result?.output_text || data?.result?.choices?.[0]?.message?.content;
    if (typeof rawText !== "string" || !rawText.trim()) return fail("AI вернул пустой план.", 502);
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    let plan;
    try {
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      plan = JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      console.error("Video plan JSON parse failed");
      return fail("AI составил план в неверном формате. Нажми «Создать план» ещё раз.", 502);
    }

    if (!Array.isArray(plan.scenes) || plan.scenes.length !== 3 ||
        !plan.scenes.every(s => typeof s.visualPrompt === "string" && typeof s.caption === "string")) {
      return fail("План неполный: AI не вернул три корректные сцены. Попробуй ещё раз.", 502);
    }
    plan.scenes = plan.scenes.map((scene, index) => ({
      id: index + 1,
      duration: Math.min(12, Math.max(6, Number(scene.duration) || 8)),
      narration: String(scene.narration || ""),
      caption: String(scene.caption || "").slice(0, 90),
      visualPrompt: String(scene.visualPrompt || "").slice(0, 1800),
      motion: String(scene.motion || "slow push in")
    }));
    return NextResponse.json({ plan, model }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error?.name === "AbortError") return fail("AI не успел подготовить план за 25 секунд.", 504);
    console.error("Video plan network error", error?.message);
    return fail("Не удалось связаться с AI-провайдером.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
