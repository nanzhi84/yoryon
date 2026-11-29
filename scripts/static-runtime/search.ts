import { formatDate } from "../../apps/web/lib/date";
import { SEARCH_PAGE_SIZE, type MatchedText, type SearchResponse } from "../../apps/web/lib/search/format";

declare global {
  interface Window {
    __yoryonSearchWorker?: string;
  }
}

function renderHighlight(parent: HTMLElement, text: MatchedText) {
  parent.append(document.createTextNode(text.before));
  const mark = document.createElement("mark");
  mark.className = "rounded-sm bg-yellow-300 text-zinc-900";
  mark.textContent = text.match;
  parent.append(mark, document.createTextNode(text.after));
}

function initSearchPage() {
  const main = document.querySelector<HTMLElement>("main[data-search-root]");
  if (!main) return;
  const root = main.dataset.searchRoot!;
  const workerUrl = window.__yoryonSearchWorker;
  if (!root || !workerUrl) return;

  const form = main.querySelector<HTMLFormElement>("form");
  const input = main.querySelector<HTMLInputElement>("#search-input");
  if (!form || !input) return;

  const statusHost = document.createElement("div");
  const resultsHost = document.createElement("div");
  resultsHost.className = "divide-y divide-border";
  const moreHost = document.createElement("div");
  moreHost.className = "flex min-h-16 items-center justify-center gap-3 py-4 text-sm text-muted-foreground";
  const sentinel = document.createElement("div");
  sentinel.className = "h-px w-full";
  sentinel.setAttribute("aria-hidden", "true");
  main.append(statusHost, resultsHost, moreHost, sentinel);

  let worker: Worker | null = null;
  let reqId = 0;
  let currentQuery = "";
  let currentPage = 1;
  let totalHits = 0;
  let loading = false;

  const getWorker = () => {
    if (!worker) worker = new Worker(workerUrl, { type: "module" });
    return worker;
  };

  const renderStatus = (kind: "idle" | "loading" | "done" | "error", msg?: string) => {
    statusHost.innerHTML = "";
    if (kind === "loading") {
      const p = document.createElement("p");
      p.setAttribute("role", "status");
      p.className = "mt-5 text-sm text-muted-foreground";
      p.textContent = "正在搜索…";
      statusHost.append(p);
    } else if (kind === "done") {
      const p = document.createElement("p");
      p.setAttribute("role", "status");
      p.className = "mt-5 text-sm text-muted-foreground";
      p.textContent = `找到 ${totalHits} 篇内容`;
      statusHost.append(p);
    } else if (kind === "error") {
      const p = document.createElement("p");
      p.setAttribute("role", "alert");
      p.className = "mt-5 text-sm";
      p.textContent = msg || "搜索失败，请重试。";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ml-2 min-h-11 underline";
      btn.textContent = "重试";
      btn.addEventListener("click", () => runQuery(currentQuery, currentPage, true));
      p.append(btn);
      statusHost.append(p);
    }
  };

  const appendItems = (res: SearchResponse) => {
    const block = document.createElement("div");
    block.dataset.searchBlock = String(res.page);
    block.className = "divide-y divide-border";
    for (const item of res.items) {
      const art = document.createElement("article");
      art.className = "py-5";
      const a = document.createElement("a");
      a.href = `/p/${item.slug}/?q=${encodeURIComponent(currentQuery)}`;
      a.className = "break-words text-lg font-semibold hover:underline";
      if (item.titleMatch) renderHighlight(a, item.titleMatch);
      else a.textContent = item.title || `帖子 · ${formatDate(item.publishedAt)}`;
      const p = document.createElement("p");
      p.className = "mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground";
      if (item.snippet) renderHighlight(p, item.snippet);
      else p.textContent = item.description;
      const t = document.createElement("time");
      if (item.publishedAt) t.setAttribute("datetime", item.publishedAt);
      t.className = "mt-3 block text-xs text-muted-foreground";
      t.textContent = formatDate(item.publishedAt);
      art.append(a, p, t);
      block.append(art);
    }
    resultsHost.append(block);
  };

  const runQuery = (q: string, page: number, reload = false) => {
    const trimmed = q.trim().slice(0, 120);
    if (page === 1) {
      currentQuery = trimmed;
      currentPage = 1;
      totalHits = 0;
      resultsHost.innerHTML = "";
      moreHost.innerHTML = "";
    }
    if (!trimmed) {
      loading = false;
      renderStatus("idle");
      return;
    }
    loading = true;
    resultsHost.setAttribute("aria-busy", "true");
    if (page === 1) renderStatus("loading");
    else moreHost.textContent = "正在加载更多…";

    const id = ++reqId;
    const w = getWorker();
    w.onmessage = (ev: MessageEvent<SearchResponse>) => {
      const res = ev.data;
      if (res.request !== id) return;
      loading = false;
      resultsHost.setAttribute("aria-busy", "false");
      moreHost.innerHTML = "";
      if (res.error) {
        renderStatus("error", res.error);
        return;
      }
      totalHits = res.total;
      currentPage = res.page;
      renderStatus("done");
      appendItems(res);
    };
    w.onerror = () => {
      loading = false;
      resultsHost.setAttribute("aria-busy", "false");
      renderStatus("error", "搜索服务异常，请刷新重试。");
    };
    w.postMessage({ request: id, root, query: trimmed, page, reload });
  };

  const syncFromUrl = () => {
    const params = new URLSearchParams(location.search);
    const q = (params.get("q") ?? "").slice(0, 120).trim();
    const pNum = Number(params.get("page") ?? 1);
    const page = Number.isSafeInteger(pNum) && pNum > 0 ? pNum : 1;
    input.value = q;
    runQuery(q, page);
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const next = input.value.trim().slice(0, 120);
    const url = new URL(location.href);
    if (next) url.searchParams.set("q", next);
    else url.searchParams.delete("q");
    url.searchParams.delete("page");
    history.replaceState(null, "", url.pathname + url.search);
    runQuery(next, 1);
  });

  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        if (
          entries.some((e) => e.isIntersecting) &&
          !loading &&
          currentQuery &&
          currentPage * SEARCH_PAGE_SIZE < totalHits
        ) {
          runQuery(currentQuery, currentPage + 1);
        }
      },
      { rootMargin: "400px 0px" }
    );
    obs.observe(sentinel);
  }

  window.addEventListener("popstate", syncFromUrl);
  syncFromUrl();
}

initSearchPage();
