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
  sampleCurvePath,
  signedFmt,
  texSigned,
} from "./shared";

type PresetId = "quad" | "cubic" | "sin";

interface TangentPreset {
  id: PresetId;
  tabTex: string;
  formulaTex: string;
  derivTex: string;
  formulaPlain: string;
  f: (x: number) => number;
  df: (x: number) => number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xTicks: readonly number[];
  yTicks: readonly number[];
  x0Range: [number, number];
  defaultX0: number;
  defaultDx: number;
}

const PRESETS: readonly TangentPreset[] = [
  {
    id: "quad",
    tabTex: "f(x) = x^2",
    formulaTex: "f(x) = x^2",
    derivTex: "f'(x) = 2x",
    formulaPlain: "f(x) = x²",
    f: (x) => x * x,
    df: (x) => 2 * x,
    xMin: -2.4,
    xMax: 2.85,
    yMin: -0.8,
    yMax: 5.8,
    xTicks: [-2, -1, 0, 1, 2],
    yTicks: [0, 1, 2, 3, 4, 5],
    x0Range: [-1.8, 1.8],
    defaultX0: 0.9,
    defaultDx: 1.1,
  },
  {
    id: "cubic",
    tabTex: "\\tfrac{1}{3}x^3 - x",
    formulaTex: "f(x) = \\tfrac{1}{3}x^3 - x",
    derivTex: "f'(x) = x^2 - 1",
    formulaPlain: "f(x) = (1/3)x³ − x",
    f: (x) => (x * x * x) / 3 - x,
    df: (x) => x * x - 1,
    xMin: -2.5,
    xMax: 2.6,
    yMin: -2.2,
    yMax: 2.4,
    xTicks: [-2, -1, 0, 1, 2],
    yTicks: [-2, -1, 0, 1, 2],
    x0Range: [-1.8, 1.8],
    defaultX0: -0.6,
    defaultDx: 1.2,
  },
  {
    id: "sin",
    tabTex: "\\sin(x)",
    formulaTex: "f(x) = \\sin(x)",
    derivTex: "f'(x) = \\cos(x)",
    formulaPlain: "f(x) = sin(x)",
    f: (x) => Math.sin(x),
    df: (x) => Math.cos(x),
    xMin: -0.4,
    xMax: 6.6,
    yMin: -1.5,
    yMax: 1.5,
    xTicks: [0, 1, 2, 3, 4, 5, 6],
    yTicks: [-1, 0, 1],
    x0Range: [0.2, 5.4],
    defaultX0: 0.7,
    defaultDx: 1.3,
  },
];

