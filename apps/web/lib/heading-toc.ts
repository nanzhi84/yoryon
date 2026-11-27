import type { RootContent } from "mdast";
import { parseMarkdown } from "./content/markdown-parser";

export const REFERENCE_HEADINGS = new Set([
  "参考文章",
  "参考文献",
  "参考资料",
  "参考链接",
  "references",
]);

export const UNNUMBERED_HEADINGS = new Set(["本文要点", ...REFERENCE_HEADINGS]);

export interface TocItem {
  id: string;
  depth: 2 | 3;
  number: string;
  text: string;
}

export function headingAnchorId(section: number, subsection = 0): string {
  return subsection > 0
    ? `sec-${section}-${subsection}`
    : `sec-${String(section).padStart(2, "0")}`;
}

function mdastText(node: RootContent | { value?: string; children?: unknown[] }): string {
  if ("value" in node && typeof node.value === "string") return node.value;
  return "children" in node && Array.isArray(node.children)
    ? node.children.map((child) => mdastText(child as RootContent)).join("")
    : "";
}

/** Extract numbered H2/H3 entries matching rehypeHeadingNumbers' exact counters and IDs. */
export function extractArticleToc(markdown: string): TocItem[] {
  const tree = parseMarkdown(markdown);
  const items: TocItem[] = [];
  let hasSection = false;
  let section = 0;
  let subsection = 0;

  for (const node of tree.children) {
    if (node.type !== "heading" || (node.depth !== 1 && node.depth !== 2 && node.depth !== 3)) {
      continue;
    }
    const text = mdastText(node).trim();
    const excluded = UNNUMBERED_HEADINGS.has(text.toLowerCase());
    if (node.depth === 1 || (node.depth === 2 && excluded)) {
      hasSection = false;
      continue;
    }
    if (excluded) continue;
    if (node.depth === 2) {
      hasSection = true;
      section++;
      subsection = 0;
      items.push({
        id: headingAnchorId(section, 0),
        depth: 2,
        number: String(section).padStart(2, "0"),
        text,
      });
    } else if (node.depth === 3 && hasSection) {
      subsection++;
      items.push({
        id: headingAnchorId(section, subsection),
        depth: 3,
        number: `${section}.${subsection}`,
        text,
      });
    }
  }
  return items;
}
