import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, extname, join, relative, resolve } from "node:path";
import * as esbuild from "esbuild";
import postcss, { type AtRule, type ChildNode, type Container, type Root, type Rule } from "postcss";
import selectorParser from "postcss-selector-parser";
import { optimizeMediaDirectory, type MediaManifest } from "./optimize-media";

const rootRequire = createRequire(import.meta.url);
const subsetFont = rootRequire("subset-font") as (
  buffer: Buffer,
  text: string,
  options: { targetFormat: "woff2" | "woff" | "truetype" | "sfnt" }
) => Promise<Buffer>;

const root = resolve(import.meta.dirname, "..");
const webDir = resolve(root, "apps/web");
const outDir = resolve(webDir, "out");
const assetsDir = resolve(outDir, "assets");
const fontsDir = resolve(assetsDir, "fonts");
const islandsDir = resolve(assetsDir, "islands");
const cacheRoot = resolve(root, ".local");

const webRequire = createRequire(resolve(webDir, "package.json"));
const katex = webRequire("katex") as {
  renderToString: (
    tex: string,
    opts?: { displayMode?: boolean; throwOnError?: boolean; strict?: boolean; output?: string }
  ) => string;
};

interface MathLabSpec {
  id: string;
  file: string;
  exportName: string;
  defaultHeading: string;
}

const MATH_LAB_SPECS: readonly MathLabSpec[] = [
  { id: "derivative-tangent", file: "derivative-tangent.tsx", exportName: "DerivativeTangentLab", defaultHeading: "割线塌缩为切线与局部放大镜" },
  { id: "non-differentiable", file: "non-differentiable.tsx", exportName: "NonDifferentiableLab", defaultHeading: "四类不可导情形：左右割线与局部放大镜" },
  { id: "derivative-curve", file: "derivative-curve.tsx", exportName: "DerivativeCurveLab", defaultHeading: "原函数 $f(x)$ 与导函数 $f'(x)$ 上下联动" },
  { id: "riemann-integral", file: "riemann-integral.tsx", exportName: "RiemannIntegralLab", defaultHeading: "黎曼和细分逼近与有向面积" },
  { id: "ftc-area-fn", file: "ftc-bridge.tsx", exportName: "FtcAreaFnLab", defaultHeading: "面积变成函数：$A(x) = \\int_0^x f(t)\\,dt$" },
  { id: "gradient-partial-plane", file: "gradient-partial-plane.tsx", exportName: "GradientPartialPlaneLab", defaultHeading: "山坡曲面、偏导切片与局部切平面" },
  { id: "gradient-directional", file: "gradient-directional.tsx", exportName: "GradientDirectionalLab", defaultHeading: "方向导数与内积投影：为什么梯度是最陡方向" },
  { id: "gradient-contour-field", file: "gradient-contour-field.tsx", exportName: "GradientContourFieldLab", defaultHeading: "等高线地图、梯度场与三类临界点" },
  { id: "gradient-descent", file: "gradient-descent.tsx", exportName: "GradientDescentLab", defaultHeading: "梯度下降实验室：负梯度、学习率与山谷震荡" },
];

interface StepSceneSpec {
  id: string;
  file: string;
  exportName: string;
}

const STEP_SCENE_SPECS: readonly StepSceneSpec[] = [
  { id: "mcp-stdio", file: "mcp.ts", exportName: "mcpStdioScene" },
  { id: "mcp-sse", file: "mcp.ts", exportName: "mcpSseScene" },
  { id: "mcp-stateful", file: "mcp.ts", exportName: "mcpStatefulScene" },
  { id: "mcp-stateless", file: "mcp.ts", exportName: "mcpStatelessScene" },
  { id: "mcp-code-mode", file: "mcp-runtime.ts", exportName: "mcpCodeModeScene" },
  { id: "mcp-skills-lifecycle", file: "mcp-runtime.ts", exportName: "mcpSkillsLifecycleScene" },
  { id: "mcp-events-tasks", file: "mcp-runtime.ts", exportName: "mcpEventsTasksScene" },
];

function shortHash(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex").slice(0, 8);
}

/* -------------------------------------------------------------------------- */
/* 1. Extract & pre-render all static KaTeX expressions from each MathLab     */
/* -------------------------------------------------------------------------- */

function unescapeJsString(raw: string): string {
  try {
    return JSON.parse(`"${raw.replace(/(?<!\\)"/g, '\\"')}"`) as string;
  } catch {
    return raw.replace(/\\\\/g, "\\");
  }
}

function extractStaticTexFromSource(source: string, extraHeadings: string[]): Set<string> {
  const formulas = new Set<string>();

  const add = (tex: string) => {
    const trimmed = tex.trim();
    if (trimmed) formulas.add(trimmed);
  };

  // Inline $...$ in headings
  for (const h of extraHeadings) {
    for (const m of h.matchAll(/\$([^$]+)\$/g)) add(m[1]!);
  }

  // JSX attribute tex="..." or tex='...'
  for (const m of source.matchAll(/\btex="((?:\\.|[^"\\])*)"/g)) add(unescapeJsString(m[1]!));
  for (const m of source.matchAll(/\btex='((?:\\.|[^'\\])*)'/g)) add(unescapeJsString(m[1]!));

  // Object literal properties like tabTex: "...", formulaTex: "...", tex: "..."
  for (const m of source.matchAll(
    /\b(?:tex|tabTex|formulaTex|derivTex|aFormulaTex|fTex|dfTex|badgeTex|verdictTex)\s*:\s*"((?:\\.|[^"\\])*)"/g
  )) {
    add(unescapeJsString(m[1]!));
  }

  // String literals containing $...$ (for <MathText text={...} />)
  for (const m of source.matchAll(/"((?:\\.|[^"\\])*\$[^"\\]*)"/g)) {
    const str = unescapeJsString(m[1]!);
    for (const part of str.matchAll(/\$([^$]+)\$/g)) add(part[1]!);
  }

  // Dynamic template fragments that might appear verbatim as single-char/static calls
  return formulas;
}

function preRenderTexMap(formulas: Set<string>): { map: Record<string, string>; renderedAll: string } {
  const map: Record<string, string> = {};
  let renderedAll = "";
  for (const tex of formulas) {
    const html = katex.renderToString(tex, {
      displayMode: false,
      throwOnError: false,
      strict: false,
      output: "html",
    });
    map[`I:${tex}`] = html;
    renderedAll += html;
  }
  return { map, renderedAll };
}

/* -------------------------------------------------------------------------- */
/* 2. Compile CSS Modules (.module.css) with PostCSS + selector-parser        */
/* -------------------------------------------------------------------------- */

