import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmbedMathLabClient } from "@/components/interactive/embed-client";
import { getMathLabMeta, listMathLabIds } from "@/components/interactive/math-labs";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams(): { lab: string }[] {
  return listMathLabIds().map((lab) => ({ lab }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lab: string }>;
}): Promise<Metadata> {
  const { lab } = await params;
  const meta = getMathLabMeta(lab);
  return {
    title: (meta?.defaultHeading ?? lab).replace(/\$/g, ""),
    robots: { index: false, follow: false },
  };
}

export default async function EmbedMathLabPage({
  params,
}: {
  params: Promise<{ lab: string }>;
}) {
  const { lab } = await params;
  if (!getMathLabMeta(lab)) notFound();
  return <EmbedMathLabClient lab={lab} />;
}
