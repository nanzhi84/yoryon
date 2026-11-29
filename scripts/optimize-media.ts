import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import sharp from "sharp";
import { optimize as optimizeSvg } from "svgo";

export interface MediaVariant {
  width: number;
  src: string;
}

export interface OptimizedImageEntry {
  original: string;
  width: number;
  height: number;
  avif: MediaVariant[];
  webp: MediaVariant[];
  zoomSrc: string;
}

export type MediaManifest = Record<string, OptimizedImageEntry>;

const TARGET_WIDTHS = [640, 1024, 1440] as const;
const RASTER_EXTS = new Set([".png", ".jpg", ".jpeg"]);

async function cachedTransform(
  cacheDir: string,
  cacheKey: string,
  ext: string,
  produce: () => Promise<Buffer>
): Promise<Buffer> {
  const file = join(cacheDir, `${cacheKey}${ext}`);
  if (existsSync(file)) return readFile(file);
  const buf = await produce();
  await writeFile(file, buf);
  return buf;
}

export async function optimizeMediaDirectory(
  outMediaDir: string,
  cacheRoot: string
): Promise<{ manifest: MediaManifest; stats: { rasterCount: number; svgCount: number; svgBefore: number; svgAfter: number } }> {
  const manifest: MediaManifest = {};
  const stats = { rasterCount: 0, svgCount: 0, svgBefore: 0, svgAfter: 0 };
  if (!existsSync(outMediaDir)) return { manifest, stats };

  const cacheDir = join(cacheRoot, "media-cache-v1");
  const optDir = join(outMediaDir, "_opt");
  await mkdir(cacheDir, { recursive: true });
  await mkdir(optDir, { recursive: true });

  const entries = (await readdir(outMediaDir)).filter((name) => !name.startsWith(".") && name !== "_opt").sort();

  for (const name of entries) {
    const full = join(outMediaDir, name);
    const info = await stat(full);
    if (!info.isFile()) continue;
    const ext = extname(name).toLowerCase();
    const stem = basename(name, ext);

    if (ext === ".svg") {
      const raw = await readFile(full, "utf8");
      stats.svgBefore += Buffer.byteLength(raw);
      const hash = createHash("sha256").update(raw).digest("hex").slice(0, 16);
      const outBuf = await cachedTransform(cacheDir, `svg-${hash}`, ".svg", async () => {
        const result = optimizeSvg(raw, {
          multipass: true,
          plugins: [
            {
              name: "preset-default",
              params: {
                overrides: {
                  cleanupIds: { minify: true, preservePrefixes: [] },
                },
              },
            },
          ],
        });
        return Buffer.from(result.data, "utf8");
      });
      await writeFile(full, outBuf);
      stats.svgAfter += outBuf.length;
      stats.svgCount++;
      continue;
    }

    if (!RASTER_EXTS.has(ext)) continue;

    const rawBuf = await readFile(full);
    const hash = createHash("sha256").update(rawBuf).digest("hex").slice(0, 16);
    const meta = await sharp(rawBuf).metadata();
    const origW = meta.width ?? 0;
    const origH = meta.height ?? 0;
    if (!origW || !origH) continue;

    // Choose widths <= origW, always including capped max resolution
    const widths = [...new Set([...TARGET_WIDTHS.filter((w) => w < origW), Math.min(origW, 1440)])].sort((a, b) => a - b);
    const avif: MediaVariant[] = [];
    const webp: MediaVariant[] = [];

    for (const width of widths) {
      const avifName = `${stem}-${width}w.avif`;
      const webpName = `${stem}-${width}w.webp`;

      const avifBuf = await cachedTransform(cacheDir, `${hash}-${width}w-avif`, ".avif", () =>
        sharp(rawBuf)
          .resize({ width, withoutEnlargement: true, kernel: "lanczos3" })
          .avif({ quality: 52, effort: 5 })
          .toBuffer()
      );
      const webpBuf = await cachedTransform(cacheDir, `${hash}-${width}w-webp`, ".webp", () =>
        sharp(rawBuf)
          .resize({ width, withoutEnlargement: true, kernel: "lanczos3" })
          .webp({ quality: 80, effort: 5 })
          .toBuffer()
      );

      await writeFile(join(optDir, avifName), avifBuf);
      await writeFile(join(optDir, webpName), webpBuf);
      avif.push({ width, src: `/media/_opt/${avifName}` });
      webp.push({ width, src: `/media/_opt/${webpName}` });
    }

    const largestWebp = webp.at(-1)?.src ?? `/media/${name}`;
    manifest[`/media/${name}`] = {
      original: `/media/${name}`,
      width: origW,
      height: origH,
      avif,
      webp,
      zoomSrc: largestWebp,
    };
    stats.rasterCount++;
  }

  await writeFile(join(optDir, "manifest.json"), JSON.stringify(manifest));
  return { manifest, stats };
}
