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
  sampleCurvePath,
  signedTex,
} from "./shared";
import {
  arrowHeadGeometry,
  buildContourPaths,
  buildHeatmapTiles,
  contourStrokeColor,
} from "./gradient-utils";

type DirPresetId = "hill" | "valley" | "mixed";

interface DirPreset {
  id: DirPresetId;
  label: string;
  formulaPlain: string;
  f: (x: number, y: number) => number;
  fx: (x: number, y: number) => number;
  fy: (x: number, y: number) => number;
  zMin: number;
  zMax: number;
  zTicks: readonly number[];
  levels: readonly number[];
  defaultP: [number, number];
  defaultAngleDeg: number;
}

const PRESETS: readonly DirPreset[] = [
  {
    id: "hill",
    label: "偏心山丘",
    formulaPlain: "f(x, y) = 2.6 exp(-0.32((x-0.5)^2 + (y-0.3)^2))",
    f: (x, y) => 2.6 * Math.exp(-0.32 * ((x - 0.5) ** 2 + (y - 0.3) ** 2)),
    fx: (x, y) =>
      -0.64 * (x - 0.5) * 2.6 * Math.exp(-0.32 * ((x - 0.5) ** 2 + (y - 0.3) ** 2)),
    fy: (x, y) =>
      -0.64 * (y - 0.3) * 2.6 * Math.exp(-0.32 * ((x - 0.5) ** 2 + (y - 0.3) ** 2)),
    zMin: 0.1,
    zMax: 2.6,
    zTicks: [0, 1, 2],
    levels: [0.3, 0.55, 0.8, 1.05, 1.3, 1.55, 1.8, 2.05, 2.3, 2.5],
    defaultP: [-0.55, -0.45],
    defaultAngleDeg: 78,
  },
  {
    id: "valley",
    label: "椭圆山谷",
    formulaPlain: "f(x, y) = 0.25x^2 + 0.65y^2",
    f: (x, y) => 0.25 * x * x + 0.65 * y * y,
    fx: (x) => 0.5 * x,
    fy: (_x, y) => 1.3 * y,
    zMin: 0,
    zMax: 3.6,
    zTicks: [0, 1, 2, 3],
    levels: [0.2, 0.45, 0.8, 1.2, 1.65, 2.15, 2.7, 3.3],
    defaultP: [1.0, 0.65],
    defaultAngleDeg: 10,
  },
  {
    id: "mixed",
    label: "斜坡加山包",
    formulaPlain: "f(x, y) = 0.45x + 0.25y + 1.5 exp(-0.45(x^2 + y^2))",
    f: (x, y) => 0.45 * x + 0.25 * y + 1.5 * Math.exp(-0.45 * (x * x + y * y)),
    fx: (x, y) => 0.45 - 0.9 * x * 1.5 * Math.exp(-0.45 * (x * x + y * y)),
    fy: (x, y) => 0.25 - 0.9 * y * 1.5 * Math.exp(-0.45 * (x * x + y * y)),
    zMin: -1.4,
    zMax: 2.3,
    zTicks: [-1, 0, 1, 2],
    levels: [-1.1, -0.7, -0.3, 0.1, 0.5, 0.9, 1.3, 1.65, 1.95],
    defaultP: [-0.75, 0.35],
    defaultAngleDeg: 115,
  },
];

function normDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function signedAngleDiffDeg(aDeg: number, bDeg: number): number {
  let d = ((aDeg - bDeg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

export function GradientDirectionalLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<DirPresetId>("hill");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [px, setPx] = useState(preset.defaultP[0]);
  const [py, setPy] = useState(preset.defaultP[1]);
  const [angleDeg, setAngleDeg] = useState(preset.defaultAngleDeg);
  const [playing, setPlaying] = useState(false);

  const dragTarget = useRef<"point" | "angle" | null>(null);

  const selectPreset = (nextId: DirPresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPlaying(false);
    setPresetId(nextId);
    setPx(next.defaultP[0]);
    setPy(next.defaultP[1]);
    setAngleDeg(next.defaultAngleDeg);
  };

  useEffect(() => {
    if (!playing) return;
    if (prefersReducedMotion()) {
      const gx0 = preset.fx(px, py);
      const gy0 = preset.fy(px, py);
      const baseDeg = normDeg((Math.atan2(gy0, gx0) * 180) / Math.PI);
      const stops = [0, 45, 90, 135, 180, 270, 360].map((off) => Math.round(normDeg(baseDeg + off)));
      let idx = 0;
      const timer = window.setInterval(() => {
        const val = stops[idx];
        if (val === undefined) {
          setPlaying(false);
          window.clearInterval(timer);
          return;
        }
        setAngleDeg(val);
        idx++;
        if (idx >= stops.length) {
          setPlaying(false);
          window.clearInterval(timer);
        }
      }, 650);
      return () => window.clearInterval(timer);
    }

    let raf = 0;
    let cur = angleDeg;
    let swept = 0;
    let last = performance.now();
    const degPerSec = 78;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const step = degPerSec * dt;
      cur = normDeg(cur + step);
      swept += step;
      setAngleDeg(Math.round(cur));
      if (swept >= 360) {
        setPlaying(false);
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Strictly 1:1 isotropic plot box (340 x 340 for [-2.2, 2.2]^2)
  const mapW = 420;
  const mapH = 382;
  const mapMapper = useMemo(
    () =>
      createMapper({
        left: 52,
        right: 392,
        top: 10,
        bottom: 350,
        xMin: -2.2,
        xMax: 2.2,
        yMin: -2.2,
        yMax: 2.2,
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

  const z0 = preset.f(px, py);
  const gx = preset.fx(px, py);
  const gy = preset.fy(px, py);
  const gNorm = Math.hypot(gx, gy);
  const gradAngleRad = Math.atan2(gy, gx);
  const gradAngleDeg = normDeg((gradAngleRad * 180) / Math.PI);

  const thetaRad = (angleDeg * Math.PI) / 180;
  const ux = Math.cos(thetaRad);
  const uy = Math.sin(thetaRad);

  const dirDeriv = gx * ux + gy * uy;
  const phiDeg = gNorm > 1e-4 ? signedAngleDiffDeg(angleDeg, gradAngleDeg) : 0;
  const phiRad = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phiRad);

  const slopeColor =
    Math.abs(dirDeriv) <= 0.08
      ? INK.amber
      : dirDeriv > 0
        ? INK.green
        : INK.clay;

  const pScreenX = mapMapper.toX(px);
  const pScreenY = mapMapper.toY(py);
  const compassR = 64;
  const vecScale = gNorm > 1e-4 ? clamp(76, 48, 128 / Math.max(gNorm, 0.85)) : 64;

  const gradEndX = pScreenX + gx * vecScale;
  const gradEndY = pScreenY - gy * vecScale;
  const gradHead = arrowHeadGeometry(pScreenX, pScreenY, gradEndX, gradEndY, 10, 7.5);

  const uEndX = pScreenX + ux * compassR;
  const uEndY = pScreenY - uy * compassR;
  const uHead = arrowHeadGeometry(pScreenX, pScreenY, uEndX, uEndY, 9.5, 7);

  const projLenPx = dirDeriv * vecScale;
  const projX = pScreenX + ux * projLenPx;
  const projY = pScreenY - uy * projLenPx;

  const perpDistPx = Math.hypot(gradEndX - projX, gradEndY - projY);
  const showRightAngle = gNorm > 0.08 && perpDistPx > 12 && Math.abs(projLenPx) > 10;
  const raSize = 8;
  const raPoints = useMemo(() => {
    if (!showRightAngle) return "";
    const toPx = (pScreenX - projX) / Math.max(Math.abs(projLenPx), 1e-6);
    const toPy = (pScreenY - projY) / Math.max(Math.abs(projLenPx), 1e-6);
    const toGx = (gradEndX - projX) / Math.max(perpDistPx, 1e-6);
    const toGy = (gradEndY - projY) / Math.max(perpDistPx, 1e-6);
    const aX = projX + toPx * raSize;
    const aY = projY + toPy * raSize;
    const bX = aX + toGx * raSize;
    const bY = aY + toGy * raSize;
    const cX = projX + toGx * raSize;
    const cY = projY + toGy * raSize;
    return `M${aX.toFixed(1)},${aY.toFixed(1)} L${bX.toFixed(1)},${bY.toFixed(1)} L${cX.toFixed(1)},${cY.toFixed(1)}`;
  }, [showRightAngle, pScreenX, pScreenY, projX, projY, projLenPx, gradEndX, gradEndY, perpDistPx]);

  const tanLine = useMemo(() => {
    if (gNorm < 0.04) return null;
    const tx = -gy / gNorm;
    const ty = gx / gNorm;
    const half = 82;
    return {
      x1: pScreenX - tx * half,
      y1: pScreenY + ty * half,
      x2: pScreenX + tx * half,
      y2: pScreenY - ty * half,
    };
  }, [gNorm, gx, gy, pScreenX, pScreenY]);

  const phiArcPath = useMemo(() => {
    if (gNorm < 0.06 || Math.abs(phiDeg) < 4) return "";
    const r = 24;
    const steps = 18;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = gradAngleRad + (phiRad * i) / steps;
      const ax = pScreenX + Math.cos(a) * r;
      const ay = pScreenY - Math.sin(a) * r;
      pts.push(`${i === 0 ? "M" : "L"}${ax.toFixed(1)},${ay.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [gNorm, phiDeg, gradAngleRad, phiRad, pScreenX, pScreenY]);

  // Right panel: two compact SVGs with crisp HTML KaTeX headers
  const rightW = 396;
  const sliceH = 166;
  const cosH = 162;

  const sliceMapper = useMemo(
    () =>
      createMapper({
        left: 46,
        right: rightW - 20,
        top: 10,
        bottom: sliceH - 26,
        xMin: -1.4,
        xMax: 1.4,
        yMin: preset.zMin - 0.25,
        yMax: preset.zMax + 0.3,
      }),
    [preset]
  );

  const sliceCurve = useMemo(
    () => sampleCurvePath((s) => preset.f(px + s * ux, py + s * uy), sliceMapper, 140),
    [preset, px, py, ux, uy, sliceMapper]
  );

  const sliceTan = useMemo(() => {
    const cx = sliceMapper.toX(0);
    const cy = sliceMapper.toY(z0);
    const eps = 0.001;
    const sdx = sliceMapper.toX(eps) - cx;
    const sdy = sliceMapper.toY(z0 + dirDeriv * eps) - cy;
    const len = Math.hypot(sdx, sdy) || 1;
    const half = 68;
    return {
      x1: cx - (sdx / len) * half,
      y1: cy - (sdy / len) * half,
      x2: cx + (sdx / len) * half,
      y2: cy + (sdy / len) * half,
    };
  }, [sliceMapper, z0, dirDeriv]);

  const cosSpan = Math.max(gNorm * 1.48, 1.35);
  const cosMapper = useMemo(
    () =>
      createMapper({
        left: 46,
        right: rightW - 20,
        top: 12,
        bottom: cosH - 28,
        xMin: 0,
        xMax: 360,
        yMin: -cosSpan,
        yMax: cosSpan,
      }),
    [cosSpan]
  );

  const cosWavePath = useMemo(
    () =>
      sampleCurvePath(
        (deg) => {
          const rad = (deg * Math.PI) / 180;
          return gx * Math.cos(rad) + gy * Math.sin(rad);
        },
        cosMapper,
        180
      ),
    [gx, gy, cosMapper]
  );

  const cosZero1 = normDeg(gradAngleDeg + 90);
  const cosZero2 = normDeg(gradAngleDeg + 270);
  const cosMinDeg = normDeg(gradAngleDeg + 180);

  const mapClip = `gd-map-${uid}`;
  const blurId = `gd-blur-${uid}`;
  const sliceClip = `gd-sl-${uid}`;
  const cosClip = `gd-cs-${uid}`;

  const updateMapPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTarget.current) return;
    const pt = pointerToSvgCoords(e, mapW, mapH);
    if (dragTarget.current === "point") {
      const nx = clamp(mapMapper.fromX(pt.x), -1.75, 1.75);
      const ny = clamp(mapMapper.fromY(pt.y), -1.75, 1.75);
      setPx(Math.round(nx * 20) / 20);
      setPy(Math.round(ny * 20) / 20);
    } else {
      const dx = pt.x - pScreenX;
      const dy = -(pt.y - pScreenY);
      if (Math.hypot(dx, dy) > 4) {
        setAngleDeg(Math.round(normDeg((Math.atan2(dy, dx) * 180) / Math.PI)));
      }
    }
  };

  const quickDirs: { id: string; label: ReactNode; deg: number }[] = [
    { id: "grad", label: <>对齐 <Tex tex="\nabla f" />（最陡上坡）</>, deg: Math.round(gradAngleDeg) },
    { id: "contour", label: "顺等高线（零坡度）", deg: Math.round(normDeg(gradAngleDeg + 90)) },
    { id: "neg", label: <>反向 <Tex tex="-\nabla f" />（最陡下坡）</>, deg: Math.round(normDeg(gradAngleDeg + 180)) },
    { id: "east", label: <>正东 <Tex tex="\theta = 0^\circ" />（<Tex tex="\frac{\partial f}{\partial x}" />）</>, deg: 0 },
    { id: "north", label: <>正北 <Tex tex="\theta = 90^\circ" />（<Tex tex="\frac{\partial f}{\partial y}" />）</>, deg: 90 },
  ];

  const absPhi = Math.abs(phiDeg);
  const insight =
    absPhi <= 6
      ? {
          badge: <><Tex tex="\varphi \approx 0^\circ" /> · 命中最大坡度</>,
          text: (
            <>
              行走箭头 <strong><Tex tex="\hat{u}" /></strong> 刚好与红色梯度 <strong><Tex tex="\nabla f" /></strong> 完全重合（<Tex tex="\cos\varphi \approx +1" />），
              投影长度吃满了整根梯度箭头的模长 <strong><Tex tex={`+${fmtTex(gNorm, 2)}`} /></strong>——没有任何方向能比这更陡！
            </>
          ),
        }
      : Math.abs(absPhi - 90) <= 6
        ? {
            badge: <><Tex tex="\varphi \approx 90^\circ" /> · 沿等高线平移</>,
            text: (
              <>
                行走箭头 <strong><Tex tex="\hat{u}" /></strong> 与梯度 <strong><Tex tex="\nabla f" /></strong> 垂直（<Tex tex="\cos 90^\circ = 0" />），
                梯度在行走方向上的投影塌缩成一个点，右侧剖面切线瞬间放平——你正贴着<strong>等高线</strong>横走，海拔纹丝不动。
              </>
            ),
          }
        : absPhi >= 174
          ? {
              badge: <><Tex tex="\varphi \approx 180^\circ" /> · 最陡下坡 <Tex tex="-\nabla f" /></>,
              text: (
                <>
                  行走箭头 <strong><Tex tex="\hat{u}" /></strong> 指向梯度的正反面（<Tex tex="\cos 180^\circ = -1" />），
                  方向导数跌至谷底 <strong><Tex tex={`-${fmtTex(gNorm, 2)}`} /></strong>——这正是<strong>梯度下降</strong>每一步选的方向！
                </>
              ),
            }
          : {
              badge: dirDeriv > 0 ? <>斜向上坡（<Tex tex="0 < \cos\varphi < 1" />）</> : <>斜向下坡（<Tex tex="-1 < \cos\varphi < 0" />）</>,
              text: (
                <>
                  当前方向与梯度夹角 <strong><Tex tex={`\\varphi = ${fmtTex(absPhi, 0)}^\\circ`} /></strong>，方向导数{" "}
                  <strong><Tex tex={`D_{\\hat{u}} f = \\|\\nabla f\\|\\cos\\varphi = ${fmtTex(gNorm, 2)} \\times (${fmtTex(cosPhi, 2)}) = ${signedTex(dirDeriv, 2)}`} /></strong>
                  ，在左图上正好等于红色箭头 <Tex tex="\nabla f" /> 投射到蓝色射线上的带符号“影子长度”。
                </>
              ),
            };

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>{heading}</span>
        <SegmentedTabs
          ariaLabel="选择等高线地形"
          items={PRESETS.map((p) => ({ id: p.id, label: p.label }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.subBar}>
        <div className={styles.pillGroup} role="group" aria-label="快捷对齐方向">
          <span className={styles.pillLabel}>快捷朝向：</span>
          {quickDirs.map((qd) => {
            const active = Math.abs(signedAngleDiffDeg(angleDeg, qd.deg)) <= 3;
            return (
              <button
                key={qd.id}
                type="button"
                className={`${styles.pillBtn} ${active ? styles.pillActive : ""}`}
                onClick={() => {
                  setPlaying(false);
                  setAngleDeg(qd.deg);
                }}
              >
                {qd.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.stageBody}>
        <div className={styles.splitGridBalanced}>
          {/* Left Panel: Isotropic 2D Contour Map + Compass + Orthogonal Projection */}
          <div className={styles.stageCard}>
            <div className={styles.stageLegendBar}>
              <span className={styles.legendItem} style={{ color: INK.clay, fontWeight: 600 }}>
                <span className={styles.legendSwatchLine} style={{ background: INK.clay }} />
                梯度 <Tex tex="\nabla f" />
              </span>
              <span className={styles.legendItem} style={{ color: INK.blue, fontWeight: 600 }}>
                <span className={styles.legendSwatchLine} style={{ background: INK.blue }} />
                方向 <Tex tex="\hat{u}" />
              </span>
              <span className={styles.legendItem} style={{ color: slopeColor, fontWeight: 600 }}>
                <span className={styles.legendSwatchLine} style={{ background: slopeColor, blockSize: "4px" }} />
                影子投影 <Tex tex="D_{\hat{u}} f" />
              </span>
              <span className={styles.legendItem} style={{ color: INK.amber }}>
                <span className={styles.legendSwatchDash} />
                等高切线
              </span>
            </div>

            <svg
              viewBox={`0 0 ${mapW} ${mapH}`}
              role="img"
              aria-label={`等高线俯视图，红箭头为梯度，蓝箭头为可旋转行走方向（当前角度 ${angleDeg} 度，方向导数 ${fmt(dirDeriv, 2)}）`}
              className={`${styles.svgInteractive2D} ${styles.svgDrag2DHint}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const pt = pointerToSvgCoords(e, mapW, mapH);
                const dPoint = Math.hypot(pt.x - pScreenX, pt.y - pScreenY);
                const dTip = Math.hypot(pt.x - uEndX, pt.y - uEndY);
                dragTarget.current = dPoint < 22 && dPoint < dTip ? "point" : "angle";
                setPlaying(false);
                e.currentTarget.setPointerCapture(e.pointerId);
                updateMapPointer(e);
              }}
              onPointerMove={updateMapPointer}
              onPointerUp={() => {
                dragTarget.current = null;
              }}
              onPointerCancel={() => {
                dragTarget.current = null;
              }}
              onLostPointerCapture={() => {
                dragTarget.current = null;
              }}
            >
              <title>方向导数等于梯度在行走方向上的正交投影</title>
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
                    strokeWidth={1.1}
                    strokeLinecap="round"
                    opacity={0.72}
                  />
                ))}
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

              <g clipPath={`url(#${mapClip})`}>
                {tanLine && (
                  <line
                    x1={tanLine.x1}
                    y1={tanLine.y1}
                    x2={tanLine.x2}
                    y2={tanLine.y2}
                    stroke={INK.amber}
                    strokeWidth={1.4}
                    strokeDasharray="5 4"
                    opacity={0.88}
                  />
                )}

                <line
                  x1={pScreenX - ux * 150}
                  y1={pScreenY + uy * 150}
                  x2={pScreenX + ux * 150}
                  y2={pScreenY - uy * 150}
                  stroke={INK.blue}
                  strokeWidth={1}
                  strokeDasharray="3 4"
                  opacity={0.45}
                />

                <circle
                  cx={pScreenX}
                  cy={pScreenY}
                  r={compassR}
                  fill="rgba(255,255,255,0.22)"
                  stroke={INK.blue}
                  strokeWidth={1.1}
                  strokeDasharray="3 3"
                  opacity={0.7}
                />

                {phiArcPath && (
                  <path d={phiArcPath} fill="none" stroke={INK.purple} strokeWidth={1.8} />
                )}

                {gNorm > 0.05 && (
                  <>
                    <line
                      x1={gradEndX}
                      y1={gradEndY}
                      x2={projX}
                      y2={projY}
                      stroke={INK.purple}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                    />
                    {raPoints && (
                      <path d={raPoints} fill="none" stroke={INK.purple} strokeWidth={1.3} />
                    )}
                    <line
                      x1={pScreenX}
                      y1={pScreenY}
                      x2={projX}
                      y2={projY}
                      stroke={slopeColor}
                      strokeWidth={5.2}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                    <circle cx={projX} cy={projY} r={3.5} fill={slopeColor} stroke="#ffffff" strokeWidth={1.2} />
                  </>
                )}

                {gNorm > 0.04 && (
                  <g>
                    <line
                      x1={pScreenX}
                      y1={pScreenY}
                      x2={gradHead ? gradHead.shaftX2 : gradEndX}
                      y2={gradHead ? gradHead.shaftY2 : gradEndY}
                      stroke="#ffffff"
                      strokeWidth={4.8}
                      strokeLinecap="round"
                      opacity={0.75}
                    />
                    <line
                      x1={pScreenX}
                      y1={pScreenY}
                      x2={gradHead ? gradHead.shaftX2 : gradEndX}
                      y2={gradHead ? gradHead.shaftY2 : gradEndY}
                      stroke={INK.clay}
                      strokeWidth={2.8}
                      strokeLinecap="round"
                    />
                    {gradHead && <polygon points={gradHead.points} fill={INK.clay} />}
                    <SvgMath
                      x={gradEndX + (gx >= 0 ? 8 : -8)}
                      y={gradEndY + (gy >= 0 ? -8 : 10)}
                      tex="\nabla f"
                      align={gx >= 0 ? "start" : "end"}
                      width={52}
                      height={24}
                      fontSize={13}
                      color={INK.clay}
                      halo
                      bold
                    />
                  </g>
                )}

                <line
                  x1={pScreenX}
                  y1={pScreenY}
                  x2={uHead ? uHead.shaftX2 : uEndX}
                  y2={uHead ? uHead.shaftY2 : uEndY}
                  stroke={INK.blue}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                {uHead && <polygon points={uHead.points} fill={INK.blue} />}
                <circle cx={uEndX} cy={uEndY} r={10} fill="rgba(54, 105, 150, 0.16)" className={styles.dragDot} />
                <SvgMath
                  x={uEndX + ux * 20}
                  y={uEndY - uy * 20}
                  tex="\hat{u}"
                  align="center"
                  width={36}
                  height={24}
                  fontSize={13}
                  color={INK.blue}
                  halo
                  bold
                />

                <circle
                  cx={pScreenX}
                  cy={pScreenY}
                  r={6}
                  fill={INK.ink}
                  stroke="#ffffff"
                  strokeWidth={2}
                  className={styles.dragDot}
                />
              </g>

              <text
                x={mapMapper.box.right}
                y={mapH - 8}
                textAnchor="end"
                fontSize="10.5"
                fill={INK.muted}
                className={styles.svgSans}
              >
                提示：拖蓝箭头旋转方向，拖黑点移动观察点
              </text>
            </svg>
          </div>

          {/* Right Panel: Top = 1D Directional Slice g(s); Bottom = Cosine Curve D_u f(θ) */}
          <div className={styles.lensPanel}>
            <div>
              <div className={styles.panelHeader}>
                <span>
                  沿 <Tex tex="\hat{u}" /> 剖开的山坡侧视图
                </span>
                <span style={{ color: slopeColor }}>
                  坡度 <Tex tex={`D_{\\hat{u}} f = ${signedTex(dirDeriv, 2)}`} />
                </span>
              </div>
              <svg
                viewBox={`0 0 ${rightW} ${sliceH}`}
                role="img"
                aria-label={`沿当前方向剖开的一维山坡剖面图，当前斜率 ${fmt(dirDeriv, 2)}`}
                className={styles.svgStatic}
              >
                <title>沿行走方向的山坡侧视图</title>
                <defs>
                  <clipPath id={sliceClip}>
                    <rect
                      x={sliceMapper.box.left}
                      y={sliceMapper.box.top}
                      width={sliceMapper.plotW}
                      height={sliceMapper.plotH}
                    />
                  </clipPath>
                </defs>
                <SvgAxes
                  mapper={sliceMapper}
                  xTicks={[-1, 0, 1]}
                  yTicks={preset.zTicks}
                  xLabelPrefix="步距"
                  xLabelTex="s"
                  yLabel="海拔"
                  clipId={sliceClip}
                />
                <g clipPath={`url(#${sliceClip})`}>
                  <path
                    d={sliceCurve}
                    fill="none"
                    stroke={INK.ink}
                    strokeWidth={2.3}
                    strokeLinecap="round"
                  />
                  <line
                    x1={sliceTan.x1}
                    y1={sliceTan.y1}
                    x2={sliceTan.x2}
                    y2={sliceTan.y2}
                    stroke={slopeColor}
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={sliceMapper.toX(0)}
                    cy={sliceMapper.toY(z0)}
                    r={5.5}
                    fill={slopeColor}
                    stroke="#ffffff"
                    strokeWidth={1.8}
                  />
                </g>
              </svg>
            </div>

            <div>
              <div className={styles.panelHeader} style={{ paddingTop: 4 }}>
                <span>
                  转一圈 <Tex tex="360^\circ" />：<Tex tex="D_{\hat{u}} f(\theta) = \|\nabla f\|\cos\varphi" />
                </span>
              </div>
              <svg
                viewBox={`0 0 ${rightW} ${cosH}`}
                role="img"
                aria-label={`360 度方向导数余弦曲线，最大值 ${fmt(gNorm, 2)}`}
                className={styles.svgStatic}
              >
                <title>360 度方向导数余弦曲线</title>
                <defs>
                  <clipPath id={cosClip}>
                    <rect
                      x={cosMapper.box.left}
                      y={cosMapper.box.top}
                      width={cosMapper.plotW}
                      height={cosMapper.plotH}
                    />
                  </clipPath>
                </defs>
                <SvgAxes
                  mapper={cosMapper}
                  xTicks={[0, 90, 180, 270, 360]}
                  yTicks={
                    gNorm < 0.2
                      ? [-1, 0, 1]
                      : [-Number(gNorm.toFixed(1)), 0, Number(gNorm.toFixed(1))]
                  }
                  xLabelTex="\theta"
                  yLabel=""
                  formatXTick={(v) => `${v}°`}
                  clipId={cosClip}
                />
                <g clipPath={`url(#${cosClip})`}>
                  {gNorm > 0.05 && (
                    <>
                      <line
                        x1={cosMapper.toX(gradAngleDeg)}
                        y1={cosMapper.box.top}
                        x2={cosMapper.toX(gradAngleDeg)}
                        y2={cosMapper.box.bottom}
                        stroke={INK.green}
                        strokeWidth={1.1}
                        strokeDasharray="3 3"
                      />
                      <line
                        x1={cosMapper.toX(cosMinDeg)}
                        y1={cosMapper.box.top}
                        x2={cosMapper.toX(cosMinDeg)}
                        y2={cosMapper.box.bottom}
                        stroke={INK.clay}
                        strokeWidth={1.1}
                        strokeDasharray="3 3"
                      />
                      <circle cx={cosMapper.toX(cosZero1)} cy={cosMapper.toY(0)} r={3.5} fill="#ffffff" stroke={INK.amber} strokeWidth={1.6} />
                      <circle cx={cosMapper.toX(cosZero2)} cy={cosMapper.toY(0)} r={3.5} fill="#ffffff" stroke={INK.amber} strokeWidth={1.6} />
                    </>
                  )}

                  <path
                    d={cosWavePath}
                    fill="none"
                    stroke={INK.blue}
                    strokeWidth={2.3}
                    strokeLinecap="round"
                  />

                  <line
                    x1={cosMapper.toX(angleDeg)}
                    y1={cosMapper.toY(0)}
                    x2={cosMapper.toX(angleDeg)}
                    y2={cosMapper.toY(dirDeriv)}
                    stroke={slopeColor}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={cosMapper.toX(angleDeg)}
                    cy={cosMapper.toY(dirDeriv)}
                    r={5.5}
                    fill={slopeColor}
                    stroke="#ffffff"
                    strokeWidth={1.8}
                  />

                  {gNorm > 0.08 && (
                    <>
                      <SvgMath
                        x={clamp(cosMapper.toX(gradAngleDeg), cosMapper.box.left + 48, cosMapper.box.right - 48)}
                        y={cosMapper.box.top + 11}
                        prefix="沿"
                        tex="+\nabla f"
                        suffix="最高"
                        align="center"
                        width={110}
                        height={22}
                        fontSize={10.5}
                        color={INK.green}
                        halo
                        bold
                      />
                      <SvgMath
                        x={clamp(cosMapper.toX(cosMinDeg), cosMapper.box.left + 52, cosMapper.box.right - 52)}
                        y={cosMapper.box.bottom - 11}
                        prefix="沿"
                        tex="-\nabla f"
                        suffix="最陡下坡"
                        align="center"
                        width={126}
                        height={22}
                        fontSize={10.5}
                        color={INK.clay}
                        halo
                        bold
                      />
                    </>
                  )}
                </g>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & live metrics */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={styles.sliderGrid}>
            <RangeSliderField
              label={<>行走方向角 <Tex tex="\theta" />（<Tex tex="0^\circ" />=正东，<Tex tex="90^\circ" />=正北）</>}
              valueText={<Tex tex={`${angleDeg}^\\circ`} />}
              ariaValueText={`行走方向角 ${angleDeg} 度`}
              min={0}
              max={360}
              step={1}
              value={angleDeg}
              tone="blue"
              onChange={(v) => {
                setPlaying(false);
                setAngleDeg(v);
              }}
            />
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? "⏸ 暂停旋转" : "▶ 旋转 360° 扫描坡度"}
            </button>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => {
                setPlaying(false);
                setPx(preset.defaultP[0]);
                setPy(preset.defaultP[1]);
                setAngleDeg(preset.defaultAngleDeg);
              }}
            >
              ↺ 重置
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              <Tex tex="\hat{u}" /> 与 <Tex tex="\nabla f" /> 夹角 <Tex tex="\varphi" />
            </span>
            <span className={styles.metricValue}>
              <Tex tex={`${fmtTex(Math.abs(phiDeg), 1)}^\\circ`} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>方向折扣 <Tex tex="\cos\varphi" /></span>
            <span className={styles.metricValue}>
              <Tex tex={signedTex(cosPhi, 2)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              方向导数 <Tex tex="D_{\hat{u}} f = \nabla f \cdot \hat{u}" />
            </span>
            <span
              className={`${styles.metricValue} ${
                Math.abs(dirDeriv) <= 0.08
                  ? styles.metricAmber
                  : dirDeriv > 0
                    ? styles.metricGreen
                    : styles.metricAccent
              }`}
            >
              <Tex tex={signedTex(dirDeriv, 2)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>最大可能坡度 <Tex tex="\|\nabla f\|" /></span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>
              <Tex tex={fmtTex(gNorm, 2)} />（方位 <Tex tex={`${fmtTex(gradAngleDeg, 0)}^\\circ`} />）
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
