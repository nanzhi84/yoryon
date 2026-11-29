import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { SearchPageClient } from "@/components/search-page-client";
import { staticDataRoot } from "@/lib/static-site";
import { noIndex } from "@/lib/seo";
import { Button } from "@/components/ui/button";
export const metadata = { title: "搜索", robots: noIndex };
function SearchFormFallback() {
  return (
    <search>
      <form action="/search/" method="get" className="mt-5 flex items-center gap-2">
        <label className="sr-only" htmlFor="search-input">搜索关键词</label>
        <input id="search-input" name="q" type="search" maxLength={120}
          placeholder="搜索文章、帖子与正文" className="min-h-11 min-w-0 flex-1 rounded-md border border-input bg-transparent px-3 text-sm" />
        <Button type="submit">搜索</Button>
      </form>
      <p className="mt-3 text-xs text-muted-foreground">搜索当前可阅读的内容。</p>
    </search>
  );
}
export default function SearchPage() {
  const root = `${staticDataRoot()}/search`;
  return <><SiteHeader /><main className="py-5 pb-20" data-search-root={root}><h1 className="text-2xl font-semibold">搜索</h1>
    <Suspense fallback={<SearchFormFallback />}><SearchPageClient root={root} /></Suspense>
  </main></>;
}
