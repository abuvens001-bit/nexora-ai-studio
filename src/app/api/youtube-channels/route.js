import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 0;

function decodeXml(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function tag(entry, name) {
  const match = entry.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i"));
  return match ? decodeXml(match[1]) : "";
}

async function readChannel(channelId) {
  const url = "https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(channelId);
  let response;
  try {
    response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NEXORA-AI-Studio/1.0)",
        "Accept": "application/atom+xml, application/xml, text/xml"
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12000)
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new Error("YouTube не ответил за 12 секунд. Попробуй обновить канал позже.");
    }
    throw new Error("Не удалось связаться с YouTube RSS. Проверь доступность YouTube и попробуй позже.");
  }
  if (!response.ok) {
    throw new Error("YouTube RSS вернул HTTP " + response.status + ". Возможен временный лимит или недоступность ленты.");
  }
  const xml = await response.text();
  if (!/<feed[\s>]/i.test(xml)) {
    throw new Error("YouTube вернул ответ в неизвестном формате вместо RSS-ленты.");
  }
  const title = tag(xml, "title");
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].slice(0, 5);
  return entries.map(([_, entry]) => {
    const videoId = tag(entry, "yt:videoId");
    const linkMatch = entry.match(/<link[^>]+href=["']([^"']+)["']/i);
    return {
      channelTitle: title || channelId,
      videoId,
      title: tag(entry, "title"),
      published: tag(entry, "published").slice(0, 10),
      link: linkMatch?.[1] || (videoId ? "https://www.youtube.com/watch?v=" + videoId : "")
    };
  }).filter(item => item.videoId && item.title && item.link.startsWith("https://www.youtube.com/"));
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 }); }
  const ids = Array.isArray(body?.channelIds) ? [...new Set(body.channelIds)] : [];
  if (!ids.length || ids.length > 8 || ids.some(id => typeof id !== "string" || !/^UC[A-Za-z0-9_-]{22}$/.test(id))) {
    return NextResponse.json({ error: "Укажи от 1 до 8 корректных YouTube Channel ID." }, { status: 400 });
  }
  try {
    const groups = await Promise.all(ids.map(readChannel));
    const items = groups.flat().sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
    return NextResponse.json({ items, fetchedAt: new Date().toISOString(), source: "YouTube public RSS" }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    return NextResponse.json({ error: error?.message || "Не удалось получить RSS-ленты YouTube." }, { status: 502 });
  }
}
