function decode(value = "") {
  return String(value)
    .replace(/<!\\[CDATA\\[/g, "")
    .replace(/\\]\\]>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function textOnly(value = "") {
  return decode(value).replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim();
}

function tagValue(xml, name) {
  const escaped = name.replace(/[.*+?^{}()|[\\]\\\\]/g, "\\\\$&");
  const match = xml.match(new RegExp(`<(?:[\\w.-]+:)?${escaped}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escaped}\\s*>`, "i"));
  return match?.[1] || "";
}

export function parseYouTubeFeed(xml, limit = 20) {
  if (typeof xml !== "string" || !xml.trim()) return [];
  const items = [];
  const pattern = /<item\\b[^>]*>([\\s\\S]*?)<\\/item>/gi;
  let match;
  while ((match = pattern.exec(xml)) && items.length < limit) {
    const entry = match[1];
    const title = textOnly(tagValue(entry, "title"));
    const link = textOnly(tagValue(entry, "link"));
    const rawDate = tagValue(entry, "pubDate") || tagValue(entry, "published") || tagValue(entry, "updated") || tagValue(entry, "date");
    const description = tagValue(entry, "description") || tagValue(entry, "summary") || tagValue(entry, "encoded");
    if (!title || !link.startsWith("https://blog.youtube/")) continue;
    if (items.some(item => item.link === link)) continue;
    const parsedDate = rawDate ? new Date(textOnly(rawDate)) : null;
    items.push({
      title,
      link,
      date: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : "",
      summary: textOnly(description).slice(0, 260)
    });
  }
  return items;
}
