import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getArchDiagram, listArchDiagramIds } from "@/components/interactive/arch-diagrams";
import { EmbedArchCompareClient } from "@/components/interactive/embed-client";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams(): { diagram: string }[] {
  return listArchDiagramIds().map((diagram) => ({ diagram }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ diagram: string }>;
}): Promise<Metadata> {
  const { diagram } = await params;
  const spec = getArchDiagram(diagram, "meta");
  return {
    title: spec?.defaultHeading ?? diagram,
    robots: { index: false, follow: false },
  };
}

export default async function EmbedArchComparePage({
  params,
}: {
  params: Promise<{ diagram: string }>;
}) {
  const { diagram } = await params;
  if (!getArchDiagram(diagram, "check")) notFound();
  return <EmbedArchCompareClient diagram={diagram} />;
}
