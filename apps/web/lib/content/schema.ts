import { z } from "zod";

export const slugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "slug 只能包含小写字母、数字和连字符");
export const uuidSchema = z.uuid();
export const mediaPathSchema = z
  .string()
  .regex(/^\/media\/[a-zA-Z0-9._-]+$/, "本地媒体路径须为 /media/<文件名>");

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const flexibleTimestamp = z.preprocess((value) => {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? value : value.toISOString();
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (DATE_ONLY.test(trimmed)) return `${trimmed}T00:00:00.000Z`;
    return trimmed;
  }
  return value;
}, z.iso.datetime({ offset: true }).nullable());

export const contentFrontmatterSchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema.optional(),
  title: z.string().default(""),
  description: z.string().default(""),
  publishedAt: flexibleTimestamp.default(null),
  updatedAt: flexibleTimestamp.default(null),
  visibility: z.enum(["public", "paid"]).default("public"),
  isPinned: z.boolean().default(false),
  showInHome: z.boolean().default(true),
  cover: mediaPathSchema.nullable().default(null),
  tags: z.array(slugSchema).default([]),
});

export const collectionFileSchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema.optional(),
  title: z.string().min(1),
  description: z.string().default(""),
  visibility: z.enum(["public", "paid"]).default("public"),
  isPinned: z.boolean().default(false),
  cover: mediaPathSchema.nullable().default(null),
  updatedAt: flexibleTimestamp.default(null),
  items: z.array(slugSchema),
});

export const tagsFileSchema = z.record(slugSchema, z.string().min(1));

export interface StaticTag {
  slug: string;
  name: string;
}

export interface StaticMediaItem {
  src: string;
  mediaId: string;
  position: number;
  exposure: "free" | "paid";
  mimeType: string;
  width: number | null;
  height: number | null;
  durationSec: number | null;
}

export interface StaticContent {
  id: string;
  revision: string;
  type: "article" | "post";
  slug: string;
  title: string;
  description: string;
  bodyMarkdown: string;
  visibility: "public" | "paid";
  access: "full" | "preview";
  hasPaidContent: boolean;
  updatedAt: string;
  publishedAt: string | null;
  isPinned: boolean;
  showInHome: boolean;
  cover: string | null;
  coverMediaId: string | null;
  tags: StaticTag[];
  media: StaticMediaItem[];
  collections: {
    id: string;
    slug: string;
    title: string;
    previous: { slug: string; title: string } | null;
    next: { slug: string; title: string } | null;
  }[];
  searchText: string;
}

export interface StaticCollectionItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: "article" | "post";
  visibility: "public" | "paid";
  publishedAt: string | null;
  coverMediaId: string | null;
  access: "full" | "preview";
  sortOrder: number;
}

export interface StaticCollection {
  id: string;
  slug: string;
  title: string;
  description: string;
  visibility: "public" | "paid";
  cover: string | null;
  coverMediaId: string | null;
  updatedAt: string;
  isPinned: boolean;
  items: StaticCollectionItem[];
}

export interface StaticAsset {
  id: string;
  path: string;
  mimeType: string;
  bytes: number;
  width: number | null;
  height: number | null;
}

export interface StaticSite {
  contents: StaticContent[];
  collections: StaticCollection[];
  assets: StaticAsset[];
}

/** A directory is public only when every published chapter is fully public. */
export function publicCollections(
  collections: readonly StaticCollection[],
  contents: readonly StaticContent[]
) {
  const byId = new Map(contents.map((content) => [content.id, content]));
  return collections.filter(
    (collection) =>
      collection.visibility === "public" &&
      collection.items.every((item) => {
        const content = byId.get(item.id);
        return (
          item.visibility === "public" &&
          item.access === "full" &&
          content?.slug === item.slug &&
          content.visibility === "public" &&
          content.access === "full"
        );
      })
  );
}
