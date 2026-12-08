#!/usr/bin/env python3
"""Pull Language Finds content out of the frozen WordPress HTML export.

Reads either ./wp-content (before the dump is archived) or
legacy/wordpress-export. Writes JSON, Markdown, the kana-game fragment,
and copies only the media files those pages reference into public/.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from urllib.parse import unquote, urljoin

from bs4 import BeautifulSoup
from markdownify import markdownify as to_markdown

ROOT = Path(__file__).resolve().parents[1]
EXPORT = ROOT if (ROOT / "wp-content").exists() else ROOT / "legacy" / "wordpress-export"
OUT = ROOT
PUBLIC = OUT / "public"
ASSETS: set[tuple[Path, str]] = set()

LANG_META = {
    "ja": {"name": "Japanese", "endonym": "日本語"},
    "ko": {"name": "Korean", "endonym": "한국어"},
    "fr": {"name": "French", "endonym": "Français"},
    "en": {"name": "English", "endonym": "English"},
    "es": {"name": "Spanish", "endonym": "Español"},
    "de": {"name": "German", "endonym": "Deutsch"},
    "zh": {"name": "Chinese", "endonym": "中文"},
    "pt": {"name": "Portuguese", "endonym": "Português"},
    "it": {"name": "Italian", "endonym": "Italiano"},
    "ru": {"name": "Russian", "endonym": "Русский"},
    "ar": {"name": "Arabic", "endonym": "العربية"},
    "th": {"name": "Thai", "endonym": "ไทย"},
    "vi": {"name": "Vietnamese", "endonym": "Tiếng Việt"},
    "id": {"name": "Indonesian", "endonym": "Bahasa Indonesia"},
    "hi": {"name": "Hindi", "endonym": "हिन्दी"},
    "nl": {"name": "Dutch", "endonym": "Nederlands"},
    "pl": {"name": "Polish", "endonym": "Polski"},
    "tr": {"name": "Turkish", "endonym": "Türkçe"},
    "uk": {"name": "Ukrainian", "endonym": "Українська"},
}

SKIP_SLUGS = {
    "blog",
    "category",
    "resources",
    "tools",
    "search",
    "feed",
    "about",
    "wp-content",
    "wp-includes",
}

CATEGORY_LABELS = {
    "japanese": "Japanese",
    "korean": "Korean",
    "french": "French",
    "english": "English",
    "spanish": "Spanish",
    "learn-better": "Learn Better",
}


def text(node) -> str:
    if node is None:
        return ""
    return re.sub(r"\s+", " ", node.get_text(" ", strip=True)).strip()


def tokens(value: str | None) -> list[str]:
    return [part for part in (value or "").split() if part]


def best_image_url(img) -> str:
    srcset = img.get("srcset") or ""
    best = None
    best_w = -1
    for part in srcset.split(","):
        bits = part.strip().split()
        if not bits:
            continue
        width = 0
        if len(bits) > 1 and bits[1].endswith("w"):
            try:
                width = int(bits[1][:-1])
            except ValueError:
                width = 0
        if width >= best_w:
            best_w = width
            best = bits[0]
    return best or img.get("src") or ""


def media_url(raw: str, page_url: str) -> str:
    if not raw:
        return ""
    absolute = urljoin(page_url, raw)
    absolute = unquote(absolute.split("?")[0].split("#")[0])
    marker = "wp-content/uploads/"
    if marker not in absolute and not raw.startswith("../") and "wp-content/uploads/" not in raw:
        return absolute
    if marker not in absolute:
        joined = urljoin(page_url, raw)
        absolute = unquote(joined.split("?")[0])
    if marker not in absolute:
        return raw
    rel = absolute.split(marker, 1)[1]
    source = EXPORT / "wp-content" / "uploads" / rel
    dest = f"media/uploads/{rel}"
    if source.exists():
        ASSETS.add((source, dest))
    return "/" + dest


def site_path(raw: str, page_url: str) -> str:
    if not raw:
        return ""
    absolute = urljoin(page_url, raw)
    if "wp-content/uploads/" in unquote(absolute):
        return media_url(raw, page_url)
    prefix = "https://languagefinds.com"
    if absolute.startswith(prefix):
        path = absolute[len(prefix) :] or "/"
        if not path.startswith("/"):
            path = "/" + path
        return path
    return absolute


def load(path: Path) -> BeautifulSoup:
    return BeautifulSoup(path.read_text(errors="ignore"), "html.parser")


def yaml_quote(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def copy_assets() -> None:
    logo = EXPORT / "wp-content/uploads/2026/08/c9ce0449-5718-4103-8485-39fa5b08d859.png"
    icon = EXPORT / "wp-content/uploads/2026/08/cropped-c9ce0449-5718-4103-8485-39fa5b08d859-192x192.png"
    if logo.exists():
        ASSETS.add((logo, "media/brand/language-finds.png"))
    if icon.exists():
        ASSETS.add((icon, "favicon.png"))
    for source, dest in sorted(ASSETS, key=lambda item: item[1]):
        target = PUBLIC / dest
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists() or target.stat().st_size != source.stat().st_size:
            shutil.copy2(source, target)


def extract_resources() -> list[dict]:
    page = "https://languagefinds.com/resources/"
    soup = load(EXPORT / "resources" / "index.html")
    resources = []
    for order, article in enumerate(soup.select("article.lf-card")):
        image = article.select_one("img")
        caption = [text(span) for span in article.select("figcaption span")]
        visit = article.select_one("a.lf-visit")
        details = article.select("details p")
        try_this = ""
        access_notes = []
        for paragraph in details:
            raw = text(paragraph)
            if raw.lower().startswith("try this:"):
                try_this = re.sub(r"^Try this:\s*", "", raw, flags=re.I)
            elif raw:
                access_notes.append(raw)
        tags = [text(span) for span in article.select(".lf-card__tags span")]
        cost_el = article.select_one(".lf-cost")
        resource_id = article.get("data-id")
        resources.append(
            {
                "id": resource_id,
                "order": order,
                "name": text(article.select_one("h3")),
                "purpose": text(article.select_one(".lf-card__purpose")),
                "description": text(article.select_one(".lf-card__description")),
                "audience": re.sub(r"^Good for:\s*", "", text(article.select_one(".lf-card__audience")), flags=re.I),
                "tryThis": try_this,
                "accessNotes": access_notes,
                "cost": article.get("data-cost") or "",
                "costLabel": text(cost_el),
                "kinds": tokens(article.get("data-kind")),
                "languages": tokens(article.get("data-langs")),
                "uiLanguages": tokens(article.get("data-ui")),
                "categories": tokens(article.get("data-category")),
                "formats": tokens(article.get("data-format")),
                "tags": tags,
                "url": visit.get("href") if visit else "",
                "domain": caption[0] if caption else "",
                "captured": caption[1] if len(caption) > 1 else "",
                "image": media_url(best_image_url(image), page) if image else "",
                "imageAlt": (image.get("alt") or "").strip() if image else "",
                "search": re.sub(r"\s+", " ", article.get("data-search") or "").strip(),
                "listing": "editorial",
            }
        )
    out_dir = OUT / "src" / "data" / "resources"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    for resource in resources:
        (out_dir / f"{resource['id']}.json").write_text(
            json.dumps(resource, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    return resources


def extract_directory_page() -> dict:
    soup = load(EXPORT / "resources" / "index.html")
    main = soup.find("main")
    title = text(main.find("h1")) if main else "Resources"
    paragraphs = [text(p) for p in main.find_all("p")] if main else []
    lede = next((p for p in paragraphs if "Tools, courses" in p), "")
    practice = next((p for p in paragraphs if p.startswith("See the website")), "")
    paths = []
    for node in main.select(".lf-path") if main else []:
        label = text(node.find(["strong", "h3", "b"])) or text(node)
        detail = text(node.find("small")) or text(node.find("p"))
        paths.append({"label": label, "detail": detail})
    # Fall back to the visible path cards if the class is nested differently.
    if not paths:
        paths = [
            {"label": "Find a resource", "detail": "Search directory"},
            {"label": "Build your study routine", "detail": "Shadowing, writing, grammar, reading, and listening"},
            {"label": "Get something done", "detail": "Translate, write, edit images, and work with files"},
        ]
    note = next((p for p in paragraphs if "Study tips and suitability" in p), "")
    updated = "22 Oct 2026"
    for p in paragraphs:
        match = re.search(r"updated\s+(.+)$", p)
        if match and "resources" in p:
            updated = match.group(1).strip(" .")
    data = {
        "title": title or "Resources",
        "headline": "The complete resource directory.",
        "lede": lede,
        "practice": practice,
        "paths": paths,
        "note": note,
        "updated": updated,
        "emptyTitle": "No resources match yet.",
        "emptyCopy": "Try a broader task or language, or clear the filters to see the full collection.",
    }
    (OUT / "src" / "data" / "directory.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return data


def extract_languages() -> list[dict]:
    hubs = []
    for code in ("ja", "ko", "fr", "en", "es", "de"):
        slug = f"languages-{code}"
        page = f"https://languagefinds.com/{slug}/"
        soup = load(EXPORT / slug / "index.html")
        main = soup.find("main")
        hero = main.select_one(".lf-hub-hero")
        headings = [text(h) for h in hero.find_all(["h1", "p"])] if hero else []
        headline = ""
        if hero:
            h1 = hero.find("h1")
            headline = text(h1)
        intro = text(main.select_one(".lf-hub-intro"))
        guidance = main.select_one(".lf-hub-guidance")
        guidance_title = text(guidance.find(["h2", "h3"])) if guidance else ""
        guidance_copy = ""
        if guidance:
            bits = [text(p) for p in guidance.find_all("p")]
            guidance_copy = bits[0] if bits else ""
        note = text(main.select_one(".lf-editor-note"))
        search = main.select_one(".lf-find input")
        placeholder = (search.get("placeholder") if search else "") or ""
        tasks = []
        for link in main.select(".lf-hub-tasks a"):
            tasks.append(
                {
                    "href": site_path(link.get("href") or "", page),
                    "label": text(link),
                }
            )
        featured = []
        for link in main.select("a.lf-text-link, a[href*='#resource-']"):
            href = link.get("href") or ""
            match = re.search(r"#resource-([a-z0-9-]+)", href)
            if match and "Study tips" in text(link) and match.group(1) not in featured:
                featured.append(match.group(1))
            if len(featured) == 3:
                break
        # Featured picks are the three study-tip links that sit in .lf-pick
        featured = []
        for pick in main.select(".lf-pick"):
            tip = pick.select_one("a[href*='#resource-']")
            if not tip:
                continue
            match = re.search(r"#resource-([a-z0-9-]+)", tip.get("href") or "")
            if match:
                featured.append(match.group(1))
        collection = []
        for link in main.select(".lf-name-list a"):
            match = re.search(r"#resource-([a-z0-9-]+)", link.get("href") or "")
            if match:
                collection.append(match.group(1))
        list_section = main.select_one(".lf-resource-list-section")
        collection_title = text(list_section.find(["h2", "h3"])) if list_section else ""
        collection_intro = ""
        if list_section:
            paragraph = list_section.find("p")
            collection_intro = text(paragraph)
        meta = LANG_META[code]
        hubs.append(
            {
                "code": code,
                "slug": slug,
                "name": meta["name"],
                "endonym": meta["endonym"],
                "pageTitle": text(soup.find("h1")) or f"{meta['name']} Learning Tools",
                "headline": headline,
                "intro": intro,
                "searchPlaceholder": placeholder,
                "tasks": tasks,
                "guidanceTitle": guidance_title,
                "guidance": guidance_copy,
                "note": note,
                "featured": featured,
                "collectionTitle": collection_title,
                "collectionIntro": collection_intro,
                "collection": collection,
                "headingsSeen": headings[:4],
            }
        )
    (OUT / "src" / "data" / "languages.json").write_text(
        json.dumps(hubs, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return hubs


def extract_home() -> dict:
    page = "https://languagefinds.com/"
    soup = load(EXPORT / "index.html")
    main = soup.find("main")
    description = ""
    meta = soup.find("meta", attrs={"name": "description"})
    if meta:
        description = meta.get("content") or ""
    hero = main.select_one(".lf-home-hero")
    headline_nodes = hero.find_all(["h1", "p"]) if hero else []
    hero_lines = [text(node) for node in (hero.find_all("h1") if hero else [])]
    # The visual headline is often split across elements inside h1.
    h1 = hero.find("h1") if hero else None
    if h1:
        parts = [text(child) for child in h1.find_all(["span", "em", "strong"]) if text(child)]
        if len(parts) >= 2:
            hero_lines = parts
        elif text(h1):
            hero_lines = [text(h1)]
    lede = text(hero.select_one(".lf-hero__copy") or hero.select_one("p")) if hero else ""
    search = hero.select_one("input") if hero else None
    languages = []
    for link in main.select("a.lf-language-link"):
        href = site_path(link.get("href") or "", page)
        label = text(link)
        match = re.search(r"languages-([a-z]{2})", href)
        count_match = re.search(r"(\d+)\s+resources", label)
        code = match.group(1) if match else ""
        meta = LANG_META.get(code, {"name": label, "endonym": ""})
        languages.append(
            {
                "code": code,
                "href": href,
                "name": meta["name"],
                "endonym": meta["endonym"],
                "countLabel": label,
                "count": int(count_match.group(1)) if count_match else None,
            }
        )
    practice_extra = []
    for link in main.select(".lf-task-extra a"):
        practice_extra.append({"href": site_path(link.get("href") or "", page), "label": text(link)})
    practice_tasks = []
    for link in main.select(".lf-task-list a"):
        practice_tasks.append({"href": site_path(link.get("href") or "", page), "label": text(link)})
    featured_heading = text(main.select_one("#featured-title"))
    featured_link = main.select_one(".lf-featured .lf-text-link")
    featured = []
    for pick in main.select(".lf-featured .lf-pick"):
        featured.append(pick.get("data-featured-id"))
    groups = []
    for group in main.select(".lf-editorial-group"):
        links = []
        for link in group.select("a.lf-article-link"):
            spans = [text(span) for span in link.find_all("span") if "lf-article-action" not in (span.get("class") or [])]
            action = text(link.select_one(".lf-article-action"))
            links.append(
                {
                    "href": site_path(link.get("href") or "", page),
                    "title": text(link.find("strong")),
                    "blurb": spans[0] if spans else "",
                    "action": action,
                }
            )
        groups.append({"title": text(group.find("h3")), "links": links})
    routine = main.select_one(".lf-routine")
    routine_links = []
    if routine:
        for link in routine.find_all("a"):
            routine_links.append({"href": site_path(link.get("href") or "", page), "label": text(link)})
    lang_section = main.select_one(".lf-languages")
    task_section = main.select_one(".lf-task-band")
    editorial = main.select_one(".lf-editorial")
    data = {
        "description": description,
        "heroLines": hero_lines,
        "lede": lede,
        "searchPlaceholder": (search.get("placeholder") if search else "") or "Search by tool name or what you want to practise",
        "searchNote": text(main.select_one(".lf-search-note")),
        "languagesHeading": text(lang_section.find("h2")) if lang_section else "Which language are you learning?",
        "languagesLede": text(lang_section.find("p")) if lang_section else "",
        "languages": languages,
        "practiceHeading": text(task_section.find("h2")) if task_section else "What would you like to practise?",
        "practiceLede": text(task_section.find("p")) if task_section else "",
        "practiceExtra": practice_extra,
        "practiceTasks": practice_tasks,
        "featuredHeading": featured_heading,
        "featuredHref": site_path(featured_link.get("href") or "", page) if featured_link else "/resources/",
        "featuredLinkLabel": text(featured_link) if featured_link else "Browse all 120 resources",
        "featuredNote": text(main.select_one(".lf-featured .lf-editor-note")),
        "featured": [item for item in featured if item],
        "editorialHeading": text(editorial.find("h2")) if editorial else "",
        "editorialLede": text(editorial.select_one(".lf-section-heading p")) if editorial else "",
        "editorialGroups": groups,
        "routineHeading": text(routine.find(["h2", "h3"])) if routine else "",
        "routineLede": text(routine.find("p")) if routine else "",
        "routineLinks": routine_links,
    }
    (OUT / "src" / "data" / "home.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return data


def category_map() -> dict[str, list[str]]:
    mapping: dict[str, list[str]] = {slug: [] for slug in CATEGORY_LABELS}
    for slug in CATEGORY_LABELS:
        soup = load(EXPORT / "category" / slug / "index.html")
        seen = []
        for link in soup.find_all("a"):
            href = link.get("href") or ""
            match = re.fullmatch(r"\.\./\.\./([a-z0-9-]+)/", href)
            slug_name = match.group(1) if match else ""
            if (
                slug_name
                and slug_name not in seen
                and slug_name not in CATEGORY_LABELS
                and slug_name not in SKIP_SLUGS
            ):
                seen.append(slug_name)
        mapping[slug] = seen
    return mapping


def prepare_post_html(content: BeautifulSoup, page_url: str) -> None:
    for tag in content.find_all(["script", "style", "svg", "noscript"]):
        tag.decompose()
    for ruby in content.find_all("ruby"):
        reading = text(ruby.find("rt"))
        for rt in ruby.find_all("rt"):
            rt.decompose()
        for rp in ruby.find_all("rp"):
            rp.decompose()
        base = text(ruby)
        replacement = f"{base}（{reading}）" if reading else base
        ruby.replace_with(replacement)
    for audio in content.find_all("audio"):
        src = ""
        if audio.get("src"):
            src = audio.get("src")
        else:
            source = audio.find("source")
            src = source.get("src") if source and source.get("src") else ""
        if not src:
            audio.decompose()
            continue
        # markdownify drops <audio>. A token survives and is restored after conversion.
        audio.replace_with(f"AUDIOFILE:{media_url(src, page_url)}")
    for img in content.find_all("img"):
        src = best_image_url(img)
        img["src"] = media_url(src, page_url)
        alt = re.sub(r"\s+", " ", img.get("alt") or "").strip()
        img.attrs = {"src": img["src"], "alt": alt}
    for link in content.find_all("a"):
        href = link.get("href") or ""
        if href:
            link["href"] = site_path(href, page_url)
        keep = {"href"}
        if link.get("rel"):
            # Keep sponsored/nofollow when the export recorded it.
            rel = " ".join(link.get("rel") or [])
            link.attrs = {"href": link.get("href", "")}
            if rel:
                link["rel"] = rel
        else:
            link.attrs = {key: link.get(key) for key in keep if link.get(key)}
    for figure in list(content.find_all("figure")):
        if "AUDIOFILE:" in figure.get_text():
            figure.unwrap()
            continue
        if figure.find("table"):
            figure.unwrap()
            continue
        img = figure.find("img")
        caption = figure.find("figcaption")
        if img:
            figure.insert_before(img)
        if caption and text(caption):
            note = BeautifulSoup(f"<p><em>{text(caption)}</em></p>", "html.parser")
            figure.insert_before(note)
        figure.decompose()


def extract_guides(categories: dict[str, list[str]]) -> list[str]:
    by_post: dict[str, list[str]] = {}
    for slug, posts in categories.items():
        for post in posts:
            by_post.setdefault(post, [])
            if slug not in by_post[post]:
                by_post[post].append(slug)
    guide_dir = OUT / "src" / "content" / "guides"
    if guide_dir.exists():
        shutil.rmtree(guide_dir)
    guide_dir.mkdir(parents=True)
    written = []
    for folder in sorted(EXPORT.iterdir()):
        if not folder.is_dir():
            continue
        index = folder / "index.html"
        if not index.exists():
            continue
        slug = folder.name
        if slug in SKIP_SLUGS or slug.startswith("languages-"):
            continue
        soup = load(index)
        content = None
        main = soup.find("main")
        if main:
            content = main.select_one(".entry-content")
        if content is None:
            continue
        # Skip pages whose body is only a short tools blurb.
        if slug == "tools":
            continue
        title_meta = soup.find("meta", property="og:title")
        title = (title_meta.get("content") if title_meta else "") or text(soup.find("h1"))
        description_meta = soup.find("meta", attrs={"name": "description"})
        description = (description_meta.get("content") if description_meta else "") or ""
        published = soup.find("meta", property="article:published_time")
        modified = soup.find("meta", property="article:modified_time")
        published_raw = (published.get("content") if published else "") or ""
        modified_raw = (modified.get("content") if modified else "") or ""
        image_meta = soup.find("meta", property="og:image")
        image = ""
        if image_meta and image_meta.get("content"):
            image = media_url(image_meta.get("content"), f"https://languagefinds.com/{slug}/")
        page_url = f"https://languagefinds.com/{slug}/"
        prepare_post_html(content, page_url)
        markdown = to_markdown(
            str(content),
            heading_style="ATX",
            bullets="-",
            strip=["div", "span", "section"],
        )
        markdown = markdown.replace("\r\n", "\n")
        markdown = re.sub(r"\n{3,}", "\n\n", markdown).strip() + "\n"
        def restore_audio(match: re.Match[str]) -> str:
            src = match.group(1).replace("\\_", "_")
            return f'<audio controls src="{src}"></audio>'

        markdown = re.sub(r"AUDIOFILE:(\S+)", restore_audio, markdown)
        date = published_raw[:10] if published_raw else "2026-01-01"
        updated = modified_raw[:10] if modified_raw else ""
        cats = by_post.get(slug, [])
        lines = [
            "---",
            f"title: {yaml_quote(title)}",
            f"description: {yaml_quote(description)}",
            f"date: {date}",
        ]
        if updated and updated != date:
            lines.append(f"updated: {updated}")
        lines.append("categories:")
        if cats:
            for cat in cats:
                lines.append(f"  - {cat}")
        else:
            lines.append("  []")
        if image:
            lines.append(f"image: {yaml_quote(image)}")
        lines.append("---")
        lines.append("")
        (guide_dir / f"{slug}.md").write_text("\n".join(lines) + markdown, encoding="utf-8")
        written.append(slug)
    missing = [slug for posts in categories.values() for slug in posts if slug not in written]
    if missing:
        raise SystemExit(f"Category posts missing markdown: {missing}")
    return written


def extract_categories(categories: dict[str, list[str]]) -> None:
    records = []
    for slug, label in CATEGORY_LABELS.items():
        soup = load(EXPORT / "category" / slug / "index.html")
        main = soup.find("main")
        description = ""
        meta = soup.find("meta", attrs={"name": "description"})
        if meta and meta.get("content"):
            description = meta.get("content")
        if not description and main:
            for paragraph in main.find_all("p"):
                value = text(paragraph)
                if value and "Language Finds" not in value and len(value) > 40 and "©" not in value:
                    description = value
                    break
        records.append(
            {
                "slug": slug,
                "label": label,
                "description": description
                or "Reviews, comparisons, and practical guides for choosing language learning tools.",
                "posts": categories[slug],
            }
        )
    (OUT / "src" / "data" / "categories.json").write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def extract_kana() -> None:
    soup = load(EXPORT / "tools" / "japanese-kana-game" / "index.html")
    page = soup.select_one(".lf-kana-page")
    if page is None:
        raise SystemExit("Kana game markup missing")
    target = OUT / "src" / "data" / "kana-game.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(str(page), encoding="utf-8")
    css_from = EXPORT / "wp-content/themes/language-finds/assets/css/kana-challenge.css"
    js_from = EXPORT / "wp-content/themes/language-finds/assets/js/kana-challenge.js"
    dest = PUBLIC / "tools" / "japanese-kana-game"
    dest.mkdir(parents=True, exist_ok=True)
    shutil.copy2(css_from, dest / "kana-challenge.css")
    shutil.copy2(js_from, dest / "kana-challenge.js")


def extract_vocab_quiz() -> None:
    source = EXPORT / "tools" / "japanese-vocabulary-quiz"
    dest = PUBLIC / "tools" / "japanese-vocabulary-quiz"
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(source, dest)


def extract_blog_order() -> list[str]:
    order: list[str] = []
    pages = [EXPORT / "blog" / "index.html", EXPORT / "blog" / "page" / "2" / "index.html", EXPORT / "blog" / "page" / "3" / "index.html"]
    for page in pages:
        if not page.exists():
            continue
        soup = load(page)
        for link in soup.find_all("a"):
            href = link.get("href") or ""
            # Blog index links are ../slug/ on page 1 and ../../../slug/ on later pages.
            simple = re.fullmatch(r"(?:\.\./)+([a-z0-9-]+)/", href)
            slug = simple.group(1) if simple else ""
            if slug and slug not in SKIP_SLUGS and slug not in CATEGORY_LABELS and not slug.startswith("languages-"):
                if slug not in order and (EXPORT / slug / "index.html").exists():
                    order.append(slug)
    (OUT / "src" / "data" / "blog-order.json").write_text(
        json.dumps(order, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return order


def extract_blog_intro() -> None:
    soup = load(EXPORT / "blog" / "index.html")
    main = soup.find("main")
    heading = text(main.find("h1")) if main else "All Language Finds"
    lede = ""
    if main:
        for paragraph in main.find_all("p"):
            value = text(paragraph)
            if "newest first" in value.lower() or "browse" in value.lower():
                lede = value
                break
    data = {
        "title": heading or "All Language Finds",
        "lede": lede or "Browse every note, newest first, or choose a language folder.",
    }
    (OUT / "src" / "data" / "blog.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main() -> None:
    if not (EXPORT / "resources" / "index.html").exists():
        raise SystemExit(f"WordPress export not found at {EXPORT}")
    (OUT / "src" / "data").mkdir(parents=True, exist_ok=True)
    resources = extract_resources()
    extract_directory_page()
    languages = extract_languages()
    extract_home()
    categories = category_map()
    extract_categories(categories)
    guides = extract_guides(categories)
    extract_blog_intro()
    blog_order = extract_blog_order()
    print(f"blog order: {len(blog_order)}")
    extract_kana()
    extract_vocab_quiz()
    copy_assets()
    print(f"export: {EXPORT}")
    print(f"resources: {len(resources)}")
    print(f"guides: {len(guides)}")
    print(f"languages: {len(languages)}")
    print(f"assets: {len(ASSETS)}")
    for hub in languages:
        print(f"  {hub['slug']}: featured={len(hub['featured'])} collection={len(hub['collection'])}")


if __name__ == "__main__":
    main()
