import type { APIRoute } from "astro";
import { getGuides, guideSlug } from "../lib/content";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const GET: APIRoute = async ({ site }) => {
  const guides = await getGuides();
  const origin = site ?? new URL("https://languagefinds.com");
  const base = import.meta.env.BASE_URL;
  const channelLink = new URL(base, origin).toString();
  const items = guides
    .map((guide) => {
      const slug = guideSlug(guide.id);
      const link = new URL(`${base}${slug}/`, origin).toString();
      return `<item>
        <title>${escapeXml(guide.data.title)}</title>
        <link>${escapeXml(link)}</link>
        <guid>${escapeXml(link)}</guid>
        <pubDate>${guide.data.date.toUTCString()}</pubDate>
        <description>${escapeXml(guide.data.description)}</description>
      </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Language Finds</title>
    <link>${escapeXml(channelLink)}</link>
    <description>Language learning tools, thoughtful reviews, and small ways to practise with real content.</description>
    ${items}
  </channel>
</rss>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
