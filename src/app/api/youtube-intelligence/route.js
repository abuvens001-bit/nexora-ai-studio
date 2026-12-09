import { NextResponse } from "next/server";
import { parseYouTubeFeed } from "../../../lib/youtube-feed.mjs";

export const runtime = "nodejs";
export const revalidate = 0;

const FEED_URL = "https://blog.youtube/rss/";

export async function GET() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(FEED_URL, {
      headers: { "User-Agent": "NEXORA-AI-Studio/1.0" },
      cache: "no-store",
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`Official YouTube RSS returned HTTP ${response.status}`);
    const xml = await response.text();
    const items = parseYouTubeFeed(xml, 20);
    if (!items.length) throw new Error("Official YouTube RSS returned no parseable entries.");
    return NextResponse.json(
      { items, source: "YouTube Official Blog RSS", fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch (error) {
    console.error("YouTube intelligence feed error", { message: error?.message });
    return NextResponse.json(
      { error: "Не удалось получить публикации из официальной RSS-ленты YouTube. Попробуй позже." },
      { status: error?.name === "AbortError" ? 504 : 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