async function compileCssModule(
  cssPath: string,
  prefix: string
): Promise<{ css: string; classMap: Record<string, string> }> {
  const raw = await readFile(cssPath, "utf8");
  const parsed = postcss.parse(raw, { from: cssPath });
  const classMap: Record<string, string> = {};

  const transformSelector = (sel: string): string => {
    return selectorParser((selectors) => {
      selectors.walk((node) => {
        if (node.type === "pseudo" && node.value === ":global") {
          // Unwrap :global(inner) to inner without prefixing its children
          const inner = node.nodes.map((n) => n.toString()).join(",");
          const replacement = selectorParser.string({ value: inner });
          node.replaceWith(replacement);
          return false;
        }
        if (node.type === "class") {
          const orig = node.value;
          const mapped = `${prefix}${orig}`;
          classMap[orig] = mapped;
          node.value = mapped;
        }
      });
    }).processSync(sel);
  };

  parsed.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && (rule.parent as AtRule).name.includes("keyframes")) return;
    rule.selector = transformSelector(rule.selector);
  });

  const min = await esbuild.transform(parsed.toString(), { loader: "css", minify: true });
  return { css: min.code, classMap };
}

/* -------------------------------------------------------------------------- */
/* 3. Build Lightweight Vanilla Runtimes & Preact Islands                     */
/* -------------------------------------------------------------------------- */

interface BuiltAssets {
  coreJs: string;
  articleJs: string;
  postsJs: string;
  searchLocJs: string;
  collectionJs: string;
  infiniteJs: string;
  searchJs: string;
  searchWorkerJs: string;
  islandsJs: string;
  mediaJs: string;
  mathLabCssUrl: string;
  mathLabCssRaw: string;
  stepPlayerCssUrl: string;
  stepPlayerCssRaw: string;
  mathLabs: Record<string, string>;
  stepScenes: Record<string, string>;
  mathLabPreRenderedHtml: string;
}

async function buildAllScripts(): Promise<BuiltAssets> {
  await mkdir(assetsDir, { recursive: true });
  await mkdir(islandsDir, { recursive: true });

  const rtDir = resolve(root, "scripts/static-runtime");

  // A. Build standalone vanilla ES modules
  async function bundleOne(entry: string, name: string): Promise<string> {
    const res = await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      minify: true,
      format: "esm",
      target: ["es2022"],
      write: false,
      legalComments: "none",
      define: { "process.env.NODE_ENV": '"production"' },
    });
    const code = res.outputFiles[0]!.contents;
    const hash = shortHash(Buffer.from(code));
    const file = `${name}.${hash}.js`;
    await writeFile(join(assetsDir, file), code);
    return `/assets/${file}`;
  }

  const [coreJs, articleJs, postsJs, searchLocJs, collectionJs, infiniteJs, searchJs, searchWorkerJs, islandsJs, mediaJs] =
    await Promise.all([
      bundleOne(join(rtDir, "core.ts"), "core"),
      bundleOne(join(rtDir, "article.ts"), "article"),
      bundleOne(join(rtDir, "posts.ts"), "posts"),
      bundleOne(join(rtDir, "search-loc.ts"), "search-loc"),
      bundleOne(join(rtDir, "collection.ts"), "collection"),
      bundleOne(join(rtDir, "infinite.ts"), "infinite"),
      bundleOne(join(rtDir, "search.ts"), "search"),
      bundleOne(resolve(webDir, "lib/search/worker.ts"), "search-worker"),
      bundleOne(join(rtDir, "islands.ts"), "islands"),
      bundleOne(join(rtDir, "media.ts"), "media"),
    ]);

  // B. Compile CSS Modules for math-lab & step-player
  const interactiveDir = resolve(webDir, "components/interactive");
  const mathMod = await compileCssModule(join(interactiveDir, "math-lab.module.css"), "ml_");
  const stepMod = await compileCssModule(join(interactiveDir, "step-player.module.css"), "sp_");

  const mathCssFile = `math-lab.${shortHash(mathMod.css)}.css`;
  const stepCssFile = `step-player.${shortHash(stepMod.css)}.css`;
  await writeFile(join(assetsDir, mathCssFile), mathMod.css);
  await writeFile(join(assetsDir, stepCssFile), stepMod.css);

  // C. Prepare virtual entrypoints for every MathLab & StepScene island
  const virtualEntries = new Map<string, string>();
  const entryPoints: Record<string, string> = {};
  let mathLabPreRenderedHtml = "";

  const sharedMathSrc = await readFile(join(interactiveDir, "math-labs/shared.tsx"), "utf8");
  const sharedFormulas = extractStaticTexFromSource(sharedMathSrc, []);

  for (const spec of MATH_LAB_SPECS) {
    const src = await readFile(join(interactiveDir, "math-labs", spec.file), "utf8");
    const formulas = extractStaticTexFromSource(src, [spec.defaultHeading]);
    for (const f of sharedFormulas) formulas.add(f);
    const { map, renderedAll } = preRenderTexMap(formulas);
    mathLabPreRenderedHtml += renderedAll;

    const vKey = `virtual:island-math-${spec.id}`;
    entryPoints[`math-${spec.id}`] = vKey;
    virtualEntries.set(
      vKey,
      `
import { render, h } from "preact";
import { registerPreRenderedTex } from ${JSON.stringify(join(rtDir, "katex-lite.ts"))};
import styles from ${JSON.stringify(join(interactiveDir, "math-lab.module.css"))};
import { ${spec.exportName} } from ${JSON.stringify(join(interactiveDir, "math-labs", spec.file))};
registerPreRenderedTex(${JSON.stringify(map)});
export function mount(el, opts = {}) {
  const heading = (opts.heading && opts.heading.trim()) || ${JSON.stringify(spec.defaultHeading)};
  el.className = opts.embed
    ? "not-prose " + styles.embedContainer + " " + styles.root
    : "not-prose editorial-breakout " + styles.root;
  el.innerHTML = "";
  render(h(${spec.exportName}, { heading }), el);
}
`
    );
  }

  for (const spec of STEP_SCENE_SPECS) {
    const vKey = `virtual:island-step-${spec.id}`;
    entryPoints[`scene-${spec.id}`] = vKey;
    virtualEntries.set(
      vKey,
      `
import { render, h } from "preact";
import styles from ${JSON.stringify(join(interactiveDir, "step-player.module.css"))};
import { StepPlayer } from ${JSON.stringify(join(interactiveDir, "step-player.tsx"))};
import { ${spec.exportName} } from ${JSON.stringify(join(interactiveDir, "step-scenes", spec.file))};
export function mount(el, opts = {}) {
  el.className = opts.embed
    ? "not-prose " + styles.embedContainer + " " + styles.root
    : "not-prose editorial-breakout " + styles.root;
  el.innerHTML = "";
  render(h(StepPlayer, { scene: ${spec.exportName}.id, sceneDef: ${spec.exportName}, heading: opts.heading, embed: Boolean(opts.embed), bare: true }), el);
}
`
    );
  }

  const preactCompatPath = webRequire.resolve("preact/compat");
  const preactJsxRuntimePath = webRequire.resolve("preact/jsx-runtime");
  const preactPath = webRequire.resolve("preact");

  const islandBuild = await esbuild.build({
    entryPoints,
    outdir: islandsDir,
    entryNames: "[name].[hash]",
    chunkNames: "shared-[hash]",
    bundle: true,
    splitting: true,
    minify: true,
    format: "esm",
    target: ["es2022"],
    jsx: "automatic",
    jsxImportSource: "preact",
    legalComments: "none",
    metafile: true,
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "yoryon-islands",
        setup(build) {
          build.onResolve({ filter: /^virtual:island-/ }, (args) => ({
            path: args.path,
            namespace: "virtual-island",
          }));
          build.onLoad({ filter: /.*/, namespace: "virtual-island" }, (args) => ({
            contents: virtualEntries.get(args.path) ?? "",
            resolveDir: interactiveDir,
            loader: "ts",
          }));

          // Alias react -> preact/compat
          build.onResolve({ filter: /^react$/ }, () => ({ path: preactCompatPath }));
          build.onResolve({ filter: /^react-dom(\/client)?$/ }, () => ({ path: preactCompatPath }));
          build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({ path: preactJsxRuntimePath }));
          build.onResolve({ filter: /^preact$/ }, () => ({ path: preactPath }));

          // Replace 255KB katex with 2KB katex-lite
          build.onResolve({ filter: /^katex$/ }, () => ({ path: join(rtDir, "katex-lite.ts") }));

          // Prevent step-player.tsx from pulling all 7 step scenes into the shared player chunk
          build.onResolve({ filter: /^\.\/step-scenes$/ }, (args) => {
            if (args.importer.endsWith("step-player.tsx")) {
              return { path: "stub:step-scenes", namespace: "stub" };
            }
            return null;
          });
          build.onLoad({ filter: /^stub:step-scenes$/, namespace: "stub" }, () => ({
            contents: "export function getStepScene() { return null; }",
            loader: "js",
          }));

          // CSS Modules -> precompiled class map
          build.onResolve({ filter: /\.module\.css$/ }, (args) => ({
            path: resolve(args.resolveDir, args.path),
            namespace: "css-mod",
          }));
          build.onLoad({ filter: /.*/, namespace: "css-mod" }, (args) => {
            const map = args.path.endsWith("math-lab.module.css") ? mathMod.classMap : stepMod.classMap;
            return { contents: `export default ${JSON.stringify(map)};`, loader: "js" };
          });
        },
      },
    ],
  });

  const mathLabs: Record<string, string> = {};
  const stepScenes: Record<string, string> = {};
  for (const [outFile, info] of Object.entries(islandBuild.metafile.outputs)) {
    if (!info.entryPoint) continue;
    const rel = "/" + relative(outDir, resolve(outFile)).replace(/\\/g, "/");
    if (info.entryPoint.startsWith("virtual-island:virtual:island-math-")) {
      const id = info.entryPoint.replace("virtual-island:virtual:island-math-", "");
      mathLabs[id] = rel;
    } else if (info.entryPoint.startsWith("virtual-island:virtual:island-step-")) {
      const id = info.entryPoint.replace("virtual-island:virtual:island-step-", "");
      stepScenes[id] = rel;
    }
  }

  return {
    coreJs,
    articleJs,
    postsJs,
    searchLocJs,
    collectionJs,
    infiniteJs,
    searchJs,
    searchWorkerJs,
    islandsJs,
    mediaJs,
    mathLabCssUrl: `/assets/${mathCssFile}`,
    mathLabCssRaw: mathMod.css,
    stepPlayerCssUrl: `/assets/${stepCssFile}`,
    stepPlayerCssRaw: stepMod.css,
    mathLabs,
    stepScenes,
    mathLabPreRenderedHtml,
  };
}

