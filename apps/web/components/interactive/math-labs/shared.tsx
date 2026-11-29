"use client";

import katex from "katex";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { Fragment, useId, useRef } from "react";
import styles from "../math-lab.module.css";

export const INK = {
  ink: "#262523",
  body: "#47443f",
  muted: "#656159",
  axis: "#8d887e",
  grid: "#ebe8e0",
  clay: "#b5442e",
  claySoft: "#f6dfd7",
  clayFill: "rgba(181, 68, 46, 0.16)",
  blue: "#366996",
  blueSoft: "#dceaf6",
  blueFill: "rgba(54, 105, 150, 0.22)",
  green: "#2f6b47",
  greenSoft: "#e2f0e6",
  greenFill: "rgba(47, 107, 71, 0.18)",
  amber: "#935d0c",
  amberSoft: "#f8ebd0",
  amberFill: "rgba(202, 138, 28, 0.34)",
  purple: "#64549d",
  paper: "#ffffff",
  paperTint: "#faf9f5",
} as const;

const TEX_CACHE = new Map<string, string>();

/** Memoized synchronous KaTeX HTML renderer (SSR & client identical, zero external CDN). */
export function renderTexHtml(tex: string, displayMode = false, htmlOnly = false): string {
  const key = `${displayMode ? "D" : "I"}${htmlOnly ? "H" : "M"}:${tex}`;
  const cached = TEX_CACHE.get(key);
  if (cached !== undefined) return cached;
  const html = katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    strict: false,
    output: htmlOnly ? "html" : "htmlAndMathml",
  });
  if (TEX_CACHE.size > 1000) TEX_CACHE.clear();
  TEX_CACHE.set(key, html);
  return html;
}

/** Standard KaTeX inline/display formula inside HTML controls, metrics, legends, SVG overlays, and footnotes. */
export function MathTex({
  tex,
  display = false,
  svg = false,
  className,
}: {
  tex: string;
  display?: boolean | undefined;
  svg?: boolean | undefined;
  className?: string | undefined;
}) {
  const html = renderTexHtml(tex, display, svg);
  return (
    <span
      className={className ? `${styles.mathInline} ${className}` : styles.mathInline}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Concise alias for MathTex. */
export function Tex({
  tex,
  display = false,
  svg = false,
  className,
}: {
  tex: string;
  display?: boolean | undefined;
  svg?: boolean | undefined;
  className?: string | undefined;
}) {
  return <MathTex tex={tex} display={display} svg={svg} className={className} />;
}

/** Render mixed prose containing inline `$...$` KaTeX fragments. */
export function MathText({
  text,
  svg = false,
}: {
  text: string;
  svg?: boolean;
}) {
  if (!text.includes("$")) return <>{text}</>;
  const parts = text.split(/\$([^$]+)\$/g);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <MathTex key={idx} tex={part} svg={svg} />
        ) : part ? (
          <Fragment key={idx}>{part}</Fragment>
        ) : null
      )}
    </>
  );
}

/** Flexible SVG foreignObject label used across math diagrams for KaTeX formulas, legends, and badges. */
export function SvgLabel({
  x,
  y,
  width = 160,
  height = 24,
  align = "center",
  vAlign = "middle",
  color,
  fontSize = 11.5,
  fontWeight,
  tex,
  children,
}: {
  x: number;
  y: number;
  width?: number;
  height?: number;
  align?: "left" | "center" | "right";
  vAlign?: "top" | "middle" | "bottom";
  color?: string;
  fontSize?: number;
  fontWeight?: number;
  tex?: string;
  children?: ReactNode;
}) {
  const fx = align === "left" ? x : align === "right" ? x - width : x - width / 2;
  const fy = vAlign === "top" ? y : vAlign === "bottom" ? y - height : y - height / 2;
  const justifyContent =
    align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center";
  const alignItems =
    vAlign === "top" ? "flex-start" : vAlign === "bottom" ? "flex-end" : "center";

  return (
    <foreignObject
      x={fx}
      y={fy}
      width={width}
      height={height}
      style={{ pointerEvents: "none", overflow: "visible" }}
    >
      <div
        className={styles.svgFoInner}
        style={{
          justifyContent,
          alignItems,
          color,
          fontSize: `${fontSize}px`,
          fontWeight,
        }}
      >
        {tex ? <MathTex tex={tex} svg /> : children}
      </div>
    </foreignObject>
  );
}

/**
 * Crisp KaTeX label anchored at SVG user coordinates (x, y) via foreignObject with optional white halo or pill.
 */
