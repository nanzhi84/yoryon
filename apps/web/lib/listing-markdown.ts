import { Fragment, isValidElement, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import remarkDirective from "remark-directive";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { remarkGfmSubset } from "./content/markdown-extensions";
import { rehypeSearchText } from "./content/search-text";
import { rehypePostSpacing } from "./rehype-post-spacing";
import { rehypeHardBreaks } from "./rehype-hard-breaks";
import { rehypeEditorialSummary } from "./rehype-editorial-summary";
import { rehypeCaption } from "./rehype-caption";
import { remarkMediaDirectives } from "./remark-media-directives";
import { richTags, safeRichProps, type RichNode } from "./listing";

/** Compile once at build time. Only a small, inert display tree crosses the client boundary. */
export function listingMarkdown(markdown: string, options: {
  simple?: boolean; root: string;
  sizes?: { src: string; width: number | null; height: number | null; durationSec: number | null }[];
}): RichNode[] {
  const tree = ReactMarkdown({
    children: markdown, skipHtml: true,
    remarkPlugins: options.simple ? [remarkCjkFriendly] : [remarkCjkFriendly, remarkGfmSubset, remarkMath, remarkDirective, remarkMediaDirectives],
    rehypePlugins: options.simple ? [] : [rehypeSearchText, [rehypeKatex, { strict: false }], rehypeHardBreaks, rehypeEditorialSummary, rehypeCaption, rehypePostSpacing],
    ...(options.simple ? { allowedElements: ["p", "strong", "em", "br"], unwrapDisallowed: true } : {}),
  });
  function encode(value: ReactNode): RichNode[] {
    if (typeof value === "string" || typeof value === "number") return [String(value)];
    if (Array.isArray(value)) return value.flatMap(encode);
    if (!isValidElement<Record<string, unknown>>(value)) return [];
    const children = encode(value.props.children as ReactNode);
    if (value.type === Fragment) return children;
    if (typeof value.type !== "string" || !richTags.has(value.type)) return children;
    const props = safeRichProps(value.props);
    if (typeof props.src === "string") {
      const size = options.sizes?.find(m => m.src === props.src);
      if (size?.width && size.height) { props.width = size.width; props.height = size.height; }
      if (size?.durationSec) props.durationSec = size.durationSec;
    }
    if (value.type === "work-reference") props.dataRoot = options.root;
    return [{ tag: value.type, props, children }];
  }
  return encode(tree);
}
