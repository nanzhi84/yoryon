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
  sampleCurvePath,
  signedTex,
} from "./shared";
import {
  type Camera3D,
  arrowHeadGeometry,
  buildSurfaceQuads,
  project3D,
} from "./gradient-utils";

type SurfacePresetId = "hill" | "bowl" | "saddle";

interface SurfacePreset {
  id: SurfacePresetId;
  label: string;
  formulaPlain: string;
  formulaTex: string;
  f: (x: number, y: number) => number;
  fx: (x: number, y: number) => number;
  fy: (x: number, y: number) => number;
  zMin: number;
  zMax: number;
  zFloor: number;
  zTicks: readonly number[];
  defaultX: number;
  defaultY: number;
  landmarks: readonly { id: string; label: ReactNode; x: number; y: number }[];
}

const DOMAIN = 2.0;

const PRESETS: readonly SurfacePreset[] = [
  {
    id: "hill",
    label: "圆丘（单峰）",
    formulaPlain: "f(x, y) = 2.6 * exp(-0.35(x^2 + y^2))",
    formulaTex: "f(x, y) = 2.6\\,e^{-0.35(x^2 + y^2)}",
    f: (x, y) => 2.6 * Math.exp(-0.35 * (x * x + y * y)),
    fx: (x, y) => -0.7 * x * 2.6 * Math.exp(-0.35 * (x * x + y * y)),
    fy: (x, y) => -0.7 * y * 2.6 * Math.exp(-0.35 * (x * x + y * y)),
    zMin: 0,
    zMax: 2.8,
    zFloor: -0.25,
    zTicks: [0, 1, 2],
    defaultX: -0.85,
    defaultY: -0.55,
    landmarks: [
      { id: "sw", label: "西南斜坡", x: -0.85, y: -0.55 },
      { id: "x", label: <>只沿 <Tex tex="x" /> 轴</>, x: -1.1, y: 0 },
      { id: "top", label: <>山顶 <Tex tex="\nabla f = \mathbf{0}" /></>, x: 0, y: 0 },
      { id: "ne", label: "东北下坡", x: 0.9, y: 0.8 },
    ],
  },
  {
    id: "bowl",
    label: "抛物碗（极小）",
    formulaPlain: "f(x, y) = 0.35x^2 + 0.55y^2",
    formulaTex: "f(x, y) = 0.35x^2 + 0.55y^2",
    f: (x, y) => 0.35 * x * x + 0.55 * y * y,
    fx: (x) => 0.7 * x,
    fy: (_x, y) => 1.1 * y,
    zMin: 0,
    zMax: 3.6,
    zFloor: -0.25,
    zTicks: [0, 1, 2, 3],
    defaultX: 1.0,
    defaultY: 0.7,
    landmarks: [
      { id: "wall", label: <>碗壁 <Tex tex="(1, 0.7)" /></>, x: 1.0, y: 0.7 },
      { id: "bot", label: <>碗底 <Tex tex="\nabla f = \mathbf{0}" /></>, x: 0, y: 0 },
      { id: "south", label: "南侧陡壁", x: 0.2, y: -1.3 },
    ],
  },
  {
    id: "saddle",
    label: "马鞍面（鞍点）",
    formulaPlain: "f(x, y) = 0.45(x^2 - y^2)",
    formulaTex: "f(x, y) = 0.45(x^2 - y^2)",
    f: (x, y) => 0.45 * (x * x - y * y),
    fx: (x) => 0.9 * x,
    fy: (_x, y) => -0.9 * y,
    zMin: -1.9,
    zMax: 1.9,
    zFloor: -2.15,
    zTicks: [-1.5, 0, 1.5],
    defaultX: 0.85,
    defaultY: 0.75,
    landmarks: [
      { id: "center", label: <>鞍点 <Tex tex="(0, 0)" /></>, x: 0, y: 0 },
      { id: "en", label: "东升北降", x: 0.85, y: 0.75 },
      { id: "west", label: "西翼坡面", x: -1.1, y: -0.5 },
    ],
  },
];

