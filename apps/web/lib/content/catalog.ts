import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import yaml from "js-yaml";
import { imageSize } from "image-size";
import {
  collectLocalMediaPaths,
  normalizeArticleHeadings,
  searchProjection,
} from "./markdown-parser";
import {
  collectionFileSchema,
  contentFrontmatterSchema,
  publicCollections,
  slugSchema,
  tagsFileSchema,
  type StaticAsset,
  type StaticCollection,
  type StaticContent,
  type StaticMediaItem,
} from "./schema";

export const HOME_ARTICLE_LIMIT = 10;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

const MIME_BY_EXT: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};

function deterministicUuid(namespace: string, value: string): string {
  const bytes = createHash("sha256").update(`${namespace}:${value}`).digest();
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function mediaIdForPath(mediaPath: string): string {
  const filename = mediaPath.slice("/media/".length);
  const stem = filename.slice(0, filename.length - extname(filename).length);
  return UUID_RE.test(stem) ? stem.toLowerCase() : deterministicUuid("media", mediaPath);
}

function compareIsoDesc(a: string, b: string) {
  return Date.parse(b) - Date.parse(a) || b.localeCompare(a);
}

function latestCollectionUpdatedAt(collection: StaticCollection) {
  let latest: string | null = null;
  let latestMs = Number.NEGATIVE_INFINITY;
  for (const item of collection.items) {
    if (!item.publishedAt) continue;
    const ms = Date.parse(item.publishedAt);
    if (ms > latestMs || (ms === latestMs && (!latest || item.publishedAt > latest))) {
      latest = item.publishedAt;
      latestMs = ms;
    }
  }
  return latest ?? collection.updatedAt;
}

function chronological(a: StaticContent, b: StaticContent) {
  return (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") || b.id.localeCompare(a.id);
}

function unique<T>(items: readonly T[], key: (item: T) => string, label: string) {
  const result = new Map<string, T>();
  for (const item of items) {
    const id = key(item);
    if (result.has(id)) throw new Error(`静态内容含重复${label}：${id}`);
    result.set(id, item);
  }
  return result as ReadonlyMap<string, T>;
}

function parseFrontmatterFile(raw: string, filePath: string) {
  const normalized = raw.replace(/\r\n/g, "\n");
  const match = FRONTMATTER_RE.exec(normalized);
  if (!match) throw new Error(`内容文件缺少有效的 YAML frontmatter：${filePath}`);
  const data = yaml.load(match[1] ?? "");
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(`frontmatter 须为 YAML 对象：${filePath}`);
  }
  let body = normalized.slice(match[0].length);
  // Strip at most one blank separator line between frontmatter and body; preserve all subsequent blank lines.
  if (body.startsWith("\n")) body = body.slice(1);
  return { data, body };
}

function listFiles(dir: string, suffix: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith(".") && name.endsWith(suffix))
    .sort();
}

function scanAssets(publicDir: string): StaticAsset[] {
  const mediaDir = join(publicDir, "media");
  if (!existsSync(mediaDir)) return [];
  const names = readdirSync(mediaDir)
    .filter((name) => !name.startsWith("."))
    .sort();
  const assets: StaticAsset[] = [];
  for (const name of names) {
    const full = join(mediaDir, name);
    const stat = statSync(full);
    if (!stat.isFile()) continue;
    const ext = extname(name).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] ?? "application/octet-stream";
    let width: number | null = null;
    let height: number | null = null;
    if (mimeType.startsWith("image/")) {
      try {
        const dim = imageSize(readFileSync(full));
        width = typeof dim.width === "number" ? dim.width : null;
        height = typeof dim.height === "number" ? dim.height : null;
      } catch {
        width = null;
        height = null;
      }
    }
    const path = `/media/${name}`;
    assets.push({
      id: mediaIdForPath(path),
      path,
      mimeType,
      bytes: stat.size,
      width,
      height,
    });
  }
  return assets;
}

function directoryStamp(contentDir: string, publicDir: string): string {
  const parts: string[] = [];
  const collect = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir).sort()) {
      if (name.startsWith(".")) continue;
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) collect(full);
      else if (st.isFile()) parts.push(`${full}:${st.ino}:${st.mtimeMs}:${st.size}`);
    }
  };
  collect(contentDir);
  collect(join(publicDir, "media"));
  return parts.join("\n");
}

