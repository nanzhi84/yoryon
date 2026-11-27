"use client";

import { getMathLabMeta } from "./math-labs";
import styles from "./math-lab.module.css";

export function MathLab({
  lab,
  heading,
  embed = false,
}: {
  lab: string;
  heading?: string | undefined;
  embed?: boolean | undefined;
}) {
  const entry = getMathLabMeta(lab);
  if (!entry) return null;

  const headingText = heading?.trim() || entry.defaultHeading;
  const LabComponent = entry.Component;
  const wrapperClass = embed
    ? `not-prose ${styles.embedContainer} ${styles.root}`
    : `not-prose editorial-breakout ${styles.root}`;

  return (
    <div className={wrapperClass}>
      <LabComponent heading={headingText} />
    </div>
  );
}
