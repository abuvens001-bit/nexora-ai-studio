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
  const response = await fetch(url, {
    headers: { "User-Agent": "NEXORA-AI-Studio/1.0" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error("Один из каналов временно недоступен.");
  const xml = await response.text();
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
  if (!ids.length || ids.length > 8 || ids.some(id => typeof id !== "string" || !/^[A-Za-z0-9_-]{20,30}$/.test(id))) {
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
