import { REFERENCE_HEADINGS } from "./heading-toc";

type Node = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
};

function textOf(node: Node): string {
  return node.value ?? node.children?.map(textOf).join("") ?? "";
}

function headingRank(tagName?: string): number {
  const m = /^h([1-6])$/.exec(tagName ?? "");
  return m ? Number(m[1]) : 0;
}

function addClass(node: Node, className: string) {
  node.properties ??= {};
  const existing = node.properties.className;
  const classes = Array.isArray(existing)
    ? existing
    : typeof existing === "string"
      ? existing.split(/\s+/).filter(Boolean)
      : [];
  if (!classes.includes(className)) {
    node.properties.className = [...classes, className];
  }
}

/** Wrap a top-level references section after search decoration without changing text offsets. */
export function rehypeReferences() {
  return (tree: Node) => {
    const children = tree.children ?? [];
    for (let index = 0; index < children.length; index++) {
      const heading = children[index]!;
      const rank = headingRank(heading.tagName);
      if (rank < 2) continue;
      const label = textOf(heading).trim();
      if (!REFERENCE_HEADINGS.has(label.toLowerCase())) continue;

      let end = index + 1;
      while (end < children.length) {
        const nextRank = headingRank(children[end]?.tagName);
        if (nextRank > 0 && nextRank <= rank) break;
        end++;
      }

      const slice = children.slice(index, end);
      const hasContent = slice.slice(1).some((node) => node.type === "element");
      if (!hasContent) continue;

      for (const node of slice.slice(1)) {
        if (node.type === "element" && node.tagName === "p" && /^\[\d+\]/.test(textOf(node).trim())) {
          addClass(node, "editorial-ref-numbered");
        }
      }

      children.splice(index, end - index, {
        type: "element",
        tagName: "section",
        properties: { className: ["editorial-references"], "aria-label": label },
        children: slice,
      });
    }
  };
}
