import { ArticleSummary } from "./article-summary";
import { ArticleToc } from "./article-toc";
import { ChapterReading } from "./chapter-reading";
import { extractArticleToc } from "@/lib/heading-toc";
import type { ContentDetail } from "@/lib/types";
import { MarkdownBody } from "./markdown";
export function ContentBody({ content }: { content: ContentDetail }) {
  const mediaSizes = Object.fromEntries(content.media.map((m) => [m.src, m]));
  const tocItems =
    content.type === "article" && content.bodyMarkdown
      ? extractArticleToc(content.bodyMarkdown)
      : [];
  return (
    <>
      <ChapterReading contentId={content.id} />
      <ArticleSummary description={content.description} markdown={content.bodyMarkdown} />
      <ArticleToc items={tocItems} />
      {content.bodyMarkdown && (
        <div className="mt-5" data-search-content={content.slug}>
          <MarkdownBody
            preserveBlankLines={content.type === "post"}
            numberHeadings={content.type === "article"}
            markdown={content.bodyMarkdown}
            mediaSizes={mediaSizes}
          />
        </div>
      )}
      {content.access === "preview" && content.hasPaidContent && (
        <p className="mt-10 border-t border-border pt-5 text-sm text-muted-foreground">
          本篇目前仅提供公开预览。
        </p>
      )}
    </>
  );
}
