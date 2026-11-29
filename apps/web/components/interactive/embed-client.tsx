"use client";

import { useEffect, useState } from "react";
import { ArchCompare } from "./arch-compare";
import { MathLab } from "./math-lab";
import { StepPlayer } from "./step-player";

function useEmbedParams(): { heading?: string | undefined } {
  const [heading, setHeading] = useState<string | undefined>(undefined);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const theme = params.get("theme");
      if (theme === "dark") {
        document.documentElement.classList.add("dark");
      } else if (theme === "light") {
        document.documentElement.classList.remove("dark");
      }
      const h = params.get("heading")?.trim();
      if (h) setHeading(h);
    } catch {
      // ignore malformed URL params
    }
  }, []);

  return { heading };
}

const usePlaceholders = process.env.NEXT_PUBLIC_STATIC_ISLANDS === "1";

export function EmbedStepPlayerClient({ scene }: { scene: string }) {
  const { heading } = useEmbedParams();
  if (usePlaceholders) {
    return (
      <main data-embed-root className="embed-page-root">
        <div data-island="step-player" data-scene={scene} data-embed="true" data-island-eager="true" className="not-prose">
          <div className="island-placeholder island-placeholder-step" />
        </div>
      </main>
    );
  }
  return (
    <main data-embed-root className="embed-page-root">
      <StepPlayer scene={scene} heading={heading} embed />
    </main>
  );
}

export function EmbedArchCompareClient({ diagram }: { diagram: string }) {
  const { heading } = useEmbedParams();
  return (
    <main data-embed-root className="embed-page-root">
      <ArchCompare diagram={diagram} heading={heading} embed />
    </main>
  );
}

export function EmbedMathLabClient({ lab }: { lab: string }) {
  const { heading } = useEmbedParams();
  if (usePlaceholders) {
    return (
      <main data-embed-root className="embed-page-root">
        <div data-island="math-lab" data-lab={lab} data-embed="true" data-island-eager="true" className="not-prose">
          <div className="island-placeholder island-placeholder-math" />
        </div>
      </main>
    );
  }
  return (
    <main data-embed-root className="embed-page-root">
      <MathLab lab={lab} heading={heading} embed />
    </main>
  );
}