export function SvgMath({
  x,
  y,
  tex,
  prefix,
  suffix,
  width = 180,
  height = 28,
  align = "center",
  fontSize = 12,
  color = INK.ink,
  halo = false,
  pill = false,
  pillStroke,
  bold = false,
}: {
  x: number;
  y: number;
  tex?: string | undefined;
  prefix?: string | undefined;
  suffix?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
  align?: "start" | "center" | "end" | undefined;
  fontSize?: number | undefined;
  color?: string | undefined;
  halo?: boolean | undefined;
  pill?: boolean | undefined;
  pillStroke?: string | undefined;
  bold?: boolean | undefined;
}) {
  const fx = align === "start" ? x : align === "end" ? x - width : x - width / 2;
  const fy = y - height / 2;
  const justifyContent =
    align === "start" ? "flex-start" : align === "end" ? "flex-end" : "center";
  const html = tex ? renderTexHtml(tex, false, true) : "";

  return (
    <foreignObject
      x={fx}
      y={fy}
      width={width}
      height={height}
      style={{ pointerEvents: "none", overflow: "visible" }}
    >
      <div className={styles.svgMathHost} style={{ justifyContent }}>
        <span
          className={`${styles.svgMathChip} ${halo ? styles.svgMathHalo : ""} ${pill ? styles.svgMathPill : ""}`}
          style={{
            fontSize: `${fontSize}px`,
            color,
            fontWeight: bold ? 600 : 500,
            borderColor: pill && pillStroke ? pillStroke : undefined,
          }}
        >
          {prefix ? <span>{prefix}</span> : null}
          {html ? <span dangerouslySetInnerHTML={{ __html: html }} /> : null}
          {suffix ? <span>{suffix}</span> : null}
        </span>
      </div>
    </foreignObject>
  );
}

export interface PlotBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export function createMapper(box: PlotBox) {
  const plotW = box.right - box.left;
  const plotH = box.bottom - box.top;
  const xSpan = box.xMax - box.xMin;
  const ySpan = box.yMax - box.yMin;

  const toX = (x: number) => box.left + ((x - box.xMin) / xSpan) * plotW;
  const toY = (y: number) => box.bottom - ((y - box.yMin) / ySpan) * plotH;
  const fromX = (px: number) => box.xMin + ((px - box.left) / plotW) * xSpan;
  const fromY = (py: number) => box.yMin + ((box.bottom - py) / plotH) * ySpan;

  return { box, toX, toY, fromX, fromY, plotW, plotH };
}

export type PlotMapper = ReturnType<typeof createMapper>;

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function fmt(v: number, digits = 2): string {
  const cleaned = Math.abs(v) < 0.0005 ? 0 : v;
  return cleaned.toFixed(digits);
}

/** Format a number for LaTeX/KaTeX using canonical ASCII minus sign. */
export function fmtTex(v: number, digits = 2): string {
  const cleaned = Math.abs(v) < 0.0005 ? 0 : v;
  return cleaned.toFixed(digits);
}

export function signedFmt(v: number, digits = 2): string {
  const cleaned = Math.abs(v) < 0.0005 ? 0 : v;
  return `${cleaned > 0 ? "+" : cleaned < 0 ? "−" : ""}${Math.abs(cleaned).toFixed(digits)}`;
}

/** Signed number formatted with ASCII +/- for clean KaTeX math spacing. */
export function signedTex(v: number, digits = 2): string {
  const cleaned = Math.abs(v) < 0.0005 ? 0 : v;
  return `${cleaned > 0 ? "+" : cleaned < 0 ? "-" : ""}${Math.abs(cleaned).toFixed(digits)}`;
}

export const texSigned = signedTex;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Sample y = fn(x) into an SVG path string, splitting cleanly if y leaves generous vertical bounds. */
export function sampleCurvePath(
  fn: (x: number) => number,
  mapper: PlotMapper,
  steps = 220,
  xStart = mapper.box.xMin,
  xEnd = mapper.box.xMax
): string {
  const { box, toX, toY } = mapper;
  const yPad = (box.yMax - box.yMin) * 0.35;
  const parts: string[] = [];
  let penDown = false;

  for (let i = 0; i <= steps; i++) {
    const x = xStart + ((xEnd - xStart) * i) / steps;
    const y = fn(x);
    if (!Number.isFinite(y) || y < box.yMin - yPad || y > box.yMax + yPad) {
      penDown = false;
      continue;
    }
    const px = toX(x);
    const py = toY(y);
    parts.push(`${penDown ? "L" : "M"}${px.toFixed(2)},${py.toFixed(2)}`);
    penDown = true;
  }
  return parts.join(" ");
}

