"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "../math-lab.module.css";
import {
  INK,
  MathTex,
  MathText,
  RangeSliderField,
  SegmentedTabs,
  SvgAxes,
  SvgLabel,
  clamp,
  createMapper,
  fmt,
  pointerToSvgCoords,
  prefersReducedMotion,
  sampleAreaPath,
  sampleCurvePath,
  signedFmt,
  texSigned,
} from "./shared";

type CurvePresetId = "cubic" | "quad" | "sin";

interface CurveLandmark {
  id: string;
  text: string;
  x: number;
}

interface CurvePreset {
  id: CurvePresetId;
  tabTex: string;
  fTex: string;
  dfTex: string;
  fPlain: string;
  dfPlain: string;
  f: (x: number) => number;
  df: (x: number) => number;
  ddf: (x: number) => number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  dyMin: number;
  dyMax: number;
  xTicks: readonly number[];
  yTicks: readonly number[];
  dyTicks: readonly number[];
  zeros: readonly number[];
  landmarks: readonly CurveLandmark[];
  defaultX: number;
}

const PRESETS: readonly CurvePreset[] = [
  {
    id: "cubic",
    tabTex: "\\tfrac{1}{3}x^3 - x",
    fTex: "f(x) = \\tfrac{1}{3}x^3 - x",
    dfTex: "f'(x) = x^2 - 1",
    fPlain: "原函数 f(x) = (1/3)x³ − x",
    dfPlain: "导函数 f'(x) = x² − 1",
    f: (x) => (x * x * x) / 3 - x,
    df: (x) => x * x - 1,
    ddf: (x) => 2 * x,
    xMin: -2.2,
    xMax: 2.2,
    yMin: -1.7,
    yMax: 1.7,
    dyMin: -1.6,
    dyMax: 3.6,
    xTicks: [-2, -1, 0, 1, 2],
    yTicks: [-1, 0, 1],
    dyTicks: [-1, 0, 1, 2, 3],
    zeros: [-1, 1],
    landmarks: [
      { id: "rise", text: "爬坡段", x: -1.65 },
      { id: "peak", text: "波峰 $f'=0$", x: -1 },
      { id: "inflect", text: "最陡下坡（拐点）", x: 0 },
      { id: "valley", text: "波谷 $f'=0$", x: 1 },
      { id: "up", text: "再次上扬", x: 1.7 },
    ],
    defaultX: -1.0,
  },
  {
    id: "quad",
    tabTex: "x^2",
    fTex: "f(x) = x^2",
    dfTex: "f'(x) = 2x",
    fPlain: "原函数 f(x) = x²",
    dfPlain: "导函数 f'(x) = 2x",
    f: (x) => x * x,
    df: (x) => 2 * x,
    ddf: () => 2,
    xMin: -2.2,
    xMax: 2.2,
    yMin: -0.6,
    yMax: 4.8,
    dyMin: -4.8,
    dyMax: 4.8,
    xTicks: [-2, -1, 0, 1, 2],
    yTicks: [0, 2, 4],
    dyTicks: [-4, -2, 0, 2, 4],
    zeros: [0],
    landmarks: [
      { id: "left", text: "左翼下坡", x: -1.4 },
      { id: "bottom", text: "谷底 $f'=0$", x: 0 },
      { id: "right", text: "右翼爬坡", x: 1.4 },
    ],
    defaultX: 1.2,
  },
  {
    id: "sin",
    tabTex: "\\sin(x)",
    fTex: "f(x) = \\sin(x)",
    dfTex: "f'(x) = \\cos(x)",
    fPlain: "原函数 f(x) = sin(x)",
    dfPlain: "导函数 f'(x) = cos(x)",
    f: (x) => Math.sin(x),
    df: (x) => Math.cos(x),
    ddf: (x) => -Math.sin(x),
    xMin: -0.2,
    xMax: 6.5,
    yMin: -1.35,
    yMax: 1.35,
    dyMin: -1.35,
    dyMax: 1.35,
    xTicks: [0, 1, 2, 3, 4, 5, 6],
    yTicks: [-1, 0, 1],
    dyTicks: [-1, 0, 1],
    zeros: [Math.PI / 2, (3 * Math.PI) / 2],
    landmarks: [
      { id: "steep-up", text: "最陡上升", x: 0 },
      { id: "peak", text: "波峰 $\\tfrac{\\pi}{2}$", x: 1.57 },
      { id: "steep-down", text: "最陡下降 $\\pi$", x: 3.14 },
      { id: "valley", text: "波谷 $\\tfrac{3\\pi}{2}$", x: 4.71 },
    ],
    defaultX: 1.57,
  },
];

