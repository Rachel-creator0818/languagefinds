import { withBase } from "./paths";

export const BRAND = "Language Finds";
export const DEFAULT_DESCRIPTION =
  "Language learning tools, thoughtful reviews, and small ways to practise with real content.";
export const DEFAULT_SHARE_IMAGE = "/og-default.png";
export const DEFAULT_SHARE_ALT = "Language Finds";
export const LOGO_IMAGE = "/favicon.png";

/** Full document title, including the brand, stays within this length when we append a purpose. */
const TITLE_LIMIT = 70;

export type JsonLdNode = Record<string, unknown>;

export function resolveSite(site: URL | undefined): URL {
  return site ?? new URL("https://languagefinds.com");
}

export function documentTitle(title: string): string {
  const cleaned = title.replace(/\s+/g, " ").trim().replace(/\.+$/, "");
  if (!cleaned || cleaned === BRAND) return BRAND;
  if (cleaned.endsWith(` - ${BRAND}`) || cleaned.endsWith(` | ${BRAND}`)) return cleaned;
  return `${cleaned} - ${BRAND}`;
}

/** Use the resource name, and its purpose when the combined title still fits. */
export function resourceDocumentTitle(name: string, purpose?: string): string {
  const cleanName = name.replace(/\s+/g, " ").trim();
  const cleanPurpose = (purpose ?? "").replace(/\s+/g, " ").trim().replace(/\.+$/, "");
  if (!cleanPurpose) return cleanName;
  const combined = `${cleanName}: ${cleanPurpose}`;
  if (`${combined} - ${BRAND}`.length <= TITLE_LIMIT) return combined;
  return cleanName;
}

export function metaDescription(text: string, max = 160): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return DEFAULT_DESCRIPTION;
  if (cleaned.length <= max) return cleaned;
  const cut = cleaned.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const base = (space > 80 ? cut.slice(0, space) : cut).replace(/[.,;:\s]+$/, "");
  return `${base}…`;
}

export function absUrl(site: URL, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(withBase(path), site).toString();
}

/** HTML pages keep a trailing slash. Files such as feed.xml do not. Query strings are dropped. */
export function canonicalUrl(site: URL, pathname: string): string {
  const url = new URL(pathname || "/", site);
  url.search = "";
  url.hash = "";
  const leaf = url.pathname.split("/").pop() ?? "";
  if (!leaf.includes(".") && !url.pathname.endsWith("/")) url.pathname += "/";
  return url.toString();
}

export function siteRoot(site: URL): string {
  return absUrl(site, "/");
}

export function imageMime(path: string): string | undefined {
  const clean = path.split("?")[0].toLowerCase();
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".gif")) return "image/gif";
  if (clean.endsWith(".svg")) return "image/svg+xml";
  return undefined;
}

function omitEmpty(node: JsonLdNode): JsonLdNode {
  return Object.fromEntries(
    Object.entries(node).filter(([, value]) => value !== undefined && value !== ""),
  );
}

export function organizationNode(site: URL): JsonLdNode {
  const root = siteRoot(site);
  const logo = absUrl(site, LOGO_IMAGE);
  return {
    "@type": "Organization",
    "@id": `${root}#organization`,
    name: BRAND,
    url: root,
    description: DEFAULT_DESCRIPTION,
    logo: {
      "@type": "ImageObject",
      "@id": `${root}#logo`,
      url: logo,
      contentUrl: logo,
      width: 192,
      height: 192,
      caption: BRAND,
    },
  };
}

export function websiteNode(site: URL): JsonLdNode {
  const root = siteRoot(site);
  // The directory form searches with ?q=. There is no ?s= search URL.
  const searchTarget = `${absUrl(site, "/resources/")}?q={search_term_string}`;
  return {
    "@type": "WebSite",
    "@id": `${root}#website`,
    url: root,
    name: BRAND,
    description: DEFAULT_DESCRIPTION,
    inLanguage: "en",
    publisher: { "@id": `${root}#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: searchTarget,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function webPageNode(options: {
  site: URL;
  canonical: string;
  title: string;
  description: string;
  pageType?: string;
  image?: string;
  mainEntityId?: string;
}): JsonLdNode {
  const root = siteRoot(options.site);
  return omitEmpty({
    "@type": options.pageType ?? "WebPage",
    "@id": `${options.canonical}#webpage`,
    url: options.canonical,
    name: options.title,
    description: metaDescription(options.description, 320),
    isPartOf: { "@id": `${root}#website` },
    inLanguage: "en",
    publisher: { "@id": `${root}#organization` },
    primaryImageOfPage: options.image
      ? { "@type": "ImageObject", url: options.image }
      : undefined,
    image: options.image,
    mainEntity: options.mainEntityId ? { "@id": options.mainEntityId } : undefined,
  });
}

