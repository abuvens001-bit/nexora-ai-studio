import test from "node:test";
import assert from "node:assert/strict";
import { parseYouTubeFeed } from "./youtube-feed.mjs";

test("parses official RSS items, dates and encoded summaries", () => {
  const xml = `<?xml version="1.0"?><rss><channel>
    <item><title><![CDATA[Creator tools &amp; updates]]></title>
    <link>https://blog.youtube/news-and-events/creator-tools/</link>
    <pubDate>Wed, 09 Dec 2026 10:00:00 GMT</pubDate>
    <description><![CDATA[<p>New tools &amp; features for creators.</p>]]></description></item>
  </channel></rss>`;
  const items = parseYouTubeFeed(xml);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Creator tools & updates");
  assert.equal(items[0].link, "https://blog.youtube/news-and-events/creator-tools/");
  assert.equal(items[0].date, "2026-12-09T10:00:00.000Z");
  assert.equal(items[0].summary, "New tools & features for creators.");
});

test("ignores external links and duplicate entries", () => {
  const item = `<item><title>Update</title><link>https://blog.youtube/post/</link></item>`;
  const xml = `<rss><channel>${item}${item}<item><title>Bad</title><link>https://example.com/</link></item></channel></rss>`;
  assert.equal(parseYouTubeFeed(xml).length, 1);
});

test("handles empty and malformed feeds safely", () => {
  assert.deepEqual(parseYouTubeFeed(""), []);
  assert.deepEqual(parseYouTubeFeed("<html>not an RSS feed</html>"), []);
});