/* -------------------------------------------------------------------------- */
/* 4. HTML Helpers: Resolve Next.js $RC Suspense Slots & Clean Markup         */
/* -------------------------------------------------------------------------- */

function findBalancedDivEnd(html: string, openPos: number): number {
  let depth = 0;
  let pos = openPos;
  while (pos < html.length) {
    const nextOpen = html.indexOf("<div", pos);
    const nextClose = html.indexOf("</div>", pos);
    if (nextClose === -1) return html.length;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      const ch = html[nextOpen + 4];
      if (ch === " " || ch === ">" || ch === "\t" || ch === "\n" || ch === "/") {
        depth++;
      }
      pos = nextOpen + 4;
    } else {
      depth--;
      pos = nextClose + 6;
      if (depth === 0) return pos;
    }
  }
  return html.length;
}

function findBalancedSuspenseEnd(html: string, startCommentPos: number): number {
  let depth = 0;
  let pos = startCommentPos;
  while (pos < html.length) {
    const nextOpen = html.indexOf("<!--$", pos);
    const nextClose = html.indexOf("<!--/$-->", pos);
    if (nextClose === -1) return -1;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      const after = html.slice(nextOpen, nextOpen + 9);
      if (after.startsWith("<!--$-->") || after.startsWith("<!--$?-->") || after.startsWith("<!--$!-->")) {
        depth++;
      }
      pos = nextOpen + 5;
    } else {
      depth--;
      pos = nextClose + 9;
      if (depth === 0) return pos;
    }
  }
  return -1;
}

function resolveNextSuspenseSlots(html: string): string {
  // Collect all $RC("B:x","S:y") mappings
  const rcPairs: Array<{ bId: string; sId: string }> = [];
  for (const m of html.matchAll(/\$RC\("(B:\d+)","(S:\d+)"\)/g)) {
    rcPairs.push({ bId: m[1]!, sId: m[2]! });
  }
  if (!rcPairs.length) return html;

  // Extract all <div hidden id="S:y">...</div> inner HTML and remove them
  const slots = new Map<string, string>();
  let out = html;
  for (const { sId } of rcPairs) {
    const marker = `<div hidden id="${sId}">`;
    const start = out.indexOf(marker);
    if (start === -1) continue;
    const end = findBalancedDivEnd(out, start);
    const inner = out.slice(start + marker.length, end - "</div>".length);
    slots.set(sId, inner);
    out = out.slice(0, start) + out.slice(end);
  }

  // Replace <!--$?--><template id="B:x"></template>...<!--/$--> with slot inner HTML
  // Repeat up to 5 passes to handle nested boundaries (e.g., B:1 inside S:0)
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (const { bId, sId } of rcPairs) {
      const inner = slots.get(sId);
      if (inner === undefined) continue;
      const needle = `<!--$?--><template id="${bId}"></template>`;
      const start = out.indexOf(needle);
      if (start === -1) continue;
      const end = findBalancedSuspenseEnd(out, start);
      if (end === -1) continue;
      out = out.slice(0, start) + inner + out.slice(end);
      changed = true;
    }
    if (!changed) break;
  }

  return out;
}

