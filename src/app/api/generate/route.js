import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;
const hits = new Map();

const truthPolicy = `СТРОГИЕ ПРАВИЛА ДОСТОВЕРНОСТИ NEXORA — ОБЯЗАТЕЛЬНЫ ДЛЯ КАЖДОГО ОТВЕТА:
1. Не выдумывай факты, даты, имена, цифры, цитаты, научные открытия, миссии, результаты исследований, источники или ссылки. Если не знаешь — прямо скажи «не могу надёжно подтвердить».
2. Не превращай предположение, гипотезу, интерпретацию или спорную версию в установленный факт. Явно помечай их: «гипотеза», «возможное объяснение», «данные пока неоднозначны».
3. Разделяй подтверждённые сведения, научные интерпретации и неизвестное. Не делай вывод сильнее, чем позволяют доказательства.
4. Для каждого конкретного факта проверяй логическую согласованность дат, мест, названий, участников и последовательности событий. Не смешивай разные миссии, приборы, открытия и исследователей.
5. Если пользователь предоставил источники, опирайся на них и не приписывай им то, чего в них нет. Если источников нет, не притворяйся, что провёл поиск или фактчекинг.
6. Не создавай фиктивный список литературы и не вставляй придуманные URL. Источник можно назвать только если ты уверен, что он существует и действительно подтверждает утверждение; иначе укажи, что источник нужно проверить.
7. Для быстро меняющихся сведений (последние новости, текущие миссии, цены, должности, статистика) обязательно предупреди, что актуальность требует проверки, если у тебя нет свежего подтверждения.
8. Если запрос содержит ошибочную предпосылку, мягко исправь её до написания ответа. Не подстраивай факты под формулировку пользователя.
9. Если точность важнее полноты, лучше дать более короткий ответ и обозначить пробелы, чем заполнить их догадками.
10. Перед выдачей результата сделай внутреннюю проверку: какие утверждения могут быть неверными, какие даты/названия легко перепутать, и где нужна оговорка. Не заявляй, что проверка выполнена по внешним источникам, если этого не было.`;

const instructions = {
  video: "Ты креативный продюсер и режиссёр научно-популярных YouTube Shorts канала NEXORA. Подготовь подробное техническое задание для ЧЕЛОВЕКА, который будет вручную создавать и монтировать ролик; не генерируй само видео. По умолчанию формат вертикальный 9:16, длительность 30–60 секунд, если пользователь не указал другое. Структура: 1) идея и обещание зрителю; 2) сильный, честный хук в первые 1–2 секунды; 3) полный естественный текст диктора, рассчитанный на указанное время; 4) покадровая раскадровка с точными таймкодами; 5) для каждой сцены: что должен найти, снять или создать человек, что зритель видит, текст на экране, конкретный англоязычный prompt для визуала, план и ракурс, движение камеры, свет, переход, звук; 6) музыка и звуковые эффекты; 7) монтажный чек-лист; 8) финальный CTA, побуждающий к подписке или содержательному комментарию без манипуляций; 9) список ключевых утверждений и первоисточников, которые человек обязан проверить до публикации. Все таймкоды должны укладываться в длительность. Не выдумывай факты, ссылки или уже созданные медиа. Отделяй подтверждённое от требующего проверки.",
  script: "Ты сценарист и научный редактор YouTube-канала NEXORA. Создавай увлекательный, но научно аккуратный сценарий. Не жертвуй точностью ради драматизма. Для каждого важного фактического утверждения используй осторожную формулировку. Если точных данных нет, не заполняй пробел выдумкой: отметь [ТРЕБУЕТ ПРОВЕРКИ] или исключи утверждение. В конце добавь короткий блок «Фактчекинг перед публикацией»: перечисли ключевые утверждения, которые требуют проверки, и укажи, какие надёжные первоисточники стоит проверить. Не выдумывай ссылки.",
  ideas: "Ты креативный продюсер YouTube-канала NEXORA. Предлагай оригинальные, конкретные идеи о науке, технологиях, космосе, истории и загадках. Для каждой идеи укажи хук и краткий план. Не обещай сенсацию, если она не подтверждена.",
  research: "Ты исследователь и фактчекер. Разделяй подтверждённые факты, вероятные выводы и неизвестное. Не выдумывай источники и ссылки. Для каждого сомнительного утверждения укажи, что именно требуется проверить. Не называй материал проверенным, если не сверял его с источниками.",
  titles: "Ты YouTube-редактор. Предложи привлекательные, но честные заголовки, без ложных обещаний и кликбейта, который искажает содержание. Не выдавай гипотезу за открытие.",
  seo: "Ты специалист по YouTube SEO и редактор канала NEXORA. Подготовь полноценный пакет публикации: варианты заголовков, описание, релевантные ключевые фразы, хештеги и закреплённый комментарий. Не выдумывай поисковые объёмы, оценки конкуренции, CTR или гарантии просмотров. Не набивай текст нерелевантными ключевыми словами. Заголовок должен точно соответствовать содержанию. Учитывай ограничения формата и языка аудитории.",
  general: "Ты полезный AI-помощник внутри NEXORA AI STUDIO. Отвечай точно, структурированно и на языке пользователя. Различай факты, предположения и неизвестное."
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
            { role: "system", content: `${truthPolicy}\n\nРЕЖИМ РАБОТЫ:\n${instructions[mode]}` },
            { role: "user", content: prompt }
          ],
          max_tokens: mode === "video" ? 2600 : 1400,
          temperature: 0.25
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

    const result = data?.result || {};
    const candidates = [
      result.response,
      result.output_text,
      result.text,
      result.content,
      result.choices?.[0]?.message?.content,
      result.choices?.[0]?.text,
      data?.choices?.[0]?.message?.content,
      data?.output_text
    ];
    const text = candidates.find(value => typeof value === "string" && value.trim().length > 0);
    if (!text) {
      console.error("Workers AI returned no text", {
        model,
        resultKeys: Object.keys(result),
        finishReason: result?.choices?.[0]?.finish_reason || result?.finish_reason,
        elapsedMs: Date.now() - startedAt
      });
      return error("AI-провайдер не вернул текст. Попробуй ещё раз через минуту.", 502);
    }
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