/** Sample filled region between y = fn(x) and y = 0 over [xStart, xEnd]. */
export function sampleAreaPath(
  fn: (x: number) => number,
  mapper: PlotMapper,
  xStart: number,
  xEnd: number,
  steps = 120
): string {
  if (Math.abs(xEnd - xStart) < 1e-6) return "";
  const lo = Math.min(xStart, xEnd);
  const hi = Math.max(xStart, xEnd);
  const { toX, toY } = mapper;
  const y0 = toY(0);
  const pts: string[] = [`M${toX(lo).toFixed(2)},${y0.toFixed(2)}`];
  for (let i = 0; i <= steps; i++) {
    const x = lo + ((hi - lo) * i) / steps;
    pts.push(`L${toX(x).toFixed(2)},${toY(fn(x)).toFixed(2)}`);
  }
  pts.push(`L${toX(hi).toFixed(2)},${y0.toFixed(2)}`, "Z");
  return pts.join(" ");
}

/** Convert a pointer event inside an SVG with viewBox dimensions into SVG user coordinates. */
export function pointerToSvgCoords(
  e: ReactPointerEvent<SVGSVGElement>,
  viewWidth: number,
  viewHeight: number
): { x: number; y: number } {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * viewWidth;
  const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * viewHeight;
  return { x, y };
}

function renderAxisNode(label: ReactNode): ReactNode {
  if (typeof label !== "string") return label;
  if (!label) return null;
  if (label.includes("$")) return <MathText text={label} svg />;
  if (/^[a-zA-Z]$/.test(label)) return <MathTex tex={label} svg />;
  return label;
}

export function SvgAxes({
  mapper,
  xTicks,
  yTicks,
  xLabel = "x",
  xLabelTex,
  xLabelPrefix,
  yLabel = "y",
  yLabelTex,
  yLabelPrefix,
  formatXTick,
  formatYTick,
  showGrid = true,
  clipId,
}: {
  mapper: PlotMapper;
  xTicks: readonly number[];
  yTicks: readonly number[];
  xLabel?: ReactNode;
  xLabelTex?: string;
  xLabelPrefix?: string;
  yLabel?: ReactNode;
  yLabelTex?: string;
  yLabelPrefix?: string;
  formatXTick?: (v: number) => string;
  formatYTick?: (v: number) => string;
  showGrid?: boolean;
  clipId?: string;
}) {
  const { box, toX, toY } = mapper;
  const axisY = clamp(toY(0), box.top, box.bottom);
  const axisX = clamp(toX(0), box.left, box.right);
  const hasZeroY = box.yMin <= 0 && box.yMax >= 0;
  const hasZeroX = box.xMin <= 0 && box.xMax >= 0;

  const xLabelY = hasZeroY
    ? axisY > box.bottom - 18
      ? axisY - 12
      : axisY + 13
    : box.bottom - 12;

  const xNode = xLabelTex || xLabelPrefix ? null : renderAxisNode(xLabel);
  const yNode = yLabelTex || yLabelPrefix ? null : renderAxisNode(yLabel);

  return (
    <g>
      {showGrid && (
        <g clipPath={clipId ? `url(#${clipId})` : undefined}>
          {xTicks.map((t) => (
            <line
              key={`gx-${t}`}
              x1={toX(t)}
              y1={box.top}
              x2={toX(t)}
              y2={box.bottom}
              stroke={INK.grid}
              strokeWidth={1}
            />
          ))}
          {yTicks.map((t) => (
            <line
              key={`gy-${t}`}
              x1={box.left}
              y1={toY(t)}
              x2={box.right}
              y2={toY(t)}
              stroke={INK.grid}
              strokeWidth={1}
            />
          ))}
        </g>
      )}

      {/* Open Tufte baselines (bottom & left hairlines only — no enclosing cage box) */}
      <line
        x1={box.left}
        y1={box.bottom}
        x2={box.right}
        y2={box.bottom}
        stroke="#e6e2d9"
        strokeWidth={1}
      />
      <line
        x1={box.left}
        y1={box.top}
        x2={box.left}
        y2={box.bottom}
        stroke="#e6e2d9"
        strokeWidth={1}
      />

      {/* Horizontal x-axis */}
      {hasZeroY && (
        <line
          x1={box.left}
          y1={axisY}
          x2={box.right}
          y2={axisY}
          stroke={INK.axis}
          strokeWidth={1.35}
        />
      )}

      {/* Vertical y-axis */}
      {hasZeroX && (
        <line
          x1={axisX}
          y1={box.top}
          x2={axisX}
          y2={box.bottom}
          stroke={INK.axis}
          strokeWidth={1.35}
        />
      )}

      {/* X tick labels along bottom */}
      <g className={styles.svgMono} fontSize="11" fill={INK.muted} textAnchor="middle">
        {xTicks.map((t) => {
          const px = toX(t);
          if (px < box.left - 1 || px > box.right + 1) return null;
          return (
            <g key={`xt-${t}`}>
              <line x1={px} y1={box.bottom} x2={px} y2={box.bottom + 4} stroke={INK.axis} strokeWidth={1} />
              <text x={px} y={box.bottom + 16}>
                {formatXTick ? formatXTick(t) : String(t)}
              </text>
            </g>
          );
        })}
      </g>

      {/* Y tick labels along left */}
      <g className={styles.svgMono} fontSize="11" fill={INK.muted} textAnchor="end">
        {yTicks.map((t) => {
          const py = toY(t);
          if (py < box.top - 1 || py > box.bottom + 1) return null;
          return (
            <g key={`yt-${t}`}>
              <line x1={box.left - 4} y1={py} x2={box.left} y2={py} stroke={INK.axis} strokeWidth={1} />
              <text x={box.left - 8} y={py + 3.5}>
                {formatYTick ? formatYTick(t) : String(t)}
              </text>
            </g>
          );
        })}
      </g>

      {/* X Axis label */}
      {xLabelTex || xLabelPrefix ? (
        <SvgMath
          x={box.right - 6}
          y={xLabelY}
          prefix={xLabelPrefix}
          tex={xLabelTex}
          align="end"
          width={110}
          height={24}
          fontSize={12}
          color={INK.muted}
          halo
        />
      ) : xNode ? (
        <SvgLabel
          x={box.right - 6}
          y={xLabelY}
          width={110}
          height={22}
          align="right"
          color={INK.muted}
          fontSize={12}
          fontWeight={600}
        >
          <span className={styles.svgMathHalo}>{xNode}</span>
        </SvgLabel>
      ) : null}

      {/* Y Axis label */}
      {yLabelTex || yLabelPrefix ? (
        <SvgMath
          x={box.left + 8}
          y={box.top + 14}
          prefix={yLabelPrefix}
          tex={yLabelTex}
          align="start"
          width={320}
          height={28}
          fontSize={12}
          color={INK.body}
          halo
          bold
        />
      ) : yNode ? (
        <SvgLabel
          x={box.left + 8}
          y={box.top + 14}
          width={360}
          height={26}
          align="left"
          color={INK.body}
          fontSize={12}
          fontWeight={600}
        >
          <span className={styles.svgMathHalo}>{yNode}</span>
        </SvgLabel>
      ) : null}
    </g>
  );
}