function stripNextRuntimeAndComments(html: string): string {
  let out = html;
  // Remove Next.js script tags (external chunks, polyfills, RSC push, $RC reveal, $RV)
  out = out.replace(/<script\b[^>]*\bsrc="\/_next\/[^"]*"[^>]*><\/script>/g, "");
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, (tag) => {
    if (tag.includes("__next_f")) return "";
    if (tag.includes('type="application/ld+json"') || tag.includes("data-arch-lenses")) return tag;
    if (tag.includes("localStorage.getItem('theme')")) {
      return "<script>(function(){try{if(location.pathname.indexOf('/embed/')===0){document.documentElement.classList.toggle('dark',new URLSearchParams(location.search).get('theme')==='dark');return}document.documentElement.classList.toggle('dark',localStorage.getItem('theme')==='dark')}catch(e){}})()</script>";
    }
    return "";
  });
  // Remove Next.js CSS links, script preloads, font preloads (we inline purged CSS & add subsetted preloads)
  out = out.replace(/<link\b[^>]*href="\/_next\/[^"]*"[^>]*\/?>/g, "");
  // Remove React hydration comment markers and bailout templates
  out = out.replace(/<template\s+data-dgst="[^"]*"><\/template>/g, "");
  out = out.replace(/<!--\/?\$[?!]?-->/g, "");
  out = out.replace(/<!--\s*-->/g, "");
  // Remove redundant hidden Next.js alert divs if empty
  out = out.replace(/<next-route-announcer[^>]*>[\s\S]*?<\/next-route-announcer>/g, "");
  // Trim redundant MathML XML namespace & TeX source annotations while preserving accessible MathML tree
  out = out.replace(/<math xmlns="http:\/\/www\.w3\.org\/1998\/Math\/MathML">/g, "<math>");
  out = out.replace(/<semantics>(<mrow>[\s\S]*?<\/mrow>)<annotation encoding="application\/x-tex">[\s\S]*?<\/annotation><\/semantics>/g, "$1");
  return out;
}

function upgradeMediaPictures(html: string, manifest: MediaManifest): string {
  const sizesAttr = "(max-width: 708px) calc(100vw - 48px), 660px";
  let imageIndex = 0;
  const mainStart = html.indexOf("<main");

  return html.replace(/<button\b([^>]*data-lightbox-btn[^>]*)>([\s\S]*?)<\/button>/g, (full, btnAttrs: string, inner: string) => {
    const imgMatch = /<img\b([^>]*?)\/?>/.exec(inner);
    if (!imgMatch) return full;
    const imgAttrs = imgMatch[1]!;
    const srcMatch = /\bsrc="([^"]+)"/.exec(imgAttrs);
    if (!srcMatch) return full;
    const src = srcMatch[1]!;
    const entry = manifest[src];
    if (!entry) return full;

    imageIndex++;
    // Check if the first content image sits very early in <main> (potential LCP candidate)
    const offsetInMain = mainStart >= 0 ? html.indexOf(full) - mainStart : 99999;
    const isLikelyLcp = imageIndex === 1 && offsetInMain > 0 && offsetInMain < 1800;

    let updatedImgAttrs = imgAttrs.replace(/\bsizes="[^"]*"/, `sizes="${sizesAttr}"`);
    if (!/\bsizes=/.test(updatedImgAttrs)) updatedImgAttrs += ` sizes="${sizesAttr}"`;
    if (isLikelyLcp) {
      updatedImgAttrs = updatedImgAttrs.replace(/\bloading="lazy"/, "");
      if (!/\bfetchpriority=/i.test(updatedImgAttrs)) updatedImgAttrs += ' fetchpriority="high"';
    } else {
      updatedImgAttrs = updatedImgAttrs.replace(/\bfetchpriority="[^"]*"/i, "");
    }

    const avifSet = entry.avif.map((v) => `${v.src} ${v.width}w`).join(", ");
    const webpSet = entry.webp.map((v) => `${v.src} ${v.width}w`).join(", ");
    const picture = `<picture><source type="image/avif" srcset="${avifSet}" sizes="${sizesAttr}"><source type="image/webp" srcset="${webpSet}" sizes="${sizesAttr}"><img${updatedImgAttrs}></picture>`;
    const updatedBtn = btnAttrs.includes("data-zoom-src")
      ? btnAttrs
      : `${btnAttrs} data-zoom-src="${entry.zoomSrc}"`;
    return `<button${updatedBtn}>${picture}</button>`;
  });
}

/* -------------------------------------------------------------------------- */
/* 5. Subset KaTeX WOFF2 Fonts & Build Clean WOFF2-Only KaTeX CSS             */
/* -------------------------------------------------------------------------- */

function collectTextChars(htmlChunks: string[]): string {
  const chars = new Set<string>();
  // Keep only digits, operators, punctuation, and dynamic symbols actually produced by katex-lite.ts;
  // all static prose & math-lab letters/symbols are collected verbatim from the rendered HTML below.
  const baseChars =
    " 0123456789+-−=<>()[]{}.,;:'′″°Δη∇φϕ∂πθαβγλ∞×⋅±≤≥≠≈→∥/|\\^_xyfDLpkzuabemnstcgorsin";
  for (const ch of baseChars) chars.add(ch);

  const entityMap: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: "\u00a0",
    prime: "′",
    minus: "−",
    times: "×",
    cdot: "⋅",
    le: "≤",
    ge: "≥",
    ne: "≠",
    infin: "∞",
    deg: "°",
    part: "∂",
    nabla: "∇",
    int: "∫",
  };

  for (const chunk of htmlChunks) {
    let idx = 0;
    while ((idx = chunk.indexOf('<span class="katex-html"', idx)) !== -1) {
      // Find balanced closing </span> for this exact katex-html span
      let depth = 0;
      let pos = idx;
      while (pos < chunk.length) {
        const o = chunk.indexOf("<span", pos);
        const c = chunk.indexOf("</span>", pos);
        if (c === -1) break;
        if (o !== -1 && o < c) {
          depth++;
          pos = o + 5;
        } else {
          depth--;
          pos = c + 7;
          if (depth === 0) break;
        }
      }
      const slice = chunk.slice(idx, pos);
      const textOnly = slice.replace(/<[^>]+>/g, "").replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (_, ent: string) => {
        if (ent.startsWith("#x") || ent.startsWith("#X")) return String.fromCodePoint(parseInt(ent.slice(2), 16));
        if (ent.startsWith("#")) return String.fromCodePoint(parseInt(ent.slice(1), 10));
        return entityMap[ent] ?? "";
      });
      for (const ch of textOnly) chars.add(ch);
      idx = pos;
    }
  }
  return Array.from(chars).join("");
}

