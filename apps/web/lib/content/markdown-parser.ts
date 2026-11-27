import type { Image, Root } from "mdast";
import remarkParse from "remark-parse";
import remarkDirective from "remark-directive";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { remarkGfmSubset } from "./markdown-extensions";
import { mapSearchText } from "./search-text";

const parser = unified()
  .use(remarkParse)
  .use(remarkCjkFriendly)
  .use(remarkGfmSubset)
  .use(remarkMath)
  .use(remarkDirective);

export function parseMarkdown(markdown: string): Root {
  return parser.parse(markdown) as Root;
}

/** Canonical article headings for the static reading surface.
 * Edit only ATX heading markers/prefixes; never reserialize authored prose or code.
 */
export function normalizeArticleHeadings(markdown: string): string {
  const headings = parseMarkdown(markdown).children.filter((node) => node.type === "heading");
  const promote = headings.length > 0 && headings.every((node) => node.depth === 3);
  const edits: { start: number; end: number; replacement: string }[] = [];
  for (const heading of headings) {
    if (heading.depth !== 2 && heading.depth !== 3) continue;
    const start = heading.position?.start.offset;
    if (start === undefined) continue;
    const lineEnd = markdown.indexOf("\n", start);
    const line = markdown.slice(start, lineEnd < 0 ? markdown.length : lineEnd);
    const marker = /^(#{2,3})([ \t]+)/.exec(line);
    if (!marker) continue;
    const depth = promote ? 2 : heading.depth;
    const text = line.slice(marker[0].length);
    const prefix =
      depth === 2
        ? /^[一二三四五六七八九十百千零〇]+、[ \t]*/.exec(text)
        : /^\d+\.\d+[ \t]+/.exec(text);
    if (!promote && !prefix) continue;
    edits.push({
      start,
      end: start + marker[0].length + (prefix?.[0].length ?? 0),
      replacement: `${"#".repeat(depth)}${marker[2]}`,
    });
  }
  for (const edit of edits.reverse()) {
    markdown = markdown.slice(0, edit.start) + edit.replacement + markdown.slice(edit.end);
  }
  return markdown;
}

const DIRECTIVE_NAMES = new Set(["video", "audio", "work", "step-player", "arch-compare", "math-lab"]);

/** Compute rendered-text projection matching MarkdownSurface's HAST search nodes. */
export function searchProjection(markdown: string) {
  const tree = parser.parse(markdown);
  function markDirectives(node: any) {
    if (node.type === "leafDirective" && DIRECTIVE_NAMES.has(node.name)) {
      node.data = {
        hName:
          node.name === "work"
            ? "work-reference"
            : node.name === "video" || node.name === "audio"
              ? `${node.name}-player`
              : node.name,
        hProperties: {},
      };
    }
    node.children?.forEach(markDirectives);
  }
  markDirectives(tree);
  const hast = parser().use(remarkRehype).runSync(tree);
  return mapSearchText(hast as any);
}

/** Collect unique local media paths (`/media/...`) referenced by images and video/audio directives. */
export function collectLocalMediaPaths(markdown: string): { paths: string[]; legacyApiRefs: string[] } {
  const tree = parseMarkdown(markdown);
  const paths: string[] = [];
  const seen = new Set<string>();
  const legacyApiRefs: string[] = [];

  const inspect = (raw: unknown) => {
    if (typeof raw !== "string") return;
    const clean = raw.split(/[?#]/)[0] ?? "";
    if (clean.startsWith("/api/media/")) {
      legacyApiRefs.push(clean);
      return;
    }
    if (clean.startsWith("/media/") && !seen.has(clean)) {
      seen.add(clean);
      paths.push(clean);
    }
  };

  visit(tree, (node: any) => {
    if (node.type === "image") {
      inspect((node as Image).url);
    } else if (
      node.type === "leafDirective" &&
      (node.name === "video" || node.name === "audio")
    ) {
      inspect(node.attributes?.src);
    }
  });

  return { paths, legacyApiRefs };
}
