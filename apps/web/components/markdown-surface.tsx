import { rehypePostSpacing } from "@/lib/rehype-post-spacing";
import { rehypeSearchText } from "@/lib/content/search-text";
import { staticDataRoot } from "@/lib/static-site";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkDirective from "remark-directive";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { remarkGfmSubset } from "@/lib/content/markdown-extensions";
import { remarkMediaDirectives } from "@/lib/remark-media-directives";
import { InlineMedia } from "./inline-media";
import { WorkReference } from "./work-reference";
import { MarkdownImage } from "./markdown-image";
import { ArchCompareBlock, MathLabBlock, StepPlayerBlock } from "./interactive/interactive-blocks";
import { cn } from "@/lib/utils";
import { rehypeEditorialSummary } from "@/lib/rehype-editorial-summary";
import { rehypeCaption } from "@/lib/rehype-caption";
import { Caption } from "./caption";
import { rehypeHardBreaks } from "@/lib/rehype-hard-breaks";
import { rehypeHeadingNumbers } from "@/lib/rehype-heading-numbers";
import { rehypeReferences } from "@/lib/rehype-references";
import { CodeBlockPre } from "./code-block";

function extractCodeLanguage(node: unknown): string {
  const children = (node as { children?: Array<{ type?: string; tagName?: string; properties?: { className?: unknown } }> } | undefined)?.children;
  const codeNode = Array.isArray(children)
    ? children.find((child) => child?.type === "element" && child?.tagName === "code")
    : undefined;
  const raw = codeNode?.properties?.className;
  const classes = Array.isArray(raw) ? raw.join(" ") : typeof raw === "string" ? raw : "";
  return /(?:^|\s)language-([\w+-]+)/.exec(classes)?.[1] ?? "";
}

function safeMediaSrc(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const trimmed = src.trim();
  if (/^\/media\/[a-zA-Z0-9._-]+$/.test(trimmed) || /^https:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export function MarkdownSurface({
  markdown,
  className,
  mediaSizes,
  preserveBlankLines = false,
  numberHeadings = false,
  components = {},
}: {
  markdown: string;
  className?: string | undefined;
  preserveBlankLines?: boolean;
  numberHeadings?: boolean;
  mediaSizes?:
    | Record<
        string,
        {
          width: number | null;
          height: number | null;
          mimeType?: string;
          durationSec?: number | null;
        }
      >
    | undefined;
  components?: Components;
}) {
  return (
    <div
      data-search-body
      className={cn(
        "prose prose-zinc dark:prose-invert prose-yoryon max-w-none",
        className,
        preserveBlankLines && "prose-post",
        numberHeadings && "prose-numbered"
      )}
    >
      <ReactMarkdown
        rehypePlugins={[
          rehypeSearchText,
          [rehypeKatex, { strict: false }],
          rehypeHardBreaks,
          rehypeEditorialSummary,
          rehypeCaption,
          ...(numberHeadings ? [rehypeHeadingNumbers] : []),
          rehypeReferences,
          ...(preserveBlankLines ? [rehypePostSpacing] : []),
        ]}
        remarkPlugins={[remarkCjkFriendly, remarkGfmSubset, remarkMath, remarkDirective, remarkMediaDirectives]}
        components={
          {
            pre: ({ node, children, ...props }) => (
              <CodeBlockPre language={extractCodeLanguage(node)} {...props}>
                {children}
              </CodeBlockPre>
            ),
            p: ({ node: _node, className, ...props }) =>
              className?.split(" ").includes("editorial-caption") ? (
                <Caption className={className} {...props} />
              ) : (
                <p className={className} {...props} />
              ),
            table: ({ node: _node, className, ...props }) => (
              <div className="table-scroll">
                <table className={className} {...props} />
              </div>
            ),
            img: ({ src, alt, node: _node, ...props }) => {
              const resolved = typeof src === "string" ? src : "";
              const size = mediaSizes?.[resolved];
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <MarkdownImage
                  src={resolved}
                  sizes="(max-width: 768px) 100vw, 768px"
                  alt={alt ?? ""}
                  loading="lazy"
                  decoding="async"
                  {...(size?.width && size.height
                    ? { width: size.width, height: size.height }
                    : {})}
                  className="h-auto w-full max-w-full rounded-lg"
                  {...props}
                />
              );
            },
            "video-player": ({ src }: { src?: string }) => {
              const resolved = safeMediaSrc(src);
              if (!resolved) return null;
              return (
                <InlineMedia
                  src={resolved}
                  kind="video"
                  durationSec={mediaSizes?.[resolved]?.durationSec}
                />
              );
            },
            "audio-player": ({ src }: { src?: string }) => {
              const resolved = safeMediaSrc(src);
              if (!resolved) return null;
              return (
                <InlineMedia
                  src={resolved}
                  kind="audio"
                  durationSec={mediaSizes?.[resolved]?.durationSec}
                />
              );
            },
            "work-reference": ({ id }: { id?: string }) =>
              id && /^[0-9a-f-]{36}$/i.test(id) ? <WorkReference id={id} dataRoot={staticDataRoot()} /> : null,
            "step-player": ({ scene, heading }: { scene?: string; heading?: string }) => (
              <StepPlayerBlock scene={scene} heading={heading} />
            ),
            "arch-compare": ({ diagram, heading }: { diagram?: string; heading?: string }) => (
              <ArchCompareBlock diagram={diagram} heading={heading} />
            ),
            "math-lab": ({ lab, heading }: { lab?: string; heading?: string }) => (
              <MathLabBlock lab={lab} heading={heading} />
            ),
            a: ({ href, children, ...props }) => (
              <a
                href={href}
                target={href?.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                {...props}
              >
                {children}
              </a>
            ),
            ...components,
          } as Components
        }
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
