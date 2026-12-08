/** Prefix a site path with Astro's base ( "/" or "/languagefinds/" ). */
export function withBase(path: string): string {
  if (!path || /^(https?:|mailto:)/.test(path)) return path;
  const base = import.meta.env.BASE_URL;
  if (path.startsWith("#")) return `${base}${path}`;
  const normalized = path.startsWith("/") ? path.slice(1) : path;
  return `${base}${normalized}`;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function splitCount(label: string): { label: string; count: string } {
  const match = label.match(/^(.*?)(?:\s+)(\d+)$/);
  if (!match) return { label, count: "" };
  return { label: match[1].trim(), count: match[2] };
}
