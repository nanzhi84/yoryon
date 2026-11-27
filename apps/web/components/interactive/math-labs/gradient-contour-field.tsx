"use client";

import type { ReactNode } from "react";
import { useId, useMemo, useRef, useState } from "react";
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
  signedTex,
} from "./shared";
import {
  type Camera3D,
  arrowHeadGeometry,
  buildContourPaths,
  buildHeatmapTiles,
  buildSurfaceQuads,
  contourStrokeColor,
  elevationFillColor,
  project3D,
} from "./gradient-utils";

type FieldPresetId = "peak" | "valley" | "saddle" | "twin";

interface CriticalPoint {
  x: number;
  y: number;
  prefix: string;
  tex?: string;
  kind: "max" | "min" | "saddle";
}

interface FieldPreset {
  id: FieldPresetId;
  label: string;
  f: (x: number, y: number) => number;
  fx: (x: number, y: number) => number;
  fy: (x: number, y: number) => number;
  zMin: number;
  zMax: number;
  zFloor: number;
  levels: readonly number[];
  defaultP: [number, number];
  criticalPoints: readonly CriticalPoint[];
  landmarks: readonly { id: string; label: ReactNode; x: number; y: number }[];
}

const DOMAIN = 2.2;

const PRESETS: readonly FieldPreset[] = [
  {
    id: "peak",
    label: "山峰（极大值）",
    f: (x, y) => 2.6 * Math.exp(-0.38 * (x * x + 1.45 * y * y)),
    fx: (x, y) => -0.76 * x * 2.6 * Math.exp(-0.38 * (x * x + 1.45 * y * y)),
    fy: (x, y) => -1.102 * y * 2.6 * Math.exp(-0.38 * (x * x + 1.45 * y * y)),
    zMin: 0.05,
    zMax: 2.6,
    zFloor: -0.25,
    levels: [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.48],
    defaultP: [-1.15, -0.85],
    criticalPoints: [{ x: 0, y: 0, prefix: "山顶（极大）", kind: "max" }],
    landmarks: [
      { id: "steep", label: "陡坡（线密）", x: 0.1, y: -0.95 },
      { id: "gentle", label: "缓坡（线疏）", x: -1.75, y: 0.2 },
      { id: "top", label: <>山顶 <Tex tex="\nabla f = \mathbf{0}" /></>, x: 0, y: 0 },
    ],
  },
  {
    id: "valley",
    label: "椭圆山谷（极小值）",
    f: (x, y) => 0.24 * x * x + 0.72 * y * y,
    fx: (x) => 0.48 * x,
    fy: (_x, y) => 1.44 * y,
    zMin: 0,
    zMax: 4.0,
    zFloor: -0.25,
    levels: [0.18, 0.42, 0.72, 1.1, 1.55, 2.1, 2.75, 3.5],
    defaultP: [1.05, 0.75],
    criticalPoints: [{ x: 0, y: 0, prefix: "谷底（极小）", kind: "min" }],
    landmarks: [
      { id: "north", label: "北岸陡壁（线密）", x: 0.15, y: 1.45 },
      { id: "east", label: "东侧缓谷（线疏）", x: 1.45, y: 0.1 },
      { id: "bot", label: <>谷底 <Tex tex="\nabla f = \mathbf{0}" /></>, x: 0, y: 0 },
    ],
  },
  {
    id: "saddle",
    label: "马鞍面（鞍点）",
    f: (x, y) => 0.45 * (x * x - y * y),
    fx: (x) => 0.9 * x,
    fy: (_x, y) => -0.9 * y,
    zMin: -2.0,
    zMax: 2.0,
    zFloor: -2.25,
    levels: [-1.6, -1.2, -0.8, -0.45, -0.18, 0, 0.18, 0.45, 0.8, 1.2, 1.6],
    defaultP: [0.95, 0.65],
    criticalPoints: [{ x: 0, y: 0, prefix: "鞍点", tex: "\\nabla f = \\mathbf{0}", kind: "saddle" }],
    landmarks: [
      { id: "center", label: <>鞍点中心 <Tex tex="(0, 0)" /></>, x: 0, y: 0 },
      { id: "east", label: "东侧上坡翼", x: 1.35, y: 0.2 },
      { id: "north", label: "北侧下坡槽", x: 0.15, y: 1.35 },
    ],
  },
  {
    id: "twin",
    label: "一峰一谷（地形图）",
    f: (x, y) =>
      2.2 * Math.exp(-0.58 * ((x - 0.95) ** 2 + (y - 0.55) ** 2)) -
      1.9 * Math.exp(-0.58 * ((x + 0.95) ** 2 + (y + 0.55) ** 2)),
    fx: (x, y) => {
      const g1 = 2.2 * Math.exp(-0.58 * ((x - 0.95) ** 2 + (y - 0.55) ** 2));
      const g2 = -1.9 * Math.exp(-0.58 * ((x + 0.95) ** 2 + (y + 0.55) ** 2));
      return g1 * (-1.16 * (x - 0.95)) + g2 * (-1.16 * (x + 0.95));
    },
    fy: (x, y) => {
      const g1 = 2.2 * Math.exp(-0.58 * ((x - 0.95) ** 2 + (y - 0.55) ** 2));
      const g2 = -1.9 * Math.exp(-0.58 * ((x + 0.95) ** 2 + (y + 0.55) ** 2));
      return g1 * (-1.16 * (y - 0.55)) + g2 * (-1.16 * (y + 0.55));
    },
    zMin: -2.0,
    zMax: 2.3,
    zFloor: -2.2,
    levels: [-1.65, -1.3, -0.95, -0.6, -0.28, 0, 0.3, 0.65, 1.0, 1.35, 1.7, 2.02],
    defaultP: [0.05, 0.05],
    criticalPoints: [
      { x: 0.95, y: 0.55, prefix: "山峰", kind: "max" },
      { x: -0.95, y: -0.55, prefix: "洼地", kind: "min" },
    ],
    landmarks: [
      { id: "mid", label: "峰谷正中（最陡）", x: 0.05, y: 0.05 },
      { id: "peak", label: "东北山顶", x: 0.95, y: 0.55 },
      { id: "pit", label: "西南洼底", x: -0.95, y: -0.55 },
      { id: "flat", label: "边缘平缓区", x: -1.55, y: 1.45 },
    ],
  },
];

