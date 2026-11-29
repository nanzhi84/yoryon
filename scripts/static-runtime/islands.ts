export {};

interface IslandManifest {
  mathLabs: Record<string, string>;
  stepScenes: Record<string, string>;
  mathCss?: string;
  stepCss?: string;
}

declare global {
  interface Window {
    __YORYON_ISLANDS__?: IslandManifest;
  }
}

const loadedCss = new Set<string>();

function ensureCss(href?: string): Promise<void> {
  if (!href || loadedCss.has(href)) return Promise.resolve();
  if (document.querySelector(`link[href="${CSS.escape(href)}"]`)) {
    loadedCss.add(href);
    return Promise.resolve();
  }
  loadedCss.add(href);
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.append(link);
  });
}

async function mountIsland(el: HTMLElement) {
  if (el.dataset.islandMounted) return;
  el.dataset.islandMounted = "1";

  const manifest = window.__YORYON_ISLANDS__;
  if (!manifest) return;
  const kind = el.dataset.island;
  const embed = el.dataset.embed === "true";
  const urlHeading = embed ? new URLSearchParams(location.search).get("heading")?.trim() : undefined;
  const heading = urlHeading || el.dataset.heading || undefined;

  try {
    if (kind === "math-lab") {
      const lab = el.dataset.lab;
      const chunkUrl = lab ? manifest.mathLabs[lab] : undefined;
      if (!chunkUrl) return;
      const [, mod] = await Promise.all([ensureCss(manifest.mathCss), import(chunkUrl)]);
      mod.mount(el, { heading, embed });
    } else if (kind === "step-player") {
      const scene = el.dataset.scene;
      const chunkUrl = scene ? manifest.stepScenes[scene] : undefined;
      if (!chunkUrl) return;
      const [, mod] = await Promise.all([ensureCss(manifest.stepCss), import(chunkUrl)]);
      mod.mount(el, { heading, embed });
    }
  } catch (err) {
    console.error("Failed to mount island:", kind, err);
  }
}

function initIslands() {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-island]"));
  if (!nodes.length) return;

  const lazy: HTMLElement[] = [];
  for (const el of nodes) {
    if (el.dataset.islandEager === "true" || !("IntersectionObserver" in window)) {
      void mountIsland(el);
    } else {
      lazy.push(el);
    }
  }

  if (lazy.length) {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            obs.unobserve(target);
            void mountIsland(target);
          }
        }
      },
      { rootMargin: "900px 0px" }
    );
    lazy.forEach((el) => obs.observe(el));
  }
}

initIslands();
