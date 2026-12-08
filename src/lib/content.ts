import { getCollection, type CollectionEntry } from "astro:content";
import blogOrder from "../data/blog-order.json";
import categoriesData from "../data/categories.json";
import directory from "../data/directory.json";
import home from "../data/home.json";
import languagesData from "../data/languages.json";
import type { CategoryRecord, LanguageHub, Resource } from "./types";

export type Guide = CollectionEntry<"guides">;

const resourceModules = import.meta.glob("../data/resources/*.json", {
  eager: true,
});

function unwrapResource(mod: unknown): Resource {
  if (mod && typeof mod === "object" && "default" in mod) {
    return (mod as { default: Resource }).default;
  }
  return mod as Resource;
}

export const resources: Resource[] = Object.values(resourceModules)
  .map(unwrapResource)
  .sort((a, b) => a.order - b.order);

export const directoryPage = directory;
export const homePage = home;
export const languages = languagesData as LanguageHub[];
export const categories = categoriesData as CategoryRecord[];

export const PAGE_SIZE = 10;

export function resourceById(id: string): Resource | undefined {
  return resources.find((item) => item.id === id);
}

export function languageByCode(code: string): LanguageHub | undefined {
  return languages.find((item) => item.code === code);
}

export function categoryBySlug(slug: string): CategoryRecord | undefined {
  return categories.find((item) => item.slug === slug);
}

export function guideSlug(id: string): string {
  return id.replace(/\.md$/, "").split("/").pop() || id;
}

export async function getGuides(): Promise<Guide[]> {
  const guides = await getCollection("guides");
  const order = new Map(blogOrder.map((slug, index) => [slug, index]));
  return guides.sort((a, b) => {
    const left = order.get(guideSlug(a.id)) ?? 1000;
    const right = order.get(guideSlug(b.id)) ?? 1000;
    if (left !== right) return left - right;
    return b.data.date.getTime() - a.data.date.getTime();
  });
}

export async function guidesBySlug(): Promise<Map<string, Guide>> {
  const guides = await getGuides();
  return new Map(guides.map((guide) => [guideSlug(guide.id), guide]));
}

const LANGUAGE_ORDER = ["en", "ja", "ko", "fr", "de", "es", "zh", "pt", "it", "ru", "ar", "th", "vi", "id", "hi", "nl", "pl", "tr", "uk"];

export const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  ja: "Japanese",
  ko: "Korean",
  fr: "French",
  de: "German",
  es: "Spanish",
  zh: "Chinese",
  pt: "Portuguese",
  it: "Italian",
  ru: "Russian",
  ar: "Arabic",
  th: "Thai",
  vi: "Vietnamese",
  id: "Indonesian",
  hi: "Hindi",
  nl: "Dutch",
  pl: "Polish",
  tr: "Turkish",
  uk: "Ukrainian",
};

export const CATEGORY_LABELS: Record<string, string> = {
  shadowing: "Shadowing & repeat aloud",
  writing: "Writing & feedback",
  grammar: "Grammar & practice",
  reading: "Reading & news",
  listening: "Listening",
  speaking: "Speaking",
  vocabulary: "Vocabulary",
  pronunciation: "Pronunciation",
  dictionary: "Dictionaries",
  translation: "Translation",
  courses: "Courses",
  pdf: "PDF & documents",
  images: "Images & design",
  audio: "Audio & speech",
  conversion: "File conversion",
};

export const FORMAT_LABELS: Record<string, string> = {
  website: "Websites",
  course: "Courses",
  reading: "Reading libraries",
  youtube: "YouTube channels",
  podcast: "Podcasts",
  app: "Apps",
  video: "Video libraries",
  community: "Communities",
  extension: "Browser extensions",
};

export const COST_OPTIONS = [
  { value: "free-options", label: "Free resources / free options" },
  { value: "public", label: "Open search / free courses" },
  { value: "free", label: "Includes free options" },
  { value: "trial", label: "Trial / paid" },
  { value: "check", label: "Check current pricing" },
];

function uniqueTokens(pick: (resource: Resource) => string[]): string[] {
  const found = new Set<string>();
  for (const resource of resources) {
    for (const token of pick(resource)) found.add(token);
  }
  return [...found].sort((a, b) => {
    const left = LANGUAGE_ORDER.indexOf(a);
    const right = LANGUAGE_ORDER.indexOf(b);
    if (left === -1 && right === -1) return a.localeCompare(b);
    if (left === -1) return 1;
    if (right === -1) return -1;
    return left - right;
  });
}

export const studyLanguages = uniqueTokens((resource) => resource.languages);
export const uiLanguages = uniqueTokens((resource) => resource.uiLanguages);
export const practiceCategories = uniqueTokens((resource) => resource.categories);
export const formats = uniqueTokens((resource) => resource.formats);
