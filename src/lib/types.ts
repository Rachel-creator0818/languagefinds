export interface Resource {
  id: string;
  order: number;
  name: string;
  purpose: string;
  description: string;
  audience: string;
  tryThis: string;
  accessNotes: string[];
  cost: string;
  costLabel: string;
  kinds: string[];
  languages: string[];
  uiLanguages: string[];
  categories: string[];
  formats: string[];
  tags: string[];
  url: string;
  domain: string;
  captured: string;
  image: string;
  imageAlt: string;
  search: string;
  /** editorial entries are written by Language Finds. A future paid listing uses "paid". */
  listing: "editorial" | "paid";
}

export interface LanguageHub {
  code: string;
  slug: string;
  name: string;
  endonym: string;
  pageTitle: string;
  headline: string;
  intro: string;
  searchPlaceholder: string;
  tasks: { href: string; label: string }[];
  guidanceTitle: string;
  guidance: string;
  note: string;
  featured: string[];
  collectionTitle: string;
  collectionIntro: string;
  collection: string[];
}

export interface HomeLink {
  href: string;
  label?: string;
  title?: string;
  blurb?: string;
  action?: string;
}

export interface CategoryRecord {
  slug: string;
  label: string;
  description: string;
  posts: string[];
}
