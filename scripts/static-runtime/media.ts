/* Lightweight progressive handler for InlineMedia (audio/video) and WorkReference when present. */

function initMedia() {
  document.querySelectorAll<HTMLElement>("[data-inline-media]").forEach((host) => {
    if (host.dataset.mediaWired) return;
    host.dataset.mediaWired = "1";
    let meta: { src: string; kind: "audio" | "video"; durationSec: number | null };
    try {
      meta = JSON.parse(host.dataset.inlineMedia || "{}");
    } catch {
      return;
    }
    if (!meta.src) return;
    if (meta.kind === "video") {
      const playBtn = host.querySelector<HTMLButtonElement>("button");
      playBtn?.addEventListener("click", () => {
        const video = document.createElement("video");
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.src = meta.src;
        video.className = "aspect-video w-full rounded-lg bg-black";
        host.innerHTML = "";
        host.append(video);
      });
    } else {
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.preload = "none";
      audio.src = meta.src;
      audio.className = "w-full";
      host.innerHTML = "";
      host.append(audio);
    }
  });

  document.querySelectorAll<HTMLElement>("[data-work-ref]").forEach((host) => {
    if (host.dataset.refWired) return;
    host.dataset.refWired = "1";
    let meta: { id: string; dataRoot: string };
    try {
      meta = JSON.parse(host.dataset.workRef || "{}");
    } catch {
      return;
    }
    const load = async (reload = false) => {
      try {
        const res = await fetch(`${meta.dataRoot}/references/${meta.id}.json`, {
          cache: reload ? "reload" : "force-cache",
          signal: AbortSignal.timeout(15_000),
        });
        if (res.status === 404) {
          host.innerHTML = '<p class="text-sm text-muted-foreground">引用作品已不可用</p>';
          return;
        }
        if (!res.ok) throw new Error();
        const data = (await res.json()) as {
          slug: string;
          type: "post" | "article";
          title: string;
          summary: string;
          description: string;
          visibility: string;
        };
        const a = document.createElement("a");
        a.href = `/p/${data.slug}/`;
        a.className = "block";
        const tag = document.createElement("span");
        tag.className = "text-xs text-muted-foreground";
        tag.textContent = `引用${data.type === "article" ? "长文" : "帖子"}${data.visibility === "paid" ? " · 预览" : ""}`;
        a.append(tag);
        if (data.title) {
          const t = document.createElement("p");
          t.className = "mt-1 font-medium";
          t.textContent = data.title;
          a.append(t);
        }
        const sum = document.createElement("p");
        sum.className = "mt-2 whitespace-pre-wrap break-words text-sm";
        sum.textContent = data.summary || data.description || "查看作品";
        a.append(sum);
        host.innerHTML = "";
        host.append(a);
      } catch {
        host.innerHTML = "";
        const p = document.createElement("p");
        p.setAttribute("role", "alert");
        p.textContent = "引用加载失败。";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "underline";
        btn.textContent = "重试";
        btn.addEventListener("click", () => void load(true));
        p.append(btn);
        host.append(p);
      }
    };
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        obs.disconnect();
        void load();
      }
    });
    obs.observe(host);
  });
}

initMedia();
