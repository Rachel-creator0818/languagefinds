# Language Finds

A static rebuild of [languagefinds.com](https://languagefinds.com/): a directory of language-learning resources, language hubs, and the reviews and guides. The public copy stays in English. Resources live in JSON files, guides live in Markdown, and the site is built with [Astro](https://astro.build/).

The old WordPress HTML export is kept in [`legacy/wordpress-export/`](legacy/wordpress-export/). It is not what the site serves. `scripts/extract_from_export.py` can regenerate the JSON and Markdown from that export.

## Preview

```bash
npm install
npm run dev
```

Open the URL Astro prints (usually http://localhost:4321/).

```bash
npm run build
npm run preview
```

`npm run build` writes the site to `dist/`.

By default the site is built for the domain root (`BASE_PATH=/`, `SITE_URL=https://languagefinds.com`). GitHub’s project-site preview uses a subpath; see below.

## Add a resource

1. Copy `src/data/resources/englishclub.json` to a new file. The filename must match `id` (`src/data/resources/your-id.json`).
2. Fill in the fields from the real resource. Do not invent an entry.
   - `id` becomes `/resources/#resource-{id}` and `/resources/{id}/`.
   - `order` controls directory order (lower comes first).
   - `languages` use codes such as `en`, `ja`, `ko`, `fr`, `de`, `es`.
   - `categories` are practice tasks: `shadowing`, `writing`, `grammar`, `reading`, `listening`, `speaking`, `vocabulary`, and so on.
   - `formats` include `website`, `course`, `reading`, `youtube`, `podcast`, `app`.
   - `cost` is `public`, `free`, `trial`, or `check`, with a human `costLabel`.
   - `kinds` is `learn` for language study, or `tools` for everyday utilities. A resource can list both.
   - `listing` stays `"editorial"` unless it is a paid listing (see below).
3. Put the screenshot in `public/media/uploads/...` and point `image` at that path, starting with `/media/`.
4. To feature it on a language hub, add the id to `featured` or `collection` in `src/data/languages.json`.

## Add a guide

1. Add `src/content/guides/your-slug.md`. The filename is the public URL (`/your-slug/`).
2. Front matter:

```yaml
---
title: "Title"
description: "One or two sentences."
date: 2026-12-08
categories:
  - japanese
---
```

Category slugs: `japanese`, `korean`, `french`, `english`, `spanish`, `learn-better`.

3. Add the slug to `posts` in `src/data/categories.json` and to `src/data/blog-order.json` (the blog lists that order, ten posts per page).

## Deploy

### GitHub Pages

This repo includes `.github/workflows/pages.yml`. It builds with:

- `BASE_PATH=/languagefinds/`
- `SITE_URL=https://rachel-creator0818.github.io`

After the workflow is on `main`, set the repository’s Pages source to **GitHub Actions** (Settings → Pages). That one-time switch is required. Until then, Pages keeps serving whatever was last published from the branch, which will not be this build.

The preview is then `https://rachel-creator0818.github.io/languagefinds/`.

### Cloudflare Pages

- Build command: `npm run build`
- Output directory: `dist`
- Environment: `BASE_PATH=/` and `SITE_URL=https://languagefinds.com` (or leave them unset; those are the defaults)

Do not change DNS as part of setup. Publishing the Pages project does not point `languagefinds.com` at it.

`public/_redirects` covers `/feed/`, `/search/`, and `/japanese-vocabulary-quiz.html` on Cloudflare. Astro also writes HTML redirects for `/feed/`, `/search/`, and `/blog/page/1/`.

## Point languagefinds.com at this site later

The live WordPress host stays authoritative until you choose to cut over. This repository does not change DNS.

1. Merge this project and confirm the Pages preview.
2. When you are ready to leave WordPress, attach `languagefinds.com` in Cloudflare Pages or as a GitHub Pages custom domain.
3. For that production build set `BASE_PATH=/` and `SITE_URL=https://languagefinds.com`. A custom domain is served from the root, not from `/languagefinds/`.
4. At the registrar, point DNS at the host you picked (CNAME or nameservers). Do that yourself.
5. Check the domain, then retire the WordPress host.

## Paid listings

No payment is wired up. The hook is:

- Public page: `/submit/`. The form is disabled and sends nothing.
- Each resource has `"listing": "editorial"`. A paid entry uses `"listing": "paid"`. Detail pages and directory cards show a “Paid listing” label when that value is set.
- Later, replace the disabled form with your payment and review step. On approval, add a JSON file under `src/data/resources/` with `listing` set to `paid`. Nothing else in the directory has to change.

## URL notes

Kept from the WordPress site:

- `/`, `/resources/`, `/resources/#resource-{id}`, and the directory filters (`kind`, `category`, `format`, `language`, `cost`, `q`)
- `/languages-ja/`, `/languages-ko/`, `/languages-fr/`, `/languages-en/`, `/languages-es/`, `/languages-de/`
- Guide URLs at the site root, `/blog/`, `/blog/page/2/`, `/blog/page/3/`
- `/category/japanese/`, `/korean/`, `/french/`, `/english/`, `/spanish/`, `/learn-better/`
- `/tools/`, `/tools/japanese-kana-game/`, `/tools/japanese-vocabulary-quiz/`
- `/japanese-vocabulary-quiz.html` still redirects to the quiz

Different from WordPress:

- `/resources/{id}/` is new. The old site only had anchors on `/resources/`. Those anchors still work.
- `/about/` was linked in the old navigation and returned 404. It is now a short page using the site’s existing public lines.
- `/submit/` is new and does not take payment.
- `/feed/` was the WordPress RSS URL. The feed is now `/feed.xml` (with a redirect from `/feed/`).
- `/search/` redirects to `/resources/`.
- WordPress paths such as `/wp-json/`, `/wp-admin/`, author archives, and comment feeds are not part of this site.
- Google Site Kit / analytics tags from the export were not copied.

`legacy/wordpress-export/` is the November 2026 static dump the content was taken from.