function buildCatalog(contentDir: string, publicDir: string) {
  const versionHash = createHash("sha256");

  // 1. Scan static media assets under public/media/
  const assets = scanAssets(publicDir);
  const mediaById = unique(assets, (a) => a.id, "媒体ID");
  const mediaByPath = unique(assets, (a) => a.path, "媒体路径");
  for (const asset of assets) {
    versionHash.update(`asset:${asset.path}:${asset.bytes}\n`);
  }

  // 2. Load optional tag display names
  const tagNames = new Map<string, string>();
  const tagsPath = join(contentDir, "tags.yaml");
  if (existsSync(tagsPath)) {
    const rawTags = readFileSync(tagsPath, "utf8");
    versionHash.update(`tags.yaml\n${rawTags}\n`);
    const parsedTags = tagsFileSchema.parse(yaml.load(rawTags) ?? {});
    for (const [slug, name] of Object.entries(parsedTags)) tagNames.set(slug, name);
  }

  // 3. Load articles & posts from Markdown files
  const loadedContents: StaticContent[] = [];
  const sources: { dir: string; type: "article" | "post" }[] = [
    { dir: join(contentDir, "articles"), type: "article" },
    { dir: join(contentDir, "posts"), type: "post" },
  ];

  for (const source of sources) {
    for (const filename of listFiles(source.dir, ".md")) {
      const fileSlug = filename.slice(0, -".md".length);
      slugSchema.parse(fileSlug);
      const fullPath = join(source.dir, filename);
      const raw = readFileSync(fullPath, "utf8");
      versionHash.update(`${source.type}/${filename}\n${raw}\n`);

      const { data, body } = parseFrontmatterFile(raw, fullPath);
      const fm = contentFrontmatterSchema.parse(data);
      if (fm.slug && fm.slug !== fileSlug) {
        throw new Error(`frontmatter slug (${fm.slug}) 与文件名 (${fileSlug}) 不一致：${fullPath}`);
      }
      if (source.type === "article" && !fm.title.trim()) {
        throw new Error(`文章标题不能为空：${fullPath}`);
      }
      const slug = fileSlug;
      const bodyMarkdown = source.type === "article" ? normalizeArticleHeadings(body) : body;

      // Validate media references
      const { paths: localMediaPaths, legacyApiRefs } = collectLocalMediaPaths(bodyMarkdown);
      if (legacyApiRefs.length > 0) {
        throw new Error(
          `纯静态内容不再支持 /api/media/ 路径，请改为 /media/<文件名>：${fullPath} (${legacyApiRefs[0]})`
        );
      }
      if (fm.cover && !mediaByPath.has(fm.cover)) {
        throw new Error(`封面图片不存在：${fm.cover}（${fullPath}）`);
      }

      const media: StaticMediaItem[] = localMediaPaths.map((mediaPath, position) => {
        const asset = mediaByPath.get(mediaPath);
        if (!asset) {
          throw new Error(`正文引用的本地媒体不存在：${mediaPath}（${fullPath}）`);
        }
        return {
          src: asset.path,
          mediaId: asset.id,
          position,
          exposure: "free",
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          durationSec: null,
        };
      });

      const id = fm.id ?? deterministicUuid("content", slug);
      const revision = deterministicUuid("revision", `${slug}\n${raw}`);
      const updatedAt = fm.updatedAt ?? fm.publishedAt ?? "1970-01-01T00:00:00.000Z";
      const access = fm.visibility === "public" ? "full" : "preview";
      const coverAsset = fm.cover ? mediaByPath.get(fm.cover) : undefined;

      const uniqueTagSlugs = [...new Set(fm.tags)];
      loadedContents.push({
        id,
        revision,
        type: source.type,
        slug,
        title: fm.title,
        description: fm.description,
        bodyMarkdown,
        visibility: fm.visibility,
        access,
        hasPaidContent: fm.visibility === "paid",
        updatedAt,
        publishedAt: fm.publishedAt,
        isPinned: fm.isPinned,
        showInHome: fm.showInHome,
        cover: fm.cover,
        coverMediaId: coverAsset?.id ?? null,
        tags: uniqueTagSlugs.map((tagSlug) => ({
          slug: tagSlug,
          name: tagNames.get(tagSlug) ?? tagSlug,
        })),
        media,
        collections: [],
        searchText: searchProjection(bodyMarkdown).text,
      });
    }
  }

  // Keep canonical chronological order for contents
  loadedContents.sort(chronological);
  const bySlug = unique(loadedContents, (c) => c.slug, "内容slug");
  unique(loadedContents, (c) => c.id, "内容ID");

  // 4. Load collections from YAML files
  const collectionsDir = join(contentDir, "collections");
  const rawCollections: StaticCollection[] = [];
  for (const filename of listFiles(collectionsDir, ".yaml")) {
    const fileSlug = filename.slice(0, -".yaml".length);
    slugSchema.parse(fileSlug);
    const fullPath = join(collectionsDir, filename);
    const raw = readFileSync(fullPath, "utf8");
    versionHash.update(`collections/${filename}\n${raw}\n`);

    const parsed = collectionFileSchema.parse(yaml.load(raw));
    if (parsed.slug && parsed.slug !== fileSlug) {
      throw new Error(`合集 slug (${parsed.slug}) 与文件名 (${fileSlug}) 不一致：${fullPath}`);
    }
    if (parsed.cover && !mediaByPath.has(parsed.cover)) {
      throw new Error(`合集封面不存在：${parsed.cover}（${fullPath}）`);
    }
    const slug = fileSlug;
    const seenItems = new Set<string>();
    const items = parsed.items.map((itemSlug, index) => {
      if (seenItems.has(itemSlug)) {
        throw new Error(`合集 ${slug} 含重复章节：${itemSlug}`);
      }
      seenItems.add(itemSlug);
      const item = bySlug.get(itemSlug);
      if (!item) {
        throw new Error(`合集 ${slug} 引用了不存在的内容：${itemSlug}`);
      }
      return {
        id: item.id,
        slug: item.slug,
        title: item.title,
        description: item.description,
        type: item.type,
        visibility: item.visibility,
        publishedAt: item.publishedAt,
        coverMediaId: item.coverMediaId,
        access: item.access,
        sortOrder: index + 1,
      };
    });

    const coverAsset = parsed.cover ? mediaByPath.get(parsed.cover) : undefined;
    rawCollections.push({
      id: parsed.id ?? deterministicUuid("collection", slug),
      slug,
      title: parsed.title,
      description: parsed.description.trimEnd(),
      visibility: parsed.visibility,
      cover: parsed.cover,
      coverMediaId: coverAsset?.id ?? null,
      updatedAt: parsed.updatedAt ?? "1970-01-01T00:00:00.000Z",
      isPinned: parsed.isPinned,
      items,
    });
  }

  // Enforce public-only collection boundary (collections with paid items stay hidden)
  const collections = publicCollections(rawCollections, loadedContents)
    .map((c) => ({ ...c, updatedAt: latestCollectionUpdatedAt(c) }))
    .sort(
      (a, b) =>
        Number(b.isPinned) - Number(a.isPinned) ||
        compareIsoDesc(a.updatedAt, b.updatedAt) ||
        b.id.localeCompare(a.id)
    );
  unique(collections, (c) => c.id, "合集ID");
  const collectionsBySlug = unique(collections, (c) => c.slug, "合集slug");

  // Populate back-references & previous/next chapter links on each content
  for (const collection of collections) {
    for (let index = 0; index < collection.items.length; index++) {
      const item = collection.items[index]!;
      const target = bySlug.get(item.slug)!;
      const prev = collection.items[index - 1];
      const next = collection.items[index + 1];
      target.collections.push({
        id: collection.id,
        slug: collection.slug,
        title: collection.title,
        previous: prev ? { slug: prev.slug, title: prev.title } : null,
        next: next ? { slug: next.slug, title: next.title } : null,
      });
    }
  }

  // Build tag indexes
  const tags = new Map<string, { slug: string; name: string; count: number }>();
  const tagged = new Map<string, StaticContent[]>();
  for (const content of loadedContents) {
    for (const tag of content.tags) {
      if (!tags.has(tag.slug)) tags.set(tag.slug, { ...tag, count: 0 });
      tags.get(tag.slug)!.count++;
      if (!tagged.has(tag.slug)) tagged.set(tag.slug, []);
      tagged.get(tag.slug)!.push(content);
    }
  }

  const home = [...loadedContents].sort(
    (a, b) => Number(b.isPinned) - Number(a.isPinned) || chronological(a, b)
  );

  return {
    site: { contents: loadedContents, collections, assets },
    version: versionHash.digest("hex").slice(0, 20),
    bySlug,
    collectionsBySlug,
    mediaById,
    mediaByPath,
    tags: [...tags.values()].sort((a, b) => a.name.localeCompare(b.name, "zh-CN")),
    tagsBySlug: tags as ReadonlyMap<string, { slug: string; name: string; count: number }>,
    tagged: tagged as ReadonlyMap<string, readonly StaticContent[]>,
    articles: home.filter((c) => c.type === "article" && c.showInHome).slice(0, HOME_ARTICLE_LIMIT),
    posts: home.filter((c) => c.type === "post" && c.showInHome),
  };
}

let current:
  | { key: string; stamp: string; value: ReturnType<typeof buildCatalog> }
  | undefined;

export function readStaticCatalog(contentDir: string, publicDir: string) {
  const key = `${contentDir}\0${publicDir}`;
  const stamp = directoryStamp(contentDir, publicDir);
  if (!current || current.key !== key || current.stamp !== stamp) {
    current = { key, stamp, value: buildCatalog(contentDir, publicDir) };
  }
  return current.value;
}
