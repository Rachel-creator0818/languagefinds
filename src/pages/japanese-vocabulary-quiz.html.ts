import type { APIRoute } from "astro";
import { absUrl, resolveSite } from "../lib/seo";

export const prerender = true;

/** Legacy WordPress URL. Cloudflare also 301s this path in public/_redirects. */
export const GET: APIRoute = ({ site }) => {
  const target = absUrl(resolveSite(site), "/tools/japanese-vocabulary-quiz/");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Japanese Vocabulary Quiz - Language Finds</title>
<meta name="robots" content="noindex, follow" />
<link rel="canonical" href="${target}" />
<meta http-equiv="refresh" content="0; url=${target}" />
</head>
<body>
<p><a href="${target}">Open the Japanese Vocabulary Quiz</a></p>
</body>
</html>`;
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
};