export function DerivativeTangentLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<PresetId>("quad");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [x0, setX0] = useState(preset.defaultX0);
  const [dx, setDx] = useState(preset.defaultDx);
  const [playing, setPlaying] = useState(false);
  const dragMode = useRef<"x0" | "dx" | null>(null);

  const selectPreset = (nextId: PresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPlaying(false);
    setPresetId(nextId);
    setX0(next.defaultX0);
    setDx(next.defaultDx);
  };

  useEffect(() => {
    if (!playing) return;
    if (prefersReducedMotion()) {
      const steps = [1.2, 0.7, 0.35, 0.14, 0.02];
      let idx = steps.findIndex((s) => s < dx - 0.02);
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
      }, 420);
      return () => window.clearInterval(timer);
    }

    let raf = 0;
    const startDx = dx <= 0.06 ? 1.4 : dx;
    if (dx <= 0.06) setDx(startDx);
    const startTime = performance.now();
    const duration = 2600;
    const tick = (now: number) => {
      const p = clamp((now - startTime) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - p, 2.2);
      const nextDx = 0.02 + (startDx - 0.02) * (1 - eased);
      setDx(Math.round(nextDx * 100) / 100);
      if (p < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        setDx(0.02);
        setPlaying(false);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Main plot geometry (open canvas without nested frames)
  const mainW = 580;
  const mainH = 330;
  const mainMapper = useMemo(
    () =>
      createMapper({
        left: 36,
        right: mainW - 14,
        top: 12,
        bottom: mainH - 34,
        xMin: preset.xMin,
        xMax: preset.xMax,
        yMin: preset.yMin,
        yMax: preset.yMax,
      }),
    [preset]
  );

  const y0 = preset.f(x0);
  const x1 = x0 + dx;
  const y1 = preset.f(x1);
  const dy = y1 - y0;
  const secantSlope = dy / dx;
  const tangentSlope = preset.df(x0);
  const slopeErr = Math.abs(secantSlope - tangentSlope);

  const mainCurvePath = useMemo(() => sampleCurvePath(preset.f, mainMapper, 220), [preset, mainMapper]);

  const lineSegment = (slope: number, mapper: ReturnType<typeof createMapper>) => {
    const lx1 = mapper.box.xMin - 0.5;
    const lx2 = mapper.box.xMax + 0.5;
    return {
      x1: mapper.toX(lx1),
      y1: mapper.toY(y0 + slope * (lx1 - x0)),
      x2: mapper.toX(lx2),
      y2: mapper.toY(y0 + slope * (lx2 - x0)),
    };
  };

  const mainTangent = lineSegment(tangentSlope, mainMapper);
  const mainSecant = lineSegment(secantSlope, mainMapper);

  // Circular optical magnifier lens (Local Linearity Zoom)
  const zoomW = 340;
  const zoomH = 330;
  const lensCx = 170;
  const lensCy = 152;
  const lensR = 132;
  const zoomFactor = clamp(1.25 / Math.max(dx, 0.045), 1.0, 28);
  const halfSpanX = clamp(Math.max(dx * 1.45, 0.14), 0.14, 1.9);
  const aspectY = ((preset.yMax - preset.yMin) / (preset.xMax - preset.xMin)) * 0.92;
  const halfSpanY = Math.max(halfSpanX * Math.max(Math.abs(tangentSlope) * 0.85, aspectY, 0.75), 0.18);

  const zoomMapper = useMemo(
    () =>
      createMapper({
        left: lensCx - lensR,
        right: lensCx + lensR,
        top: lensCy - lensR,
        bottom: lensCy + lensR,
        xMin: x0 - halfSpanX,
        xMax: x0 + halfSpanX,
        yMin: y0 - halfSpanY,
        yMax: y0 + halfSpanY,
      }),
    [x0, y0, halfSpanX, halfSpanY]
  );

  const zoomCurvePath = useMemo(
    () => sampleCurvePath(preset.f, zoomMapper, 180),
    [preset, zoomMapper]
  );
  const zoomTangent = lineSegment(tangentSlope, zoomMapper);
  const zoomSecant = lineSegment(secantSlope, zoomMapper);

  const px0 = mainMapper.toX(x0);
  const py0 = mainMapper.toY(y0);
  const px1 = mainMapper.toX(x1);
  const py1 = mainMapper.toY(y1);

  const mainClip = `dt-main-${uid}`;
  const zoomClip = `dt-zoom-${uid}`;

  const dxLabelY = dy >= 0 ? py0 + 16 : py0 - 15;
  const dyFitsRight = px1 + 78 < mainMapper.box.right;

  const insight =
    slopeErr < 0.06
      ? {
          badge: "已收敛到切线",
          text: (
            <>
              当 <strong><MathTex tex={`\\Delta x = ${fmt(dx, 2)}`} /></strong> 时，割线斜率（
              <MathTex tex={fmt(secantSlope, 2)} />）与切线斜率（<MathTex tex={fmt(tangentSlope, 2)} />
              ）几乎完全重合；看右侧放大镜，弯曲的曲线在局部已经“拉直”成一条直线。
            </>
          ),
        }
      : {
          badge: "割线逼近切线",
          text: (
            <>
              蓝色割线量的是 <strong><MathTex tex={`[${fmt(x0, 2)},\\, ${fmt(x1, 2)}]`} /></strong> 这一段的平均坡度（
              <strong><MathTex tex={fmt(secantSlope, 2)} /></strong>），与红点处的瞬时切线斜率（
              <strong><MathTex tex={fmt(tangentSlope, 2)} /></strong>）还差 <MathTex tex={fmt(slopeErr, 2)} />。把{" "}
              <MathTex tex="\Delta x" /> 往左拉或点击演示，看它如何塌缩。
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
          ariaLabel="选择示例函数"
          items={PRESETS.map((p) => ({
            id: p.id,
            label: <MathTex tex={p.tabTex} />,
            ariaLabel: p.formulaPlain,
          }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.stageBody}>
        <div className={styles.splitGrid}>
          {/* Left: Open coordinate canvas + inline legend above (no floating box over curve) */}
          <div className={styles.stageCard}>
            <div className={styles.panelHeader}>
              <span className={styles.panelHeaderFormula}>
                <MathTex tex={preset.formulaTex} />
              </span>
              <div className={styles.stageLegendBar}>
                <span className={styles.legendItem}>
                  <span className={styles.legendSwatchLine} style={{ background: INK.clay }} />
                  <span>
                    切线（斜率 <MathTex tex="f'" />）
                  </span>
                </span>
                <span className={styles.legendItem}>
                  <span className={styles.legendSwatchDash} style={{ color: INK.blue }} />
                  <span>
                    割线（<MathTex tex="\tfrac{\Delta y}{\Delta x}" />）
                  </span>
                </span>
              </div>
            </div>

            <svg
              viewBox={`0 0 ${mainW} ${mainH}`}
              role="img"
              aria-label={`函数 ${preset.formulaPlain} 在 x₀=${fmt(x0)} 处的割线与切线示意图，可直接拖动红点或蓝点`}
              className={`${styles.svgInteractive} ${styles.svgDragHint}`}
              onPointerDown={(e) => {
                const pt = pointerToSvgCoords(e, mainW, mainH);
                const dP = Math.hypot(pt.x - px0, pt.y - py0);
                const dQ = Math.hypot(pt.x - px1, pt.y - py1);
                dragMode.current = dQ < dP && dQ < 28 ? "dx" : "x0";
                setPlaying(false);
                e.currentTarget.setPointerCapture(e.pointerId);
                const xVal = mainMapper.fromX(pt.x);
                if (dragMode.current === "x0") {
                  setX0(Math.round(clamp(xVal, preset.x0Range[0], preset.x0Range[1]) * 20) / 20);
                } else {
                  setDx(Math.round(clamp(xVal - x0, 0.02, 1.8) * 50) / 50);
                }
              }}
              onPointerMove={(e) => {
                if (!dragMode.current) return;
                const pt = pointerToSvgCoords(e, mainW, mainH);
                const xVal = mainMapper.fromX(pt.x);
                if (dragMode.current === "x0") {
                  setX0(Math.round(clamp(xVal, preset.x0Range[0], preset.x0Range[1]) * 20) / 20);
                } else {
                  setDx(Math.round(clamp(xVal - x0, 0.02, 1.8) * 50) / 50);
                }
              }}
              onPointerUp={() => {
                dragMode.current = null;
              }}
              onPointerCancel={() => {
                dragMode.current = null;
              }}
            >
              <title>{`${preset.formulaPlain} 割线与切线几何图`}</title>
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
                xTicks={preset.xTicks}
                yTicks={preset.yTicks}
                yLabel=""
                clipId={mainClip}
              />

              <g clipPath={`url(#${mainClip})`}>
                {/* Shaded slope triangle */}
                <polygon
                  points={`${px0},${py0} ${px1},${py0} ${px1},${py1}`}
                  fill={INK.blueFill}
                />
                <line
                  x1={px0}
                  y1={py0}
                  x2={px1}
                  y2={py0}
                  stroke={INK.blue}
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
                <line
                  x1={px1}
                  y1={py0}
                  x2={px1}
                  y2={py1}
                  stroke={INK.blue}
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />

                {/* True tangent line */}
                <line
                  x1={mainTangent.x1}
                  y1={mainTangent.y1}
                  x2={mainTangent.x2}
                  y2={mainTangent.y2}
                  stroke={INK.clay}
                  strokeWidth={2.2}
                />

                {/* Secant line */}
                <line
                  x1={mainSecant.x1}
                  y1={mainSecant.y1}
                  x2={mainSecant.x2}
                  y2={mainSecant.y2}
                  stroke={INK.blue}
                  strokeWidth={1.9}
                  strokeDasharray="6 4"
                />

                {/* Main function curve */}
                <path
                  d={mainCurvePath}
                  fill="none"
                  stroke={INK.ink}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />

                {/* Clean haloed triangle leg labels */}
                {Math.abs(px1 - px0) > 34 && (
                  <SvgLabel
                    x={(px0 + px1) / 2}
                    y={clamp(dxLabelY, mainMapper.box.top + 14, mainMapper.box.bottom - 12)}
                    width={96}
                    height={20}
                    color={INK.blue}
                    fontSize={11.5}
                  >
                    <span className={styles.svgMathHalo}>
                      <MathTex tex={`\\Delta x = ${fmt(dx, 2)}`} svg />
                    </span>
                  </SvgLabel>
                )}
                {Math.abs(py1 - py0) > 22 && (
                  <SvgLabel
                    x={dyFitsRight ? px1 + 10 : px1 - 10}
                    y={(py0 + py1) / 2}
                    width={96}
                    height={20}
                    align={dyFitsRight ? "left" : "right"}
                    color={INK.blue}
                    fontSize={11.5}
                  >
                    <span className={styles.svgMathHalo}>
                      <MathTex tex={`\\Delta y = ${texSigned(dy, 2)}`} svg />
                    </span>
                  </SvgLabel>
                )}

                {/* Q point */}
                <circle cx={px1} cy={py1} r={9} fill={INK.blueSoft} opacity={0.85} />
                <circle
                  cx={px1}
                  cy={py1}
                  r={5}
                  fill={INK.blue}
                  stroke="#ffffff"
                  strokeWidth={1.8}
                  className={styles.dragDot}
                />
                {Math.hypot(px1 - px0, py1 - py0) > 22 && (
                  <SvgLabel
                    x={px1}
                    y={dy >= 0 ? py1 - 16 : Math.min(py1 + 17, mainMapper.box.bottom - 10)}
                    width={24}
                    height={20}
                    color={INK.blue}
                    fontSize={12}
                    fontWeight={700}
                  >
                    <span className={styles.svgMathHalo}>
                      <MathTex tex="Q" svg />
                    </span>
                  </SvgLabel>
                )}

                {/* P point */}
                <circle cx={px0} cy={py0} r={11} fill={INK.claySoft} opacity={0.9} />
                <circle
                  cx={px0}
                  cy={py0}
                  r={5.5}
                  fill={INK.clay}
                  stroke="#ffffff"
                  strokeWidth={1.8}
                  className={styles.dragDot}
                />
                <SvgLabel
                  x={px0 - 11}
                  y={py0 - 15}
                  width={24}
                  height={20}
                  align="right"
                  color={INK.clay}
                  fontSize={12}
                  fontWeight={700}
                >
                  <span className={styles.svgMathHalo}>
                    <MathTex tex="P" svg />
                  </span>
                </SvgLabel>
              </g>

              <SvgLabel
                x={mainMapper.box.right}
                y={mainH - 8}
                width={260}
                height={18}
                align="right"
                color={INK.muted}
                fontSize={10.5}
              >
                <span>
                  拖动红点 <MathTex tex="P" svg /> 或蓝点 <MathTex tex="Q" svg /> 直接体验
                </span>
              </SvgLabel>
            </svg>
          </div>

          {/* Right: Circular Optical Magnifier Lens — zero nested rectangular boxes */}
          <div className={styles.lensPanel}>
            <div className={styles.panelHeader}>
              <span>局部放大镜（以直代曲）</span>
              <span className={styles.panelHeaderMeta} style={{ color: INK.clay }}>
                <MathTex tex={`\\times ${zoomFactor >= 10 ? fmt(zoomFactor, 0) : fmt(zoomFactor, 1)}`} />
              </span>
            </div>

            <svg
              viewBox={`0 0 ${zoomW} ${zoomH}`}
              role="img"
              aria-label={`以点 P 为中心的圆形局部放大镜视图，当前放大约 ${fmt(zoomFactor, 1)} 倍`}
              className={styles.svgStatic}
            >
              <title>局部直化圆形放大镜</title>
              <defs>
                <clipPath id={zoomClip}>
                  <circle cx={lensCx} cy={lensCy} r={lensR} />
                </clipPath>
              </defs>

              {/* Soft warm circular glass backdrop */}
              <circle
                cx={lensCx}
                cy={lensCy}
                r={lensR}
                fill={INK.paperTint}
                stroke="#dcd7cc"
                strokeWidth={1.2}
              />

              <g clipPath={`url(#${zoomClip})`}>
                {/* Hairline optical reticle centered on P */}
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

                <line
                  x1={zoomTangent.x1}
                  y1={zoomTangent.y1}
                  x2={zoomTangent.x2}
                  y2={zoomTangent.y2}
                  stroke={INK.clay}
                  strokeWidth={2.4}
                />

                <line
                  x1={zoomSecant.x1}
                  y1={zoomSecant.y1}
                  x2={zoomSecant.x2}
                  y2={zoomSecant.y2}
                  stroke={INK.blue}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />

                <path
                  d={zoomCurvePath}
                  fill="none"
                  stroke={INK.ink}
                  strokeWidth={2.6}
                  strokeLinecap="round"
                />

                <circle
                  cx={zoomMapper.toX(x1)}
                  cy={zoomMapper.toY(y1)}
                  r={4.5}
                  fill={INK.blue}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
                <circle
                  cx={lensCx}
                  cy={lensCy}
                  r={5.5}
                  fill={INK.clay}
                  stroke="#ffffff"
                  strokeWidth={1.8}
                />
              </g>

              {/* Crisp circular rim */}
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
                y={zoomH - 18}
                width={310}
                height={20}
                color={INK.muted}
                fontSize={11}
              >
                {zoomFactor >= 8 ? (
                  <span>放大到局部：曲线与红色切线已几乎重合</span>
                ) : (
                  <span>
                    继续缩小 <MathTex tex="\Delta x" svg />，镜头里的曲线会被慢慢拉直
                  </span>
                )}
              </SvgLabel>
            </svg>
          </div>
        </div>
      </div>

      {/* Flat controls & hairline readout strip */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={`${styles.sliderGrid} ${styles.sliderGridTwo}`}>
            <RangeSliderField
              label={
                <>
                  观察点 <MathTex tex="x_0" />
                </>
              }
              valueText={fmt(x0, 2)}
              ariaValueText={`x0 等于 ${fmt(x0, 2)}`}
              min={preset.x0Range[0]}
              max={preset.x0Range[1]}
              step={0.05}
              value={x0}
              onChange={(v) => {
                setPlaying(false);
                setX0(v);
              }}
            />
            <RangeSliderField
              label={
                <>
                  步长 <MathTex tex="\Delta x" />（逼近 <MathTex tex="0" />）
                </>
              }
              valueText={fmt(dx, 2)}
              ariaValueText={`步长 Δx 等于 ${fmt(dx, 2)}`}
              min={0.02}
              max={1.8}
              step={0.02}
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
                setX0(preset.defaultX0);
                setDx(preset.defaultDx);
              }}
            >
              ↺ 重置
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              割线斜率 <MathTex tex="\tfrac{\Delta y}{\Delta x}" />
            </span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>
              {fmt(secantSlope, 3)}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              切线斜率 <MathTex tex={preset.derivTex} />
            </span>
            <span className={`${styles.metricValue} ${styles.metricAccent}`}>
              {fmt(tangentSlope, 3)}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>割线与切线误差</span>
            <span className={`${styles.metricValue} ${slopeErr < 0.06 ? styles.metricGreen : ""}`}>
              {fmt(slopeErr, 3)}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              局部近似 <MathTex tex="\Delta y \approx f' \cdot \Delta x" />
            </span>
            <span className={styles.metricValue}>
              {signedFmt(tangentSlope * dx, 2)}（真值 {signedFmt(dy, 2)}）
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
