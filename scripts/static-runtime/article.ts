import { initLightbox } from "./lightbox";

declare global {
  interface Window {
    __yoryonSearchLoc?: string;
  }
}

/* 1. Code Block Copy Button */
function initCodeCopy() {
  if (!document.querySelector(".editorial-code-copy")) return;
  const CHECK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-3.5 shrink-0" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const COPY =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-3.5 shrink-0" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
  const timers = new WeakMap<HTMLElement, number>();

  document.addEventListener("click", async (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>(".editorial-code-copy") : null;
    if (!btn) return;
    const text = btn.closest(".editorial-code-shell")?.querySelector("pre")?.textContent ?? "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.append(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    btn.dataset.copied = "true";
    btn.dataset.label = "已复制";
    btn.setAttribute("aria-label", "已复制代码");
    btn.innerHTML = CHECK;
    const prev = timers.get(btn);
    if (prev) clearTimeout(prev);
    timers.set(
      btn,
      window.setTimeout(() => {
        delete btn.dataset.copied;
        btn.dataset.label = "复制";
        btn.setAttribute("aria-label", "复制代码");
        btn.innerHTML = COPY;
      }, 1600)
    );
  });
}

/* 3. Article TOC Scroll-Spy & Breakout Collision (zero forced reflow on initial load) */
function initArticleToc() {
  const details = document.querySelector<HTMLDetailsElement>(".editorial-toc-inline");
  if (details) {
    details.addEventListener("click", (e) => {
      if ((e.target as Element).closest("a[href]")) details.open = false;
    });
  }
  const rail = document.querySelector<HTMLElement>(".editorial-toc-rail");
  if (!rail) return;
  const links = Array.from(rail.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
  if (!links.length) return;
  const ids = links.map((a) => a.getAttribute("href")!.slice(1));

  let frame = 0;
  let activeId = ids[0] ?? "";
  const update = () => {
    frame = 0;
    const headings = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    // Batch all DOM reads BEFORE any DOM writes (prevents layout thrashing)
    let current = headings[0]?.id ?? activeId;
    for (const el of headings) {
      if (el.getBoundingClientRect().top <= 132) current = el.id;
      else break;
    }
    let collides = false;
    if (window.innerWidth >= 1280) {
      const railRect = rail.getBoundingClientRect();
      const breakouts = document.querySelectorAll(".editorial-breakout");
      for (const el of breakouts) {
        const r = el.getBoundingClientRect();
        if (
          r.right > railRect.left - 16 &&
          r.left < railRect.right + 16 &&
          r.top < railRect.bottom + 14 &&
          r.bottom > railRect.top - 14
        ) {
          collides = true;
          break;
        }
      }
    }
    // Now perform DOM writes
    if (current !== activeId) {
      activeId = current;
      links.forEach((a, i) => {
        const on = ids[i] === activeId;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    }
    if (collides) rail.dataset.obscured = "true";
    else delete rail.dataset.obscured;
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
}

/* 4. ArchCompare Zero-Framework Vanilla Lens Switcher */
function initArchCompare() {
  const nodes = document.querySelectorAll<HTMLElement>("[data-arch-compare]");
  if (!nodes.length) return;
  const isEmbed = location.pathname.startsWith("/embed/");
  const headingParam = isEmbed ? new URLSearchParams(location.search).get("heading")?.trim() : null;

  nodes.forEach((root) => {
    const dataEl = root.querySelector<HTMLScriptElement>("script[data-arch-lenses]");
    const stage = root.querySelector<HTMLElement>("[data-arch-stage]");
    const badge = root.querySelector<HTMLElement>("[data-arch-badge]");
    const summary = root.querySelector<HTMLElement>("[data-arch-summary]");
    const activeCls = root.dataset.activeClass || "";
    const headingEl = root.querySelector<HTMLElement>("[data-arch-heading]");
    if (headingParam && headingEl) headingEl.textContent = headingParam;
    if (!dataEl || !stage) return;

    let lenses: Array<{ id: string; badge: string; summaryHtml: string }> = [];
    try {
      lenses = JSON.parse(dataEl.textContent || "[]");
    } catch {
      return;
    }
    const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[role="tab"][data-lens-id]'));
    const tablist = root.querySelector<HTMLElement>('[role="tablist"]');
    if (!tabs.length || !lenses.length) return;

    const select = (id: string) => {
      const isOverview = id === lenses[0]?.id;
      const lens = lenses.find((l) => l.id === id) ?? lenses[0]!;
      tabs.forEach((btn) => {
        const on = btn.dataset.lensId === lens.id;
        btn.setAttribute("aria-selected", String(on));
        btn.tabIndex = on ? 0 : -1;
        if (activeCls) btn.classList.toggle(activeCls, on);
      });
      stage.querySelectorAll<SVGGElement>(".f-item").forEach((el) => {
        const tags = (el.dataset.lenses ?? "all").split(/\s+/);
        const match = isOverview || tags.includes(lens.id);
        el.classList.toggle("is-muted", !match);
        el.classList.toggle("is-spot", !isOverview && match);
      });
      if (badge) badge.textContent = lens.badge;
      if (summary) summary.innerHTML = lens.summaryHtml;
    };

    tabs.forEach((btn) => btn.addEventListener("click", () => select(btn.dataset.lensId!)));
    tablist?.addEventListener("keydown", (e) => {
      const cur = tabs.findIndex((b) => b.getAttribute("aria-selected") === "true");
      if (cur < 0) return;
      let next = cur;
      if (e.key === "ArrowRight") next = (cur + 1) % tabs.length;
      else if (e.key === "ArrowLeft") next = (cur - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      else return;
      e.preventDefault();
      const target = tabs[next]!;
      select(target.dataset.lensId!);
      target.focus();
    });
  });
}

/* 5. Dynamic ?q= Search Locator (0 bytes unless ?q= present) */
function initSearchLocIfNeeded() {
  if (!location.search.includes("q=")) return;
  const content = document.querySelector<HTMLElement>("[data-search-content]");
  const src = window.__yoryonSearchLoc;
  if (content && src) void import(src);
}

initLightbox();
initCodeCopy();
initArticleToc();
initArchCompare();
initSearchLocIfNeeded();
