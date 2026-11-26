"use client";

import dynamic from "next/dynamic";

const StepPlayerLazy = dynamic(
  () => import("./step-player").then((m) => m.StepPlayer),
  { ssr: true }
);

const ArchCompareLazy = dynamic(
  () => import("./arch-compare").then((m) => m.ArchCompare),
  { ssr: true }
);

export function StepPlayerBlock({ scene, heading }: { scene?: string | undefined; heading?: string | undefined }) {
  if (!scene) return null;
  return <StepPlayerLazy scene={scene} heading={heading} />;
}

export function ArchCompareBlock({ diagram, heading }: { diagram?: string | undefined; heading?: string | undefined }) {
  if (!diagram) return null;
  return <ArchCompareLazy diagram={diagram} heading={heading} />;
}