export function GradientPartialPlaneLab({ heading }: { heading: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [presetId, setPresetId] = useState<SurfacePresetId>("hill");
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;

  const [x0, setX0] = useState(preset.defaultX);
  const [y0, setY0] = useState(preset.defaultY);
  const [yawDeg, setYawDeg] = useState(-34);
  const [showPlane, setShowPlane] = useState(true);

  const orbitDrag = useRef<{ active: boolean; startX: number; startYaw: number }>({
    active: false,
    startX: 0,
    startYaw: -34,
  });
  const sliceDrag = useRef<"x" | "y" | null>(null);

  const selectPreset = (nextId: SurfacePresetId) => {
    const next = PRESETS.find((p) => p.id === nextId) ?? PRESETS[0]!;
    setPresetId(nextId);
    setX0(next.defaultX);
    setY0(next.defaultY);
  };

  const z0 = preset.f(x0, y0);
  const gx = preset.fx(x0, y0);
  const gy = preset.fy(x0, y0);
  const gNorm = Math.hypot(gx, gy);

  // 3D Stage camera
  const viewW = 550;
  const viewH = 342;
  const cam: Camera3D = useMemo(
    () => ({
      cx: viewW * 0.5,
      cy: viewH * 0.51,
      scaleX: 74,
      scaleZ: presetId === "saddle" ? 46 : 54,
      yawRad: (yawDeg * Math.PI) / 180,
      pitchRad: (27 * Math.PI) / 180,
      zCenter: (preset.zMin + preset.zMax) * 0.5 - 0.12,
    }),
    [yawDeg, preset.zMin, preset.zMax, presetId]
  );

  const quads = useMemo(
    () =>
      buildSurfaceQuads(
        preset.f,
        cam,
        {
          xMin: -DOMAIN,
          xMax: DOMAIN,
          yMin: -DOMAIN,
          yMax: DOMAIN,
          zMin: preset.zMin,
          zMax: preset.zMax,
        },
        18
      ),
    [preset, cam]
  );

  const floorGridLines = useMemo(() => {
    const lines: { x1: number; y1: number; x2: number; y2: number; isAxis: boolean }[] = [];
    for (const v of [-2, -1, 0, 1, 2]) {
      const a1 = project3D(cam, -DOMAIN, v, preset.zFloor);
      const a2 = project3D(cam, DOMAIN, v, preset.zFloor);
      lines.push({ x1: a1.x, y1: a1.y, x2: a2.x, y2: a2.y, isAxis: v === 0 });

      const b1 = project3D(cam, v, -DOMAIN, preset.zFloor);
      const b2 = project3D(cam, v, DOMAIN, preset.zFloor);
      lines.push({ x1: b1.x, y1: b1.y, x2: b2.x, y2: b2.y, isAxis: v === 0 });
    }
    return lines;
  }, [cam, preset.zFloor]);

  const floorPoly = useMemo(() => {
    const c1 = project3D(cam, -DOMAIN, -DOMAIN, preset.zFloor);
    const c2 = project3D(cam, DOMAIN, -DOMAIN, preset.zFloor);
    const c3 = project3D(cam, DOMAIN, DOMAIN, preset.zFloor);
    const c4 = project3D(cam, -DOMAIN, DOMAIN, preset.zFloor);
    return `${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${c3.x.toFixed(1)},${c3.y.toFixed(1)} ${c4.x.toFixed(1)},${c4.y.toFixed(1)}`;
  }, [cam, preset.zFloor]);

  const xSlicePath3D = useMemo(() => {
    const pts: string[] = [];
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const x = -DOMAIN + (2 * DOMAIN * i) / steps;
      const p = project3D(cam, x, y0, preset.f(x, y0));
      pts.push(`${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [cam, preset, y0]);

  const ySlicePath3D = useMemo(() => {
    const pts: string[] = [];
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const y = -DOMAIN + (2 * DOMAIN * i) / steps;
      const p = project3D(cam, x0, y, preset.f(x0, y));
      pts.push(`${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [cam, preset, x0]);

  const planeHalf = 0.62;
  const planePatch = useMemo(() => {
    const corners: [number, number][] = [
      [-planeHalf, -planeHalf],
      [planeHalf, -planeHalf],
      [planeHalf, planeHalf],
      [-planeHalf, planeHalf],
    ];
    return corners
      .map(([dx, dy]) => {
        const z = z0 + gx * dx + gy * dy;
        const p = project3D(cam, x0 + dx, y0 + dy, z);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(" ");
  }, [cam, x0, y0, z0, gx, gy]);

  const pSurf = project3D(cam, x0, y0, z0);
  const pFloor = project3D(cam, x0, y0, preset.zFloor);

  const tanLen = 0.68;
  const pTanX1 = project3D(cam, x0 - tanLen * 0.55, y0, z0 - gx * tanLen * 0.55);
  const pTanX2 = project3D(cam, x0 + tanLen, y0, z0 + gx * tanLen);
  const pTanY1 = project3D(cam, x0, y0 - tanLen * 0.55, z0 - gy * tanLen * 0.55);
  const pTanY2 = project3D(cam, x0, y0 + tanLen, z0 + gy * tanLen);
  const tanXHead = arrowHeadGeometry(pTanX1.x, pTanX1.y, pTanX2.x, pTanX2.y, 8, 6);
  const tanYHead = arrowHeadGeometry(pTanY1.x, pTanY1.y, pTanY2.x, pTanY2.y, 8, 6);

  const gradScale = gNorm > 1.5 ? 1.5 / gNorm : 0.72;
  const gxDraw = gx * gradScale;
  const gyDraw = gy * gradScale;
  const pFloorGradEnd = project3D(cam, x0 + gxDraw, y0 + gyDraw, preset.zFloor);
  const pFloorGradXEnd = project3D(cam, x0 + gxDraw, y0, preset.zFloor);
  const floorGradHead = arrowHeadGeometry(pFloor.x, pFloor.y, pFloorGradEnd.x, pFloorGradEnd.y, 10, 7.5);

  const xAxisTip = project3D(cam, DOMAIN + 0.28, 0, preset.zFloor);
  const yAxisTip = project3D(cam, 0, DOMAIN + 0.28, preset.zFloor);
  const zAxisBase = project3D(cam, -DOMAIN, DOMAIN, preset.zFloor);
  const zAxisTip = project3D(cam, -DOMAIN, DOMAIN, preset.zMax - 0.15);

  // Right panel: two 1D slice charts with crisp HTML KaTeX headers
  const rightW = 344;
  const sliceH = 160;
  const xSliceMapper = useMemo(
    () =>
      createMapper({
        left: 42,
        right: rightW - 18,
        top: 10,
        bottom: sliceH - 26,
        xMin: -DOMAIN,
        xMax: DOMAIN,
        yMin: preset.zMin - 0.25,
        yMax: preset.zMax + 0.25,
      }),
    [preset]
  );

  const ySliceMapper = xSliceMapper;

  const xSliceCurve = useMemo(
    () => sampleCurvePath((x) => preset.f(x, y0), xSliceMapper, 140),
    [preset, y0, xSliceMapper]
  );
  const ySliceCurve = useMemo(
    () => sampleCurvePath((y) => preset.f(x0, y), ySliceMapper, 140),
    [preset, x0, ySliceMapper]
  );

  const sliceTangentSeg = (
    mapper: ReturnType<typeof createMapper>,
    coord: number,
    val: number,
    slope: number
  ) => {
    const px = mapper.toX(coord);
    const py = mapper.toY(val);
    const eps = 0.001;
    const sdx = mapper.toX(coord + eps) - px;
    const sdy = mapper.toY(val + slope * eps) - py;
    const len = Math.hypot(sdx, sdy) || 1;
    const half = 48;
    return {
      x1: px - (sdx / len) * half,
      y1: py - (sdy / len) * half,
      x2: px + (sdx / len) * half,
      y2: py + (sdy / len) * half,
    };
  };

  const xTanSeg = sliceTangentSeg(xSliceMapper, x0, z0, gx);
  const yTanSeg = sliceTangentSeg(ySliceMapper, y0, z0, gy);

  const xClipId = `gpp-xc-${uid}`;
  const yClipId = `gpp-yc-${uid}`;

  const updateSliceDrag = (axis: "x" | "y", e: React.PointerEvent<SVGSVGElement>) => {
    if (sliceDrag.current !== axis) return;
    const pt = pointerToSvgCoords(e, rightW, sliceH);
    const next = clamp(xSliceMapper.fromX(pt.x), -1.7, 1.7);
    const rounded = Math.round(next * 20) / 20;
    if (axis === "x") setX0(rounded);
    else setY0(rounded);
  };

  const insight =
    gNorm < 0.08
      ? {
          badge: <>临界平点 <Tex tex="\nabla f \approx \mathbf{0}" /></>,
          text: (
            <>
              在 <Tex tex={`(${fmtTex(x0, 2)},\, ${fmtTex(y0, 2)})`} /> 处，东向坡度与北向坡度同时归零，局部切平面完全放平。
              {presetId === "saddle"
                ? "注意看马鞍面：虽然这里两方向切线都水平，但它既不是山顶也不是谷底，而是典型的鞍点！"
                : presetId === "hill"
                  ? "你正稳稳站在山顶上，往任何方向迈步都会下坡。"
                  : "你正踩在抛物碗的最底部，往任何方向迈步都在爬坡。"}
            </>
          ),
        }
      : {
          badge: "偏导拼出局部木板",
          text: (
            <>
              固定 <Tex tex="y" /> 往东看，坡度是{" "}
              <strong><Tex tex={`\\frac{\\partial f}{\\partial x} = ${signedTex(gx, 2)}`} /></strong>；固定 <Tex tex="x" /> 往北看，坡度是{" "}
              <strong><Tex tex={`\\frac{\\partial f}{\\partial y} = ${signedTex(gy, 2)}`} /></strong>。把这两个数字装进底部地图上的红色箭头{" "}
              <strong><Tex tex={`\\nabla f = (${fmtTex(gx, 2)},\\, ${fmtTex(gy, 2)})`} /></strong>——注意它<strong>平贴在 <Tex tex="(x, y)" /> 地面上</strong>，像指南针一样指出最陡上坡方位。
            </>
          ),
        };

  return (
    <div className={styles.shell}>
      <div className={styles.head}>
        <span className={styles.heading}>{heading}</span>
        <SegmentedTabs
          ariaLabel="选择三维曲面示例"
          items={PRESETS.map((p) => ({ id: p.id, label: p.label }))}
          activeId={presetId}
          onSelect={selectPreset}
        />
      </div>

      <div className={styles.subBar}>
        <div className={styles.pillGroup} role="group" aria-label="快捷观察点">
          <span className={styles.pillLabel}>跳到位置：</span>
          {preset.landmarks.map((lm) => {
            const active = Math.abs(x0 - lm.x) < 0.06 && Math.abs(y0 - lm.y) < 0.06;
            return (
              <button
                key={lm.id}
                type="button"
                className={`${styles.pillBtn} ${active ? styles.pillActive : ""}`}
                onClick={() => {
                  setX0(lm.x);
                  setY0(lm.y);
                }}
              >
                {lm.label}
              </button>
            );
          })}
        </div>

        <div className={styles.pillGroup} role="group" aria-label="视图选项">
          <button
            type="button"
            aria-pressed={showPlane}
            className={`${styles.pillBtn} ${showPlane ? styles.pillActive : ""}`}
            onClick={() => setShowPlane((v) => !v)}
          >
            {showPlane ? "✓ 局部切平面" : "显示局部切平面"}
          </button>
        </div>
      </div>

      <div className={styles.stageBody}>
        <div className={styles.splitGrid}>
          {/* Left Panel: 3D Surface + Orthogonal Slices + Tangent Plane + Floor ∇f */}
          <div className={styles.stageCard}>
            <div className={styles.panelHeader}>
              <span className={styles.panelHeaderFormula}>
                <Tex tex={preset.formulaTex} />
              </span>
              <span className={styles.stageLegendBar} style={{ padding: 0 }}>
                <span className={styles.legendItem} style={{ color: INK.blue }}>
                  <span className={styles.legendSwatchLine} style={{ background: INK.blue }} />
                  东向 <Tex tex="\frac{\partial f}{\partial x}" />
                </span>
                <span className={styles.legendItem} style={{ color: INK.green }}>
                  <span className={styles.legendSwatchLine} style={{ background: INK.green }} />
                  北向 <Tex tex="\frac{\partial f}{\partial y}" />
                </span>
                <span className={styles.legendItem} style={{ color: INK.clay, fontWeight: 600 }}>
                  <span className={styles.legendSwatchLine} style={{ background: INK.clay }} />
                  地面 <Tex tex="\nabla f" />
                </span>
              </span>
            </div>

            <svg
              viewBox={`0 0 ${viewW} ${viewH}`}
              role="img"
              aria-label={`三维曲面 ${preset.formulaPlain}，当前点 (${fmt(x0)}, ${fmt(y0)})，梯度 (${fmt(gx)}, ${fmt(gy)})，左右拖动可旋转观察视角`}
              className={`${styles.svgInteractive2D} ${styles.svgOrbitHint}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                orbitDrag.current = { active: true, startX: e.clientX, startYaw: yawDeg };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!orbitDrag.current.active) return;
                const delta = (e.clientX - orbitDrag.current.startX) * 0.45;
                setYawDeg(Math.round(clamp(orbitDrag.current.startYaw + delta, -82, 22)));
              }}
              onPointerUp={() => {
                orbitDrag.current.active = false;
              }}
              onPointerCancel={() => {
                orbitDrag.current.active = false;
              }}
              onLostPointerCapture={() => {
                orbitDrag.current.active = false;
              }}
            >
              <title>{`${preset.formulaPlain} 三维曲面、偏导切片与局部切平面`}</title>

              {/* Base (x, y) map floor plane */}
              <polygon
                points={floorPoly}
                fill="#f4f1e8"
                stroke="#dcd6c8"
                strokeWidth={1.1}
              />
              {floorGridLines.map((ln, idx) => (
                <line
                  key={idx}
                  x1={ln.x1}
                  y1={ln.y1}
                  x2={ln.x2}
                  y2={ln.y2}
                  stroke={ln.isAxis ? "#bfb8a8" : "#e5e0d4"}
                  strokeWidth={ln.isAxis ? 1.25 : 0.85}
                />
              ))}

              {/* Vertical Z altitude pole at back corner */}
              <line
                x1={zAxisBase.x}
                y1={zAxisBase.y}
                x2={zAxisTip.x}
                y2={zAxisTip.y}
                stroke={INK.axis}
                strokeWidth={1.1}
                strokeDasharray="3 3"
              />
              <SvgMath
                x={zAxisTip.x + 6}
                y={Math.max(zAxisTip.y + 8, 22)}
                prefix="高度"
                tex="z"
                align="start"
                width={80}
                height={24}
                fontSize={11.5}
                color={INK.muted}
                halo
              />

              {/* 3D Shaded Surface Mesh */}
              <g opacity={0.86}>
                {quads.map((q, idx) => (
                  <polygon
                    key={idx}
                    points={q.points}
                    fill={q.fill}
                    stroke={q.stroke}
                    strokeWidth={0.6}
                    strokeLinejoin="round"
                  />
                ))}
              </g>

              {/* Base coordinate axis labels above surface with halo */}
              <SvgMath
                x={xAxisTip.x}
                y={xAxisTip.y + 4}
                tex="+x"
                suffix="（东）"
                align="center"
                width={86}
                height={24}
                fontSize={11.5}
                color={INK.blue}
                halo
                bold
              />
              <SvgMath
                x={yAxisTip.x + 4}
                y={yAxisTip.y + 4}
                tex="+y"
                suffix="（北）"
                align="start"
                width={86}
                height={24}
                fontSize={11.5}
                color={INK.green}
                halo
                bold
              />

              {/* Orthogonal slice curves painted onto 3D surface */}
              <path
                d={xSlicePath3D}
                fill="none"
                stroke={INK.blue}
                strokeWidth={2.4}
                strokeLinecap="round"
              />
              <path
                d={ySlicePath3D}
                fill="none"
                stroke={INK.green}
                strokeWidth={2.4}
                strokeLinecap="round"
              />

              {/* Translucent local tangent plane */}
              {showPlane && (
                <polygon
                  points={planePatch}
                  fill="rgba(181, 68, 46, 0.19)"
                  stroke={INK.clay}
                  strokeWidth={1.4}
                  strokeDasharray="4 2"
                />
              )}

              {/* 3D partial tangent vectors */}
              <line
                x1={pTanX1.x}
                y1={pTanX1.y}
                x2={tanXHead ? tanXHead.shaftX2 : pTanX2.x}
                y2={tanXHead ? tanXHead.shaftY2 : pTanX2.y}
                stroke={INK.blue}
                strokeWidth={2.3}
                strokeLinecap="round"
              />
              {tanXHead && <polygon points={tanXHead.points} fill={INK.blue} />}

              <line
                x1={pTanY1.x}
                y1={pTanY1.y}
                x2={tanYHead ? tanYHead.shaftX2 : pTanY2.x}
                y2={tanYHead ? tanYHead.shaftY2 : pTanY2.y}
                stroke={INK.green}
                strokeWidth={2.3}
                strokeLinecap="round"
              />
              {tanYHead && <polygon points={tanYHead.points} fill={INK.green} />}

              {/* Vertical drop line to floor */}
              <line
                x1={pSurf.x}
                y1={pSurf.y}
                x2={pFloor.x}
                y2={pFloor.y}
                stroke={INK.ink}
                strokeWidth={1.3}
                strokeDasharray="3 3"
                opacity={0.75}
              />

              {/* Floor 2D gradient vector ∇f */}
              {gNorm >= 0.05 && (
                <g>
                  <line
                    x1={pFloor.x}
                    y1={pFloor.y}
                    x2={pFloorGradXEnd.x}
                    y2={pFloorGradXEnd.y}
                    stroke={INK.blue}
                    strokeWidth={1.5}
                    strokeDasharray="3 2"
                  />
                  <line
                    x1={pFloorGradXEnd.x}
                    y1={pFloorGradXEnd.y}
                    x2={pFloorGradEnd.x}
                    y2={pFloorGradEnd.y}
                    stroke={INK.green}
                    strokeWidth={1.5}
                    strokeDasharray="3 2"
                  />
                  <line
                    x1={pFloor.x}
                    y1={pFloor.y}
                    x2={floorGradHead ? floorGradHead.shaftX2 : pFloorGradEnd.x}
                    y2={floorGradHead ? floorGradHead.shaftY2 : pFloorGradEnd.y}
                    stroke="rgba(255,255,255,0.85)"
                    strokeWidth={5.2}
                    strokeLinecap="round"
                  />
                  <line
                    x1={pFloor.x}
                    y1={pFloor.y}
                    x2={floorGradHead ? floorGradHead.shaftX2 : pFloorGradEnd.x}
                    y2={floorGradHead ? floorGradHead.shaftY2 : pFloorGradEnd.y}
                    stroke={INK.clay}
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                  {floorGradHead && <polygon points={floorGradHead.points} fill={INK.clay} />}
                  <SvgMath
                    x={pFloorGradEnd.x + (pFloorGradEnd.x >= pFloor.x ? 6 : -6)}
                    y={pFloorGradEnd.y}
                    tex="\nabla f"
                    suffix="（平面上）"
                    align={pFloorGradEnd.x >= pFloor.x ? "start" : "end"}
                    width={116}
                    height={24}
                    fontSize={11.5}
                    color={INK.clay}
                    halo
                    bold
                  />
                </g>
              )}

              <circle cx={pFloor.x} cy={pFloor.y} r={4} fill={INK.ink} stroke="#ffffff" strokeWidth={1.5} />
              <circle cx={pSurf.x} cy={pSurf.y} r={9} fill={INK.claySoft} opacity={0.85} />
              <circle cx={pSurf.x} cy={pSurf.y} r={5.2} fill={INK.clay} stroke="#ffffff" strokeWidth={1.8} />

              <text
                x={viewW - 14}
                y={viewH - 8}
                textAnchor="end"
                fontSize="10.5"
                fill={INK.muted}
                className={styles.svgSans}
              >
                提示：左右拖动 3D 图可旋转视角
              </text>
            </svg>
          </div>

          {/* Right Panel: Orthogonal 1D Partial-Derivative Slices with KaTeX headers */}
          <div className={styles.lensPanel}>
            <div>
              <div className={styles.panelHeader} style={{ color: INK.blue }}>
                <span>
                  ① 沿 <Tex tex="x" /> 切一刀（固定 <Tex tex={`y_0 = ${fmtTex(y0, 2)}`} />）
                </span>
                <span style={{ color: INK.blue }}>
                  <Tex tex={`\\frac{\\partial f}{\\partial x} = ${signedTex(gx, 2)}`} />
                </span>
              </div>
              <svg
                viewBox={`0 0 ${rightW} ${sliceH}`}
                role="img"
                aria-label={`固定 y=${fmt(y0)} 的东向切片，斜率 ${fmt(gx)}`}
                className={`${styles.svgInteractive} ${styles.svgDragHint}`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  sliceDrag.current = "x";
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateSliceDrag("x", e);
                }}
                onPointerMove={(e) => updateSliceDrag("x", e)}
                onPointerUp={() => {
                  sliceDrag.current = null;
                }}
                onPointerCancel={() => {
                  sliceDrag.current = null;
                }}
                onLostPointerCapture={() => {
                  sliceDrag.current = null;
                }}
              >
                <title>沿 x 方向的偏导切片</title>
                <defs>
                  <clipPath id={xClipId}>
                    <rect
                      x={xSliceMapper.box.left}
                      y={xSliceMapper.box.top}
                      width={xSliceMapper.plotW}
                      height={xSliceMapper.plotH}
                    />
                  </clipPath>
                </defs>
                <SvgAxes
                  mapper={xSliceMapper}
                  xTicks={[-2, -1, 0, 1, 2]}
                  yTicks={preset.zTicks}
                  xLabel="x"
                  yLabel="z"
                  clipId={xClipId}
                />
                <g clipPath={`url(#${xClipId})`}>
                  <path
                    d={xSliceCurve}
                    fill="none"
                    stroke={INK.ink}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                  />
                  <line
                    x1={xTanSeg.x1}
                    y1={xTanSeg.y1}
                    x2={xTanSeg.x2}
                    y2={xTanSeg.y2}
                    stroke={INK.blue}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={xSliceMapper.toX(x0)}
                    cy={xSliceMapper.toY(z0)}
                    r={5.5}
                    fill={INK.blue}
                    stroke="#ffffff"
                    strokeWidth={1.8}
                    className={styles.dragDot}
                  />
                </g>
              </svg>
            </div>

            <div>
              <div className={styles.panelHeader} style={{ color: INK.green, paddingTop: 4 }}>
                <span>
                  ② 沿 <Tex tex="y" /> 切一刀（固定 <Tex tex={`x_0 = ${fmtTex(x0, 2)}`} />）
                </span>
                <span style={{ color: INK.green }}>
                  <Tex tex={`\\frac{\\partial f}{\\partial y} = ${signedTex(gy, 2)}`} />
                </span>
              </div>
              <svg
                viewBox={`0 0 ${rightW} ${sliceH}`}
                role="img"
                aria-label={`固定 x=${fmt(x0)} 的北向切片，斜率 ${fmt(gy)}`}
                className={`${styles.svgInteractive} ${styles.svgDragHint}`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  sliceDrag.current = "y";
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateSliceDrag("y", e);
                }}
                onPointerMove={(e) => updateSliceDrag("y", e)}
                onPointerUp={() => {
                  sliceDrag.current = null;
                }}
                onPointerCancel={() => {
                  sliceDrag.current = null;
                }}
                onLostPointerCapture={() => {
                  sliceDrag.current = null;
                }}
              >
                <title>沿 y 方向的偏导切片</title>
                <defs>
                  <clipPath id={yClipId}>
                    <rect
                      x={ySliceMapper.box.left}
                      y={ySliceMapper.box.top}
                      width={ySliceMapper.plotW}
                      height={ySliceMapper.plotH}
                    />
                  </clipPath>
                </defs>
                <SvgAxes
                  mapper={ySliceMapper}
                  xTicks={[-2, -1, 0, 1, 2]}
                  yTicks={preset.zTicks}
                  xLabel="y"
                  yLabel="z"
                  clipId={yClipId}
                />
                <g clipPath={`url(#${yClipId})`}>
                  <path
                    d={ySliceCurve}
                    fill="none"
                    stroke={INK.ink}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                  />
                  <line
                    x1={yTanSeg.x1}
                    y1={yTanSeg.y1}
                    x2={yTanSeg.x2}
                    y2={yTanSeg.y2}
                    stroke={INK.green}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={ySliceMapper.toX(y0)}
                    cy={ySliceMapper.toY(z0)}
                    r={5.5}
                    fill={INK.green}
                    stroke="#ffffff"
                    strokeWidth={1.8}
                    className={styles.dragDot}
                  />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & live metrics */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsRow}>
          <div className={`${styles.sliderGrid} ${styles.sliderGridThree}`}>
            <RangeSliderField
              label={<>东向位置 <Tex tex="x_0" /></>}
              valueText={fmt(x0, 2)}
              ariaValueText={`东向坐标 x0 等于 ${fmt(x0, 2)}`}
              min={-1.7}
              max={1.7}
              step={0.05}
              value={x0}
              tone="blue"
              onChange={setX0}
            />
            <RangeSliderField
              label={<>北向位置 <Tex tex="y_0" /></>}
              valueText={fmt(y0, 2)}
              ariaValueText={`北向坐标 y0 等于 ${fmt(y0, 2)}`}
              min={-1.7}
              max={1.7}
              step={0.05}
              value={y0}
              tone="green"
              onChange={setY0}
            />
            <RangeSliderField
              label="3D 旋转视角"
              valueText={`${yawDeg}°`}
              ariaValueText={`三维视角旋转 ${yawDeg} 度`}
              min={-80}
              max={20}
              step={2}
              value={yawDeg}
              onChange={setYawDeg}
            />
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => {
                setX0(preset.defaultX);
                setY0(preset.defaultY);
                setYawDeg(-34);
                setShowPlane(true);
              }}
            >
              ↺ 重置
            </button>
          </div>
        </div>

        <div className={styles.metricsStrip}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>当前海拔 <Tex tex="f(x_0, y_0)" /></span>
            <span className={styles.metricValue}>{fmt(z0, 2)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>东向偏导 <Tex tex="\frac{\partial f}{\partial x}" /></span>
            <span className={`${styles.metricValue} ${styles.metricPrimary}`}>
              <Tex tex={signedTex(gx, 2)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>北向偏导 <Tex tex="\frac{\partial f}{\partial y}" /></span>
            <span className={`${styles.metricValue} ${styles.metricGreen}`}>
              <Tex tex={signedTex(gy, 2)} />
            </span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>
              平面梯度 <Tex tex="\nabla f" />（模长 <Tex tex="\|\nabla f\|" />）
            </span>
            <span className={`${styles.metricValue} ${styles.metricAccent}`}>
              <Tex tex={`(${fmtTex(gx, 2)},\\, ${fmtTex(gy, 2)}) \\cdot ${fmtTex(gNorm, 2)}`} />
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
