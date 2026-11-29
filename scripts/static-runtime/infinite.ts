import type { CollectionRow, FeedRow, Listing, RichNode } from "../../apps/web/lib/listing";
import { loadListing } from "../../apps/web/lib/listing-client";
import { pagePath } from "../../apps/web/lib/pagination";
import { chapterHref } from "../../apps/web/lib/collection-links";
import { formatDate } from "../../apps/web/lib/date";
import { readBrowse, writeBrowse } from "../../apps/web/lib/browse-memory";

interface InfiniteMeta {
  source: string;
  base: string;
  first: number;
  pages: number;
  total: number;
  kind: Listing["kind"];
  pinned?: boolean;
  slug?: string;
}

interface Memory {
  end: number;
  width: number;
  heights: Record<number, number>;
}

const VOID_TAGS = new Set(["br", "hr", "input", "path", "line", "rect", "mspace"]);

function renderRichNodes(nodes: RichNode[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const node of nodes) {
    if (typeof node === "string") {
      frag.append(document.createTextNode(node));
      continue;
    }
    const { tag, props, children } = node;
    if (tag === "img") {
      const wrap = document.createElement("span");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.lightboxBtn = "";
      btn.className = "block w-full max-w-full cursor-zoom-in";
      const w = typeof props.width === "number" && props.width > 0 ? props.width : undefined;
      if (w) btn.style.width = `${w}px`;
      const alt = typeof props.alt === "string" ? props.alt : "";
      btn.setAttribute("aria-label", `查看图片：${alt || "作品图片"}`);

      const img = document.createElement("img");
      if (typeof props.src === "string") img.src = props.src;
      img.alt = alt;
      if (w) img.width = w;
      if (typeof props.height === "number" && props.height > 0) img.height = props.height;
      img.sizes = "(max-width: 708px) calc(100vw - 48px), 660px";
      img.loading = "lazy";
      img.decoding = "async";
      img.className = "h-auto w-full max-w-full rounded-lg";
      btn.append(img);
      wrap.append(btn);
      frag.append(wrap);
      continue;
    }
    if (tag === "video-player" || tag === "audio-player") {
      if (typeof props.src === "string" && props.src) {
        const div = document.createElement("div");
        div.className = "not-prose my-2";
        const media = document.createElement(tag === "video-player" ? "video" : "audio");
        media.controls = true;
        media.preload = "none";
        media.src = props.src;
        media.className = tag === "video-player" ? "w-full rounded-lg" : "w-full";
        div.append(media);
        frag.append(div);
      }
      continue;
    }
    if (tag === "work-reference" || tag === "step-player" || tag === "arch-compare" || tag === "math-lab") {
      continue;
    }
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "className") el.setAttribute("class", String(v));
      else if (k === "style" && typeof v === "object") {
        Object.assign(el.style, v);
      } else if (v === true) el.setAttribute(k, "");
      else el.setAttribute(k, String(v));
    }
    if (tag === "a" && typeof props.href === "string") {
      el.setAttribute("rel", "noreferrer");
      if (props.href.startsWith("http")) el.setAttribute("target", "_blank");
    }
    if (!VOID_TAGS.has(tag) && children.length) {
      el.append(renderRichNodes(children));
    }
    frag.append(el);
  }
  return frag;
}

function renderTime(iso: string | null, cls = "block text-xs leading-[18px] text-muted-foreground"): HTMLElement {
  const t = document.createElement("time");
  if (iso) t.setAttribute("datetime", iso);
  t.className = cls;
  t.textContent = formatDate(iso);
  return t;
}

function renderBadge(label: string): HTMLElement {
  const span = document.createElement("span");
  span.className =
    "inline-flex items-center rounded-full border border-transparent bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground";
  span.textContent = label;
  return span;
}

