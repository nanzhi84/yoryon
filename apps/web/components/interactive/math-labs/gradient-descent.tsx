"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "../math-lab.module.css";
import {
  INK,
  RangeSliderField,
  SegmentedTabs,
  SvgAxes,
  SvgMath,
  Tex,
  clamp,
  createMapper,
  fmt,
  fmtTex,
  pointerToSvgCoords,
  prefersReducedMotion,
  signedTex,
} from "./shared";
import {
  arrowHeadGeometry,
  buildContourPaths,
  buildHeatmapTiles,
  contourStrokeColor,
} from "./gradient-utils";

type DescentPresetId = "bowl" | "canyon" | "double";

interface DescentPreset {
  id: DescentPresetId;
  label: string;
  f: (x: number, y: number) => number;
  fx: (x: number, y: number) => number;
  fy: (x: number, y: number) => number;
  zMin: number;
  zMax: number;
  globalMinVal: number;
  levels: readonly number[];
  defaultStart: [number, number];
  defaultLr: number;
  lrMin: number;
  lrMax: number;
  lrStep: number;
  minima: readonly { x: number; y: number; prefix: string; tex?: string }[];
  quickScenarios: readonly {
    id: string;
    label: ReactNode;
    lr: number;
    start?: [number, number];
  }[];
}

const DOMAIN = 2.2;
const MAX_STEPS = 30;

const PRESETS: readonly DescentPreset[] = [
  {
    id: "bowl",
    label: "圆形碗（看学习率）",
    f: (x, y) => 0.5 * (x * x + y * y),
    fx: (x) => x,
    fy: (_x, y) => y,
    zMin: 0,
    zMax: 3.6,
    globalMinVal: 0,
    levels: [0.15, 0.4, 0.75, 1.2, 1.75, 2.4, 3.1],
    defaultStart: [-1.65, 1.35],
    defaultLr: 0.32,
    lrMin: 0.04,
    lrMax: 2.2,
    lrStep: 0.02,
    minima: [{ x: 0, y: 0, prefix: "最优谷底", tex: "(0, 0)" }],
    quickScenarios: [
      { id: "small", label: <>太小 <Tex tex="\eta = 0.08" />（龟速）</>, lr: 0.08 },
      { id: "good", label: <>恰当 <Tex tex="\eta = 0.32" />（稳降）</>, lr: 0.32 },
      { id: "osc", label: <>偏大 <Tex tex="\eta = 1.78" />（来回跳）</>, lr: 1.78 },
      { id: "div", label: <>爆炸 <Tex tex="\eta = 2.12" />（发散！）</>, lr: 2.12 },
    ],
  },
  {
    id: "canyon",
    label: "狭长峡谷（之字震荡）",
    f: (x, y) => 0.14 * x * x + 1.4 * y * y,
    fx: (x) => 0.28 * x,
    fy: (_x, y) => 2.8 * y,
    zMin: 0,
    zMax: 4.5,
    globalMinVal: 0,
    levels: [0.12, 0.32, 0.65, 1.1, 1.7, 2.45, 3.35, 4.3],
    defaultStart: [-1.85, 1.05],
    defaultLr: 0.62,
    lrMin: 0.05,
    lrMax: 0.8,
    lrStep: 0.01,
    minima: [{ x: 0, y: 0, prefix: "峡谷最低点" }],
    quickScenarios: [
      { id: "slow", label: <>保守 <Tex tex="\eta = 0.16" />（慢爬）</>, lr: 0.16 },
      { id: "zig", label: <>经典之字 <Tex tex="\eta = 0.62" /></>, lr: 0.62 },
      { id: "boom", label: <>过猛 <Tex tex="\eta = 0.76" />（撞墙发散）</>, lr: 0.76 },
    ],
  },
  {
    id: "double",
    label: "双谷与鞍点（局部最优）",
    f: (x, y) =>
      0.18 * (x * x + y * y) -
      1.55 * Math.exp(-((x - 1.05) ** 2 + (y - 0.2) ** 2) / 0.72) -
      0.95 * Math.exp(-((x + 1.05) ** 2 + (y + 0.3) ** 2) / 0.68) +
      1.65,
    fx: (x, y) => {
      const g1 = -1.55 * Math.exp(-((x - 1.05) ** 2 + (y - 0.2) ** 2) / 0.72);
      const g2 = -0.95 * Math.exp(-((x + 1.05) ** 2 + (y + 0.3) ** 2) / 0.68);
      return 0.36 * x + g1 * ((-2 * (x - 1.05)) / 0.72) + g2 * ((-2 * (x + 1.05)) / 0.68);
    },
    fy: (x, y) => {
      const g1 = -1.55 * Math.exp(-((x - 1.05) ** 2 + (y - 0.2) ** 2) / 0.72);
      const g2 = -0.95 * Math.exp(-((x + 1.05) ** 2 + (y + 0.3) ** 2) / 0.68);
      return 0.36 * y + g1 * ((-2 * (y - 0.2)) / 0.72) + g2 * ((-2 * (y + 0.3)) / 0.68);
    },
    zMin: 0.25,
    zMax: 3.1,
    globalMinVal: 0.3,
    levels: [0.45, 0.7, 0.98, 1.25, 1.5, 1.75, 2.0, 2.3, 2.65],
    defaultStart: [-0.35, 1.1],
    defaultLr: 0.22,
    lrMin: 0.05,
    lrMax: 0.55,
    lrStep: 0.01,
    minima: [
      { x: -1.03, y: -0.29, prefix: "浅谷（局部最优）" },
      { x: 1.03, y: 0.19, prefix: "深谷（全局最优）" },
    ],
    quickScenarios: [
      { id: "left", label: "左坡出发 → 陷浅谷", lr: 0.22, start: [-0.55, 1.15] },
      { id: "right", label: "右坡出发 → 进深谷", lr: 0.22, start: [0.4, 1.25] },
      { id: "saddle", label: "贴近鞍点 → 缓慢起步", lr: 0.22, start: [-0.14, 0.18] },
    ],
  },
];

