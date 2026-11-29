"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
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
  pointerToSvgCoords,
  prefersReducedMotion,
  sampleAreaPath,
  sampleCurvePath,
} from "./shared";

type FtcPresetId = "linear" | "poly" | "cos";

interface FtcPreset {
  id: FtcPresetId;
  tabText: string;
  fTitleText: string;
  aFormulaTex: string;
  fPlain: string;
  f: (t: number) => number;
  F0: (x: number) => number; // normalized so F0(0) = 0
  xMin: number;
  xMax: number;
  fYMin: number;
  fYMax: number;
  aYMin: number;
  aYMax: number;
  xTicks: readonly number[];
  fYTicks: readonly number[];
  aYTicks: readonly number[];
  defaultX: number;
}

const PRESETS: readonly FtcPreset[] = [
  {
    id: "linear",
    tabText: "$f(t) = 2t$",
    fTitleText: "直线 $f(t) = 2t$",
    aFormulaTex: "A(x) = \\int_0^x 2t\\,dt = x^2",
    fPlain: "直线 f(t) = 2t",
    f: (t) => 2 * t,
    F0: (x) => x * x,
    xMin: 0,
    xMax: 3.5,
    fYMin: -0.4,
    fYMax: 7.4,
    aYMin: -1.2,
    aYMax: 13.2,
    xTicks: [0, 1, 2, 3],
    fYTicks: [0, 2, 4, 6],
    aYTicks: [0, 4, 8, 12],
    defaultX: 2.0,
  },
  {
    id: "poly",
    tabText: "$0.25t^2 + 0.5$",
    fTitleText: "曲线 $f(t) = 0.25t^2 + 0.5$",
    aFormulaTex: "A(x) = \\int_0^x f(t)\\,dt",
    fPlain: "曲线 f(t) = 0.25t² + 0.5",
    f: (t) => 0.25 * t * t + 0.5,
    F0: (x) => (x * x * x) / 12 + 0.5 * x,
    xMin: 0,
    xMax: 4,
    fYMin: -0.3,
    fYMax: 4.8,
    aYMin: -0.8,
    aYMax: 8.2,
    xTicks: [0, 1, 2, 3, 4],
    fYTicks: [0, 1, 2, 3, 4],
    aYTicks: [0, 2, 4, 6, 8],
    defaultX: 2.2,
  },
  {
    id: "cos",
    tabText: "$\\cos(t)$",
    fTitleText: "跨轴曲线 $f(t) = \\cos(t)$",
    aFormulaTex: "A(x) = \\int_0^x \\cos(t)\\,dt = \\sin(x)",
    fPlain: "跨轴曲线 f(t) = cos(t)",
    f: (t) => Math.cos(t),
    F0: (x) => Math.sin(x),
    xMin: 0,
    xMax: 5.0,
    fYMin: -1.35,
    fYMax: 1.35,
    aYMin: -1.35,
    aYMax: 1.35,
    xTicks: [0, 1, 2, 3, 4, 5],
    fYTicks: [-1, 0, 1],
    aYTicks: [-1, 0, 1],
    defaultX: 1.2,
  },
];

