"use client";

import dynamic from "next/dynamic";

const usePlaceholders = process.env.NEXT_PUBLIC_STATIC_ISLANDS === "1";

const StepPlayerLazy = dynamic(
  () => import("./step-player").then((m) => m.StepPlayer),
  { ssr: true }
);

const ArchCompareLazy = dynamic(
  () => import("./arch-compare").then((m) => m.ArchCompare),
  { ssr: true }
);

const MathLabLazy = dynamic(
  () => import("./math-lab").then((m) => m.MathLab),
  { ssr: true }
);

export function StepPlayerBlock({ scene, heading }: { scene?: string | undefined; heading?: string | undefined }) {
  if (!scene) return null;
  if (usePlaceholders) {
    return (
      <div
        className="not-prose editorial-breakout island-shell"
        data-island="step-player"
        data-scene={scene}
        data-heading={heading ?? ""}
      >
        <div className="island-placeholder island-placeholder-step">
          {heading ? <span className="island-placeholder-title">{heading}</span> : null}
        </div>
      </div>
    );
  }
  return <StepPlayerLazy scene={scene} heading={heading} />;
}

export function ArchCompareBlock({ diagram, heading }: { diagram?: string | undefined; heading?: string | undefined }) {
  if (!diagram) return null;
  return <ArchCompareLazy diagram={diagram} heading={heading} />;
}

export function MathLabBlock({ lab, heading }: { lab?: string | undefined; heading?: string | undefined }) {
  if (!lab) return null;
  if (usePlaceholders) {
    return (
      <div
        className="not-prose editorial-breakout island-shell"
        data-island="math-lab"
        data-lab={lab}
        data-heading={heading ?? ""}
      >
        <div className="island-placeholder island-placeholder-math">
          {heading ? <span className="island-placeholder-title">{heading}</span> : null}
        </div>
      </div>
    );
  }
  return <MathLabLazy lab={lab} heading={heading} />;
}
