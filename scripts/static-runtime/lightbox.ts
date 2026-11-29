declare global {
  interface Window {
    __yoryonLightboxBound?: boolean;
  }
}

export function initLightbox() {
  if (window.__yoryonLightboxBound) return;
  window.__yoryonLightboxBound = true;
  let dlg: HTMLDialogElement | null = null;
  let dlgImg: HTMLImageElement | null = null;

  document.addEventListener("click", (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>("[data-lightbox-btn]") : null;
    if (!btn) return;
    const img = btn.querySelector("img");
    if (!img) return;
    const src = btn.dataset.zoomSrc || img.currentSrc || img.getAttribute("src");
    if (!src) return;
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.setAttribute("aria-label", "图片预览，按Esc或点击空白关闭");
      dlg.className =
        "fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-transparent p-0 outline-none backdrop:bg-black/70 open:flex open:items-center open:justify-center";
      dlgImg = document.createElement("img");
      dlgImg.className = "max-h-[94dvh] max-w-[94vw] object-contain";
      dlg.append(dlgImg);
      dlg.addEventListener("click", (ev) => {
        if (ev.target === dlg) dlg!.close();
      });
      dlg.addEventListener("close", () => {
        document.body.style.overflow = "";
      });
      document.body.append(dlg);
    }
    dlgImg!.src = src;
    dlgImg!.alt = img.alt || "作品图片";
    document.body.style.overflow = "hidden";
    dlg.showModal();
  });
}
