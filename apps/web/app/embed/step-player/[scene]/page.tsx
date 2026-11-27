import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmbedStepPlayerClient } from "@/components/interactive/embed-client";
import { getStepScene, listStepSceneIds } from "@/components/interactive/step-scenes";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams(): { scene: string }[] {
  return listStepSceneIds().map((scene) => ({ scene }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ scene: string }>;
}): Promise<Metadata> {
  const { scene } = await params;
  const def = getStepScene(scene);
  return {
    title: def?.defaultHeading ?? scene,
    robots: { index: false, follow: false },
  };
}

export default async function EmbedStepPlayerPage({
  params,
}: {
  params: Promise<{ scene: string }>;
}) {
  const { scene } = await params;
  if (!getStepScene(scene)) notFound();
  return <EmbedStepPlayerClient scene={scene} />;
}
