import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import rehypeRaw from "rehype-raw";

const site = process.env.SITE_URL || "https://languagefinds.com";
const base = process.env.BASE_PATH || "/";

function absolutePage(path) {
  const origin = site.replace(/\/$/, "");
  const prefix = base === "/" ? "" : base.replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${origin}${prefix}${suffix}`;
}

function rehypePrefixBase() {
  const prefix = base === "/" ? "" : base.replace(/\/$/, "");
  return (tree) => {
    if (!prefix) return;
    const visit = (node) => {
      if (node.type === "element" && node.properties) {
        for (const attr of ["href", "src"]) {
          const value = node.properties[attr];
          if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
            node.properties[attr] = prefix + value;
          }
        }
      }
      for (const child of node.children || []) visit(child);
    };
    visit(tree);
  };
}

export default defineConfig({
  site,
  base,
  trailingSlash: "always",
  integrations: [
    sitemap({
      filter: (page) => !page.includes("/submit/") && !page.includes("japanese-vocabulary-quiz.html"),
      customPages: [absolutePage("/tools/japanese-vocabulary-quiz/")],
    }),
  ],
  redirects: {
    "/search/": "/resources/",
    "/feed/": "/feed.xml",
    "/blog/page/1/": "/blog/",
  },
  markdown: {
    rehypePlugins: [rehypeRaw, rehypePrefixBase],
  },
});