async function prepareKatexFontsAndCss(
  katexCssRaw: string,
  allMathHtml: string[]
): Promise<{ katexCss: string; preloads: string[]; fontStats: { before: number; after: number; count: number } }> {
  await mkdir(fontsDir, { recursive: true });
  const mediaDir = resolve(outDir, "_next/static/media");
  const usedChars = collectTextChars(allMathHtml);
  const parsed = postcss.parse(katexCssRaw);
  const fontCacheDir = join(cacheRoot, "font-subset-v3");
  await mkdir(fontCacheDir, { recursive: true });

  const fontStats = { before: 0, after: 0, count: 0 };
  const preloads: string[] = [];
  const writtenFonts = new Map<string, string>();

  const atRules: AtRule[] = [];
  parsed.walkAtRules("font-face", (at) => {
    atRules.push(at);
  });

  for (const at of atRules) {
    let srcDecl: postcss.Declaration | undefined;
    let family = "";
    at.walkDecls((d) => {
      if (d.prop === "src") srcDecl = d;
      if (d.prop === "font-family") family = d.value.replace(/['"]/g, "");
    });
    if (!srcDecl) continue;

    // Extract .woff2 URL only (drop .woff and .ttf fallbacks)
    const woff2Match = /url\(([^)]+\.woff2)\)/.exec(srcDecl.value);
    if (!woff2Match) {
      at.remove();
      continue;
    }
    const rawUrl = woff2Match[1]!.replace(/['"]/g, "");
    const origName = basename(rawUrl);
    const origPath = join(mediaDir, origName);
    if (!existsSync(origPath)) {
      at.remove();
      continue;
    }

    let finalUrl = writtenFonts.get(origName);
    if (!finalUrl) {
      const origBuf = await readFile(origPath);
      fontStats.before += origBuf.length;
      const cacheKey = shortHash(Buffer.concat([origBuf, Buffer.from(usedChars)]));
      const cachedPath = join(fontCacheDir, `${origName}.${cacheKey}.woff2`);
      let subBuf: Buffer;
      if (existsSync(cachedPath)) {
        subBuf = await readFile(cachedPath);
      } else {
        try {
          subBuf = await subsetFont(origBuf, usedChars, { targetFormat: "woff2" });
        } catch {
          subBuf = origBuf;
        }
        await writeFile(cachedPath, subBuf);
      }
      fontStats.after += subBuf.length;
      fontStats.count++;

      const cleanName = origName.replace(/\.[a-f0-9]{8}\.woff2$/, `.${shortHash(subBuf)}.woff2`);
      await writeFile(join(fontsDir, cleanName), subBuf);
      finalUrl = `/assets/fonts/${cleanName}`;
      writtenFonts.set(origName, finalUrl);

      if (origName.startsWith("KaTeX_Main-Regular.") || origName.startsWith("KaTeX_Math-Italic.")) {
        preloads.push(finalUrl);
      }
    }

    srcDecl.value = `url(${finalUrl}) format("woff2")`;
    // Ensure font-display: swap (zero FOIT!)
    let hasDisplay = false;
    at.walkDecls("font-display", (d) => {
      d.value = "swap";
      hasDisplay = true;
    });
    if (!hasDisplay) at.append({ prop: "font-display", value: "swap" });
    void family;
  }

  return { katexCss: parsed.toString(), preloads, fontStats };
}

/* -------------------------------------------------------------------------- */
/* 6. Per-Page CSS AST Purger (Tailwind v4 & KaTeX safe!)                     */
/* -------------------------------------------------------------------------- */

const ALWAYS_SAFE_CLASSES = new Set([
  // Dark mode & core interactive states
  "dark",
  "sr-only",
  "is-active",
  "is-muted",
  "is-spot",
  // Lightbox + Mobile Follow dialog classes created dynamically in core.ts
  "fixed",
  "inset-0",
  "m-0",
  "h-dvh",
  "max-h-none",
  "w-screen",
  "max-w-none",
  "border-0",
  "bg-transparent",
  "p-0",
  "outline-none",
  "backdrop:bg-black/35",
  "backdrop:bg-black/70",
  "open:flex",
  "open:items-end",
  "open:items-center",
  "open:justify-center",
  "max-h-[94dvh]",
  "max-w-[94vw]",
  "object-contain",
  "flex",
  "max-h-[85dvh]",
  "w-full",
  "flex-col",
  "rounded-t-2xl",
  "bg-background",
  "text-foreground",
  "shadow-xl",
  "shrink-0",
  "items-center",
  "justify-between",
  "px-5",
  "py-2",
  "text-base",
  "font-semibold",
  "inline-flex",
  "size-11",
  "size-5",
  "size-4",
  "size-3.5",
  "justify-center",
  "rounded-md",
  "text-sm",
  "font-medium",
  "transition-colors",
  "hover:bg-accent",
  "hover:text-accent-foreground",
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-primary",
  "min-h-0",
  "overflow-y-auto",
  "overscroll-contain",
  "px-3",
  "pt-1",
  "pb-2",
  "pb-[calc(1rem+env(safe-area-inset-bottom))]",
  "space-y-1",
  "text-xs",
  "text-muted-foreground",
]);

const POST_AND_INFINITE_CLASSES = [
  "post-preview",
  "max-h-[32rem]",
  "overflow-hidden",
  "mt-1",
  "mt-2",
  "mt-3",
  "min-h-6",
  "min-h-8",
  "min-h-11",
  "min-h-12",
  "min-h-16",
  "text-[13px]",
  "leading-5",
  "leading-6",
  "leading-[18px]",
  "leading-[26px]",
  "text-primary",
  "hover:underline",
  "hover:text-primary",
  "underline",
  "underline-offset-4",
  "rounded-md",
  "rounded-lg",
  "rounded-full",
  "bg-primary/5",
  "bg-muted",
  "border",
  "border-transparent",
  "ml-2",
  "px-2.5",
  "py-0.5",
  "py-2",
  "py-3",
  "py-4",
  "py-5",
  "divide-y",
  "divide-border",
  "editorial-entry",
  "editorial-excerpt",
  "group",
  "group-hover:underline",
  "min-w-0",
  "min-w-6",
  "flex-1",
  "flex-wrap",
  "items-baseline",
  "gap-2",
  "gap-3",
  "gap-x-2",
  "gap-x-6",
  "gap-y-1",
  "gap-y-4",
  "line-clamp-2",
  "line-clamp-3",
  "break-words",
  "whitespace-pre-wrap",
  "text-[15px]",
  "text-lg",
  "block",
  "w-fit",
  "h-px",
  "h-auto",
  "max-w-full",
  "cursor-zoom-in",
  "prose",
  "prose-zinc",
  "dark:prose-invert",
  "prose-yoryon",
  "max-w-none",
  "prose-feed",
  "prose-post",
  "not-prose",
  "my-2",
  "aspect-video",
  "bg-black",
  "[&_p+p]:mt-0",
  "tabular-nums",
];

const SEARCH_CLASSES = [
  "sticky",
  "top-2",
  "z-20",
  "my-4",
  "mt-2",
  "mt-3",
  "mt-5",
  "ml-2",
  "p-3",
  "px-3",
  "py-4",
  "py-5",
  "h-9",
  "h-px",
  "min-h-11",
  "min-h-16",
  "border",
  "border-border",
  "rounded-md",
  "rounded-sm",
  "flex-wrap",
  "gap-2",
  "gap-3",
  "divide-y",
  "divide-border",
  "bg-yellow-300",
  "text-zinc-900",
  "text-lg",
  "leading-6",
  "break-words",
  "whitespace-pre-wrap",
  "hover:underline",
  "underline",
  "disabled:pointer-events-none",
  "disabled:opacity-50",
];

const KATEX_LITE_CLASSES = [
  "katex",
  "katex-display",
  "katex-html",
  "base",
  "mord",
  "mathnormal",
  "mbin",
  "mrel",
  "mopen",
  "mclose",
  "mpunct",
  "mop",
  "mspace",
  "text",
];

function extractPageTokens(html: string): { classes: Set<string>; ids: Set<string>; tags: Set<string> } {
  const classes = new Set<string>(ALWAYS_SAFE_CLASSES);
  const ids = new Set<string>();
  const tags = new Set<string>([
    "html",
    "body",
    "head",
    "a",
    "p",
    "span",
    "div",
    "button",
    "dialog",
    "svg",
    "path",
    "img",
    "picture",
    "source",
    "ul",
    "ol",
    "li",
    "h2",
    "time",
    "mark",
    "aside",
  ]);

  // Extract class="..."
  for (const m of html.matchAll(/\bclass="([^"]+)"/g)) {
    for (const tok of m[1]!.split(/\s+/)) {
      if (tok) classes.add(tok);
    }
  }
  // Extract id="..."
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    ids.add(m[1]!);
  }
  // Extract tag names
  for (const m of html.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b/g)) {
    tags.add(m[1]!.toLowerCase());
  }

  if (html.includes("data-post-entry") || html.includes("data-infinite-list") || html.includes("data-collection-reader")) {
    for (const c of POST_AND_INFINITE_CLASSES) classes.add(c);
  }
  if (html.includes("data-search-content") || html.includes("data-search-root")) {
    for (const c of SEARCH_CLASSES) classes.add(c);
  }
  if (html.includes('data-island="math-lab"')) {
    for (const c of KATEX_LITE_CLASSES) classes.add(c);
  }

  return { classes, ids, tags };
}