function renderFeedItem(item: FeedRow, showPinned: boolean): HTMLElement {
  const art = document.createElement("article");
  art.className = "editorial-entry group py-5";
  if (item.type === "article") {
    const box = document.createElement("div");
    box.className = "min-w-0";
    const row = document.createElement("div");
    row.className = "flex flex-wrap items-baseline gap-2";
    const a = document.createElement("a");
    a.href = `/p/${item.slug}/`;
    a.className = "min-w-0";
    const h2 = document.createElement("h2");
    h2.className = "line-clamp-2 text-lg font-semibold leading-[26px] group-hover:underline underline-offset-4";
    h2.textContent = item.title || "未命名内容";
    a.append(h2);
    row.append(a);
    if (showPinned && item.isPinned) row.append(renderBadge("置顶"));
    const p = document.createElement("p");
    p.className = "editorial-excerpt mt-2 line-clamp-3 break-words text-[15px] leading-6 text-muted-foreground";
    p.textContent = item.description || item.excerpt || "";
    const dWrap = document.createElement("div");
    dWrap.className = "mt-3";
    dWrap.append(renderTime(item.publishedAt));
    box.append(row, p, dWrap);
    art.append(box);
  } else {
    if (showPinned && item.isPinned) art.append(renderBadge("置顶"));
    const postWrap = document.createElement("div");
    postWrap.className = "mt-2";
    postWrap.dataset.postEntry = item.id;
    const host = document.createElement("div");
    host.id = `post-${item.id}`;
    host.className = "post-preview max-h-[32rem] overflow-hidden";
    const prose = document.createElement("div");
    prose.setAttribute("data-search-body", "");
    prose.className = "prose prose-zinc dark:prose-invert prose-yoryon max-w-none prose-feed prose-post";
    prose.append(renderRichNodes(item.body ?? []));
    host.append(prose);
    postWrap.append(host);

    const a = document.createElement("a");
    a.href = `/p/${item.slug}/`;
    a.setAttribute("aria-label", `查看 ${formatDate(item.publishedAt)} 的帖子详情`);
    a.className = "mt-2 inline-flex min-h-6 w-fit items-center hover:underline";
    a.append(renderTime(item.publishedAt));
    art.append(postWrap, a);
  }
  return art;
}

function renderCollectionItem(item: CollectionRow): HTMLElement {
  const art = document.createElement("article");
  art.className = "group py-5";
  const a = document.createElement("a");
  a.href = `/c/${item.slug}/`;
  a.className = "block";
  const h2 = document.createElement("h2");
  h2.className = "text-lg font-medium leading-[26px] group-hover:underline underline-offset-4";
  h2.textContent = item.title;
  a.append(h2);
  const intro = document.createElement("div");
  intro.className =
    "mt-2 line-clamp-3 whitespace-pre-wrap break-words text-[15px] leading-6 text-muted-foreground [&_p+p]:mt-0";
  intro.append(renderRichNodes(item.introduction));
  const meta = document.createElement("div");
  meta.className = "mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px] text-muted-foreground";
  const cSpan = document.createElement("span");
  cSpan.textContent = `合集 · ${item.itemCount} 篇内容`;
  const dot = document.createElement("span");
  dot.setAttribute("aria-hidden", "true");
  dot.textContent = "·";
  const t = document.createElement("time");
  t.setAttribute("datetime", item.updatedAt);
  t.textContent = `更新于 ${formatDate(item.updatedAt)}`;
  meta.append(cSpan, dot, t);
  if (item.isPinned) meta.append(renderBadge("置顶"));
  art.append(a, intro, meta);
  return art;
}

function renderChunk(chunk: Listing, lastId?: string): HTMLElement {
  if (chunk.kind === "feed") {
    const div = document.createElement("div");
    div.className = "divide-y divide-border";
    for (const item of chunk.items) div.append(renderFeedItem(item, chunk.pinned));
    return div;
  }
  if (chunk.kind === "collections") {
    const div = document.createElement("div");
    div.className = "divide-y divide-border";
    for (const item of chunk.items) div.append(renderCollectionItem(item));
    return div;
  }
  if (chunk.kind === "tags") {
    const ul = document.createElement("ul");
    ul.className = "flex flex-wrap gap-x-6 gap-y-4 py-2";
    for (const tag of chunk.items) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `/tags/${tag.slug}/`;
      a.className = "inline-flex min-h-11 items-center gap-2 text-sm hover:text-primary";
      a.append(document.createTextNode(`#${tag.name}`));
      const count = document.createElement("span");
      count.className = "text-muted-foreground";
      count.textContent = String(tag.count);
      a.append(count);
      li.append(a);
      ul.append(li);
    }
    return ul;
  }
  const ol = document.createElement("ol");
  ol.className = "divide-y divide-border";
  ol.start = (chunk.page - 1) * 12 + 1;
  for (const item of chunk.items) {
    const li = document.createElement("li");
    if (item.id === lastId) li.className = "rounded-md bg-primary/5";
    const a = document.createElement("a");
    a.href = chapterHref(item.slug, chunk.slug);
    a.className = "flex min-h-12 items-center gap-3 py-3 text-sm hover:text-primary";
    const num = document.createElement("span");
    num.className = "min-w-6 shrink-0 text-xs tabular-nums text-muted-foreground";
    num.textContent = String(item.position).padStart(2, "0");
    const title = document.createElement("span");
    title.className = "min-w-0 flex-1 break-words";
    title.textContent = item.title || item.slug;
    if (item.id === lastId) {
      const b = document.createElement("span");
      b.className = "ml-2 text-xs text-primary";
      b.textContent = "上次阅读";
      title.append(b);
    }
    const time = renderTime(item.publishedAt, "shrink-0 text-xs text-muted-foreground");
    a.append(num, title, time);
    li.append(a);
    ol.append(li);
  }
  return ol;
}