export function GradientContourFieldLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<FieldPresetId>("peak");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [px, setPx] = useState(preset.defaultP[0]);
  const [py, setPy] = useState(preset.defaultP[1]);
  const [showField, setShowField] = useState(true);
  const dragging = useRef(false);

  const selectPreset = (nextId: FieldPresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPresetId(nextId);
    setPx(next.defaultP[0]);
    setPy(next.defaultP[1]);
  };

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

  const fieldArrows = useMemo(() => {
    const arrows: {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      head: string;
      opacity: number;
    }[] = [];
    const n = 9;
    const span = 3.6;
    for (let j = 0; j < n; j++) {
      const y = -1.8 + (span * j) / (n - 1);
      for (let i = 0; i < n; i++) {
        const x = -1.8 + (span * i) / (n - 1);
        const fxv = preset.fx(x, y);
        const fyv = preset.fy(x, y);
        const mag = Math.hypot(fxv, fyv);
        if (mag < 0.06) continue;
        const lenPx = 22 * (mag / (mag + 0.9));
        const cx = mapMapper.toX(x);
        const cy = mapMapper.toY(y);
        const dx = (fxv / mag) * lenPx;
        const dy = -(fyv / mag) * lenPx;
        const x1 = cx - dx * 0.42;
        const y1 = cy - dy * 0.42;
        const x2 = cx + dx * 0.58;
        const y2 = cy + dy * 0.58;
        const head = arrowHeadGeometry(x1, y1, x2, y2, 6, 4.5);
        if (!head) continue;
        arrows.push({
          x1,
          y1,
          x2: head.shaftX2,
          y2: head.shaftY2,
          head: head.points,
          opacity: clamp(0.28 + 0.52 * (mag / (mag + 1.0)), 0.28, 0.78),
        });
      }
    }
    return arrows;
  }, [preset, mapMapper]);

  const z0 = preset.f(px, py);
  const gx = preset.fx(px, py);
  const gy = preset.fy(px, py);
  const gNorm = Math.hypot(gx, gy);

  const activeContour = useMemo(
    () => buildContourPaths(preset.f, mapMapper, [z0], 42, preset.zMin, preset.zMax)[0],
    [preset, mapMapper, z0]
  );

  const pScreenX = mapMapper.toX(px);
  const pScreenY = mapMapper.toY(py);
  const vecLenPx = gNorm > 0.04 ? clamp(gNorm * 46, 20, 96) : 0;
  const gEndX = gNorm > 0.04 ? pScreenX + (gx / gNorm) * vecLenPx : pScreenX;
  const gEndY = gNorm > 0.04 ? pScreenY - (gy / gNorm) * vecLenPx : pScreenY;
  const gHead = arrowHeadGeometry(pScreenX, pScreenY, gEndX, gEndY, 10, 7.5);

  const tanHalf = 54;
  const tx = gNorm > 0.04 ? -gy / gNorm : 1;
  const ty = gNorm > 0.04 ? gx / gNorm : 0;
  const tanX1 = pScreenX - tx * tanHalf;
  const tanY1 = pScreenY + ty * tanHalf;
  const tanX2 = pScreenX + tx * tanHalf;
  const tanY2 = pScreenY - ty * tanHalf;

  const rightAnglePath = useMemo(() => {
    if (gNorm < 0.08) return "";
    const s = 10;
    const gxU = gx / gNorm;
    const gyU = -gy / gNorm;
    const txU = tx;
    const tyU = -ty;
    const aX = pScreenX + gxU * s;
    const aY = pScreenY + gyU * s;
    const bX = aX + txU * s;
    const bY = aY + tyU * s;
    const cX = pScreenX + txU * s;
    const cY = pScreenY + tyU * s;
    return `M${aX.toFixed(1)},${aY.toFixed(1)} L${bX.toFixed(1)},${bY.toFixed(1)} L${cX.toFixed(1)},${cY.toFixed(1)}`;
  }, [gNorm, gx, gy, tx, ty, pScreenX, pScreenY]);

  // Right panel: Synchronized 3D Isometric Terrain Preview
  const view3W = 412;
  const view3H = 368;
  const cam3D: Camera3D = useMemo(
    () => ({
      cx: view3W * 0.5,
      cy: view3H * 0.51,
      scaleX: 58,
      scaleZ: presetId === "valley" ? 38 : 48,
      yawRad: (-36 * Math.PI) / 180,
      pitchRad: (27 * Math.PI) / 180,
      zCenter: (preset.zMin + preset.zMax) * 0.5 - 0.1,
    }),
    [preset.zMin, preset.zMax, presetId]
  );

  const quads3D = useMemo(
    () =>
      buildSurfaceQuads(
        preset.f,
        cam3D,
        {
          xMin: -2.0,
          xMax: 2.0,
          yMin: -2.0,
          yMax: 2.0,
          zMin: preset.zMin,
          zMax: preset.zMax,
        },
        17
      ),
    [preset, cam3D]
  );

  const floorPoly3D = useMemo(() => {
    const c1 = project3D(cam3D, -2.0, -2.0, preset.zFloor);
    const c2 = project3D(cam3D, 2.0, -2.0, preset.zFloor);
    const c3 = project3D(cam3D, 2.0, 2.0, preset.zFloor);
    const c4 = project3D(cam3D, -2.0, 2.0, preset.zFloor);
    return `${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${c3.x.toFixed(1)},${c3.y.toFixed(1)} ${c4.x.toFixed(1)},${c4.y.toFixed(1)}`;
  }, [cam3D, preset.zFloor]);

  const p3Surf = project3D(cam3D, clamp(px, -2, 2), clamp(py, -2, 2), z0);
  const p3Floor = project3D(cam3D, clamp(px, -2, 2), clamp(py, -2, 2), preset.zFloor);
  const g3Scale = gNorm > 1.4 ? 1.0 / gNorm : 0.65;
  const p3GradEnd = project3D(
    cam3D,
    clamp(px, -2, 2) + gx * g3Scale,
    clamp(py, -2, 2) + gy * g3Scale,
    preset.zFloor
  );
  const g3Head = arrowHeadGeometry(p3Floor.x, p3Floor.y, p3GradEnd.x, p3GradEnd.y, 8.5, 6.2);

  const mapClip = `gcf-map-${uid}`;
  const blurId = `gcf-blur-${uid}`;

  const updateMapDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    const pt = pointerToSvgCoords(e, mapW, mapH);
    const nx = clamp(mapMapper.fromX(pt.x), -1.95, 1.95);
    const ny = clamp(mapMapper.fromY(pt.y), -1.95, 1.95);
    setPx(Math.round(nx * 20) / 20);
    setPy(Math.round(ny * 20) / 20);
  };

  const steepnessLabel =
    gNorm < 0.1
      ? "临界平点"
      : gNorm < 0.75
        ? "缓坡（等高线较疏）"
        : gNorm < 1.6
          ? "中坡"
          : "陡坡（等高线密集）";

  const insight =
    gNorm < 0.1
      ? {
          badge: <>临界点 · <Tex tex="\nabla f \approx \mathbf{0}" /></>,
          text: (
            <>
              红点已落在梯度归零的临界点附近：
              {presetId === "peak"
                ? "周围一圈梯度箭头齐刷刷朝这里汇集——这是山峰（局部极大值）。"
                : presetId === "valley"
                  ? "周围梯度箭头全从这里向外发散——这是谷底（局部极小值）。"
                  : presetId === "saddle"
                    ? <>左右（<Tex tex="x" /> 轴）箭头向外拉升，上下（<Tex tex="y" /> 轴）箭头向内汇入——这是典型的马鞍点！</>
                    : "海拔到达局部最高或最低处，脚下坡度暂时归零。"}
            </>
          ),
        }
      : {
          badge: <>垂直等高线 · <Tex tex="90^\circ" /></>,
          text: (
            <>
              蓝色高亮线就是穿过你脚下的<strong>等高线 <Tex tex={`f(x, y) = ${fmtTex(z0, 2)}`} /></strong>，
              红色梯度箭头 <strong><Tex tex="\nabla f" /></strong> 永远与它成严格 <strong><Tex tex="90^\circ" /> 垂直</strong>。
              当前 <strong><Tex tex={`\\|\\nabla f\\| = ${fmtTex(gNorm, 2)}`} /></strong>（{steepnessLabel}）——对比等高线密处和疏处，你会看到箭头越长、相邻等高线挤得越紧。
            </>
          ),
        };

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>{heading}</span>
        <SegmentedTabs
          ariaLabel="选择等高线地形类型"
          items={PRESETS.map((p) => ({ id: p.id, label: p.label }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.subBar}>
        <div className={styles.pillGroup} role="group" aria-label="快捷探索位置">
          <span className={styles.pillLabel}>跳到位置：</span>
          {preset.landmarks.map((lm) => {
            const active = Math.abs(px - lm.x) < 0.08 && Math.abs(py - lm.y) < 0.08;
            return (
              <button
                key={lm.id}
                type="button"
                className={`${styles.pillBtn} ${active ? styles.pillActive : ""}`}
                onClick={() => {
                  setPx(lm.x);
                  setPy(lm.y);
                }}
              >
                {lm.label}
              </button>
            );
          })}
        </div>

        <div className={styles.pillGroup} role="group" aria-label="图层开关">
          <button
            type="button"
            aria-pressed={showField}
            className={`${styles.pillBtn} ${showField ? styles.pillActive : ""}`}
            onClick={() => setShowField((v) => !v)}
          >
            {showField ? "✓ 显示梯度场" : "显示梯度场"}
          </button>
        </div>
      </div>

      <div className={styles.stageBody}>
        <div className={styles.splitGridBalanced}>
          {/* Left Panel: 2D Contour Map + Vector Field + 90° Orthogonality Pin */}
          <div className={styles.stageCard}>
            <svg
              viewBox={`0 0 ${mapW} ${mapH}`}
              role="img"
              aria-label={`${preset.label}二维等高线与梯度场，当前探针位于 (${fmt(px)}, ${fmt(py)})，梯度模长 ${fmt(gNorm)}`}
              className={`${styles.svgInteractive2D} ${styles.svgDrag2DHint}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                dragging.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateMapDrag(e);
              }}
              onPointerMove={updateMapDrag}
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
              <title>{`${preset.label} 等高线与梯度场`}</title>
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

                {activeContour && activeContour.d && (
                  <path
                    d={activeContour.d}
                    fill="none"
                    stroke={INK.blue}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    opacity={0.92}
                  />
                )}

                {showField && (
                  <g>
                    {fieldArrows.map((a, idx) => (
                      <g key={idx} opacity={a.opacity}>
                        <line
                          x1={a.x1}
                          y1={a.y1}
                          x2={a.x2}
                          y2={a.y2}
                          stroke={INK.ink}
                          strokeWidth={1.2}
                          strokeLinecap="round"
                        />
                        <polygon points={a.head} fill={INK.ink} />
                      </g>
                    ))}
                  </g>
                )}

                {preset.criticalPoints.map((cp) => {
                  const cx = mapMapper.toX(cp.x);
                  const cy = mapMapper.toY(cp.y);
                  const color =
                    cp.kind === "max" ? INK.clay : cp.kind === "min" ? INK.blue : INK.purple;
                  return (
                    <g key={cp.prefix}>
                      <circle cx={cx} cy={cy} r={6} fill="#ffffff" stroke={color} strokeWidth={2} />
                      <SvgMath
                        x={cx}
                        y={cy - 17}
                        prefix={cp.prefix}
                        tex={cp.tex}
                        align="center"
                        width={126}
                        height={24}
                        fontSize={10.8}
                        color={color}
                        halo
                        bold
                      />
                    </g>
                  );
                })}

                {gNorm >= 0.04 && (
                  <g>
                    <line
                      x1={tanX1}
                      y1={tanY1}
                      x2={tanX2}
                      y2={tanY2}
                      stroke={INK.blue}
                      strokeWidth={1.7}
                      strokeDasharray="5 3"
                    />
                    {rightAnglePath && (
                      <path d={rightAnglePath} fill="none" stroke={INK.ink} strokeWidth={1.5} />
                    )}
                    <line
                      x1={pScreenX}
                      y1={pScreenY}
                      x2={gHead ? gHead.shaftX2 : gEndX}
                      y2={gHead ? gHead.shaftY2 : gEndY}
                      stroke="#ffffff"
                      strokeWidth={5}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                    <line
                      x1={pScreenX}
                      y1={pScreenY}
                      x2={gHead ? gHead.shaftX2 : gEndX}
                      y2={gHead ? gHead.shaftY2 : gEndY}
                      stroke={INK.clay}
                      strokeWidth={2.8}
                      strokeLinecap="round"
                    />
                    {gHead && <polygon points={gHead.points} fill={INK.clay} />}
                    <SvgMath
                      x={gEndX + (gx >= 0 ? 8 : -8)}
                      y={gEndY + (gy >= 0 ? -8 : 10)}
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

                <circle cx={pScreenX} cy={pScreenY} r={10} fill={INK.claySoft} opacity={0.75} />
                <circle
                  cx={pScreenX}
                  cy={pScreenY}
                  r={5.5}
                  fill={INK.clay}
                  stroke="#ffffff"
                  strokeWidth={2}
                  className={styles.dragDot}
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
                提示：在等高线图上任意点击或拖动红点探索
              </text>
            </svg>
          </div>

          {/* Right Panel: Synchronized 3D Isometric Terrain Preview */}
          <div className={styles.lensPanel}>
            <div className={styles.panelHeader}>
              <span>同步三维地形对照</span>
              <span className={styles.panelHeaderMeta}>
                <Tex tex={`z = ${fmtTex(z0, 2)}`} />
              </span>
            </div>

            <svg
              viewBox={`0 0 ${view3W} ${view3H}`}
              role="img"
              aria-label={`${preset.label}的同步三维山坡视图，当前高度 ${fmt(z0)}`}
              className={styles.svgStatic}
            >
              <title>同步三维地形视图</title>

              <polygon points={floorPoly3D} fill="#f4f1e8" stroke="#dcd6c8" strokeWidth={1} />

              <g opacity={0.88}>
                {quads3D.map((q, idx) => (
                  <polygon
                    key={idx}
                    points={q.points}
                    fill={q.fill}
                    stroke={q.stroke}
                    strokeWidth={0.55}
                    strokeLinejoin="round"
                  />
                ))}
              </g>

              <line
                x1={p3Surf.x}
                y1={p3Surf.y}
                x2={p3Floor.x}
                y2={p3Floor.y}
                stroke={INK.ink}
                strokeWidth={1.2}
                strokeDasharray="3 3"
                opacity={0.75}
              />

              {gNorm >= 0.06 && (
                <g>
                  <line
                    x1={p3Floor.x}
                    y1={p3Floor.y}
                    x2={g3Head ? g3Head.shaftX2 : p3GradEnd.x}
                    y2={g3Head ? g3Head.shaftY2 : p3GradEnd.y}
                    stroke="#ffffff"
                    strokeWidth={4.4}
                    strokeLinecap="round"
                    opacity={0.8}
                  />
                  <line
                    x1={p3Floor.x}
                    y1={p3Floor.y}
                    x2={g3Head ? g3Head.shaftX2 : p3GradEnd.x}
                    y2={g3Head ? g3Head.shaftY2 : p3GradEnd.y}
                    stroke={INK.clay}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                  />
                  {g3Head && <polygon points={g3Head.points} fill={INK.clay} />}
                </g>
              )}

              <circle cx={p3Floor.x} cy={p3Floor.y} r={3.5} fill={INK.ink} stroke="#ffffff" strokeWidth={1.3} />
              <circle cx={p3Surf.x} cy={p3Surf.y} r={9} fill={INK.claySoft} opacity={0.85} />
              <circle cx={p3Surf.x} cy={p3Surf.y} r={5.2} fill={INK.clay} stroke="#ffffff" strokeWidth={1.8} />

              <g transform={`translate(24, ${view3H - 32})`}>
                <text x={0} y={11} fontSize="10.5" fill={INK.blue} fontWeight="600" className={styles.svgSans}>
                  低海拔
                </text>
                {Array.from({ length: 16 }, (_, idx) => (
                  <rect
                    key={idx}
                    x={44 + idx * 17}
                    y={2}
                    width={17.5}
                    height={11}
                    rx={idx === 0 || idx === 15 ? 2 : 0}
                    fill={elevationFillColor(idx / 15)}
                  />
                ))}
                <text x={324} y={11} fontSize="10.5" fill={INK.clay} fontWeight="600" className={styles.svgSans}>
                  高海拔
                </text>
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* Controls & live metrics */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={`${styles.sliderGrid} ${styles.sliderGridTwo}`}>
            <RangeSliderField
              label={<>探针横坐标 <Tex tex="x" /></>}
              valueText={fmt(px, 2)}
              ariaValueText={`探针横坐标 x 等于 ${fmt(px, 2)}`}
              min={-1.95}
              max={1.95}
              step={0.05}
              value={px}
              tone="blue"
              onChange={setPx}
            />
            <RangeSliderField
              label={<>探针纵坐标 <Tex tex="y" /></>}
              valueText={fmt(py, 2)}
              ariaValueText={`探针纵坐标 y 等于 ${fmt(py, 2)}`}
              min={-1.95}
              max={1.95}
              step={0.05}
              value={py}
              tone="green"
              onChange={setPy}
            />
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => {
                setPx(preset.defaultP[0]);
                setPy(preset.defaultP[1]);
                setShowField(true);
              }}
            >
              ↺ 重置探针
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>当前位置 <Tex tex="(x, y)" /></span>
            <span className={styles.metricValue}>
              <Tex tex={`(${fmtTex(px, 2)},\\, ${fmtTex(py, 2)})`} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>当前海拔 <Tex tex="f(x, y)" /></span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>
              <Tex tex={fmtTex(z0, 2)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>梯度向量 <Tex tex="\nabla f = (f_x, f_y)" /></span>
            <span className={`${styles.metricValue} ${styles.metricAccent}`}>
              <Tex tex={`(${signedTex(gx, 2)},\\, ${signedTex(gy, 2)})`} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>坡度模长 <Tex tex="\|\nabla f\|" /></span>
            <span className={styles.metricValue}>
              <Tex tex={fmtTex(gNorm, 2)} /> · {steepnessLabel.split("（")[0]}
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