function selectorMatches(
  node: selectorParser.Container,
  classes: Set<string>,
  ids: Set<string>,
  tags: Set<string>
): boolean {
  for (const child of node.nodes) {
    if (child.type === "class") {
      if (!classes.has(child.value)) return false;
    } else if (child.type === "id") {
      if (!ids.has(child.value)) return false;
    } else if (child.type === "tag") {
      const t = child.value.toLowerCase();
      if (t !== "*" && !tags.has(t)) return false;
    } else if (child.type === "pseudo") {
      const val = child.value.toLowerCase();
      // Never fail on :not() or :has() (conservative!)
      if (val === ":not" || val === ":has") continue;
      // For :is() and :where(), require at least one branch to match
      if ((val === ":is" || val === ":where") && child.nodes.length > 0) {
        const anyMatch = child.nodes.some((branch) =>
          selectorMatches(branch as selectorParser.Container, classes, ids, tags)
        );
        if (!anyMatch) return false;
      }
    }
  }
  return true;
}

const selectorAstCache = new Map<string, selectorParser.Root>();
function parseSelectorCached(sel: string): selectorParser.Root | null {
  let cached = selectorAstCache.get(sel);
  if (cached) return cached;
  try {
    cached = selectorParser().astSync(sel);
    selectorAstCache.set(sel, cached);
    return cached;
  } catch {
    return null;
  }
}

function pruneContainer(
  container: Container,
  classes: Set<string>,
  ids: Set<string>,
  tags: Set<string>,
  referencedKeyframes: Set<string>
): void {
  const toRemove: ChildNode[] = [];
  container.each((child) => {
    if (child.type === "comment") {
      toRemove.push(child);
      return;
    }
    if (child.type === "atrule") {
      const name = child.name.toLowerCase();
      if (name === "font-face" || name === "property" || name === "charset" || name === "import") return;
      if (name === "keyframes" || name === "-webkit-keyframes") return; // checked in second pass
      if (name === "layer" && (child.params === "properties" || child.params === "theme")) return;
      if (child.nodes) {
        pruneContainer(child, classes, ids, tags, referencedKeyframes);
        if (child.nodes.length === 0) toRemove.push(child);
      }
      return;
    }
    if (child.type === "rule") {
      const rule = child as Rule;
      const ast = parseSelectorCached(rule.selector);
      if (!ast) return; // keep conservatively if unparseable
      const kept: string[] = [];
      for (const sel of ast.nodes) {
        if (selectorMatches(sel, classes, ids, tags)) {
          kept.push(sel.toString().trim());
        }
      }
      if (kept.length === 0) {
        toRemove.push(rule);
      } else {
        if (kept.length !== ast.nodes.length) rule.selector = kept.join(",");
        rule.walkDecls(/^animation(-name)?$/i, (d) => {
          for (const tok of d.value.split(/[\s,]+/)) referencedKeyframes.add(tok);
        });
      }
    }
  });
  for (const n of toRemove) n.remove();
}