export function breadcrumbNode(
  canonical: string,
  items: { name: string; url: string }[],
): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    "@id": `${canonical}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function itemListNode(
  canonical: string,
  name: string,
  items: { name: string; url: string }[],
  id = "itemlist",
  start = 0,
): JsonLdNode {
  return {
    "@type": "ItemList",
    "@id": `${canonical}#${id}`,
    name,
    numberOfItems: items.length,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: start + index + 1,
      name: item.name,
      url: item.url,
    })),
  };
}

export function articleNode(input: {
  site: URL;
  canonical: string;
  title: string;
  description: string;
  published: string;
  modified: string;
  image: string;
  section?: string;
}): JsonLdNode {
  const root = siteRoot(input.site);
  const logo = absUrl(input.site, LOGO_IMAGE);
  return omitEmpty({
    "@type": "Article",
    "@id": `${input.canonical}#article`,
    headline: input.title,
    description: metaDescription(input.description, 320),
    datePublished: input.published,
    dateModified: input.modified,
    image: [input.image],
    inLanguage: "en",
    articleSection: input.section,
    mainEntityOfPage: { "@id": `${input.canonical}#webpage` },
    author: {
      "@type": "Organization",
      "@id": `${root}#organization`,
      name: BRAND,
    },
    publisher: {
      "@type": "Organization",
      "@id": `${root}#organization`,
      name: BRAND,
      logo: {
        "@type": "ImageObject",
        url: logo,
      },
    },
  });
}

function applicationCategory(categories: string[], formats: string[]): string {
  const tokens = new Set([...categories, ...formats]);
  if (tokens.has("images")) return "DesignApplication";
  if (tokens.has("audio")) return "MultimediaApplication";
  return "UtilitiesApplication";
}

export function directoryEntryNode(input: {
  canonical: string;
  name: string;
  description: string;
  sameAs?: string;
  image?: string;
  cost: string;
  kinds: string[];
  languageNames: string[];
  categories: string[];
  formats: string[];
  topics: string[];
}): JsonLdNode {
  const free = input.cost === "free" || input.cost === "public" ? true : undefined;
  const teaches =
    input.languageNames.length > 0 && input.languageNames.length <= 6
      ? input.languageNames
      : undefined;
  const toolOnly = input.kinds.includes("tools") && !input.kinds.includes("learn");
  if (toolOnly) {
    return omitEmpty({
      "@type": "SoftwareApplication",
      "@id": `${input.canonical}#resource`,
      name: input.name,
      description: metaDescription(input.description, 320),
      url: input.canonical,
      image: input.image,
      applicationCategory: applicationCategory(input.categories, input.formats),
      operatingSystem: "Web",
      sameAs: input.sameAs,
      isAccessibleForFree: free,
    });
  }
  return omitEmpty({
    "@type": "LearningResource",
    "@id": `${input.canonical}#resource`,
    name: input.name,
    description: metaDescription(input.description, 320),
    url: input.canonical,
    image: input.image,
    learningResourceType: input.topics.length ? input.topics.slice(0, 6) : undefined,
    teaches,
    sameAs: input.sameAs,
    isAccessibleForFree: free,
    inLanguage: "en",
  });
}

export function webApplicationNode(input: {
  canonical: string;
  name: string;
  description: string;
  image?: string;
}): JsonLdNode {
  return omitEmpty({
    "@type": "WebApplication",
    "@id": `${input.canonical}#app`,
    name: input.name,
    description: metaDescription(input.description, 320),
    url: input.canonical,
    image: input.image,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
  });
}

export function jsonLdScript(graph: JsonLdNode[]): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replace(/</g, "\\u003c");
}
