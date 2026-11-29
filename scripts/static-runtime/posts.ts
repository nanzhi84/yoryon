import { currentBrowsePath, readBrowse, writeBrowse } from "../../apps/web/lib/browse-memory";
import { initLightbox } from "./lightbox";

declare global {
  interface Window {
    __yoryonInitPosts?: (root?: ParentNode) => void;
  }
}

function initPosts(root: ParentNode = document) {
  const key = `post-open:${currentBrowsePath()}`;
  const openSet = new Set<string>(readBrowse<string[]>(key) ?? []);

  root.querySelectorAll<HTMLElement>("[data-post-entry]").forEach((wrap) => {
    if (wrap.dataset.postWired) return;
    wrap.dataset.postWired = "1";
    const id = wrap.dataset.postEntry!;
    const host = wrap.querySelector<HTMLElement>(`#post-${CSS.escape(id)}`);
    if (!host) return;
    let isOpen = openSet.has(id);

    const ensureBtn = () => {
      let btn = wrap.querySelector<HTMLButtonElement>("button[data-post-toggle]");
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.postToggle = "1";
        btn.setAttribute("aria-controls", `post-${id}`);
        btn.className = "mt-1 min-h-8 text-[13px] leading-5 text-primary hover:underline";
        btn.addEventListener("click", () => {
          isOpen = !isOpen;
          apply();
          const ids = readBrowse<string[]>(key) ?? [];
          writeBrowse(key, [...ids.filter((x) => x !== id), ...(isOpen ? [id] : [])].slice(-100));
        });
        wrap.append(btn);
      }
      return btn;
    };

    const apply = () => {
      host.className = isOpen ? "" : "post-preview max-h-[32rem] overflow-hidden";
      const btn = wrap.querySelector<HTMLButtonElement>("button[data-post-toggle]");
      if (btn) {
        btn.setAttribute("aria-expanded", String(isOpen));
        btn.textContent = isOpen ? "收起" : "展开";
      }
    };

    const measure = () => {
      if (isOpen) {
        ensureBtn();
        apply();
        return;
      }
      const clipped =
        host.scrollHeight > host.clientHeight + 1 || (host.firstElementChild?.children.length ?? 0) > 6;
      if (clipped) {
        ensureBtn();
        apply();
      }
    };

    apply();
    measure();
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(measure);
      ro.observe(host);
    }
  });
}

window.__yoryonInitPosts = initPosts;
initLightbox();
initPosts();