function purgeParsedCss(
  baseAst: Root,
  classes: Set<string>,
  ids: Set<string>,
  tags: Set<string>
): string {
  const cloned = baseAst.clone();
  const referencedKeyframes = new Set<string>();
  pruneContainer(cloned, classes, ids, tags, referencedKeyframes);

  // Drop unreferenced @keyframes
  cloned.walkAtRules(/keyframes$/i, (at) => {
    if (!referencedKeyframes.has(at.params.trim())) at.remove();
  });

  // Drop unreferenced @font-face families (e.g. Fraktur/Caligraphic/Script/Typewriter when unused)
  const withoutFontFaces = cloned.toString().replace(/@font-face\s*\{[^}]*\}/g, "");
  cloned.walkAtRules("font-face", (at) => {
    let family = "";
    at.walkDecls("font-family", (d) => {
      family = d.value.replace(/['"]/g, "").trim();
    });
    if (family && family.startsWith("KaTeX_") && !withoutFontFaces.includes(family)) {
      at.remove();
    }
  });

  // Drop unreferenced @property --tw-* declarations
  const bodyAfterFonts = cloned.toString().replace(/@property\s+[^{]+\{[^}]*\}/g, "");
  cloned.walkAtRules("property", (at) => {
    const prop = at.params.trim();
    if (prop.startsWith("--") && !bodyAfterFonts.includes(prop)) at.remove();
  });

  // Drop empty outer @layer / @media / @supports left after keyframe removal
  let changed = true;
  while (changed) {
    changed = false;
    cloned.walkAtRules((at) => {
      if (at.nodes && at.nodes.length === 0) {
        at.remove();
        changed = true;
      }
    });
  }

  return cloned.toString();
}

/* -------------------------------------------------------------------------- */
/* 7. Walk HTML files and apply full optimization                             */
/* -------------------------------------------------------------------------- */

async function listHtmlFiles(dir: string): Promise<string[]> {
  const results: string[] = [];
  const walk = async (cur: string) => {
    for (const entry of await readdir(cur, { withFileTypes: true })) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "_next" || entry.name === "assets" || entry.name === "data" || entry.name === "media")
          continue;
        await walk(full);
      } else if (entry.name.endsWith(".html")) {
        results.push(full);
      }
    }
  };
  await walk(dir);
  return results.sort();
}

async function deleteRscTxtFiles(dir: string): Promise<number> {
  let removed = 0;
  const walk = async (cur: string) => {
    for (const entry of await readdir(cur, { withFileTypes: true })) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "assets" || entry.name === "data" || entry.name === "media") continue;
        await walk(full);
      } else if (entry.name.endsWith(".txt") && !(cur === outDir && entry.name === "robots.txt")) {
        await rm(full, { force: true });
        removed++;
      }
    }
  };
  await walk(dir);
  return removed;
}

async function upgradeListingJsonImages(dataDir: string, manifest: MediaManifest): Promise<void> {
  if (!existsSync(dataDir)) return;
  const walk = async (cur: string) => {
    for (const entry of await readdir(cur, { withFileTypes: true })) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.name.endsWith(".json") && cur.includes(`${join("lists", "")}`)) {
        const raw = await readFile(full, "utf8");
        let changed = false;
        const updated = raw.replace(/"src":"(\/media\/[^"]+\.(?:png|jpe?g))"/gi, (m, p: string) => {
          const opt = manifest[p];
          if (!opt) return m;
          const pick = opt.webp.find((v) => v.width >= 1024)?.src ?? opt.zoomSrc;
          changed = true;
          return `"src":"${pick}"`;
        });
        if (changed) await writeFile(full, updated);
      }
    }
  };
  await walk(dataDir);
}

