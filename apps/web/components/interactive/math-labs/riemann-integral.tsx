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
  signedFmt,
  texSigned,
} from "./shared";

type IntegralPresetId = "quad" | "sin" | "linear";
type SampleMethod = "left" | "mid" | "right";

interface IntegralPreset {
  id: IntegralPresetId;
  tabText: string;
  formulaTex: string;
  formulaPlain: string;
  f: (x: number) => number;
  F: (x: number) => number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xTicks: readonly number[];
  yTicks: readonly number[];
  boundsRange: [number, number];
  defaultA: number;
  defaultB: number;
  quickIntervals?: readonly { id: string; text: string; a: number; b: number }[];
}

const PRESETS: readonly IntegralPreset[] = [
  {
    id: "quad",
    tabText: "$0.25x^2 + 0.5$",
    formulaTex: "f(x) = 0.25x^2 + 0.5",
    formulaPlain: "f(x) = 0.25x² + 0.5",
    f: (x) => 0.25 * x * x + 0.5,
    F: (x) => (x * x * x) / 12 + 0.5 * x,
    xMin: -0.3,
    xMax: 4.3,
    yMin: -0.4,
    yMax: 4.8,
    xTicks: [0, 1, 2, 3, 4],
    yTicks: [0, 1, 2, 3, 4],
    boundsRange: [0, 4],
    defaultA: 0.4,
    defaultB: 3.6,
  },
  {
    id: "sin",
    tabText: "$\\sin(x)$（正负面积）",
    formulaTex: "f(x) = \\sin(x)",
    formulaPlain: "f(x) = sin(x)",
    f: (x) => Math.sin(x),
    F: (x) => -Math.cos(x),
    xMin: -0.3,
    xMax: 6.6,
    yMin: -1.35,
    yMax: 1.35,
    xTicks: [0, 1, 2, 3, 4, 5, 6],
    yTicks: [-1, 0, 1],
    boundsRange: [0, 6.2832],
    defaultA: 0,
    defaultB: 4.71,
    quickIntervals: [
      { id: "pi", text: "$[0, \\pi]$ 全正", a: 0, b: Math.PI },
      { id: "3pi2", text: "$[0, \\tfrac{3\\pi}{2}]$ 净剩正", a: 0, b: (3 * Math.PI) / 2 },
      { id: "2pi", text: "$[0, 2\\pi]$ 正负抵消 $= 0$", a: 0, b: 2 * Math.PI },
    ],
  },
  {
    id: "linear",
    tabText: "$2x$（心算验证）",
    formulaTex: "f(x) = 2x",
    formulaPlain: "f(x) = 2x",
    f: (x) => 2 * x,
    F: (x) => x * x,
    xMin: -0.3,
    xMax: 4.3,
    yMin: -0.6,
    yMax: 8.6,
    xTicks: [0, 1, 2, 3, 4],
    yTicks: [0, 2, 4, 6, 8],
    boundsRange: [0, 4],
    defaultA: 1,
    defaultB: 3,
    quickIntervals: [
      { id: "0-2", text: "$[0, 2]$ 三角形 $= 4$", a: 0, b: 2 },
      { id: "1-3", text: "$[1, 3]$ 梯形 $= 8$", a: 1, b: 3 },
      { id: "0-4", text: "$[0, 4]$ 三角形 $= 16$", a: 0, b: 4 },
    ],
  },
];

const SAMPLE_METHODS: readonly { id: SampleMethod; label: string }[] = [
  { id: "left", label: "左端点" },
  { id: "mid", label: "中点" },
  { id: "right", label: "右端点" },
];

