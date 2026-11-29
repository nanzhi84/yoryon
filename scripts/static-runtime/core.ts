import { currentBrowsePath, readBrowse, writeBrowse } from "../../apps/web/lib/browse-memory";
import { safeReturnTo } from "../../apps/web/lib/navigation";

/* 1. Theme Toggle */
function initThemeToggle() {
  const btn = document.querySelector<HTMLButtonElement>("[data-theme-toggle]");
  if (!btn) return;
  const sync = () => {
    const dark = document.documentElement.classList.contains("dark");
    btn.setAttribute("aria-label", dark ? "切换为浅色外观" : "切换为深色外观");
    btn.setAttribute("aria-pressed", String(dark));
  };
  sync();
  btn.addEventListener("click", () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    sync();
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* ignore unavailable storage */
    }
  });
}

/* 2. Header Popover Menus + Mobile Follow Bottom Sheet + WeChat Copy */
function initHeaderMenus() {
  const panels = document.querySelectorAll<HTMLElement>("[data-header-menu-panel]");
  if (!panels.length) return;
  const mobileMq = window.matchMedia("(max-width: 639px)");
  let copying = false;

  const wireCopy = (root: ParentNode) => {
    root.querySelectorAll<HTMLButtonElement>("[data-copy-wechat]").forEach((btn) => {
      if (btn.dataset.copyWired) return;
      btn.dataset.copyWired = "1";
      btn.addEventListener("click", async () => {
        if (copying) return;
        const name = btn.dataset.copyWechat ?? "";
        if (!name) return;
        copying = true;
        btn.setAttribute("aria-disabled", "true");
        const badge = btn.querySelector<HTMLElement>("span:last-child");
        const statusEl = btn.closest("[data-header-menu-panel], dialog")?.querySelector<HTMLElement>('[role="status"]');
        if (badge) badge.textContent = "复制中…";
        try {
          await navigator.clipboard.writeText(name);
          if (badge) badge.textContent = "已复制";
          if (statusEl) {
            statusEl.className = "sr-only";
            statusEl.textContent = "公众号名称已复制";
          }
        } catch {
          if (badge) badge.textContent = "重试";
          if (statusEl) {
            statusEl.className = "px-3 pb-2 text-xs text-muted-foreground";
            statusEl.textContent = "复制失败，请手动复制上方的公众号名称，或点击重试。";
          }
        } finally {
          copying = false;
          btn.removeAttribute("aria-disabled");
        }
      });
    });
  };

  const openMobileFollowDialog = (panel: HTMLElement) => {
    let dlg = document.querySelector<HTMLDialogElement>("dialog[data-follow-dialog]");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.dataset.followDialog = "1";
      dlg.setAttribute("aria-labelledby", "follow-dialog-title");
      dlg.setAttribute("aria-describedby", "follow-dialog-desc");
      dlg.className =
        "fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-transparent p-0 text-foreground outline-none backdrop:bg-black/35 open:flex open:items-end";
      const sheet = document.createElement("div");
      sheet.className = "flex max-h-[85dvh] w-full flex-col rounded-t-2xl bg-background shadow-xl";
      const head = document.createElement("div");
      head.className = "flex shrink-0 items-center justify-between px-5 py-2";
      const h2 = document.createElement("h2");
      h2.id = "follow-dialog-title";
      h2.className = "text-base font-semibold";
      h2.textContent = "关注我";
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className =
        "inline-flex size-11 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
      closeBtn.setAttribute("aria-label", "关闭关注我");
      closeBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-5" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      closeBtn.addEventListener("click", () => dlg!.close());
      head.append(h2, closeBtn);

      const desc = document.createElement("p");
      desc.id = "follow-dialog-desc";
      desc.className = "sr-only";
      desc.textContent = "我的社交媒体账号，公众号名称可复制。";

      const body = document.createElement("div");
      body.className = "min-h-0 overflow-y-auto overscroll-contain px-3 pt-1 pb-[calc(1rem+env(safe-area-inset-bottom))]";
      const cloneUl = panel.querySelector("ul")?.cloneNode(true) as HTMLUListElement | undefined;
      if (cloneUl) {
        cloneUl.removeAttribute("role");
        cloneUl.className = "space-y-1";
        cloneUl.querySelectorAll("li").forEach((li) => li.removeAttribute("role"));
        cloneUl.querySelectorAll<HTMLElement>("a, button").forEach((el) => {
          el.removeAttribute("role");
          el.removeAttribute("tabindex");
          delete el.dataset.copyWired;
          if (el.tagName === "A") el.addEventListener("click", () => dlg!.close());
        });
        body.append(cloneUl);
      }
      const statusP = document.createElement("p");
      statusP.setAttribute("role", "status");
      statusP.className = "sr-only";
      body.append(statusP);

      sheet.append(head, desc, body);
      dlg.append(sheet);
      dlg.addEventListener("click", (e) => {
        if (e.target === dlg) dlg!.close();
      });
      dlg.addEventListener("close", () => {
        document.body.style.overflow = "";
      });
      document.body.append(dlg);
      wireCopy(dlg);
    }
    if (!copying) {
      const badge = dlg.querySelector<HTMLElement>("[data-copy-wechat] span:last-child");
      if (badge) badge.textContent = "复制";
      const st = dlg.querySelector<HTMLElement>('[role="status"]');
      if (st) {
        st.className = "sr-only";
        st.textContent = "";
      }
    }
    document.body.style.overflow = "hidden";
    dlg.showModal();
  };

  panels.forEach((panel) => {
    const id = panel.id;
    const align = panel.dataset.headerMenuPanel ?? "start";
    const trigger = document.querySelector<HTMLButtonElement>(`[popovertarget="${CSS.escape(id)}"]`);
    if (!trigger) return;
    const isFollow = panel.getAttribute("aria-label") === "关注我的社交账号";
    let focusLast = false;
    let taText = "";
    let taTime = 0;

    wireCopy(panel);

    const items = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled):not([aria-disabled="true"])')
      );

    if (isFollow) {
      trigger.addEventListener("click", (e) => {
        if (!mobileMq.matches) return;
        e.preventDefault();
        openMobileFollowDialog(panel);
      });
      mobileMq.addEventListener("change", () => {
        try {
          if (panel.matches(":popover-open")) panel.hidePopover();
        } catch {
          /* ignore */
        }
        const dlg = document.querySelector<HTMLDialogElement>("dialog[data-follow-dialog]");
        if (dlg?.open) dlg.close();
      });
    }

    trigger.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      if (isFollow && mobileMq.matches) {
        openMobileFollowDialog(panel);
        return;
      }
      focusLast = e.key === "ArrowUp";
      panel.showPopover();
    });

    const closeOnMove = (e: Event) => {
      if (e.target instanceof Node && panel.contains(e.target)) return;
      try {
        if (panel.matches(":popover-open")) panel.hidePopover();
      } catch {
        /* ignore */
      }
    };

    panel.addEventListener("toggle", (e) => {
      const opening = (e as ToggleEvent).newState === "open";
      trigger.setAttribute("aria-expanded", String(opening));
      if (opening) {
        if (!copying && isFollow) {
          const badge = panel.querySelector<HTMLElement>("[data-copy-wechat] span:last-child");
          if (badge) badge.textContent = "复制";
          const st = panel.querySelector<HTMLElement>('[role="status"]');
          if (st) {
            st.className = "sr-only";
            st.textContent = "";
          }
        }
        const rect = trigger.getBoundingClientRect();
        const width = panel.offsetWidth;
        const left = align === "end" ? rect.right - width : rect.left;
        panel.style.left = `${Math.max(8, Math.min(left, innerWidth - width - 8))}px`;
        panel.style.top = `${rect.bottom + 4}px`;
        panel.style.maxHeight = `${Math.max(44, innerHeight - rect.bottom - 12)}px`;
        const list = items();
        list[focusLast ? list.length - 1 : 0]?.focus();
        focusLast = false;
        taText = "";
        taTime = 0;
        window.addEventListener("resize", closeOnMove);
        document.addEventListener("scroll", closeOnMove, true);
      } else {
        window.removeEventListener("resize", closeOnMove);
        document.removeEventListener("scroll", closeOnMove, true);
      }
    });

    panel.addEventListener("keydown", (e) => {
      const list = items();
      if (!list.length) return;
      const idx = list.indexOf(document.activeElement as HTMLElement);
      let next: number | undefined;
      if (e.key === "ArrowDown") next = (idx + 1) % list.length;
      else if (e.key === "ArrowUp") next = idx < 0 ? list.length - 1 : (idx - 1 + list.length) % list.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = list.length - 1;
      else if (e.key === "Tab") panel.hidePopover();
      else if (e.key === " " && document.activeElement instanceof HTMLAnchorElement) {
        e.preventDefault();
        document.activeElement.click();
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && e.key !== " ") {
        const now = performance.now();
        taText = (now - taTime < 700 ? taText : "") + e.key.toLowerCase();
        taTime = now;
        const m = list.findIndex((entry) => entry.textContent?.trim().toLowerCase().startsWith(taText));
        if (m >= 0) next = m;
      }
      if (next !== undefined) {
        e.preventDefault();
        list[next]?.focus();
      }
    });

    panel.addEventListener("click", (e) => {
      if ((e.target as Element).closest("a[href]")) panel.hidePopover();
    });
  });
}

/* 3. Browse Origin Tracking + BackButton */
function initBrowseBack() {
  document.addEventListener(
    "click",
    (e) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? (e.target.closest("a[href]") as HTMLAnchorElement | null) : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      const dest = url.pathname + url.search;
      const cur = currentBrowsePath();
      if (url.origin !== location.origin || dest === cur) return;
      const origins = readBrowse<Record<string, { path: string; time: number }>>("origins") ?? {};
      origins[dest] = { path: cur, time: Date.now() };
      writeBrowse("origins", Object.fromEntries(Object.entries(origins).slice(-40)));
    },
    true
  );

  document.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>("[data-back-fallback]") : null;
    if (!btn) return;
    const fallback = btn.dataset.backFallback || "/";
    const origins = readBrowse<Record<string, { path: string; time: number }>>("origins");
    const origin = origins?.[currentBrowsePath()];
    const path = safeReturnTo(origin?.path);
    if (path && origin && Date.now() - origin.time < 7_200_000 && history.length > 1) {
      history.back();
    } else {
      location.assign(safeReturnTo(fallback) ?? "/");
    }
  });
}

initThemeToggle();
initHeaderMenus();
initBrowseBack();
