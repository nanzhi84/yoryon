"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { TocItem } from "@/lib/heading-toc";

export function ArticleToc({ items }: { items: TocItem[] }) {
  const sectionCount = items.filter((item) => item.depth === 2).length;
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");
  const [obscured, setObscured] = useState(false);
  const railRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (sectionCount < 3) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const headings = items
        .map((item) => document.getElementById(item.id))
        .filter((el): el is HTMLElement => Boolean(el));

      if (headings.length) {
        let current = headings[0]!.id;
        for (const el of headings) {
          if (el.getBoundingClientRect().top <= 132) {
            current = el.id;
          } else {
            break;
          }
        }
        setActiveId((prev) => (prev === current ? prev : current));
      }

      const rail = railRef.current;
      if (rail && window.innerWidth >= 1280) {
        const railRect = rail.getBoundingClientRect();
        const breakouts = document.querySelectorAll(".editorial-breakout");
        let collides = false;
        for (const el of breakouts) {
          const rect = el.getBoundingClientRect();
          if (
            rect.right > railRect.left - 16 &&
            rect.left < railRect.right + 16 &&
            rect.top < railRect.bottom + 14 &&
            rect.bottom > railRect.top - 14
          ) {
            collides = true;
            break;
          }
        }
        setObscured((prev) => (prev === collides ? prev : collides));
      } else {
        setObscured(false);
      }
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items, sectionCount]);

  if (sectionCount < 3) return null;

  return (
    <>
      <details ref={detailsRef} className="editorial-toc-inline">
        <summary className="editorial-toc-summary">
          <span>
            目录<span className="editorial-toc-count"> · {sectionCount} 节</span>
          </span>
          <ChevronDown className="editorial-toc-chevron size-4 shrink-0" aria-hidden="true" />
        </summary>
        <nav aria-label="文章目录（折叠）">
          <ol className="editorial-toc-inline-list">
            {items.map((item) => (
              <li
                key={item.id}
                className={item.depth === 3 ? "editorial-toc-sub" : undefined}
              >
                <a
                  href={`#${item.id}`}
                  onClick={() => {
                    if (detailsRef.current) detailsRef.current.open = false;
                  }}
                >
                  <span className="editorial-toc-num">{item.number}</span>
                  <span>{item.text}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </details>

      <nav
        ref={railRef}
        className="editorial-toc-rail"
        aria-label="文章目录"
        data-obscured={obscured ? "true" : undefined}
      >
        <div className="editorial-toc-rail-title">目录</div>
        <ol className="editorial-toc-rail-list">
          {items.map((item) => {
            const active = activeId === item.id;
            return (
              <li
                key={item.id}
                className={item.depth === 3 ? "editorial-toc-sub" : undefined}
              >
                <a
                  href={`#${item.id}`}
                  aria-current={active ? "location" : undefined}
                  className={active ? "is-active" : undefined}
                  title={`${item.number} ${item.text}`}
                >
                  <span className="editorial-toc-num">{item.number}</span>
                  <span className="editorial-toc-label">{item.text}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