interface StepPoint {
  x: number;
  y: number;
  loss: number;
  gx: number;
  gy: number;
  gNorm: number;
  outOfBounds: boolean;
}

function simulateGD(
  preset: DescentPreset,
  startX: number,
  startY: number,
  lr: number,
  steps: number
): { trace: StepPoint[]; diverged: boolean } {
  const trace: StepPoint[] = [];
  let x = startX;
  let y = startY;
  let diverged = false;

  for (let k = 0; k <= steps; k++) {
    const loss = preset.f(x, y);
    const gx = preset.fx(x, y);
    const gy = preset.fy(x, y);
    const gNorm = Math.hypot(gx, gy);
    const outOfBounds = Math.abs(x) > 4.5 || Math.abs(y) > 4.5 || !Number.isFinite(loss);
    trace.push({ x, y, loss, gx, gy, gNorm, outOfBounds });
    if (outOfBounds) {
      diverged = true;
      break;
    }
    const nx = x - lr * gx;
    const ny = y - lr * gy;
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || Math.hypot(nx, ny) > 14) {
      diverged = true;
      trace.push({
        x: clamp(nx, -6, 6),
        y: clamp(ny, -6, 6),
        loss: preset.f(clamp(nx, -6, 6), clamp(ny, -6, 6)),
        gx: 0,
        gy: 0,
        gNorm: 0,
        outOfBounds: true,
      });
      break;
    }
    x = nx;
    y = ny;
  }

  if (!diverged && trace.length >= 4) {
    const first = trace[0]!.loss;
    const last = trace[trace.length - 1]!.loss;
    if (last > first * 1.35 + 0.5) diverged = true;
  }

  return { trace, diverged };
}

function simulateMomentum(
  preset: DescentPreset,
  startX: number,
  startY: number,
  lr: number,
  steps: number,
  beta = 0.76
): StepPoint[] {
  const trace: StepPoint[] = [];
  let x = startX;
  let y = startY;
  let vx = 0;
  let vy = 0;
  const effLr = lr * 0.26;

  for (let k = 0; k <= steps; k++) {
    const loss = preset.f(x, y);
    const gx = preset.fx(x, y);
    const gy = preset.fy(x, y);
    const gNorm = Math.hypot(gx, gy);
    const outOfBounds = Math.abs(x) > 4.5 || Math.abs(y) > 4.5 || !Number.isFinite(loss);
    trace.push({ x, y, loss, gx, gy, gNorm, outOfBounds });
    if (outOfBounds) break;
    vx = beta * vx - effLr * gx;
    vy = beta * vy - effLr * gy;
    x += vx;
    y += vy;
  }
  return trace;
}

