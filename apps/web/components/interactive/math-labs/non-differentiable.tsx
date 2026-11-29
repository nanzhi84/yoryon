"use client";

import { useEffect, useId, useMemo, useState } from "react";
import styles from "../math-lab.module.css";
import {
  INK,
  MathTex,
  MathText,
  RangeSliderField,
  SegmentedTabs,
  plainMathText,
  SvgAxes,
  SvgLabel,
  clamp,
  createMapper,
  fmt,
  prefersReducedMotion,
  sampleCurvePath,
  texSigned,
} from "./shared";

type NonDiffId = "jump" | "corner" | "vertical" | "osc";

interface NonDiffCase {
  id: NonDiffId;
  tabText: string;
  formulaTex: string;
  formulaPlain: string;
  continuous: boolean;
  verdictTex: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xTicks: readonly number[];
  yTicks: readonly number[];
  anchorY: number;
  f: (x: number) => number;
  defaultDx: number;
}

const CASES: readonly NonDiffCase[] = [
  {
    id: "jump",
    tabText: "间断点",
    formulaTex: "f(x) = \\begin{cases} 0, & x < 0 \\\\ 1, & x \\ge 0 \\end{cases}",
    formulaPlain: "阶跃函数（x < 0 时为 0，x >= 0 时为 1）",
    continuous: false,
    verdictTex: "\\text{左差商} \\to +\\infty",
    xMin: -1.6,
    xMax: 1.6,
    yMin: -0.5,
    yMax: 1.7,
    xTicks: [-1, 0, 1],
    yTicks: [0, 1],
    anchorY: 1,
    f: (x) => (x < 0 ? 0 : 1),
    defaultDx: 0.65,
  },
  {
    id: "corner",
    tabText: "尖角 $|x|$",
    formulaTex: "f(x) = |x|",
    formulaPlain: "f(x) = |x|",
    continuous: true,
    verdictTex: "f'_-(0) = -1 \\neq +1 = f'_+(0)",
    xMin: -1.6,
    xMax: 1.6,
    yMin: -0.35,
    yMax: 1.75,
    xTicks: [-1, 0, 1],
    yTicks: [0, 1],
    anchorY: 0,
    f: (x) => Math.abs(x),
    defaultDx: 0.75,
  },
  {
    id: "vertical",
    tabText: "竖直切线 $x^{1/3}$",
    formulaTex: "f(x) = x^{1/3}",
    formulaPlain: "f(x) = x^(1/3)",
    continuous: true,
    verdictTex: "f'_-(0) = f'_+(0) = +\\infty",
    xMin: -1.6,
    xMax: 1.6,
    yMin: -1.35,
    yMax: 1.35,
    xTicks: [-1, 0, 1],
    yTicks: [-1, 0, 1],
    anchorY: 0,
    f: (x) => Math.cbrt(x),
    defaultDx: 0.7,
  },
  {
    id: "osc",
    tabText: "震荡 $x\\sin\\tfrac{1}{x}$",
    formulaTex: "f(x) = x\\sin\\left(\\tfrac{1}{x}\\right),\\; f(0)=0",
    formulaPlain: "f(x) = x sin(1/x), f(0) = 0",
    continuous: true,
    verdictTex: "\\sin\\tfrac{1}{\\Delta x} \\in [-1, 1] \\text{ 不收敛}",
    xMin: -1.2,
    xMax: 1.2,
    yMin: -1.25,
    yMax: 1.25,
    xTicks: [-1, 0, 1],
    yTicks: [-1, 0, 1],
    anchorY: 0,
    f: (x) => (Math.abs(x) < 1e-9 ? 0 : x * Math.sin(1 / x)),
    defaultDx: 0.55,
  },
];

