"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { getArchDiagram } from "./arch-diagrams";
import styles from "./arch-compare.module.css";

export function ArchCompare({
  diagram,
  heading,
  embed = false,
}: {
  diagram: string;
  heading?: string | undefined;
  embed?: boolean | undefined;
}) {
  const rawId = useId();
  const uid = useMemo(() => `ac-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`, [rawId]);
  const spec = useMemo(() => getArchDiagram(diagram, uid), [diagram, uid]);

  const [activeLens, setActiveLens] = useState<string>(spec?.lenses[0]?.id ?? "all");
  const svgContainerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const container = svgContainerRef.current;
    if (!container || !spec) return;
    const isOverview = activeLens === spec.lenses[0]?.id;
    container.querySelectorAll<SVGGElement>(".f-item").forEach((el) => {
      const tags = (el.dataset.lenses ?? "all").split(/\s+/);
      const match = isOverview || tags.includes(activeLens);
      el.classList.toggle("is-muted", !match);
      el.classList.toggle("is-spot", !isOverview && match);
    });
  }, [activeLens, spec]);

  if (!spec) return null;
  const headingText = heading?.trim() || spec.defaultHeading;
  const currentLens = spec.lenses.find((l) => l.id === activeLens) ?? spec.lenses[0]!;

  const wrapperClass = embed
    ? `not-prose ${styles.embedContainer} ${styles.root}`
    : `not-prose editorial-breakout ${styles.root}`;
  const lensesPayload = JSON.stringify(
    spec.lenses.map((l) => ({ id: l.id, badge: l.badge, summaryHtml: l.summaryHtml }))
  ).replace(/</g, "\\u003c");

  return (
    <div
      className={wrapperClass}
      data-arch-compare={diagram}
      data-active-class={styles.lensActive}
    >
      <script type="application/json" data-arch-lenses dangerouslySetInnerHTML={{ __html: lensesPayload }} />
      <div className={styles.shell}>
        <div className={styles.head}>
          <span className={styles.heading} data-arch-heading>{headingText}</span>
          <div
            className={styles.lensRail}
            role="tablist"
            aria-label="切换对照视角"
            onKeyDown={(e) => {
              const len = spec.lenses.length;
              const cur = spec.lenses.findIndex((l) => l.id === activeLens);
              if (cur < 0) return;
              let next = cur;
              if (e.key === "ArrowRight") next = (cur + 1) % len;
              else if (e.key === "ArrowLeft") next = (cur - 1 + len) % len;
              else if (e.key === "Home") next = 0;
              else if (e.key === "End") next = len - 1;
              else return;
              e.preventDefault();
              setActiveLens(spec.lenses[next]!.id);
              tabRefs.current[next]?.focus();
            }}
          >
            {spec.lenses.map((lens, idx) => {
              const selected = lens.id === activeLens;
              return (
                <button
                  key={lens.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  data-lens-id={lens.id}
                  tabIndex={selected ? 0 : -1}
                  className={`${styles.lensBtn} ${selected ? styles.lensActive : ""}`}
                  aria-selected={selected}
                  onClick={() => setActiveLens(lens.id)}
                >
                  {lens.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.svgWrap}>
          <div className={styles.svgStage} ref={svgContainerRef} data-arch-stage>
            {spec.renderSvg()}
          </div>
        </div>

        <div className={styles.foot}>
          <span className={styles.footBadge} data-arch-badge>{currentLens.badge}</span>
          <p
            className={styles.footText}
            data-arch-summary
            aria-live="polite"
            dangerouslySetInnerHTML={{ __html: currentLens.summaryHtml }}
          />
        </div>
      </div>
    </div>
  );
}
