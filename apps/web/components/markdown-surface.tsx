import { rehypePostSpacing } from "@/lib/rehype-post-spacing";
import { rehypeSearchText } from "@yoryon/config/search-text";
import { mediaUrl } from "@/lib/media";
import { staticDataRoot } from "@/lib/static-site";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkDirective from "remark-directive";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import { remarkGfmSubset } from "@yoryon/config/markdown-extensions";
import { remarkMediaDirectives } from "@/lib/remark-media-directives";
import { InlineMedia } from "./inline-media";
import { WorkReference } from "./work-reference";
import { MarkdownImage } from "./markdown-image";
import { ArchCompareBlock, StepPlayerBlock } from "./interactive/interactive-blocks";
import { cn } from "@/lib/utils";
import { rehypeEditorialSummary } from "@/lib/rehype-editorial-summary";
import { rehypeCaption } from "@/lib/rehype-caption";
import { Caption } from "./caption";
import { rehypeHardBreaks } from "@/lib/rehype-hard-breaks";
import { rehypeHeadingNumbers } from "@/lib/rehype-heading-numbers";

function mediaIdFromSrc(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const m = /^\/api\/media\/([0-9a-f-]{36})/i.exec(src);
  return m ? m[1]! : null;
}

export function MarkdownSurface({
  markdown,
  className,
  mediaSizes,
  publicImages = false,
  preserveBlankLines = false,
  numberHeadings = false,
  components = {},
}: {
  markdown: string;
  className?: string | undefined;
  publicImages?: boolean;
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
          rehypeHardBreaks,
          rehypeEditorialSummary,
          rehypeCaption,
          ...(numberHeadings ? [rehypeHeadingNumbers] : []),
          ...(preserveBlankLines ? [rehypePostSpacing] : []),
        ]}
        remarkPlugins={[remarkCjkFriendly, remarkGfmSubset, remarkDirective, remarkMediaDirectives]}
        components={
          {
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
              const size = mediaSizes ? mediaSizes[mediaIdFromSrc(src) ?? ""] : undefined;
              const id = mediaIdFromSrc(src);
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <MarkdownImage
                  src={id ? mediaUrl(id) : typeof src === "string" ? src : ""}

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
              const id = mediaIdFromSrc(src);
              if (!id) return null;
              return (
                <InlineMedia
                  src={mediaUrl(id)}
                  kind="video"
                  durationSec={mediaSizes?.[id]?.durationSec}
                />
              );
            },
            "audio-player": ({ src }: { src?: string }) => {
              const id = mediaIdFromSrc(src);
              if (!id) return null;
              return (
                <InlineMedia
                  src={mediaUrl(id)}
                  kind="audio"
                  durationSec={mediaSizes?.[id]?.durationSec}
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