export function RiemannIntegralLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<IntegralPresetId>("quad");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [n, setN] = useState(8);
  const [method, setMethod] = useState<SampleMethod>("left");
  const [a, setA] = useState(preset.defaultA);
  const [b, setB] = useState(preset.defaultB);
  const [playing, setPlaying] = useState(false);
  const dragTarget = useRef<"a" | "b" | null>(null);

  const selectPreset = (nextId: IntegralPresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPlaying(false);
    setPresetId(nextId);
    setA(next.defaultA);
    setB(next.defaultB);
    setN(nextId === "sin" ? 12 : 8);
  };

  useEffect(() => {
    if (!playing) return;
    const sequence = [4, 8, 12, 20, 32, 48, 72, 100, 120];
    let idx = sequence.findIndex((s) => s > n);
    if (idx < 0) {
      setN(4);
      idx = 1;
    }
    const intervalMs = prefersReducedMotion() ? 550 : 380;
    const timer = window.setInterval(() => {
      const nextVal = sequence[idx];
      if (nextVal === undefined) {
        setPlaying(false);
        window.clearInterval(timer);
        return;
      }
      setN(nextVal);
      idx++;
      if (idx >= sequence.length) {
        setPlaying(false);
        window.clearInterval(timer);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const svgW = 920;
  const svgH = 372;
  const mapper = useMemo(
    () =>
      createMapper({
        left: 56,
        right: svgW - 28,
        top: 24,
        bottom: svgH - 50,
        xMin: preset.xMin,
        xMax: preset.xMax,
        yMin: preset.yMin,
        yMax: preset.yMax,
      }),
    [preset]
  );

  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const dx = (hi - lo) / n;

  const { rects, riemannSum, posSum, negSum } = useMemo(() => {
    const items: { x0: number; x1: number; sampleX: number; h: number }[] = [];
    let total = 0;
    let pos = 0;
    let neg = 0;
    const offset = method === "left" ? 0 : method === "mid" ? 0.5 : 1;
    for (let i = 0; i < n; i++) {
      const rx0 = lo + i * dx;
      const rx1 = rx0 + dx;
      const sx = rx0 + offset * dx;
      const h = preset.f(sx);
      const area = h * dx;
      total += area;
      if (area >= 0) pos += area;
      else neg += area;
      items.push({ x0: rx0, x1: rx1, sampleX: sx, h });
    }
    return { rects: items, riemannSum: total, posSum: pos, negSum: neg };
  }, [preset, lo, dx, n, method]);

  const exactIntegral = preset.F(hi) - preset.F(lo);
  const err = Math.abs(riemannSum - exactIntegral);

  const curvePath = useMemo(() => sampleCurvePath(preset.f, mapper, 240), [preset, mapper]);
  const trueAreaPos = useMemo(
    () => sampleAreaPath((x) => Math.max(0, preset.f(x)), mapper, lo, hi, 140),
    [preset, mapper, lo, hi]
  );
  const trueAreaNeg = useMemo(
    () => sampleAreaPath((x) => Math.min(0, preset.f(x)), mapper, lo, hi, 140),
    [preset, mapper, lo, hi]
  );

  const yZero = mapper.toY(0);
  const pa = mapper.toX(lo);
  const pb = mapper.toX(hi);
  const clipId = `ri-clip-${uid}`;

  const demoRect = n <= 14 ? rects[Math.min(Math.floor(n / 2), rects.length - 1)] : undefined;
  const hasNegative = negSum < -0.005;

  const updateDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTarget.current) return;
    const pt = pointerToSvgCoords(e, svgW, svgH);
    const xVal = clamp(mapper.fromX(pt.x), preset.boundsRange[0], preset.boundsRange[1]);
    const rounded = Math.round(xVal * 20) / 20;
    if (dragTarget.current === "a") {
      setA(Math.min(rounded, Number((b - 0.3).toFixed(2))));
    } else {
      setB(Math.max(rounded, Number((a + 0.3).toFixed(2))));
    }
  };

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>
          <MathText text={heading} />
        </span>
        <SegmentedTabs
          ariaLabel="选择被积函数"
          items={PRESETS.map((p) => ({
            id: p.id,
            label: <MathText text={p.tabText} />,
            ariaLabel: plainMathText(p.tabText),
          }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.subBar}>
        <div className={styles.pillGroup} role="group" aria-label="矩形高度采样方式">
          <span className={styles.pillLabel}>采样点：</span>
          {SAMPLE_METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={method === m.id}
              className={`${styles.pillBtn} ${method === m.id ? styles.pillActive : ""}`}
              onClick={() => setMethod(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {preset.quickIntervals && (
          <div className={styles.pillGroup} role="group" aria-label="快捷区间">
            <span className={styles.pillLabel}>快捷区间：</span>
            {preset.quickIntervals.map((qi) => {
              const active = Math.abs(lo - qi.a) < 0.05 && Math.abs(hi - qi.b) < 0.05;
              return (
                <button
                  key={qi.id}
                  type="button"
                  className={`${styles.pillBtn} ${active ? styles.pillActive : ""}`}
                  onClick={() => {
                    setPlaying(false);
                    setA(qi.a);
                    setB(qi.b);
                  }}
                >
                  <MathText text={qi.text} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.stageBody}>
        <div className={styles.stageCard}>
          <div className={styles.panelHeader}>
            <span className={styles.panelHeaderFormula}>
              <MathTex tex={preset.formulaTex} />
            </span>
            <div className={styles.stageLegendBar}>
              <span className={styles.legendItem}>
                <span
                  className={styles.legendSwatchBox}
                  style={{ background: "rgba(54, 105, 150, 0.35)", color: INK.blue }}
                />
                <span>
                  正面积（<MathTex tex="+" />）
                </span>
              </span>
              {hasNegative && (
                <span className={styles.legendItem}>
                  <span
                    className={styles.legendSwatchBox}
                    style={{ background: "rgba(181, 68, 46, 0.32)", color: INK.clay }}
                  />
                  <span>
                    负面积（<MathTex tex="-" />）
                  </span>
                </span>
              )}
            </div>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={`函数 ${preset.formulaPlain} 在 [${fmt(lo)}, ${fmt(hi)}] 上切分 ${n} 份的黎曼和近似图，总和 ${fmt(riemannSum, 3)}，精确值 ${fmt(exactIntegral, 3)}`}
            className={styles.svgInteractive}
            onPointerDown={(e) => {
              const pt = pointerToSvgCoords(e, svgW, svgH);
              const dA = Math.abs(pt.x - pa);
              const dB = Math.abs(pt.x - pb);
              if (Math.min(dA, dB) > 40) return;
              dragTarget.current = dA <= dB ? "a" : "b";
              setPlaying(false);
              e.currentTarget.setPointerCapture(e.pointerId);
              updateDrag(e);
            }}
            onPointerMove={updateDrag}
            onPointerUp={() => {
              dragTarget.current = null;
            }}
            onPointerCancel={() => {
              dragTarget.current = null;
            }}
          >
            <title>{`${preset.formulaPlain} 黎曼和与定积分图`}</title>
            <defs>
              <clipPath id={clipId}>
                <rect
                  x={mapper.box.left}
                  y={mapper.box.top}
                  width={mapper.plotW}
                  height={mapper.plotH}
                />
              </clipPath>
            </defs>

            <SvgAxes
              mapper={mapper}
              xTicks={preset.xTicks}
              yTicks={preset.yTicks}
              yLabel=""
              clipId={clipId}
            />

            <g clipPath={`url(#${clipId})`}>
              <path d={trueAreaPos} fill="rgba(54, 105, 150, 0.11)" />
              <path d={trueAreaNeg} fill="rgba(181, 68, 46, 0.11)" />

              {/* Riemann rectangles */}
              {rects.map((r, i) => {
                const rx = mapper.toX(r.x0);
                const rw = Math.max(mapper.toX(r.x1) - rx, 0.5);
                const pyH = mapper.toY(r.h);
                const topY = Math.min(yZero, pyH);
                const rectH = Math.abs(pyH - yZero);
                const isPos = r.h >= 0;
                const strokeW = n > 60 ? 0.45 : n > 24 ? 0.85 : 1.25;
                return (
                  <g key={i}>
                    <rect
                      x={rx}
                      y={topY}
                      width={rw}
                      height={rectH}
                      fill={isPos ? "rgba(54, 105, 150, 0.28)" : "rgba(181, 68, 46, 0.26)"}
                      stroke={isPos ? INK.blue : INK.clay}
                      strokeWidth={strokeW}
                    />
                    {n <= 24 && (
                      <circle
                        cx={mapper.toX(r.sampleX)}
                        cy={pyH}
                        r={2.8}
                        fill={isPos ? INK.blue : INK.clay}
                      />
                    )}
                  </g>
                );
              })}

              {/* Function curve */}
              <path
                d={curvePath}
                fill="none"
                stroke={INK.ink}
                strokeWidth={2.5}
                strokeLinecap="round"
              />

              {/* Single-strip Δx KaTeX callout */}
              {demoRect && mapper.toX(demoRect.x1) - mapper.toX(demoRect.x0) > 36 && (
                <g>
                  <line
                    x1={mapper.toX(demoRect.x0) + 2}
                    y1={yZero + (demoRect.h >= 0 ? -8 : 8)}
                    x2={mapper.toX(demoRect.x1) - 2}
                    y2={yZero + (demoRect.h >= 0 ? -8 : 8)}
                    stroke={INK.ink}
                    strokeWidth={1.3}
                  />
                  <SvgLabel
                    x={(mapper.toX(demoRect.x0) + mapper.toX(demoRect.x1)) / 2}
                    y={yZero + (demoRect.h >= 0 ? -19 : 21)}
                    width={40}
                    height={20}
                    color={INK.ink}
                    fontSize={11.5}
                    fontWeight={700}
                    tex="\Delta x"
                  />
                </g>
              )}

              {/* Interval boundary guide lines */}
              <line
                x1={pa}
                y1={mapper.box.top}
                x2={pa}
                y2={mapper.box.bottom}
                stroke={INK.ink}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
              <line
                x1={pb}
                y1={mapper.box.top}
                x2={pb}
                y2={mapper.box.bottom}
                stroke={INK.ink}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
            </g>

            {/* Draggable a / b handles with KaTeX */}
            <g className={styles.dragDot}>
              <rect
                x={pa - 28}
                y={mapper.box.bottom + 21}
                width={56}
                height={22}
                rx={11}
                fill={INK.ink}
              />
              <SvgLabel
                x={pa}
                y={mapper.box.bottom + 32}
                width={54}
                height={20}
                color="#ffffff"
                fontSize={11}
                tex={`a = ${fmt(lo, 1)}`}
              />
            </g>
            <g className={styles.dragDot}>
              <rect
                x={pb - 28}
                y={mapper.box.bottom + 21}
                width={56}
                height={22}
                rx={11}
                fill={INK.clay}
              />
              <SvgLabel
                x={pb}
                y={mapper.box.bottom + 32}
                width={54}
                height={20}
                color="#ffffff"
                fontSize={11}
                tex={`b = ${fmt(hi, 1)}`}
              />
            </g>
          </svg>
        </div>
      </div>

      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={`${styles.sliderGrid} ${styles.sliderGridThree}`}>
            <RangeSliderField
              label={
                <>
                  切分份数 <MathTex tex="n" />
                </>
              }
              valueText={`${n} 根矩形`}
              ariaValueText={`切分 ${n} 份`}
              min={2}
              max={120}
              step={1}
              value={n}
              tone="blue"
              onChange={(v) => {
                setPlaying(false);
                setN(v);
              }}
            />
            <RangeSliderField
              label={
                <>
                  积分下限 <MathTex tex="a" />
                </>
              }
              valueText={fmt(lo, 2)}
              ariaValueText={`下限 a 等于 ${fmt(lo, 2)}`}
              min={preset.boundsRange[0]}
              max={Number((hi - 0.3).toFixed(2))}
              step={0.05}
              value={lo}
              onChange={(v) => {
                setPlaying(false);
                setA(v);
              }}
            />
            <RangeSliderField
              label={
                <>
                  积分上限 <MathTex tex="b" />
                </>
              }
              valueText={fmt(hi, 2)}
              ariaValueText={`上限 b 等于 ${fmt(hi, 2)}`}
              min={Number((lo + 0.3).toFixed(2))}
              max={preset.boundsRange[1]}
              step={0.05}
              value={hi}
              onChange={(v) => {
                setPlaying(false);
                setB(v);
              }}
            />
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? "⏸ 暂停" : <>▶ 逐步细分 <MathTex tex="n \to 120" /></>}
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              每条宽度 <MathTex tex="\Delta x = \tfrac{b - a}{n}" />
            </span>
            <span className={styles.metricValue}>{fmt(dx, 3)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              黎曼和 <MathTex tex="\sum f(x_i)\,\Delta x" />
            </span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>
              {fmt(riemannSum, 3)}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              精确积分 <MathTex tex="\int_a^b f(x)\,dx" />
            </span>
            <span className={`${styles.metricValue} ${styles.metricAccent}`}>
              {fmt(exactIntegral, 3)}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              逼近误差 <MathTex tex="|\text{差值}|" />
            </span>
            <span className={`${styles.metricValue} ${err < 0.04 ? styles.metricGreen : ""}`}>
              {fmt(err, 3)}
            </span>
          </div>
          {hasNegative && (
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>正负面积分解</span>
              <span className={styles.metricValue}>
                +{fmt(posSum, 2)} / {signedFmt(negSum, 2)}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className={styles.foot}>
        <span className={styles.footBadge}>
          {hasNegative ? "有向面积抵消" : err < 0.04 ? "锯齿误差已趋近 0" : "矩形拼出曲边面积"}
        </span>
        <p className={styles.footText}>
          {hasNegative ? (
            <>
              <MathTex tex="x" /> 轴上方贡献正面积（<strong><MathTex tex={`+${fmt(posSum, 2)}`} /></strong>），
              <MathTex tex="x" /> 轴下方贡献负面积（<strong><MathTex tex={texSigned(negSum, 2)} /></strong>），两者相加后的
              <strong>净面积</strong>为 <strong><MathTex tex={fmt(riemannSum, 2)} /></strong>（精确值{" "}
              <MathTex tex={fmt(exactIntegral, 2)} />）。
              {Math.abs(exactIntegral) < 0.05 && " 完整周期内上下两部分面积相互抵消。"}
            </>
          ) : presetId === "linear" ? (
            <>
              对直线 <strong><MathTex tex="f(x) = 2x" /></strong>，区间{" "}
              <MathTex tex={`[${fmt(lo, 1)},\\, ${fmt(hi, 1)}]`} /> 下方是梯形，按面积公式可得{" "}
              <MathTex
                tex={`\\tfrac{(2 \\times ${fmt(lo, 1)} + 2 \\times ${fmt(hi, 1)}) \\times ${fmt(hi - lo, 1)}}{2} = ${fmt(exactIntegral, 2)}`}
              />
              ，恰好等于 <strong><MathTex tex="b^2 - a^2" /></strong>。
            </>
          ) : (
            <>
              当前用 <strong>{n} 根</strong>宽 <MathTex tex={`\\Delta x = ${fmt(dx, 3)}`} /> 的矩形逼近真实面积{" "}
              <strong><MathTex tex={fmt(exactIntegral, 3)} /></strong>，误差仅 <MathTex tex={fmt(err, 3)} />
              。试试切换「左端点 / 中点 / 右端点」：当 <MathTex tex="n" /> 很小时三者各有偏差，但拉大{" "}
              <MathTex tex="n" /> 后都会收敛到同一个精确值。
            </>
          )}
        </p>
      </div>
    </div>
  );
}
