import type { APIRoute } from "astro";
import { getGuides, guideSlug, languages, resources } from "../lib/content";
import { absUrl, DEFAULT_DESCRIPTION, resolveSite } from "../lib/seo";

export const prerender = true;

function link(site: URL, path: string, label: string, note?: string): string {
  const href = absUrl(site, path);
  return note ? `- [${label}](${href}): ${note}` : `- [${label}](${href})`;
}

export const GET: APIRoute = async ({ site }) => {
  const origin = resolveSite(site);
  const guides = await getGuides();
  const hubs = languages
    .map((language) => link(origin, `/${language.slug}/`, `${language.name} learning tools`, language.headline))
    .join("\n");
  const notes = guides
    .map((guide) => link(origin, `/${guideSlug(guide.id)}/`, guide.data.title, guide.data.description))
    .join("\n");
  const body = `# Language Finds

> ${DEFAULT_DESCRIPTION}

Language Finds lists language-learning resources, language hubs, and guides. The directory has ${resources.length} resources. Search it at ${absUrl(origin, "/resources/")}?q=

## Start here
${link(origin, "/", "Home", "Language learning tools")}
${link(origin, "/resources/", "Resource directory", "Tools, courses, reading, YouTube channels, and podcasts")}
${link(origin, "/blog/", "Guides and reviews", "Browse every note, newest first, or choose a language folder")}
${link(origin, "/about/", "About")}
${link(origin, "/feed.xml", "RSS feed")}

## Languages
${hubs}

## Tools
${link(origin, "/tools/", "Tools", "Free language-learning tools and practice games")}
${link(origin, "/tools/japanese-kana-game/", "Japanese Kana Game", "Learn and practise hiragana and katakana")}
${link(origin, "/tools/japanese-vocabulary-quiz/", "Japanese Vocabulary Quiz", "JLPT vocabulary practice from N5 to N1")}

## Guides
${notes}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