export function GradientDescentLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<DescentPresetId>("bowl");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [startX, setStartX] = useState(preset.defaultStart[0]);
  const [startY, setStartY] = useState(preset.defaultStart[1]);
  const [lr, setLr] = useState(preset.defaultLr);
  const [stepIdx, setStepIdx] = useState(14);
  const [showMomentum, setShowMomentum] = useState(false);
  const [playing, setPlaying] = useState(false);

  const dragging = useRef(false);

  const selectPreset = (nextId: DescentPresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPlaying(false);
    setPresetId(nextId);
    setStartX(next.defaultStart[0]);
    setStartY(next.defaultStart[1]);
    setLr(next.defaultLr);
    setStepIdx(nextId === "canyon" ? 18 : 14);
    setShowMomentum(nextId === "canyon");
  };

  const { trace, diverged } = useMemo(
    () => simulateGD(preset, startX, startY, lr, MAX_STEPS),
    [preset, startX, startY, lr]
  );

  const momTrace = useMemo(
    () => (showMomentum ? simulateMomentum(preset, startX, startY, lr, MAX_STEPS) : []),
    [showMomentum, preset, startX, startY, lr]
  );

  const maxAvailStep = Math.max(0, trace.length - 1);
  const curIdx = clamp(stepIdx, 0, maxAvailStep);
  const curPt = trace[curIdx]!;
  const nextPt = trace[Math.min(curIdx + 1, maxAvailStep)]!;

  useEffect(() => {
    if (!playing) return;
    const intervalMs = prefersReducedMotion() ? 420 : 210;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= maxAvailStep) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing, maxAvailStep]);

  const mapW = 442;
  const mapH = 408;
  const mapMapper = useMemo(
    () =>
      createMapper({
        left: 56,
        right: 396,
        top: 26,
        bottom: 366,
        xMin: -DOMAIN,
        xMax: DOMAIN,
        yMin: -DOMAIN,
        yMax: DOMAIN,
      }),
    []
  );

  const heatTiles = useMemo(
    () => buildHeatmapTiles(preset.f, mapMapper, preset.zMin, preset.zMax, 18),
    [preset, mapMapper]
  );
  const contours = useMemo(
    () => buildContourPaths(preset.f, mapMapper, preset.levels, 44, preset.zMin, preset.zMax),
    [preset, mapMapper]
  );

  const gdPolyline = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= curIdx; i++) {
      const p = trace[i]!;
      pts.push(`${i === 0 ? "M" : "L"}${mapMapper.toX(p.x).toFixed(1)},${mapMapper.toY(p.y).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [trace, curIdx, mapMapper]);

  const momPolyline = useMemo(() => {
    if (!showMomentum || momTrace.length === 0) return "";
    const limit = Math.min(curIdx, momTrace.length - 1);
    const pts: string[] = [];
    for (let i = 0; i <= limit; i++) {
      const p = momTrace[i]!;
      pts.push(`${i === 0 ? "M" : "L"}${mapMapper.toX(p.x).toFixed(1)},${mapMapper.toY(p.y).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [showMomentum, momTrace, curIdx, mapMapper]);

  const curSX = mapMapper.toX(curPt.x);
  const curSY = mapMapper.toY(curPt.y);
  const nextSX = mapMapper.toX(nextPt.x);
  const nextSY = mapMapper.toY(nextPt.y);
  const stepArrowHead =
    curIdx < maxAvailStep && !curPt.outOfBounds
      ? arrowHeadGeometry(curSX, curSY, nextSX, nextSY, 9, 6.8)
      : null;

  const upLenPx = curPt.gNorm > 0.06 ? clamp(curPt.gNorm * 34, 18, 56) : 0;
  const upEndX = curPt.gNorm > 0.06 ? curSX + (curPt.gx / curPt.gNorm) * upLenPx : curSX;
  const upEndY = curPt.gNorm > 0.06 ? curSY - (curPt.gy / curPt.gNorm) * upLenPx : curSY;
  const upHead = arrowHeadGeometry(curSX, curSY, upEndX, upEndY, 7.5, 5.5);

  const rightW = 396;
  const lossH = 224;

  const lossMaxPlot = useMemo(() => {
    let m = Math.max(trace[0]!.loss * 1.15, preset.zMax * 0.75);
    const shown = trace.slice(0, curIdx + 1);
    for (const p of shown) {
      if (Number.isFinite(p.loss)) m = Math.max(m, Math.min(p.loss * 1.08, preset.zMax * 2.6));
    }
    return Math.max(m, 1.5);
  }, [trace, curIdx, preset.zMax]);

  const lossMapper = useMemo(
    () =>
      createMapper({
        left: 48,
        right: rightW - 20,
        top: 10,
        bottom: lossH - 28,
        xMin: 0,
        xMax: MAX_STEPS,
        yMin: 0,
        yMax: lossMaxPlot,
      }),
    [lossMaxPlot]
  );

  const lossCurvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= curIdx; i++) {
      const p = trace[i]!;
      const y = clamp(p.loss, 0, lossMaxPlot * 1.04);
      pts.push(`${i === 0 ? "M" : "L"}${lossMapper.toX(i).toFixed(1)},${lossMapper.toY(y).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [trace, curIdx, lossMapper, lossMaxPlot]);

  const momLossPath = useMemo(() => {
    if (!showMomentum || momTrace.length === 0) return "";
    const limit = Math.min(curIdx, momTrace.length - 1);
    const pts: string[] = [];
    for (let i = 0; i <= limit; i++) {
      const p = momTrace[i]!;
      const y = clamp(p.loss, 0, lossMaxPlot * 1.04);
      pts.push(`${i === 0 ? "M" : "L"}${lossMapper.toX(i).toFixed(1)},${lossMapper.toY(y).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [showMomentum, momTrace, curIdx, lossMapper, lossMaxPlot]);

  const mapClip = `gdesc-map-${uid}`;
  const blurId = `gdesc-blur-${uid}`;
  const lossClip = `gdesc-loss-${uid}`;

  const hasZigZag = useMemo(() => {
    if (curIdx < 3) return false;
    let flips = 0;
    for (let i = 1; i < Math.min(curIdx, 12); i++) {
      const dx1 = trace[i]!.x - trace[i - 1]!.x;
      const dy1 = trace[i]!.y - trace[i - 1]!.y;
      const dx2 = trace[i + 1]!.x - trace[i]!.x;
      const dy2 = trace[i + 1]!.y - trace[i]!.y;
      if (dx1 * dx2 + dy1 * dy2 < 0) flips++;
    }
    return flips >= 2;
  }, [trace, curIdx]);

  const diagnosis = diverged
    ? {
        badge: "步长过大 · 发散爆炸",
        tone: styles.metricAccent,
        label: "发散（越走越高）",
        text: (
          <>
            学习率 <strong><Tex tex={`\\eta = ${fmtTex(lr, 2)}`} /></strong> 太大了！一步就跨过了谷底冲到对面更陡的山壁，
            导致下一步梯度更大、越跳越远。把 <Tex tex="\eta" /> 调小，轨迹立刻会收回谷底。
          </>
        ),
      }
    : curPt.gNorm < 0.08
      ? {
          badge: "已收敛到谷底",
          tone: styles.metricGreen,
          label: "已收敛",
          text: (
            <>
              第 <strong>{curIdx}</strong> 步时梯度模长已跌到 <strong><Tex tex={fmtTex(curPt.gNorm, 3)} /></strong>，
              高度稳定在 <strong><Tex tex={fmtTex(curPt.loss, 2)} /></strong>。
              {presetId === "double" && curPt.x < 0
                ? " 注意：它停在了左侧较浅的局部最优谷底（约 0.91），把起点拖到右侧试试掉进更深的全局谷底！"
                : " 接近谷底时梯度自然变短，步子也随之放缓并稳稳刹停。"}
            </>
          ),
        }
      : hasZigZag
        ? {
            badge: "之字形震荡",
            tone: styles.metricAmber,
            label: "震荡收敛",
            text: (
              <>
                因为梯度永远<strong>垂直于椭圆等高线</strong>，在狭长峡谷里它几乎横着指向对面峭壁而不是顺着谷底走。
                结果能量全耗在南北两岸来回撞墙！{showMomentum ? "看绿色动量线：它把南北来回摆动相互抵消，稳稳沿着峡谷滑进谷底。" : "点开上方「叠加动量对比」，看看加上惯性后的戏剧性差别。"}
              </>
            ),
          }
        : lr <= preset.lrMin + 0.06
          ? {
              badge: "学习率偏小 · 龟速爬行",
              tone: styles.metricPrimary,
              label: "缓慢下降",
              text: (
                <>
                  方向完全正确，但 <strong><Tex tex={`\\eta = ${fmtTex(lr, 2)}`} /></strong> 太保守了，每一步挪动微乎其微，
                  走了 {curIdx} 步离谷底还有很长一段距离。适当调大 <Tex tex="\eta" /> 可大幅提速。
                </>
              ),
            }
          : {
              badge: <>沿 <Tex tex="-\nabla f" /> 稳步下山</>,
              tone: styles.metricGreen,
              label: "稳步下降",
              text: (
                <>
                  每一步都顺着负梯度 <strong><Tex tex="-\nabla L" /></strong>（垂直等高线朝下）迈出{" "}
                  <strong><Tex tex={`\\eta\\,\\|\\nabla L\\| = ${fmtTex(lr * curPt.gNorm, 2)}`} /></strong>。
                  点击或拖动图上任意位置更换起点 <Tex tex="P_0" />，或调节学习率 <Tex tex="\eta" /> 观察收敛轨迹的变化。
                </>
              ),
            };

  const updateStartFromPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    const pt = pointerToSvgCoords(e, mapW, mapH);
    const nx = clamp(mapMapper.fromX(pt.x), -2.0, 2.0);
    const ny = clamp(mapMapper.fromY(pt.y), -2.0, 2.0);
    setStartX(Math.round(nx * 20) / 20);
    setStartY(Math.round(ny * 20) / 20);
  };

  const stepNorm = lr * curPt.gNorm;
  const lossYTicks = useMemo(() => {
    const step = lossMaxPlot > 6 ? 2 : lossMaxPlot > 3 ? 1 : 0.5;
    const arr: number[] = [];
    for (let v = 0; v <= lossMaxPlot + 1e-6; v += step) {
      arr.push(Number(v.toFixed(1)));
    }
    return arr.slice(0, 6);
  }, [lossMaxPlot]);

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>{heading}</span>
        <SegmentedTabs
          ariaLabel="选择优化地形"
          items={PRESETS.map((p) => ({ id: p.id, label: p.label }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.subBar}>
        <div className={styles.pillGroup} role="group" aria-label="快捷实验场景">
          <span className={styles.pillLabel}>典型场景：</span>
          {preset.quickScenarios.map((sc) => {
            const active =
              Math.abs(lr - sc.lr) < 0.005 &&
              (!sc.start || (Math.abs(startX - sc.start[0]) < 0.08 && Math.abs(startY - sc.start[1]) < 0.08));
            return (
              <button
                key={sc.id}
                type="button"
                className={`${styles.pillBtn} ${active ? styles.pillActive : ""}`}
                onClick={() => {
                  setPlaying(false);
                  setLr(sc.lr);
                  if (sc.start) {
                    setStartX(sc.start[0]);
                    setStartY(sc.start[1]);
                  }
                  setStepIdx(sc.lr > 1.9 ? 8 : 18);
                }}
              >
                {sc.label}
              </button>
            );
          })}
        </div>

        <div className={styles.pillGroup} role="group" aria-label="对比算法">
          <button
            type="button"
            aria-pressed={showMomentum}
            className={`${styles.pillBtn} ${showMomentum ? styles.pillActive : ""}`}
            onClick={() => setShowMomentum((v) => !v)}
          >
            {showMomentum ? "✓ 叠加动量对比（绿线）" : "叠加动量对比"}
          </button>
        </div>
      </div>

      <div className={styles.stageBody}>
        <div className={styles.splitGridBalanced}>
          {/* Left Panel: Isotropic 2D Contour Map + Descent Trajectory */}
          <div className={styles.stageCard}>
            <svg
              viewBox={`0 0 ${mapW} ${mapH}`}
              role="img"
              aria-label={`${preset.label}上的梯度下降轨迹图，学习率 ${fmt(lr, 2)}，当前第 ${curIdx} 步高度 ${fmt(curPt.loss, 2)}`}
              className={`${styles.svgInteractive2D} ${styles.svgDrag2DHint}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                dragging.current = true;
                setPlaying(false);
                e.currentTarget.setPointerCapture(e.pointerId);
                updateStartFromPointer(e);
              }}
              onPointerMove={updateStartFromPointer}
              onPointerUp={() => {
                dragging.current = false;
              }}
              onPointerCancel={() => {
                dragging.current = false;
              }}
              onLostPointerCapture={() => {
                dragging.current = false;
              }}
            >
              <title>梯度下降等高线轨迹图</title>
              <defs>
                <clipPath id={mapClip}>
                  <rect
                    x={mapMapper.box.left}
                    y={mapMapper.box.top}
                    width={mapMapper.plotW}
                    height={mapMapper.plotH}
                  />
                </clipPath>
                <filter id={blurId} x="-15%" y="-15%" width="130%" height="130%">
                  <feGaussianBlur stdDeviation="8" />
                </filter>
              </defs>

              <g clipPath={`url(#${mapClip})`}>
                <g filter={`url(#${blurId})`}>
                  {heatTiles.map((t, idx) => (
                    <rect key={idx} x={t.x} y={t.y} width={t.w} height={t.h} fill={t.fill} />
                  ))}
                </g>
                {contours.map((c) => (
                  <path
                    key={c.level}
                    d={c.d}
                    fill="none"
                    stroke={contourStrokeColor(c.t)}
                    strokeWidth={1.05}
                    strokeLinecap="round"
                    opacity={0.72}
                  />
                ))}

                {preset.minima.map((m) => {
                  const mx = mapMapper.toX(m.x);
                  const my = mapMapper.toY(m.y);
                  return (
                    <g key={m.prefix}>
                      <circle cx={mx} cy={my} r={6} fill="#ffffff" stroke={INK.blue} strokeWidth={2} />
                      <circle cx={mx} cy={my} r={2.2} fill={INK.blue} />
                      <SvgMath
                        x={mx}
                        y={my + 16}
                        prefix={m.prefix}
                        tex={m.tex}
                        align="center"
                        width={136}
                        height={24}
                        fontSize={10.5}
                        color={INK.blue}
                        halo
                        bold
                      />
                    </g>
                  );
                })}

                {showMomentum && momPolyline && (
                  <g>
                    <path
                      d={momPolyline}
                      fill="none"
                      stroke={INK.green}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="5 3"
                    />
                    {momTrace.slice(1, Math.min(curIdx, momTrace.length - 1) + 1).map((p, idx) => (
                      <circle
                        key={idx}
                        cx={mapMapper.toX(p.x)}
                        cy={mapMapper.toY(p.y)}
                        r={2.5}
                        fill={INK.green}
                      />
                    ))}
                  </g>
                )}

                <path
                  d={gdPolyline}
                  fill="none"
                  stroke={INK.clay}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {trace.slice(0, curIdx + 1).map((p, idx) => (
                  <circle
                    key={idx}
                    cx={mapMapper.toX(p.x)}
                    cy={mapMapper.toY(p.y)}
                    r={idx === curIdx ? 5.5 : idx === 0 ? 5 : 3}
                    fill={idx === 0 ? INK.ink : INK.clay}
                    stroke="#ffffff"
                    strokeWidth={idx === curIdx || idx === 0 ? 1.8 : 1}
                    opacity={idx === curIdx || idx === 0 ? 1 : 0.85}
                  />
                ))}

                {!curPt.outOfBounds && curPt.gNorm > 0.06 && (
                  <g>
                    <line
                      x1={curSX}
                      y1={curSY}
                      x2={upHead ? upHead.shaftX2 : upEndX}
                      y2={upHead ? upHead.shaftY2 : upEndY}
                      stroke={INK.muted}
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                    {upHead && <polygon points={upHead.points} fill={INK.muted} />}
                    <SvgMath
                      x={upEndX + (curPt.gx >= 0 ? 6 : -6)}
                      y={upEndY + (curPt.gy >= 0 ? -8 : 8)}
                      tex="+\nabla L"
                      align={curPt.gx >= 0 ? "start" : "end"}
                      width={56}
                      height={22}
                      fontSize={11}
                      color={INK.muted}
                      halo
                    />

                    {stepArrowHead && (
                      <>
                        <line
                          x1={curSX}
                          y1={curSY}
                          x2={stepArrowHead.shaftX2}
                          y2={stepArrowHead.shaftY2}
                          stroke={INK.clay}
                          strokeWidth={2.8}
                          strokeLinecap="round"
                        />
                        <polygon points={stepArrowHead.points} fill={INK.clay} />
                      </>
                    )}
                  </g>
                )}

                <SvgMath
                  x={mapMapper.toX(startX)}
                  y={mapMapper.toY(startY) - 16}
                  prefix="起点"
                  tex="P_0"
                  align="center"
                  width={84}
                  height={24}
                  fontSize={11}
                  color={INK.ink}
                  halo
                  bold
                />
              </g>

              <SvgAxes
                mapper={mapMapper}
                xTicks={[-2, -1, 0, 1, 2]}
                yTicks={[-2, -1, 0, 1, 2]}
                xLabel="x"
                yLabel="y"
                showGrid={false}
                clipId={mapClip}
              />

              <text
                x={mapMapper.box.right}
                y={mapH - 10}
                textAnchor="end"
                fontSize="10.5"
                fill={INK.muted}
                className={styles.svgSans}
              >
                提示：点击或拖动图上任意位置，直接换起点
              </text>
            </svg>
          </div>

          {/* Right Panel: Loss Convergence Curve + Live KaTeX Step Equation Card */}
          <div className={styles.lensPanel}>
            <div>
              <div className={styles.panelHeader}>
                <span>高度（Loss）随步数下降曲线</span>
                <span style={{ color: diverged ? INK.clay : INK.green }}>
                  {diverged ? "⚠ 发散越界" : <Tex tex={`L(p_{${curIdx}}) = ${fmtTex(curPt.loss, 2)}`} />}
                </span>
              </div>

              <div className={styles.stageLegendBar}>
                <span className={styles.legendItem} style={{ color: INK.clay, fontWeight: 600 }}>
                  <span className={styles.legendSwatchLine} style={{ background: INK.clay }} />
                  普通梯度下降
                </span>
                {showMomentum && (
                  <span className={styles.legendItem} style={{ color: INK.green, fontWeight: 600 }}>
                    <span className={styles.legendSwatchDash} />
                    动量对比（<Tex tex="\beta = 0.76" />）
                  </span>
                )}
              </div>

              <svg
                viewBox={`0 0 ${rightW} ${lossH}`}
                role="img"
                aria-label={`损失函数高度随迭代步数变化曲线，当前第 ${curIdx} 步高度 ${fmt(curPt.loss, 2)}`}
                className={styles.svgStatic}
              >
                <title>高度（Loss）下降曲线</title>
                <defs>
                  <clipPath id={lossClip}>
                    <rect
                      x={lossMapper.box.left}
                      y={lossMapper.box.top}
                      width={lossMapper.plotW}
                      height={lossMapper.plotH}
                    />
                  </clipPath>
                </defs>

                <SvgAxes
                  mapper={lossMapper}
                  xTicks={[0, 5, 10, 15, 20, 25, 30]}
                  yTicks={lossYTicks}
                  xLabelPrefix="步数"
                  xLabelTex="k"
                  yLabelTex="L(p_k)"
                  clipId={lossClip}
                />

                <g clipPath={`url(#${lossClip})`}>
                  <line
                    x1={lossMapper.box.left}
                    y1={lossMapper.toY(preset.globalMinVal)}
                    x2={lossMapper.box.right}
                    y2={lossMapper.toY(preset.globalMinVal)}
                    stroke={INK.blue}
                    strokeWidth={1.1}
                    strokeDasharray="4 4"
                    opacity={0.75}
                  />

                  {showMomentum && momLossPath && (
                    <path
                      d={momLossPath}
                      fill="none"
                      stroke={INK.green}
                      strokeWidth={2}
                      strokeDasharray="5 3"
                      strokeLinecap="round"
                    />
                  )}

                  <path
                    d={lossCurvePath}
                    fill="none"
                    stroke={INK.clay}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx={lossMapper.toX(curIdx)}
                    cy={lossMapper.toY(clamp(curPt.loss, 0, lossMaxPlot))}
                    r={5.2}
                    fill={INK.clay}
                    stroke="#ffffff"
                    strokeWidth={1.8}
                  />
                </g>
              </svg>
            </div>

            {/* Live semantic HTML KaTeX step formula card */}
            <div className={styles.formulaBox}>
              <div className={styles.formulaBoxTitle}>
                <span>第 {curIdx} 步迭代公式：</span>
                <Tex tex="p_{k+1} = p_k - \eta\,\nabla L(p_k)" />
              </div>
              <div className={styles.formulaBoxRow}>
                <span>当前位置</span>
                <Tex tex={`p_k = (${fmtTex(curPt.x, 2)},\\; ${fmtTex(curPt.y, 2)})`} />
              </div>
              <div className={styles.formulaBoxRow} style={{ color: INK.clay }}>
                <span>负梯度步</span>
                <Tex tex={`-\\eta\\,\\nabla L = (${signedTex(-lr * curPt.gx, 2)},\\; ${signedTex(-lr * curPt.gy, 2)})`} />
              </div>
              <div className={styles.formulaBoxRow} style={{ color: INK.blue, fontWeight: 600 }}>
                <span>下步落点</span>
                <Tex tex={`p_{k+1} = (${fmtTex(nextPt.x, 2)},\\; ${fmtTex(nextPt.y, 2)})`} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & live metrics */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={`${styles.sliderGrid} ${styles.sliderGridTwo}`}>
            <RangeSliderField
              label={<>学习率 <Tex tex="\eta" />（步长倍率）</>}
              valueText={fmt(lr, 2)}
              ariaValueText={`学习率等于 ${fmt(lr, 2)}`}
              min={preset.lrMin}
              max={preset.lrMax}
              step={preset.lrStep}
              value={lr}
              onChange={(v) => {
                setPlaying(false);
                setLr(v);
              }}
            />
            <RangeSliderField
              label={<>已走步数 <Tex tex="k" /></>}
              valueText={`第 ${curIdx} 步 / ${maxAvailStep}`}
              ariaValueText={`当前第 ${curIdx} 步`}
              min={0}
              max={Math.max(maxAvailStep, 1)}
              step={1}
              value={curIdx}
              tone="blue"
              onChange={(v) => {
                setPlaying(false);
                setStepIdx(v);
              }}
            />
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
              onClick={() => {
                if (playing) {
                  setPlaying(false);
                } else {
                  if (curIdx >= maxAvailStep) setStepIdx(0);
                  setPlaying(true);
                }
              }}
            >
              {playing ? "⏸ 暂停" : "▶ 播放下山"}
            </button>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => {
                setPlaying(false);
                setStepIdx((prev) => Math.min(prev + 1, maxAvailStep));
              }}
            >
              单步 +1
            </button>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => {
                setPlaying(false);
                setStartX(preset.defaultStart[0]);
                setStartY(preset.defaultStart[1]);
                setLr(preset.defaultLr);
                setStepIdx(presetId === "canyon" ? 18 : 14);
              }}
            >
              ↺ 重置
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>当前高度 <Tex tex="L(p_k)" /></span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>
              {Number.isFinite(curPt.loss) ? <Tex tex={fmtTex(curPt.loss, 3)} /> : "溢出"}
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>当前坡度 <Tex tex="\|\nabla L\|" /></span>
            <span className={styles.metricValue}>
              <Tex tex={fmtTex(curPt.gNorm, 3)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>当前步幅 <Tex tex="\|\eta\,\nabla L\|" /></span>
            <span className={styles.metricValue}>
              <Tex tex={fmtTex(stepNorm, 3)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>收敛诊断</span>
            <span className={`${styles.metricValue} ${diagnosis.tone}`}>{diagnosis.label}</span>
          </div>
        </div>
      </div>

      <div className={styles.foot}>
        <span className={styles.footBadge}>{diagnosis.badge}</span>
        <p className={styles.footText}>{diagnosis.text}</p>
      </div>
    </div>
  );
}