export function RangeSliderField({
  label,
  valueText,
  ariaValueText,
  min,
  max,
  step,
  value,
  onChange,
  tone = "accent",
}: {
  label: ReactNode;
  valueText: ReactNode;
  ariaValueText?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (next: number) => void;
  tone?: "accent" | "blue" | "green";
}) {
  const id = useId();
  const cssVars = {
    "--attr-min": String(min),
    "--attr-max": String(max),
    "--control-value": String(value),
  } as CSSProperties;

  const toneClass =
    tone === "blue"
      ? `${styles.rangeInput} ${styles.rangeInputBlue}`
      : tone === "green"
        ? `${styles.rangeInput} ${styles.rangeInputGreen}`
        : styles.rangeInput;

  return (
    <div className={styles.sliderField}>
      <div className={styles.sliderMeta}>
        <label htmlFor={id} className={styles.sliderLabel}>
          {label}
        </label>
        <span className={styles.sliderValue}>{valueText}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={ariaValueText ?? (typeof valueText === "string" ? valueText : String(value))}
        style={cssVars}
        className={toneClass}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function plainMathText(raw: string): string {
  return raw
    .replace(/\$/g, "")
    .replace(/\\t?frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2")
    .replace(/\\(sin|cos|tan|ln|log|exp)\b/g, "$1")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\,|\\;|\\quad/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function SegmentedTabs<T extends string>({
  ariaLabel,
  items,
  activeId,
  onSelect,
}: {
  ariaLabel: string;
  items: readonly { id: T; label: ReactNode; ariaLabel?: string }[];
  activeId: T;
  onSelect: (id: T) => void;
}) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div
      className={styles.tabRail}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={(e) => {
        const len = items.length;
        const cur = items.findIndex((item) => item.id === activeId);
        if (cur < 0) return;
        let next = cur;
        if (e.key === "ArrowRight") next = (cur + 1) % len;
        else if (e.key === "ArrowLeft") next = (cur - 1 + len) % len;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = len - 1;
        else return;
        e.preventDefault();
        onSelect(items[next]!.id);
        tabRefs.current[next]?.focus();
      }}
    >
      {items.map((item, idx) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            tabIndex={selected ? 0 : -1}
            aria-selected={selected}
            aria-label={item.ariaLabel}
            className={`${styles.tabBtn} ${selected ? styles.tabActive : ""}`}
            onClick={() => onSelect(item.id)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