function initInfiniteLists() {
  document.querySelectorAll<HTMLElement>("[data-infinite-list]").forEach((root) => {
    let meta: InfiniteMeta;
    try {
      meta = JSON.parse(root.dataset.infiniteList || "{}");
    } catch {
      return;
    }
    if (!meta.source || meta.pages <= meta.first) return;

    const listHost = root.querySelector<HTMLElement>(".divide-y.divide-border");
    if (!listHost) return;
    const expected = {
      schema: 1 as const,
      page: meta.first,
      total: meta.total,
      kind: meta.kind,
      pinned: meta.pinned,
      slug: meta.slug,
      items: [],
    } as unknown as Listing;

    const memoryKey = `list:${meta.source}:${meta.first}`;
    const heights: Record<number, number> = {};
    let currentEnd = meta.first;
    let appending = false;
    let pending: { page: number; promise: Promise<Listing> } | null = null;
    const ac = new AbortController();

    const persist = () =>
      writeBrowse(memoryKey, { end: currentEnd, width: innerWidth, heights } satisfies Memory);

    // Status / sentinel footer
    const footer = document.createElement("div");
    footer.className = "flex min-h-16 items-center justify-center gap-3 py-4 text-sm text-muted-foreground";
    const sentinel = document.createElement("div");
    sentinel.className = "h-px w-full";
    sentinel.setAttribute("aria-hidden", "true");
    root.append(footer, sentinel);

    const showStatus = (kind: "idle" | "loading" | "error", msg?: string) => {
      footer.innerHTML = "";
      if (kind === "loading") {
        const s = document.createElement("span");
        s.setAttribute("role", "status");
        s.textContent = "正在加载更多…";
        footer.append(s);
      } else if (kind === "error") {
        const s = document.createElement("span");
        s.setAttribute("role", "alert");
        s.textContent = msg || "后续内容加载失败。";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "min-h-11 underline";
        btn.textContent = "重试";
        btn.addEventListener("click", () => void append(true));
        const a = document.createElement("a");
        a.href = pagePath(meta.base, currentEnd + 1);
        a.className = "min-h-11 inline-flex items-center underline";
        a.textContent = "静态分页";
        footer.append(s, btn, a);
      }
      footer.hidden = kind === "idle" && currentEnd >= meta.pages;
    };

    const nextPromise = (page: number, reload = false) => {
      if (pending?.page === page && !reload) return pending.promise;
      const promise = loadListing(`${meta.source}/${page}.json`, expected, page, ac.signal, reload);
      pending = { page, promise };
      return promise;
    };

    const mountSegment = (page: number, chunk: Listing) => {
      const seg = document.createElement("div");
      seg.dataset.listBlock = String(page);
      seg.append(renderChunk(chunk, root.dataset.lastChapterId));
      listHost.append(seg);
      window.__yoryonInitPosts?.(seg);
      if ("ResizeObserver" in window) {
        const ro = new ResizeObserver(() => {
          const h = seg.getBoundingClientRect().height;
          if (h > 0) {
            heights[page] = h;
            persist();
          }
        });
        ro.observe(seg);
      }
    };

    const append = async (reload = false) => {
      if (appending || currentEnd >= meta.pages) return;
      appending = true;
      showStatus("loading");
      const targetPage = currentEnd + 1;
      try {
        const chunk = await nextPromise(targetPage, reload);
        if (ac.signal.aborted) return;
        currentEnd = chunk.page;
        pending = null;
        mountSegment(chunk.page, chunk);
        persist();
        showStatus("idle");
      } catch (err) {
        if (!ac.signal.aborted) {
          showStatus("error", err instanceof Error ? err.message : "后续内容加载失败。");
        }
      } finally {
        appending = false;
      }
    };

    // Restore previously expanded pages if returning in same session
    const saved = readBrowse<Memory>(memoryKey);
    if (saved && Number.isSafeInteger(saved.end) && saved.end > meta.first && saved.end <= meta.pages) {
      void (async () => {
        for (let p = meta.first + 1; p <= saved.end; p++) {
          await append(false);
        }
      })();
    }

    if ("IntersectionObserver" in window) {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (!saveData) {
        const preObs = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting) && currentEnd < meta.pages) {
              void nextPromise(currentEnd + 1, false).catch(() => {});
            }
          },
          { rootMargin: "1200px 0px" }
        );
        preObs.observe(sentinel);
      }
      const loadObs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) void append(false);
        },
        { rootMargin: "400px 0px" }
      );
      loadObs.observe(sentinel);
    }

    root.dataset.browseReady = "true";
    showStatus("idle");
  });
}

initInfiniteLists();
