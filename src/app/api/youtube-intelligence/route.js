import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 0;

const FEED_URL = "https://blog.youtube/feed/";

function clean(value = "") {
  return value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

export async function GET() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(FEED_URL, {
      headers: { "User-Agent": "NEXORA-AI-Studio/1.0 (+https://nexora-ai-studio.vercel.app)" },
      cache: "no-store",
      signal: controller.signal
    });
    if (!response.ok) throw new Error("Official YouTube feed is temporarily unavailable.");
    const html = await response.text();
    const items = [];
    const pattern = /<h[23][^>]*>\s*<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>\s*<\/h[23]>/gi;
    let match;
    while ((match = pattern.exec(html)) && items.length < 20) {
      const link = match[1].startsWith("/") ? "https://blog.youtube" + match[1] : match[1];
      const title = clean(match[2]);
      if (!title || !link.startsWith("https://blog.youtube/")) continue;
      const tail = html.slice(pattern.lastIndex, pattern.lastIndex + 1800);
      const dateMatch = tail.match(/<time[^>]*>([\s\S]*?)<\/time>|<[^>]*class=["'][^"']*date[^"']*["'][^>]*>([\s\S]*?)<\//i);
      const summaryMatch = tail.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      if (!items.some(item => item.link === link)) {
        items.push({ title, link, date: clean(dateMatch?.[1] || dateMatch?.[2] || ""), summary: clean(summaryMatch?.[1] || "").slice(0, 260) });
      }
    }
    return NextResponse.json({ items, source: "YouTube Official Blog", fetchedAt: new Date().toISOString() }, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" }
    });
  } catch (error) {
    console.error("YouTube intelligence feed error", error?.message);
    return NextResponse.json({ error: "Не удалось получить официальную ленту YouTube. Попробуй позже." }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