export function FtcAreaFnLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<FtcPresetId>("linear");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [x, setX] = useState(preset.defaultX);
  const [playing, setPlaying] = useState(false);
  const dragging = useRef(false);

  const selectPreset = (nextId: FtcPresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPlaying(false);
    setPresetId(nextId);
    setX(next.defaultX);
  };

  useEffect(() => {
    if (!playing) return;
    const minX = 0.2;
    const maxX = preset.xMax - 0.15;
    if (prefersReducedMotion()) {
      const marks = [0.5, 1.2, 2.0, 2.8, maxX].filter((v) => v <= maxX);
      let idx = 0;
      const timer = window.setInterval(() => {
        const val = marks[idx];
        if (val === undefined) {
          setPlaying(false);
          window.clearInterval(timer);
          return;
        }
        setX(Number(val.toFixed(2)));
        idx++;
        if (idx >= marks.length) {
          setPlaying(false);
          window.clearInterval(timer);
        }
      }, 700);
      return () => window.clearInterval(timer);
    }

    let raf = 0;
    let cur = x >= maxX - 0.1 ? minX : x;
    let last = performance.now();
    const speed = (maxX - minX) / 4.2;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      cur += speed * dt;
      if (cur >= maxX) {
        setX(Math.round(maxX * 100) / 100);
        setPlaying(false);
        return;
      }
      setX(Math.round(cur * 100) / 100);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing, preset]); // eslint-disable-line react-hooks/exhaustive-deps

  const svgW = 920;
  const svgH = 480;
  const plotRight = svgW - 24;

  const topMapper = useMemo(
    () =>
      createMapper({
        left: 52,
        right: plotRight,
        top: 14,
        bottom: 184,
        xMin: preset.xMin,
        xMax: preset.xMax,
        yMin: preset.fYMin,
        yMax: preset.fYMax,
      }),
    [preset, plotRight]
  );

  const botMapper = useMemo(
    () =>
      createMapper({
        left: 52,
        right: plotRight,
        top: 274,
        bottom: 444,
        xMin: preset.xMin,
        xMax: preset.xMax,
        yMin: preset.aYMin,
        yMax: preset.aYMax,
      }),
    [preset, plotRight]
  );

  const topClip = `ftc-top-${uid}`;
  const botClip = `ftc-bot-${uid}`;

  const safeX = clamp(x, 0.15, preset.xMax - 0.05);
  const fx = preset.f(safeX);
  const ax = preset.F0(safeX);

  const fCurve = useMemo(() => sampleCurvePath(preset.f, topMapper, 220), [preset, topMapper]);
  const accumPos = useMemo(
    () => sampleAreaPath((t) => Math.max(0, preset.f(t)), topMapper, 0, safeX, 120),
    [preset, topMapper, safeX]
  );
  const accumNeg = useMemo(
    () => sampleAreaPath((t) => Math.min(0, preset.f(t)), topMapper, 0, safeX, 120),
    [preset, topMapper, safeX]
  );
  const aFullPath = useMemo(() => sampleCurvePath(preset.F0, botMapper, 220), [preset, botMapper]);
  const aSolidPath = useMemo(
    () => sampleCurvePath(preset.F0, botMapper, 160, 0, safeX),
    [preset, botMapper, safeX]
  );

  const pxX = topMapper.toX(safeX);
  const topZeroY = topMapper.toY(0);
  const pyBotX = botMapper.toY(ax);
  const pyBotZero = botMapper.toY(0);

  const updateDragX = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    const pt = pointerToSvgCoords(e, svgW, svgH);
    const nextX = clamp(topMapper.fromX(pt.x), 0.15, preset.xMax - 0.05);
    setX(Math.round(nextX * 25) / 25);
  };

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>
          <MathText text={heading} />
        </span>
        <SegmentedTabs
          ariaLabel="选择示例曲线"
          items={PRESETS.map((p) => ({
            id: p.id,
            label: <MathText text={p.tabText} />,
            ariaLabel: plainMathText(p.tabText),
          }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.stageBody}>
        <div className={styles.stageCard}>
          <div className={styles.panelHeader}>
            <span className={styles.panelHeaderFormula}>
              <span>上图：</span>
              <MathText text={preset.fTitleText} />
            </span>
            <div className={styles.stageLegendBar}>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchBox} style={{ background: INK.blueFill, color: INK.blue }} />
                <span>累积面积 <MathTex tex="A(x)" /></span>
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchLine} style={{ background: INK.blue }} />
                <span>下图纵坐标 = 上图阴影面积</span>
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={`面积函数交互图：${preset.fPlain}`}
            className={`${styles.svgInteractive} ${styles.svgDragHint}`}
            onPointerDown={(e) => {
              dragging.current = true;
              setPlaying(false);
              e.currentTarget.setPointerCapture(e.pointerId);
              updateDragX(e);
            }}
            onPointerMove={updateDragX}
            onPointerUp={() => {
              dragging.current = false;
            }}
            onPointerCancel={() => {
              dragging.current = false;
            }}
          >
            <title>面积函数上下对应图</title>
            <defs>
              <clipPath id={topClip}>
                <rect
                  x={topMapper.box.left}
                  y={topMapper.box.top}
                  width={topMapper.plotW}
                  height={topMapper.plotH}
                />
              </clipPath>
              <clipPath id={botClip}>
                <rect
                  x={botMapper.box.left}
                  y={botMapper.box.top}
                  width={botMapper.plotW}
                  height={botMapper.plotH}
                />
              </clipPath>
            </defs>

            <SvgAxes
              mapper={topMapper}
              xTicks={preset.xTicks}
              yTicks={preset.fYTicks}
              xLabel="t"
              yLabel=""
              clipId={topClip}
            />

            <SvgAxes
              mapper={botMapper}
              xTicks={preset.xTicks}
              yTicks={preset.aYTicks}
              xLabel="x"
              yLabel=""
              clipId={botClip}
            />

            <SvgLabel
              x={botMapper.box.left}
              y={254}
              width={400}
              height={22}
              align="left"
              color={INK.body}
              fontSize={12.5}
              fontWeight={600}
            >
              <span>
                下图：面积函数 <MathTex tex={preset.aFormulaTex} svg />
              </span>
            </SvgLabel>

            <g clipPath={`url(#${topClip})`}>
              <path d={accumPos} fill="rgba(54, 105, 150, 0.28)" />
              <path d={accumNeg} fill="rgba(181, 68, 46, 0.22)" />
              <path d={fCurve} fill="none" stroke={INK.ink} strokeWidth={2.5} strokeLinecap="round" />
              <line
                x1={pxX}
                y1={topMapper.box.top}
                x2={pxX}
                y2={topMapper.box.bottom}
                stroke={INK.blue}
                strokeWidth={1.6}
                strokeDasharray="4 3"
              />
              <circle
                cx={pxX}
                cy={topMapper.toY(fx)}
                r={5}
                fill={INK.blue}
                stroke="#ffffff"
                strokeWidth={1.8}
              />
            </g>

            {pxX - topMapper.box.left > 74 && (
              <SvgLabel
                x={(topMapper.box.left + pxX) / 2}
                y={clamp(topZeroY - 30, topMapper.box.top + 24, topMapper.box.bottom - 20)}
                width={150}
                height={22}
                color={INK.blue}
                fontSize={12}
                fontWeight={700}
              >
                <span className={styles.svgMathHalo}>
                  <span>面积 </span>
                  <MathTex tex={`= ${fmt(ax, 2)}`} svg />
                </span>
              </SvgLabel>
            )}

            <line
              x1={pxX}
              y1={topMapper.box.bottom}
              x2={pxX}
              y2={botMapper.box.bottom}
              stroke={INK.blue}
              strokeWidth={1.3}
              strokeDasharray="3 3"
              opacity={0.75}
            />

            <g clipPath={`url(#${botClip})`}>
              <path
                d={aFullPath}
                fill="none"
                stroke="#d2dce6"
                strokeWidth={1.9}
                strokeDasharray="5 4"
              />
              <path
                d={aSolidPath}
                fill="none"
                stroke={INK.blue}
                strokeWidth={2.8}
                strokeLinecap="round"
              />
              <line
                x1={pxX}
                y1={pyBotZero}
                x2={pxX}
                y2={pyBotX}
                stroke={INK.blue}
                strokeWidth={3.4}
                strokeLinecap="round"
              />
              <circle
                cx={pxX}
                cy={pyBotX}
                r={6}
                fill={INK.blue}
                stroke="#ffffff"
                strokeWidth={2}
                className={styles.dragDot}
              />
            </g>

            <SvgLabel
              x={pxX + 12 < botMapper.box.right - 120 ? pxX + 12 : pxX - 12}
              y={Math.abs(pyBotZero - pyBotX) < 22 ? pyBotX - 16 : (pyBotZero + pyBotX) / 2}
              width={130}
              height={22}
              align={pxX + 12 < botMapper.box.right - 120 ? "left" : "right"}
              color={INK.blue}
              fontSize={12}
              fontWeight={700}
            >
              <span className={styles.svgMathHalo}>
                <span>高度 </span>
                <MathTex tex={`= ${fmt(ax, 2)}`} svg />
              </span>
            </SvgLabel>

            <SvgLabel
              x={(topMapper.box.left + topMapper.box.right) / 2}
              y={222}
              width={420}
              height={26}
              color={INK.blue}
            >
              <span className={styles.svgBridgePill} style={{ color: INK.blue }}>
                <span>{presetId === "cos" ? "上图有向面积" : "上图阴影面积"}</span>
                <MathTex tex={`= ${fmt(ax, 2)} =`} svg />
                <span>下图点高度</span>
              </span>
            </SvgLabel>
          </svg>
        </div>
      </div>

      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={styles.sliderGrid}>
            <RangeSliderField
              label={
                <>
                  右边界位置 <MathTex tex="x" />（拖动看面积函数如何一步步画出来）
                </>
              }
              valueText={fmt(safeX, 2)}
              ariaValueText={`右边界 x 等于 ${fmt(safeX, 2)}`}
              min={0.15}
              max={Number((preset.xMax - 0.05).toFixed(2))}
              step={0.05}
              value={safeX}
              tone="blue"
              onChange={(v) => {
                setPlaying(false);
                setX(v);
              }}
            />
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? "⏸ 暂停" : "▶ 扫过面积"}
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>当前右边界 <MathTex tex="x" /></span>
            <span className={styles.metricValue}>{fmt(safeX, 2)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>上图曲线高度 <MathTex tex="f(x)" /></span>
            <span className={styles.metricValue}>{fmt(fx, 2)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>上图累计面积 <MathTex tex="\int_0^x f(t)\,dt" /></span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>{fmt(ax, 3)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>下图对应纵坐标 <MathTex tex="A(x)" /></span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>{fmt(ax, 3)}</span>
          </div>
        </div>
      </div>

      <div className={styles.foot}>
        <span className={styles.footBadge}>
          面积函数 <MathTex tex="A(x)" />
        </span>
        <p className={styles.footText}>
          拖动 <MathTex tex="x" /> 时，上方 <MathTex tex="[0, x]" /> 的有向阴影面积（
          <strong><MathTex tex={fmt(ax, 2)} /></strong>）直接作为下方曲线在该点的纵坐标高度{" "}
          <MathTex tex="A(x)" />。右边界 <MathTex tex="x" /> 确定，面积值就唯一确定。
        </p>
      </div>
    </div>
  );
}
