"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Search } from "lucide-react";
import { HeaderMenu } from "./header-menu";
import { ThemeToggle } from "./theme-toggle";
import { FollowMenu } from "./follow-menu";

const avatar = new URL("./header-avatar.webp", import.meta.url).href;

export function SiteHeader() {
  const pathname = usePathname().replace(/\/$/, "") || "/";
  const homeActive = pathname === "/" || pathname.startsWith("/page/");
  const postsActive = pathname.startsWith("/posts");
  const collectionActive = pathname === "/c" || pathname.startsWith("/c/");
  const exploreActive =
    pathname === "/explore" || pathname === "/tags" || pathname.startsWith("/tags/");
  const tabClass =
    "flex min-h-11 min-w-11 items-center text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
  // The underline follows the label; the surrounding link keeps its 44px hit target.
  const tabLabelClass =
    "relative flex self-stretch items-center after:absolute after:inset-x-0 after:bottom-0 after:h-0.5";

  return (
    <header className="border-b border-border pt-5">
      <div className="flex items-center justify-between gap-2 pb-4 max-[360px]:gap-1.5">
        <div className="flex min-w-0 items-center gap-2 max-[360px]:gap-1.5 sm:gap-3">
          <Link
            prefetch={false}
            href="/"
            className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-sm text-[22px] font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary max-[360px]:gap-1.5 max-[360px]:text-lg"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatar}
              alt=""
              width={32}
              height={32}
              decoding="async"
              className="size-8 rounded-full border border-surface-border object-cover object-[50%_30%] max-[360px]:size-6"
            />
            <span>Yoryon</span>
          </Link>
          <FollowMenu />
        </div>
        <div className="flex shrink-0 items-center gap-1 max-[360px]:gap-0">
          <Link
            href="/search"
            prefetch={false}
            aria-label="全站搜索"
            className="flex size-11 items-center justify-center rounded-sm text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Search className="size-[18px]" aria-hidden="true" />
          </Link>
          <ThemeToggle />
        </div>
      </div>
      <nav aria-label="主导航" className="flex items-center justify-between gap-1 sm:gap-4">
        <div className="flex gap-1.5 sm:gap-6">
          <Link
            prefetch={false}
            href="/"
            aria-current={homeActive ? "page" : undefined}
            className={`${tabClass} ${homeActive ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <span className={`${tabLabelClass} ${homeActive ? "after:bg-primary" : ""}`}>首页</span>
          </Link>
          <Link
            prefetch={false}
            href="/posts"
            aria-current={postsActive ? "page" : undefined}
            className={`${tabClass} ${postsActive ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <span className={`${tabLabelClass} ${postsActive ? "after:bg-primary" : ""}`}>帖子</span>
          </Link>
          <Link
            prefetch={false}
            href="/c"
            aria-current={collectionActive ? (pathname === "/c" ? "page" : "location") : undefined}
            className={`${tabClass} ${collectionActive ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <span className={`${tabLabelClass} ${collectionActive ? "after:bg-primary" : ""}`}>合集</span>
          </Link>
        </div>
        <HeaderMenu
          label="探索"
          trigger={<>探索 <ChevronDown className="size-4" aria-hidden="true" /></>}
          triggerClassName={`min-h-11 gap-1 px-1 text-base sm:gap-2 sm:px-2 ${exploreActive ? "text-foreground" : "text-muted-foreground"}`}
          panelClassName="w-40 p-1"
          align="end"
        >
          <Link prefetch={false} href="/tags" role="menuitem" tabIndex={-1}
            className="flex min-h-11 items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-muted focus:bg-muted">
            标签
          </Link>
        </HeaderMenu>
      </nav>
    </header>
  );
}
