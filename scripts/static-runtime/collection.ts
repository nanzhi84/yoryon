import { readCollectionPosition, rememberCollectionChapter } from "../../apps/web/lib/collection-memory";
import { chapterHref } from "../../apps/web/lib/collection-links";
import { PAGE_SIZE, pagePath } from "../../apps/web/lib/pagination";

interface CollectionEntry {
  id: string;
  slug: string;
  title: string;
}

interface ChapterInfo {
  id: string;
  slug: string;
  title: string;
  publishedAt: string | null;
  position: number;
}

interface ReaderMeta {
  id: string;
  slug: string;
  total: number;
  page: number;
  reverse: boolean;
  lookup: string;
  base: string;
  orderedBase: string;
  first: ChapterInfo | null;
}

/* 1. Article page inside a collection (?collection=<slug>) */
function initArticleCollectionContext() {
  const main = document.querySelector<HTMLElement>("main[data-content-collections]");
  if (!main) return;
  const contentId = main.dataset.contentId;
  if (!contentId) return;
  const colSlug = new URLSearchParams(location.search).get("collection");
  if (!colSlug) return;

  let collections: CollectionEntry[] = [];
  try {
    collections = JSON.parse(main.dataset.contentCollections || "[]");
  } catch {
    return;
  }

  const active = collections.find((c) => c.slug === colSlug) ?? null;

  // Persist reading position in localStorage (exact same key/schema as React)
  if (active) {
    rememberCollectionChapter(active.id, contentId);

    // Swap generic BackButton to "返回合集" link
    const backBtn = main.querySelector<HTMLButtonElement>("[data-back-fallback]");
    if (backBtn) {
      const a = document.createElement("a");
      a.href = `/c/${active.slug}/`;
      a.className = backBtn.className;
      a.innerHTML =
        '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>返回合集';
      backBtn.replaceWith(a);
    }
  }

  // Filter collection navigation sections
  const nav = main.querySelector<HTMLElement>("[data-collection-nav]");
  if (nav) {
    const sections = Array.from(nav.querySelectorAll<HTMLElement>("section[data-collection-slug]"));
    let kept = 0;
    sections.forEach((sec) => {
      const match = active && sec.dataset.collectionSlug === active.slug;
      sec.hidden = !match;
      if (match) kept++;
    });
    if (kept === 0) nav.hidden = true;
  }
}

/* 2. Collection index / reader page (/c/<slug>/) */
function initCollectionReader() {
  const main = document.querySelector<HTMLElement>("main[data-collection-reader]");
  if (!main) return;
  let meta: ReaderMeta;
  try {
    meta = JSON.parse(main.dataset.collectionReader || "{}");
  } catch {
    return;
  }
  const saved = readCollectionPosition(meta.id);
  if (!saved || !meta.total) return;

  const applyResume = (chapter: ChapterInfo) => {
    // Store lastId on infinite-list container so future appended chunks also highlight it
    const inf = main.querySelector<HTMLElement>("[data-infinite-list]");
    if (inf) inf.dataset.lastChapterId = chapter.id;

    // Update CTA link to "继续阅读"
    const header = main.querySelector("header");
    const cta = header?.querySelector<HTMLAnchorElement>('a[href^="/p/"]');
    if (cta) {
      cta.href = chapterHref(chapter.slug, meta.slug);
      const arrow = cta.querySelector("svg");
      cta.textContent = "继续阅读";
      if (arrow) cta.append(arrow);

      const ctaRow = cta.parentElement;
      if (ctaRow && !ctaRow.querySelector("[data-resume-note]")) {
        const p = document.createElement("p");
        p.dataset.resumeNote = "1";
        p.className = "text-xs text-muted-foreground";
        p.textContent = `上次读到：${chapter.title || chapter.slug}`;
        const lastPage =
          Math.floor((meta.reverse ? meta.total - chapter.position : chapter.position - 1) / PAGE_SIZE) + 1;
        if (lastPage !== meta.page) {
          const loc = document.createElement("a");
          loc.href = pagePath(meta.orderedBase, lastPage);
          loc.className = "ml-2 text-primary underline";
          loc.textContent = "定位上次阅读";
          p.append(loc);
        }
        ctaRow.append(p);
      }
    }

    // Highlight matching chapter row if currently in DOM
    const targetHref = chapterHref(chapter.slug, meta.slug);
    main.querySelectorAll<HTMLAnchorElement>("ol li a[href]").forEach((a) => {
      const href = a.getAttribute("href") || "";
      if (href === targetHref || href.startsWith(`/p/${chapter.slug}?`) || href.startsWith(`/p/${chapter.slug}/?`)) {
        const li = a.closest("li");
        if (li) li.classList.add("rounded-md", "bg-primary/5");
        const titleSpan = a.querySelector("span:nth-child(2)");
        if (titleSpan && !titleSpan.querySelector("[data-last-badge]")) {
          const badge = document.createElement("span");
          badge.dataset.lastBadge = "1";
          badge.className = "ml-2 text-xs text-primary";
          badge.textContent = "上次阅读";
          titleSpan.append(badge);
        }
      }
    });
  };

  // Check if chapter is already first item
  if (meta.first && meta.first.id === saved.chapterId) {
    applyResume(meta.first);
    return;
  }

  // Fetch single chapter lookup JSON (exact contract from ADR-0022/0024)
  const load = async (reload = false) => {
    const existingErr = main.querySelector("[data-resume-error]");
    existingErr?.remove();
    try {
      const res = await fetch(`${meta.lookup}/${saved.chapterId}.json`, {
        cache: reload ? "reload" : "force-cache",
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 404) return;
      if (!res.ok) throw new Error("lookup failed");
      const data = (await res.json()) as ChapterInfo;
      if (
        data &&
        typeof data.id === "string" &&
        typeof data.slug === "string" &&
        Number.isSafeInteger(data.position) &&
        data.position >= 1 &&
        data.position <= meta.total
      ) {
        applyResume(data);
      }
    } catch {
      const header = main.querySelector("header");
      if (!header || header.querySelector("[data-resume-error]")) return;
      const p = document.createElement("p");
      p.dataset.resumeError = "1";
      p.setAttribute("role", "alert");
      p.className = "mt-3 text-sm text-muted-foreground";
      p.textContent = "续读位置暂时无法读取。";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ml-2 min-h-11 underline";
      btn.textContent = "重试";
      btn.addEventListener("click", () => void load(true));
      p.append(btn);
      header.append(p);
    }
  };

  void load(false);
}

initArticleCollectionContext();
initCollectionReader();
