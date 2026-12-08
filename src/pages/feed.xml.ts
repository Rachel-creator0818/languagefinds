import type { APIRoute } from "astro";
import { categories, getGuides, guideSlug } from "../lib/content";
import { absUrl, resolveSite } from "../lib/seo";

export const prerender = true;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const GET: APIRoute = async ({ site }) => {
  const origin = resolveSite(site);
  const labels = new Map(categories.map((category) => [category.slug, category.label]));
  const guides = [...(await getGuides())].sort(
    (left, right) => right.data.date.getTime() - left.data.date.getTime(),
  );
  const self = absUrl(origin, "/feed.xml");
  const home = absUrl(origin, "/");
  const newest = guides[0]?.data.date ?? new Date();
  const items = guides
    .map((guide) => {
      const link = absUrl(origin, `/${guideSlug(guide.id)}/`);
      const categoriesXml = guide.data.categories
        .map((slug) => `        <category>${escapeXml(labels.get(slug) || slug)}</category>`)
        .join("\n");
      return `      <item>
        <title>${escapeXml(guide.data.title)}</title>
        <link>${escapeXml(link)}</link>
        <guid isPermaLink="true">${escapeXml(link)}</guid>
        <pubDate>${guide.data.date.toUTCString()}</pubDate>
        <description>${escapeXml(guide.data.description)}</description>
${categoriesXml}
      </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Language Finds</title>
    <link>${escapeXml(home)}</link>
    <atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml"/>
    <description>Language learning tools, thoughtful reviews, and small ways to practise with real content.</description>
    <language>en</language>
    <lastBuildDate>${newest.toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