/** Dense adaptive sampling near x = 0 so x*sin(1/x) oscillations stay razor-sharp. */
function sampleOscPath(
  fn: (x: number) => number,
  mapper: ReturnType<typeof createMapper>,
  xMin: number,
  xMax: number
): string {
  const halfSteps = 320;
  const xs: number[] = [];
  for (let i = halfSteps; i >= 1; i--) {
    const u = i / halfSteps;
    xs.push(xMin * (u * u * u * 0.75 + u * 0.25));
  }
  xs.push(0);
  for (let i = 1; i <= halfSteps; i++) {
    const u = i / halfSteps;
    xs.push(xMax * (u * u * u * 0.75 + u * 0.25));
  }
  const parts: string[] = [];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]!;
    const px = mapper.toX(x);
    const py = mapper.toY(fn(x));
    parts.push(`${i === 0 ? "M" : "L"}${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return parts.join(" ");
}

function buildCasePaths(c: NonDiffCase, mapper: ReturnType<typeof createMapper>): string[] {
  if (c.id === "jump") {
    return [
      `M${mapper.toX(mapper.box.xMin).toFixed(2)},${mapper.toY(0).toFixed(2)} L${mapper.toX(0).toFixed(2)},${mapper.toY(0).toFixed(2)}`,
      `M${mapper.toX(0).toFixed(2)},${mapper.toY(1).toFixed(2)} L${mapper.toX(mapper.box.xMax).toFixed(2)},${mapper.toY(1).toFixed(2)}`,
    ];
  }
  if (c.id === "osc") {
    return [sampleOscPath(c.f, mapper, mapper.box.xMin, mapper.box.xMax)];
  }
  return [sampleCurvePath(c.f, mapper, 280)];
}

export function NonDifferentiableLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [caseId, setCaseId] = useState<NonDiffId>("corner");
  const cur = CASES.find((c) => c.id === caseId) ?? CASES[1]!;

  const [dx, setDx] = useState(cur.defaultDx);
  const [playing, setPlaying] = useState(false);

  const selectCase = (nextId: NonDiffId) => {
    const next = CASES.find((c) => c.id === nextId) ?? CASES[1]!;
    setPlaying(false);
    setCaseId(nextId);
    setDx(next.defaultDx);
  };

  useEffect(() => {
    if (!playing) return;
    if (prefersReducedMotion()) {
      const steps = [0.75, 0.42, 0.2, 0.08, 0.02];
      let idx = steps.findIndex((s) => s < dx - 0.01);
      if (idx < 0) idx = 0;
      const timer = window.setInterval(() => {
        const val = steps[idx];
        if (val === undefined) {
          setPlaying(false);
          window.clearInterval(timer);
          return;
        }
        setDx(val);
        idx++;
        if (idx >= steps.length) {
          setPlaying(false);
          window.clearInterval(timer);
        }
      }, 450);
      return () => window.clearInterval(timer);
    }

    let raf = 0;
    const startDx = dx <= 0.05 ? 0.9 : dx;
    if (dx <= 0.05) setDx(startDx);
    const startTime = performance.now();
    const duration = 2800;
    const tick = (now: number) => {
      const p = clamp((now - startTime) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - p, 2.2);
      const nextDx = 0.02 + (startDx - 0.02) * (1 - eased);
      setDx(Math.round(nextDx * 100) / 100);
      if (p < 1) raf = window.requestAnimationFrame(tick);
      else {
        setDx(0.02);
        setPlaying(false);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const mainW = 580;
  const mainH = 318;
  const mainMapper = useMemo(
    () =>
      createMapper({
        left: 38,
        right: mainW - 16,
        top: 14,
        bottom: mainH - 32,
        xMin: cur.xMin,
        xMax: cur.xMax,
        yMin: cur.yMin,
        yMax: cur.yMax,
      }),
    [cur]
  );

  // Difference quotients from left (-dx) and right (+dx) around x0 = 0
  const y0 = cur.anchorY;
  const yLeft = cur.f(-dx);
  const yRight = cur.f(dx);
  const leftSlope = (yLeft - y0) / -dx;
  const rightSlope = (yRight - y0) / dx;

  // Circular magnifier lens centered at (0, y0)
  const zoomW = 340;
  const zoomH = 318;
  const lensCx = 170;
  const lensCy = 146;
  const lensR = 128;
  const zoomFactor = clamp(1.0 / Math.max(dx, 0.036), 1.0, 28);
  const halfSpanX = clamp(Math.max(dx * 1.45, 0.055), 0.055, 1.35);
  const halfSpanY =
    cur.id === "jump"
      ? clamp(Math.max(dx * 1.5, 0.22), 0.22, 1.35)
      : cur.id === "vertical"
        ? clamp(Math.max(Math.cbrt(dx) * 1.15, 0.25), 0.25, 1.25)
        : halfSpanX;

  const zoomMapper = useMemo(
    () =>
      createMapper({
        left: lensCx - lensR,
        right: lensCx + lensR,
        top: lensCy - lensR,
        bottom: lensCy + lensR,
        xMin: -halfSpanX,
        xMax: halfSpanX,
        yMin: y0 - halfSpanY,
        yMax: y0 + halfSpanY,
      }),
    [y0, halfSpanX, halfSpanY]
  );

  const mainPaths = useMemo(() => buildCasePaths(cur, mainMapper), [cur, mainMapper]);
  const zoomPaths = useMemo(() => buildCasePaths(cur, zoomMapper), [cur, zoomMapper]);

  const secantRay = (slope: number, side: -1 | 1, mapper: ReturnType<typeof createMapper>) => {
    const xFar = side < 0 ? mapper.box.xMin - 0.5 : mapper.box.xMax + 0.5;
    const xNear = side < 0 ? mapper.box.xMax * 0.22 : mapper.box.xMin * 0.22;
    return {
      x1: mapper.toX(xNear),
      y1: mapper.toY(y0 + slope * xNear),
      x2: mapper.toX(xFar),
      y2: mapper.toY(y0 + slope * xFar),
    };
  };

  const mainLeftRay = secantRay(leftSlope, -1, mainMapper);
  const mainRightRay = secantRay(rightSlope, 1, mainMapper);
  const zoomLeftRay = secantRay(leftSlope, -1, zoomMapper);
  const zoomRightRay = secantRay(rightSlope, 1, zoomMapper);

  const mainClip = `nd-main-${uid}`;
  const zoomClip = `nd-zoom-${uid}`;

  const insight =
    cur.id === "jump"
      ? {
          badge: "不连续必不可导",
          text: (
            <>
              在 <MathTex tex="x = 0" /> 处函数值从 <MathTex tex="0" /> 跳到 <MathTex tex="1" />。右侧割线斜率虽然始终为{" "}
              <MathTex tex="0" />，但左侧分子恒为 <MathTex tex="-1" />，当 <MathTex tex="\Delta x \to 0" /> 时左侧差商{" "}
              <MathTex tex="\tfrac{1}{\Delta x} \to +\infty" />，左侧割线逐渐竖直，双侧极限不存在。
            </>
          ),
        }
      : cur.id === "corner"
        ? {
            badge: "左右导数不等",
            text: (
              <>
                <MathTex tex="|x|" /> 在原点连续，但无论 <MathTex tex="\Delta x" /> 缩到多小，左侧斜率恒为{" "}
                <strong><MathTex tex="-1" /></strong>、右侧斜率恒为 <strong><MathTex tex="+1" /></strong>。看右侧放大镜，放大到{" "}
                <MathTex tex="\times 28" /> 时折角丝毫没有变平，无法合并成同一条切线。
              </>
            ),
          }
        : cur.id === "vertical"
          ? {
              badge: "切线竖直（斜率发散）",
              text: (
                <>
                  <MathTex tex="x^{1/3}" /> 在原点连续且没有折角，但差商 <MathTex tex="(\Delta x)^{-2/3}" /> 在{" "}
                  <MathTex tex="\Delta x \to 0" /> 时发散到 <MathTex tex="+\infty" />（当前斜率已达{" "}
                  <strong><MathTex tex={`+${fmt(rightSlope, 2)}`} /></strong>）。切线重合于竖直的 <MathTex tex="y" /> 轴，斜率不是有限实数。
                </>
              ),
            }
          : {
              badge: "斜率震荡不收敛",
              text: (
                <>
                  函数夹在 <MathTex tex="y = \pm x" /> 两条虚线之间，在原点连续；但差商等于{" "}
                  <MathTex tex="\sin(\tfrac{1}{\Delta x})" />。缓慢拖动 <MathTex tex="\Delta x" /> 可以看到，割线斜率在{" "}
                  <MathTex tex="[-1, 1]" /> 内反复摆动，放大镜头只会暴露出更多波纹，永远无法锁定到固定斜率。
                </>
              ),
            };

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>
          <MathText text={heading} />
        </span>
        <SegmentedTabs
          ariaLabel="选择不可导类型"
          items={CASES.map((c) => ({
            id: c.id,
            label: <MathText text={c.tabText} />,
            ariaLabel: plainMathText(c.tabText),
          }))}
          activeId={caseId}
          onSelect={selectCase}
        />
      </div>

      <div className={styles.stageBody}>
        <div className={styles.splitGrid}>
          {/* Left: Open coordinate plane comparing left & right secants */}
          <div className={styles.stageCard}>
            <div className={styles.panelHeader}>
              <span className={styles.panelHeaderFormula}>
                <MathTex tex={cur.formulaTex} />
              </span>
              <div className={styles.stageLegendBar}>
                <span className={styles.legendItem}>
                  <span className={styles.legendSwatchDash} style={{ color: INK.clay }} />
                  <span>
                    左割线（<MathTex tex="-\Delta x" />）
                  </span>
                </span>
                <span className={styles.legendItem}>
                  <span className={styles.legendSwatchDash} style={{ color: INK.blue }} />
                  <span>
                    右割线（<MathTex tex="+\Delta x" />）
                  </span>
                </span>
              </div>
            </div>

            <svg
              viewBox={`0 0 ${mainW} ${mainH}`}
              role="img"
              aria-label={`不可导示例 ${cur.formulaPlain} 在 x=0 处的左右割线对比图`}
              className={styles.svgStatic}
            >
              <title>{`不可导示例：${cur.formulaPlain}`}</title>
              <defs>
                <clipPath id={mainClip}>
                  <rect
                    x={mainMapper.box.left}
                    y={mainMapper.box.top}
                    width={mainMapper.plotW}
                    height={mainMapper.plotH}
                  />
                </clipPath>
              </defs>

              <SvgAxes
                mapper={mainMapper}
                xTicks={cur.xTicks}
                yTicks={cur.yTicks}
                yLabel=""
                clipId={mainClip}
              />

              <g clipPath={`url(#${mainClip})`}>
                {/* Envelope cones y = ±x for oscillation case */}
                {cur.id === "osc" && (
                  <>
                    <line
                      x1={mainMapper.toX(cur.xMin)}
                      y1={mainMapper.toY(cur.xMin)}
                      x2={mainMapper.toX(cur.xMax)}
                      y2={mainMapper.toY(cur.xMax)}
                      stroke="#d5d0c4"
                      strokeWidth={1.2}
                      strokeDasharray="3 4"
                    />
                    <line
                      x1={mainMapper.toX(cur.xMin)}
                      y1={mainMapper.toY(-cur.xMin)}
                      x2={mainMapper.toX(cur.xMax)}
                      y2={mainMapper.toY(-cur.xMax)}
                      stroke="#d5d0c4"
                      strokeWidth={1.2}
                      strokeDasharray="3 4"
                    />
                  </>
                )}

                {/* Vertical tangent reference on y-axis for x^(1/3) */}
                {cur.id === "vertical" && (
                  <line
                    x1={mainMapper.toX(0)}
                    y1={mainMapper.box.top}
                    x2={mainMapper.toX(0)}
                    y2={mainMapper.box.bottom}
                    stroke={INK.amber}
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                  />
                )}

                {/* Left & right secant lines */}
                <line
                  x1={mainLeftRay.x1}
                  y1={mainLeftRay.y1}
                  x2={mainLeftRay.x2}
                  y2={mainLeftRay.y2}
                  stroke={INK.clay}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <line
                  x1={mainRightRay.x1}
                  y1={mainRightRay.y1}
                  x2={mainRightRay.x2}
                  y2={mainRightRay.y2}
                  stroke={INK.blue}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />

                {/* Function curve */}
                {mainPaths.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill="none"
                    stroke={INK.ink}
                    strokeWidth={2.3}
                    strokeLinecap="round"
                  />
                ))}

                {/* Jump discontinuity hollow open circle at (0, 0) */}
                {cur.id === "jump" && (
                  <circle
                    cx={mainMapper.toX(0)}
                    cy={mainMapper.toY(0)}
                    r={4.5}
                    fill="#ffffff"
                    stroke={INK.ink}
                    strokeWidth={2}
                  />
                )}

                {/* Sample points (-dx, f(-dx)) and (+dx, f(dx)) */}
                <circle
                  cx={mainMapper.toX(-dx)}
                  cy={mainMapper.toY(yLeft)}
                  r={4.8}
                  fill={INK.clay}
                  stroke="#ffffff"
                  strokeWidth={1.6}
                />
                <circle
                  cx={mainMapper.toX(dx)}
                  cy={mainMapper.toY(yRight)}
                  r={4.8}
                  fill={INK.blue}
                  stroke="#ffffff"
                  strokeWidth={1.6}
                />

                {/* Anchor point at x = 0 */}
                <circle
                  cx={mainMapper.toX(0)}
                  cy={mainMapper.toY(y0)}
                  r={5.2}
                  fill={INK.ink}
                  stroke="#ffffff"
                  strokeWidth={1.8}
                />
              </g>

              {cur.id === "osc" && (
                <SvgLabel
                  x={mainMapper.toX(0.68)}
                  y={mainMapper.toY(1.06)}
                  width={110}
                  height={20}
                  align="center"
                  color={INK.muted}
                  fontSize={11}
                >
                  <span className={styles.svgMathHalo}>
                    <MathTex tex="y = \pm x" svg />
                  </span>
                </SvgLabel>
              )}
            </svg>
          </div>

          {/* Right: Circular optical magnifier lens centered on (0, f(0)) */}
          <div className={styles.lensPanel}>
            <div className={styles.panelHeader}>
              <span>局部放大镜（原点附近）</span>
              <span className={styles.panelHeaderMeta} style={{ color: INK.clay }}>
                <MathTex tex={`\\times ${zoomFactor >= 10 ? fmt(zoomFactor, 0) : fmt(zoomFactor, 1)}`} />
              </span>
            </div>

            <svg
              viewBox={`0 0 ${zoomW} ${zoomH}`}
              role="img"
              aria-label={`原点处放大约 ${fmt(zoomFactor, 1)} 倍的局部放大镜视图`}
              className={styles.svgStatic}
            >
              <title>不可导点局部放大镜</title>
              <defs>
                <clipPath id={zoomClip}>
                  <circle cx={lensCx} cy={lensCy} r={lensR} />
                </clipPath>
              </defs>

              <circle
                cx={lensCx}
                cy={lensCy}
                r={lensR}
                fill={INK.paperTint}
                stroke="#dcd7cc"
                strokeWidth={1.2}
              />

              <g clipPath={`url(#${zoomClip})`}>
                <line
                  x1={lensCx - lensR}
                  y1={lensCy}
                  x2={lensCx + lensR}
                  y2={lensCy}
                  stroke="#e7e3d9"
                  strokeWidth={1}
                />
                <line
                  x1={lensCx}
                  y1={lensCy - lensR}
                  x2={lensCx}
                  y2={lensCy + lensR}
                  stroke="#e7e3d9"
                  strokeWidth={1}
                />

                {cur.id === "osc" && (
                  <>
                    <line
                      x1={zoomMapper.toX(-halfSpanX)}
                      y1={zoomMapper.toY(-halfSpanX)}
                      x2={zoomMapper.toX(halfSpanX)}
                      y2={zoomMapper.toY(halfSpanX)}
                      stroke="#dad4c8"
                      strokeWidth={1.1}
                      strokeDasharray="3 4"
                    />
                    <line
                      x1={zoomMapper.toX(-halfSpanX)}
                      y1={zoomMapper.toY(halfSpanX)}
                      x2={zoomMapper.toX(halfSpanX)}
                      y2={zoomMapper.toY(-halfSpanX)}
                      stroke="#dad4c8"
                      strokeWidth={1.1}
                      strokeDasharray="3 4"
                    />
                  </>
                )}

                <line
                  x1={zoomLeftRay.x1}
                  y1={zoomLeftRay.y1}
                  x2={zoomLeftRay.x2}
                  y2={zoomLeftRay.y2}
                  stroke={INK.clay}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <line
                  x1={zoomRightRay.x1}
                  y1={zoomRightRay.y1}
                  x2={zoomRightRay.x2}
                  y2={zoomRightRay.y2}
                  stroke={INK.blue}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />

                {zoomPaths.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill="none"
                    stroke={INK.ink}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                  />
                ))}

                {cur.id === "jump" && (
                  <circle
                    cx={zoomMapper.toX(0)}
                    cy={zoomMapper.toY(0)}
                    r={4.5}
                    fill="#ffffff"
                    stroke={INK.ink}
                    strokeWidth={2}
                  />
                )}

                <circle
                  cx={zoomMapper.toX(-dx)}
                  cy={zoomMapper.toY(yLeft)}
                  r={4.4}
                  fill={INK.clay}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
                <circle
                  cx={zoomMapper.toX(dx)}
                  cy={zoomMapper.toY(yRight)}
                  r={4.4}
                  fill={INK.blue}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
                <circle
                  cx={lensCx}
                  cy={lensCy}
                  r={5}
                  fill={INK.ink}
                  stroke="#ffffff"
                  strokeWidth={1.8}
                />
              </g>

              <circle
                cx={lensCx}
                cy={lensCy}
                r={lensR}
                fill="none"
                stroke="#cfc9bc"
                strokeWidth={1.2}
              />

              <SvgLabel
                x={zoomW / 2}
                y={zoomH - 16}
                width={310}
                height={20}
                color={INK.muted}
                fontSize={11}
              >
                {cur.id === "jump" ? (
                  <span>放大后断口拉得更开，无法连成直线</span>
                ) : cur.id === "corner" ? (
                  <span>放大多少倍仍是尖角，不会拉直</span>
                ) : cur.id === "vertical" ? (
                  <span>放大后曲线越来越贴近竖直轴</span>
                ) : (
                  <span>放大后波纹依然密集震荡，无法拉直</span>
                )}
              </SvgLabel>
            </svg>
          </div>
        </div>
      </div>

      {/* Controls & hairline readout strip */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={styles.sliderGrid}>
            <RangeSliderField
              label={
                <>
                  两侧测试步长 <MathTex tex="\Delta x" />（向 <MathTex tex="0" /> 收缩）
                </>
              }
              valueText={fmt(dx, 2)}
              ariaValueText={`步长 Δx 等于 ${fmt(dx, 2)}`}
              min={0.02}
              max={1.0}
              step={0.01}
              value={dx}
              tone="blue"
              onChange={(v) => {
                setPlaying(false);
                setDx(v);
              }}
            />
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? "⏸ 暂停" : <>▶ 演示 <MathTex tex="\Delta x \to 0" /></>}
            </button>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => {
                setPlaying(false);
                setDx(cur.defaultDx);
              }}
            >
              ↺ 重置
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              <MathTex tex="x = 0" /> 处连续性
            </span>
            <span className={`${styles.metricValue} ${cur.continuous ? styles.metricGreen : styles.metricAccent}`}>
              {cur.continuous ? "连续" : "不连续"}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              左差商 <MathTex tex="\tfrac{f(-\Delta x) - f(0)}{-\Delta x}" />
            </span>
            <span className={`${styles.metricValue} ${styles.metricAccent}`}>
              <MathTex tex={texSigned(leftSlope, 2)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              右差商 <MathTex tex="\tfrac{f(\Delta x) - f(0)}{\Delta x}" />
            </span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>
              <MathTex tex={texSigned(rightSlope, 2)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>极限判定</span>
            <span className={styles.metricValue} style={{ fontSize: "12.5px" }}>
              <MathTex tex={cur.verdictTex} />
            </span>
          </div>
        </div>
      </div>

      <div className={styles.foot}>
        <span className={styles.footBadge}>{insight.badge}</span>
        <p className={styles.footText}>{insight.text}</p>
      </div>
    </div>
  );
}
