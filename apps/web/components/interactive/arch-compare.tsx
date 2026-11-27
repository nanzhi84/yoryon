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

  return (
    <div className={wrapperClass}>
      <div className={styles.shell}>
        <div className={styles.head}>
          <span className={styles.heading}>{headingText}</span>
          <div className={styles.lensRail} role="tablist" aria-label="切换对照视角">
            {spec.lenses.map((lens) => {
              const selected = lens.id === activeLens;
              return (
                <button
                  key={lens.id}
                  type="button"
                  role="tab"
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
          <div className={styles.svgStage} ref={svgContainerRef}>
            {spec.renderSvg()}
          </div>
        </div>

        <div className={styles.foot}>
          <span className={styles.footBadge}>{currentLens.badge}</span>
          <p
            className={styles.footText}
            aria-live="polite"
            dangerouslySetInnerHTML={{ __html: currentLens.summaryHtml }}
          />
        </div>
      </div>
    </div>
  );
}
