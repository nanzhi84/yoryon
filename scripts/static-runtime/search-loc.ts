import { literalPattern } from "../../apps/web/lib/search/format";

interface Hit {
  first: Text;
  last: Text;
  start: number;
  end: number;
}

function run() {
  const query = (new URLSearchParams(location.search).get("q") ?? "").trim().slice(0, 120);
  if (!query) return;
  const host = document.querySelector<HTMLElement>("[data-search-content]");
  const body = host?.querySelector<HTMLElement>("[data-search-body]");
  if (!host || !body) return;

  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const segments: { node: Text; start: number; end: number }[] = [];
  let text = "";
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.parentElement?.closest(".katex-mathml")) continue;
    segments.push({ node, start: text.length, end: text.length + node.length });
    text += node.data;
  }

  const segmentAt = (offset: number) => {
    let low = 0;
    let high = segments.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (segments[mid]!.end <= offset) low = mid + 1;
      else high = mid;
    }
    return segments[low];
  };

  const hits: Hit[] = [];
  for (const match of text.matchAll(literalPattern(query, true))) {
    const start = match.index;
    const end = start + match[0].length;
    const first = segmentAt(start);
    const last = segmentAt(end - 1);
    if (first && last) {
      hits.push({ first: first.node, last: last.node, start: start - first.start, end: end - last.start });
    }
    if (hits.length >= 500) break;
  }

  let index = 0;
  let unsupported = false;
  const aside = document.createElement("aside");
  aside.className = "sticky top-2 z-20 my-4 rounded-md border border-border bg-background p-3 text-sm";
  aside.setAttribute("aria-live", "polite");
  const row = document.createElement("div");
  row.className = "flex flex-wrap items-center gap-2";
  const countSpan = document.createElement("span");
  const btnCls =
    "inline-flex items-center justify-center rounded-md border border-border bg-background px-3 h-9 text-xs font-medium hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = btnCls;
  prevBtn.textContent = "上一处";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = btnCls;
  nextBtn.textContent = "下一处";
  const fallbackSpan = document.createElement("span");
  fallbackSpan.className = "text-xs text-muted-foreground";
  fallbackSpan.hidden = true;
  fallbackSpan.textContent = "已定位；当前浏览器不支持文字高亮。";

  row.append(countSpan, prevBtn, nextBtn, fallbackSpan);
  aside.append(row);

  const main = host.closest("main");
  const header = main?.querySelector("header");
  if (main && header) main.insertBefore(aside, header);
  else host.prepend(aside);

  const update = () => {
    countSpan.textContent = hits.length
      ? `正文命中 ${index + 1} / ${hits.length}${hits.length === 500 ? "+" : ""}`
      : "当前正文没有匹配文字";
    prevBtn.disabled = !hits.length || index === 0;
    nextBtn.disabled = !hits.length || index >= hits.length - 1;
    const hit = hits[index];
    if (!hit) return;
    const range = document.createRange();
    range.setStart(hit.first, hit.start);
    range.setEnd(hit.last, hit.end);
    const registry = (CSS as typeof CSS & { highlights?: Map<string, unknown> }).highlights;
    const HighlightClass = (window as typeof window & { Highlight?: new (...r: Range[]) => unknown }).Highlight;
    if (registry && HighlightClass) {
      registry.set("search-hit", new HighlightClass(range));
    } else if (!unsupported) {
      unsupported = true;
      fallbackSpan.hidden = false;
    }
    hit.first.parentElement?.scrollIntoView({ block: "center" });
  };

  prevBtn.addEventListener("click", () => {
    if (index > 0) {
      index--;
      update();
    }
  });
  nextBtn.addEventListener("click", () => {
    if (index < hits.length - 1) {
      index++;
      update();
    }
  });

  update();
}

run();