export function DerivativeCurveLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<CurvePresetId>("cubic");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [x, setX] = useState(preset.defaultX);
  const [playing, setPlaying] = useState(false);
  const dragging = useRef(false);

  const selectPreset = (nextId: CurvePresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPlaying(false);
    setPresetId(nextId);
    setX(next.defaultX);
  };

  useEffect(() => {
    if (!playing) return;
    const minX = preset.xMin + 0.15;
    const maxX = preset.xMax - 0.15;

    if (prefersReducedMotion()) {
      let idx = 0;
      const timer = window.setInterval(() => {
        const lm = preset.landmarks[idx];
        if (!lm) {
          setPlaying(false);
          window.clearInterval(timer);
          return;
        }
        setX(lm.x);
        idx++;
        if (idx >= preset.landmarks.length) {
          setPlaying(false);
          window.clearInterval(timer);
        }
      }, 900);
      return () => window.clearInterval(timer);
    }

    let raf = 0;
    let cur = x >= maxX - 0.08 ? minX : x;
    let last = performance.now();
    const speed = (maxX - minX) / 6.5;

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
  const svgH = 458;

  const topMapper = useMemo(
    () =>
      createMapper({
        left: 52,
        right: svgW - 24,
        top: 14,
        bottom: 184,
        xMin: preset.xMin,
        xMax: preset.xMax,
        yMin: preset.yMin,
        yMax: preset.yMax,
      }),
    [preset]
  );

  const botMapper = useMemo(
    () =>
      createMapper({
        left: 52,
        right: svgW - 24,
        top: 256,
        bottom: 422,
        xMin: preset.xMin,
        xMax: preset.xMax,
        yMin: preset.dyMin,
        yMax: preset.dyMax,
      }),
    [preset]
  );

  const fVal = preset.f(x);
  const dfVal = preset.df(x);
  const ddfVal = preset.ddf(x);

  const slopeState =
    Math.abs(dfVal) <= 0.07
      ? { label: "水平驻点（极值候选）", color: INK.amber, badgeTex: "f'(x) = 0" }
      : dfVal > 0
        ? { label: "正在爬坡（严格递增）", color: INK.green, badgeTex: "f'(x) > 0" }
        : { label: "正在下坡（严格递减）", color: INK.clay, badgeTex: "f'(x) < 0" };

  const concavityText =
    Math.abs(ddfVal) <= 0.08
      ? "拐点附近（凹凸切换）"
      : ddfVal > 0
        ? "凹向上（开口朝上）"
        : "凹向下（开口朝下）";

  const topCurve = useMemo(() => sampleCurvePath(preset.f, topMapper, 240), [preset, topMapper]);
  const botCurve = useMemo(() => sampleCurvePath(preset.df, botMapper, 240), [preset, botMapper]);
  const botPosArea = useMemo(
    () => sampleAreaPath((t) => Math.max(0, preset.df(t)), botMapper, preset.xMin, preset.xMax, 180),
    [preset, botMapper]
  );
  const botNegArea = useMemo(
    () => sampleAreaPath((t) => Math.min(0, preset.df(t)), botMapper, preset.xMin, preset.xMax, 180),
    [preset, botMapper]
  );

  const px = topMapper.toX(x);
  const pyTop = topMapper.toY(fVal);
  const pyBot = botMapper.toY(dfVal);
  const pyBotZero = botMapper.toY(0);

  const dxUnit = 0.001;
  const screenDx = topMapper.toX(x + dxUnit) - px;
  const screenDy = topMapper.toY(fVal + dfVal * dxUnit) - pyTop;
  const norm = Math.hypot(screenDx, screenDy) || 1;
  const segHalf = 58;
  const tx1 = px - (screenDx / norm) * segHalf;
  const ty1 = pyTop - (screenDy / norm) * segHalf;
  const tx2 = px + (screenDx / norm) * segHalf;
  const ty2 = pyTop + (screenDy / norm) * segHalf;

  const topClip = `dc-top-${uid}`;
  const botClip = `dc-bot-${uid}`;

  const updateFromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = pointerToSvgCoords(e, svgW, svgH);
    const nextX = clamp(topMapper.fromX(pt.x), preset.xMin + 0.1, preset.xMax - 0.1);
    setX(Math.round(nextX * 50) / 50);
  };

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>
          <MathText text={heading} />
        </span>
        <SegmentedTabs
          ariaLabel="选择函数对照"
          items={PRESETS.map((p) => ({
            id: p.id,
            label: <MathTex tex={p.tabTex} />,
            ariaLabel: p.fPlain,
          }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.subBar}>
        <div className={styles.pillGroup}>
          <span className={styles.pillLabel}>跳到关键点：</span>
          {preset.landmarks.map((lm) => {
            const active = Math.abs(x - lm.x) < 0.05;
            return (
              <button
                key={lm.id}
                type="button"
                className={`${styles.pillBtn} ${active ? styles.pillActive : ""}`}
                onClick={() => {
                  setPlaying(false);
                  setX(lm.x);
                }}
              >
                <MathText text={lm.text} />
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.stageBody}>
        <div className={styles.stageCard}>
          <div className={styles.panelHeader}>
            <span className={styles.panelHeaderFormula}>
              原函数 <MathTex tex={preset.fTex} />
            </span>
            <div className={styles.stageLegendBar}>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchBox} style={{ background: INK.greenFill, color: INK.green }} />
                <span><MathTex tex="f' > 0" /> 上升</span>
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatchBox} style={{ background: INK.clayFill, color: INK.clay }} />
                <span><MathTex tex="f' < 0" /> 下降</span>
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={`上下对齐的 ${preset.fPlain} 与 ${preset.dfPlain} 联动图，当前 x=${fmt(x)}`}
            className={`${styles.svgInteractive} ${styles.svgDragHint}`}
            onPointerDown={(e) => {
              dragging.current = true;
              setPlaying(false);
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromPointer(e);
            }}
            onPointerMove={(e) => {
              if (!dragging.current) return;
              updateFromPointer(e);
            }}
            onPointerUp={() => {
              dragging.current = false;
            }}
            onPointerCancel={() => {
              dragging.current = false;
            }}
          >
            <title>{`${preset.fPlain} 与 ${preset.dfPlain} 上下对齐联动图`}</title>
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
              yTicks={preset.yTicks}
              yLabel=""
              clipId={topClip}
            />

            <SvgAxes
              mapper={botMapper}
              xTicks={preset.xTicks}
              yTicks={preset.dyTicks}
              yLabel=""
              clipId={botClip}
            />

            {/* Bottom plot header positioned cleanly in the open band above the lower axes */}
            <SvgLabel
              x={botMapper.box.left}
              y={238}
              width={240}
              height={22}
              align="left"
              color={INK.body}
              fontSize={12.5}
              fontWeight={600}
            >
              <span>
                导函数 <MathTex tex={preset.dfTex} svg />
              </span>
            </SvgLabel>

            {/* Stationary-point alignment guides */}
            {preset.zeros.map((zx) => {
              const zpx = topMapper.toX(zx);
              return (
                <g key={`zero-${zx}`}>
                  <line
                    x1={zpx}
                    y1={topMapper.box.top}
                    x2={zpx}
                    y2={botMapper.box.bottom}
                    stroke="#d7d1c5"
                    strokeWidth={1.1}
                    strokeDasharray="4 4"
                  />
                  <circle
                    cx={zpx}
                    cy={topMapper.toY(preset.f(zx))}
                    r={3.5}
                    fill="#ffffff"
                    stroke={INK.amber}
                    strokeWidth={1.6}
                  />
                  <circle
                    cx={zpx}
                    cy={pyBotZero}
                    r={3.5}
                    fill="#ffffff"
                    stroke={INK.amber}
                    strokeWidth={1.6}
                  />
                </g>
              );
            })}

            {/* Positive/negative tint under f'(x) */}
            <g clipPath={`url(#${botClip})`}>
              <path d={botPosArea} fill={INK.greenFill} />
              <path d={botNegArea} fill={INK.clayFill} />
              <path
                d={botCurve}
                fill="none"
                stroke={INK.blue}
                strokeWidth={2.4}
                strokeLinecap="round"
              />
            </g>

            {/* Top curve + tangent segment */}
            <g clipPath={`url(#${topClip})`}>
              <path
                d={topCurve}
                fill="none"
                stroke={INK.ink}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              <line
                x1={tx1}
                y1={ty1}
                x2={tx2}
                y2={ty2}
                stroke={slopeState.color}
                strokeWidth={2.8}
                strokeLinecap="round"
              />
            </g>

            {/* Shared vertical scrubber line */}
            <line
              x1={px}
              y1={topMapper.box.top}
              x2={px}
              y2={botMapper.box.bottom}
              stroke={slopeState.color}
              strokeWidth={1.4}
              strokeDasharray="3 3"
              opacity={0.85}
            />

            {/* Height stem on bottom graph */}
            <line
              x1={px}
              y1={pyBotZero}
              x2={px}
              y2={clamp(pyBot, botMapper.box.top, botMapper.box.bottom)}
              stroke={slopeState.color}
              strokeWidth={3.2}
              strokeLinecap="round"
            />

            {/* Active dots */}
            <circle
              cx={px}
              cy={clamp(pyTop, topMapper.box.top, topMapper.box.bottom)}
              r={6}
              fill={slopeState.color}
              stroke="#ffffff"
              strokeWidth={2}
              className={styles.dragDot}
            />
            <circle
              cx={px}
              cy={clamp(pyBot, botMapper.box.top, botMapper.box.bottom)}
              r={5.5}
              fill={slopeState.color}
              stroke="#ffffff"
              strokeWidth={2}
              className={styles.dragDot}
            />

            {/* Auto-fitting KaTeX bridge readout in the open gap between the two plots */}
            <SvgLabel
              x={clamp(px, 340, svgW - 140)}
              y={224}
              width={320}
              height={26}
              color={slopeState.color}
            >
              <span className={styles.svgBridgePill} style={{ color: slopeState.color }}>
                <span>切线斜率</span>
                <MathTex tex={`= f'(${fmt(x, 2)}) = ${texSigned(dfVal, 2)}`} svg />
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
                  横向扫描位置 <MathTex tex="x" />（或在图中直接左右拖动）
                </>
              }
              valueText={fmt(x, 2)}
              ariaValueText={`横坐标 x 等于 ${fmt(x, 2)}`}
              min={Number((preset.xMin + 0.1).toFixed(2))}
              max={Number((preset.xMax - 0.1).toFixed(2))}
              step={0.02}
              value={x}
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
              {playing ? "⏸ 暂停扫描" : "▶ 自动扫描曲线"}
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              当前高度 <MathTex tex="f(x)" />
            </span>
            <span className={styles.metricValue}>{fmt(fVal, 2)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              当前斜率 <MathTex tex="f'(x)" />
            </span>
            <span
              className={`${styles.metricValue} ${
                Math.abs(dfVal) <= 0.07
                  ? styles.metricAmber
                  : dfVal > 0
                    ? styles.metricGreen
                    : styles.metricAccent
              }`}
            >
              {signedFmt(dfVal, 2)}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>单调状态</span>
            <span className={styles.metricValue}>{slopeState.label}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              二阶导 <MathTex tex={`f''(x) = ${texSigned(ddfVal, 2)}`} />
            </span>
            <span className={styles.metricValue}>{concavityText}</span>
          </div>
        </div>
      </div>

      <div className={styles.foot}>
        <span className={styles.footBadge}>
          <MathTex tex={slopeState.badgeTex} />
        </span>
        <p className={styles.footText}>
          {Math.abs(dfVal) <= 0.07 ? (
            <>
              此刻导函数正好穿过 <strong><MathTex tex="x" /> 轴（<MathTex tex="f'(x) \approx 0" />）</strong>
              ，上方切线完全水平。
              {ddfVal < -0.08
                ? "二阶导为负（开口朝下），这是一个局部极大值。"
                : ddfVal > 0.08
                  ? "二阶导为正（开口朝上），这是一个局部极小值。"
                  : "斜率在此处归零。"}
            </>
          ) : dfVal > 0 ? (
            <>
              下方导函数位于 <strong><MathTex tex="x" /> 轴上方（绿色）</strong>，对应上方切线朝右上扬、原函数递增；
              导函数离 <MathTex tex="x" /> 轴越远，坡度越陡。
            </>
          ) : (
            <>
              下方导函数落入 <strong><MathTex tex="x" /> 轴下方（陶土红）</strong>，对应上方切线朝右下倾、原函数递减；
              {Math.abs(ddfVal) <= 0.12
                ? "此时恰好在导函数谷底附近，是下降最陡的拐点。"
                : "当导函数重新回到 0 时，下降停止并到达极小值。"}
            </>
          )}
        </p>
      </div>
    </div>
  );
}