async function main() {
  const t0 = performance.now();
  if (!existsSync(join(outDir, "index.html"))) {
    throw new Error("Missing apps/web/out/index.html — run next build first.");
  }

  // 1. Optimize media (AVIF + WebP responsive variants + SVGO)
  const { manifest: mediaManifest, stats: mediaStats } = await optimizeMediaDirectory(
    join(outDir, "media"),
    cacheRoot
  );

  // 2. Bundle vanilla runtimes & split Preact islands
  const assets = await buildAllScripts();

  // 3. Load and classify Next.js exported CSS files — globals.css MUST come first to preserve Tailwind @layer order!
  const nextCssDir = join(outDir, "_next/static/css");
  const cssFiles = existsSync(nextCssDir)
    ? (await readdir(nextCssDir)).filter((f) => f.endsWith(".css")).sort()
    : [];
  let globalsCss = "";
  let extraCss = "";
  let katexCssRaw = "";
  for (const f of cssFiles) {
    const content = await readFile(join(nextCssDir, f), "utf8");
    // Drop unused @videojs/react stylesheet (80KB) — static pages use native HTML5 video/audio
    if (content.includes("--media-slider-") || content.includes("vjs-")) continue;
    // Separate pure katex.min.css from Tailwind/globals & arch-compare CSS
    if (content.includes("@font-face{font-family:KaTeX_") || content.includes("KaTeX_Main-Regular")) {
      if (content.includes(".prose-yoryon")) {
        globalsCss += "\n" + content;
      } else {
        katexCssRaw += "\n" + content;
      }
    } else if (content.includes(".prose-yoryon")) {
      globalsCss += "\n" + content;
    } else if (content.includes("math-lab_") || content.includes("step-player_") || content.includes("arch-compare_")) {
      // Keep ONLY arch-compare CSS module rules (math-lab & step-player have dedicated lazy stylesheets)
      const ast = postcss.parse(content);
      ast.walkRules((rule) => {
        if (rule.selector.includes("math-lab_") || rule.selector.includes("step-player_")) {
          rule.remove();
        }
      });
      extraCss += "\n" + ast.toString();
    } else {
      extraCss += "\n" + content;
    }
  }
  const baseCssCombined = globalsCss + "\n" + extraCss;

  // 4. First pass over all HTML files: resolve Suspense $RC slots & strip Next.js bloat
  const htmlFiles = await listHtmlFiles(outDir);
  const processedPages = new Map<string, string>();
  const allMathHtml: string[] = [assets.mathLabPreRenderedHtml];

  for (const file of htmlFiles) {
    let html = await readFile(file, "utf8");
    html = resolveNextSuspenseSlots(html);
    html = stripNextRuntimeAndComments(html);
    html = upgradeMediaPictures(html, mediaManifest);
    processedPages.set(file, html);
    if (html.includes('class="katex') || html.includes('data-island="math-lab"')) {
      allMathHtml.push(html);
    }
  }

  // 5. Subset KaTeX WOFF2 fonts based on actual glyphs across all math articles + math labs
  const { katexCss, preloads: katexPreloads, fontStats } = await prepareKatexFontsAndCss(
    katexCssRaw,
    allMathHtml
  );

  const baseCssAst = postcss.parse(baseCssCombined);
  const katexCssAst = katexCss ? postcss.parse(katexCss) : null;

  // 6. Second pass: per-page purged inline CSS + minimal conditional scripts
  let htmlTotalBefore = 0;
  let htmlTotalAfter = 0;

  for (const [file, html0] of processedPages) {
    const origStat = await stat(file);
    htmlTotalBefore += origStat.size;
    let html = html0;

    const isEmbed = html.includes("data-embed-root");
    const hasMath = html.includes('class="katex');
    const hasMathLab = html.includes('data-island="math-lab"');
    const hasStepPlayer = html.includes('data-island="step-player"');
    const hasSearchContent = html.includes("data-search-content=");
    const hasSearchRoot = html.includes("data-search-root=");
    const hasCollection = html.includes("data-content-collections=") || html.includes("data-collection-reader=");
    const hasInfinite = html.includes("data-infinite-list=");
    const hasMedia = html.includes("data-inline-media=") || html.includes("data-work-ref=");
    const hasArchCompare = html.includes("data-arch-compare=");

    // Extract tokens for per-page CSS purging
    const { classes, ids, tags } = extractPageTokens(html);
    if (hasMathLab) {
      // Also include KaTeX classes used in pre-rendered math-lab static HTML
      for (const m of assets.mathLabPreRenderedHtml.matchAll(/\bclass="([^"]+)"/g)) {
        for (const tok of m[1]!.split(/\s+/)) if (tok) classes.add(tok);
      }
    }

    let pageCss = purgeParsedCss(baseCssAst, classes, ids, tags);
    if ((hasMath || hasMathLab) && katexCssAst) {
      pageCss += "\n" + purgeParsedCss(katexCssAst, classes, ids, tags);
    }
    if (isEmbed && hasMathLab) pageCss += "\n" + assets.mathLabCssRaw;
    if (isEmbed && hasStepPlayer) pageCss += "\n" + assets.stepPlayerCssRaw;

    const minCss = (await esbuild.transform(pageCss, { loader: "css", minify: true })).code;

    // Build <head> injections: critical font preloads (only on math pages) + inlined purged CSS
    let headInject = "";
    if (hasMath || hasMathLab) {
      for (const href of katexPreloads) {
        headInject += `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`;
      }
    }
    headInject += `<style>${minCss}</style>`;

    // Build minimal <body> end scripts — strictly only what THIS page needs!
    const hasPostEntry = html.includes("data-post-entry=");
    const needsArticleJs =
      hasSearchContent ||
      hasArchCompare ||
      html.includes("editorial-code-copy") ||
      html.includes("editorial-toc-") ||
      html.includes("data-lightbox-btn");
    let bodyScripts = "";
    if (!isEmbed) {
      bodyScripts += `<script type="module" src="${assets.coreJs}"></script>`;
    }
    if (needsArticleJs) {
      if (hasSearchContent) {
        bodyScripts += `<script>window.__yoryonSearchLoc=${JSON.stringify(assets.searchLocJs)}</script>`;
      }
      bodyScripts += `<script type="module" src="${assets.articleJs}"></script>`;
    }
    if (hasPostEntry || hasInfinite) {
      bodyScripts += `<script type="module" src="${assets.postsJs}"></script>`;
    }
    if (hasCollection) {
      bodyScripts += `<script type="module" src="${assets.collectionJs}"></script>`;
    }
    if (hasInfinite) {
      // Lazy-load infinite.js only when user scrolls near the bottom of page 1 (or restores saved scroll pages)
      bodyScripts += `<script>(function(){var r=document.querySelector("[data-infinite-list]");if(!r)return;var m;try{m=JSON.parse(r.dataset.infiniteList||"{}")}catch(e){return}if(m.pages<=m.first)return;var load=function(){if(r.dataset.infLoaded)return;r.dataset.infLoaded="1";import(${JSON.stringify(assets.infiniteJs)})};try{var s=JSON.parse(sessionStorage.getItem("yoryon:browse:list:"+m.source+":"+m.first)||"null");if(s&&s.end>m.first){load();return}}catch(e){}var t=document.createElement("div");t.setAttribute("aria-hidden","true");r.append(t);if("IntersectionObserver"in window){var o=new IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting})){o.disconnect();t.remove();load()}},{rootMargin:"1400px 0px"});o.observe(t)}else load()})()</script>`;
    }
    if (hasSearchRoot) {
      bodyScripts += `<script>window.__yoryonSearchWorker=${JSON.stringify(assets.searchWorkerJs)}</script><script type="module" src="${assets.searchJs}"></script>`;
    }
    if (hasMedia) {
      bodyScripts += `<script type="module" src="${assets.mediaJs}"></script>`;
    }
    if (hasMathLab || hasStepPlayer) {
      // Include ONLY the exact lab/scene chunk URLs referenced on THIS page!
      const pageMathLabs: Record<string, string> = {};
      const pageStepScenes: Record<string, string> = {};
      for (const m of html.matchAll(/data-lab="([^"]+)"/g)) {
        const id = m[1]!;
        if (assets.mathLabs[id]) pageMathLabs[id] = assets.mathLabs[id]!;
      }
      for (const m of html.matchAll(/data-scene="([^"]+)"/g)) {
        const id = m[1]!;
        if (assets.stepScenes[id]) pageStepScenes[id] = assets.stepScenes[id]!;
      }
      const manifestObj: Record<string, unknown> = {
        mathLabs: pageMathLabs,
        stepScenes: pageStepScenes,
      };
      if (hasMathLab && !isEmbed) manifestObj.mathCss = assets.mathLabCssUrl;
      if (hasStepPlayer && !isEmbed) manifestObj.stepCss = assets.stepPlayerCssUrl;
      bodyScripts += `<script>window.__YORYON_ISLANDS__=${JSON.stringify(manifestObj)}</script><script type="module" src="${assets.islandsJs}"></script>`;
    }

    html = html.replace("</head>", `${headInject}</head>`);
    html = html.replace("</body>", `${bodyScripts}</body>`);

    await writeFile(file, html, "utf8");
    htmlTotalAfter += Buffer.byteLength(html);
  }

  // 7. Upgrade images inside generated listing JSON chunks
  await upgradeListingJsonImages(join(outDir, "data/static"), mediaManifest);

  // 8. Remove dead Next.js build artifacts (_next/ and *.txt RSC flight files)
  await rm(join(outDir, "_next"), { recursive: true, force: true });
  const removedTxt = await deleteRscTxtFiles(outDir);

  const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
  console.log(
    JSON.stringify(
      {
        staticOptimize: {
          elapsedSec: Number(elapsed),
          htmlPages: htmlFiles.length,
          htmlBeforeKB: Math.round(htmlTotalBefore / 1024),
          htmlAfterKB: Math.round(htmlTotalAfter / 1024),
          removedRscTxt: removedTxt,
          media: mediaStats,
          katexFonts: {
            count: fontStats.count,
            beforeKB: Math.round(fontStats.before / 1024),
            afterKB: Math.round(fontStats.after / 1024),
          },
        },
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
