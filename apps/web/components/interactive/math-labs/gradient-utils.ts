"use client";

import type { PlotMapper } from "./shared";
import { clamp } from "./shared";

export interface Surface2D {
  f: (x: number, y: number) => number;
  fx: (x: number, y: number) => number;
  fy: (x: number, y: number) => number;
}

/**
 * Editorial warm-paper topographic color ramp:
 * t = 0 (valley / low): muted slate blue
 * t = 0.5 (mid elevation): warm cream ivory
 * t = 1 (peak / high): warm terracotta blush
 */
export function elevationFillColor(tRaw: number, alpha = 1): string {
  const t = clamp(tRaw, 0, 1);
  let r: number;
  let g: number;
  let b: number;

  if (t < 0.5) {
    const u = t / 0.5;
    // Slate-blue mist (#c3d9ea) -> warm ivory (#f6f3ea)
    r = Math.round(195 + (246 - 195) * u);
    g = Math.round(217 + (243 - 217) * u);
    b = Math.round(234 + (234 - 234) * u);
  } else {
    const u = (t - 0.5) / 0.5;
    // Warm ivory (#f6f3ea) -> warm terracotta tint (#e6b3a1)
    r = Math.round(246 + (230 - 246) * u);
    g = Math.round(243 + (179 - 243) * u);
    b = Math.round(234 + (161 - 234) * u);
  }

  return alpha >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

/** Crisp isoline stroke color smoothly grading from slate blue to warm clay. */
export function contourStrokeColor(tRaw: number): string {
  const t = clamp(tRaw, 0, 1);
  if (t < 0.5) {
    const u = t / 0.5;
    const r = Math.round(62 + (146 - 62) * u);
    const g = Math.round(112 + (138 - 112) * u);
    const b = Math.round(154 + (125 - 154) * u);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const u = (t - 0.5) / 0.5;
  const r = Math.round(146 + (186 - 146) * u);
  const g = Math.round(138 + (82 - 138) * u);
  const b = Math.round(125 + (60 - 125) * u);
  return `rgb(${r}, ${g}, ${b})`;
}

export interface ContourLevelPath {
  level: number;
  t: number;
  d: string;
}

/**
 * Marching-squares contour extractor returning one SVG path per iso-level.
 * Uses linear interpolation along cell edges for smooth, accurate isolines.
 */
export function buildContourPaths(
  fn: (x: number, y: number) => number,
  mapper: PlotMapper,
  levels: readonly number[],
  gridN = 46,
  zMin?: number,
  zMax?: number
): ContourLevelPath[] {
  const { box, toX, toY } = mapper;
  const cols = gridN;
  const rows = gridN;
  const dx = (box.xMax - box.xMin) / cols;
  const dy = (box.yMax - box.yMin) / rows;

  // Pre-sample scalar grid (rows + 1) x (cols + 1)
  const vals = new Float64Array((rows + 1) * (cols + 1));
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let j = 0; j <= rows; j++) {
    const y = box.yMin + j * dy;
    for (let i = 0; i <= cols; i++) {
      const x = box.xMin + i * dx;
      const v = fn(x, y);
      vals[j * (cols + 1) + i] = v;
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    }
  }

  const lo = zMin ?? minVal;
  const hi = zMax ?? maxVal;
  const span = Math.max(hi - lo, 1e-6);

  const interp = (a: number, b: number, va: number, vb: number, lvl: number) => {
    const denom = vb - va;
    if (Math.abs(denom) < 1e-9) return 0.5 * (a + b);
    return a + clamp((lvl - va) / denom, 0, 1) * (b - a);
  };

  return levels.map((lvl) => {
    const segs: string[] = [];

    for (let j = 0; j < rows; j++) {
      const y0 = box.yMin + j * dy;
      const y1 = y0 + dy;
      const rowOff0 = j * (cols + 1);
      const rowOff1 = (j + 1) * (cols + 1);

      for (let i = 0; i < cols; i++) {
        // Corners: bl(0)=bit0, br(1)=bit1, tr(2)=bit2, tl(3)=bit3
        const vBL = vals[rowOff0 + i]!;
        const vBR = vals[rowOff0 + i + 1]!;
        const vTR = vals[rowOff1 + i + 1]!;
        const vTL = vals[rowOff1 + i]!;

        const idx =
          (vBL >= lvl ? 1 : 0) |
          (vBR >= lvl ? 2 : 0) |
          (vTR >= lvl ? 4 : 0) |
          (vTL >= lvl ? 8 : 0);

        if (idx === 0 || idx === 15) continue;

        const x0 = box.xMin + i * dx;
        const x1 = x0 + dx;

        // Edge midpoints: 0=bottom(BL-BR), 1=right(BR-TR), 2=top(TL-TR), 3=left(BL-TL)
        const edgePt = (e: number): [number, number] => {
          switch (e) {
            case 0:
              return [toX(interp(x0, x1, vBL, vBR, lvl)), toY(y0)];
            case 1:
              return [toX(x1), toY(interp(y0, y1, vBR, vTR, lvl))];
            case 2:
              return [toX(interp(x0, x1, vTL, vTR, lvl)), toY(y1)];
            default:
              return [toX(x0), toY(interp(y0, y1, vBL, vTL, lvl))];
          }
        };

        const addSeg = (eA: number, eB: number) => {
          const [ax, ay] = edgePt(eA);
          const [bx, by] = edgePt(eB);
          segs.push(`M${ax.toFixed(1)},${ay.toFixed(1)}L${bx.toFixed(1)},${by.toFixed(1)}`);
        };

        switch (idx) {
          case 1:
          case 14:
            addSeg(3, 0);
            break;
          case 2:
          case 13:
            addSeg(0, 1);
            break;
          case 3:
          case 12:
            addSeg(3, 1);
            break;
          case 4:
          case 11:
            addSeg(1, 2);
            break;
          case 5: {
            // Ambiguous saddle case: resolve using cell center value
            const center = 0.25 * (vBL + vBR + vTR + vTL);
            if (center >= lvl) {
              addSeg(3, 2);
              addSeg(0, 1);
            } else {
              addSeg(3, 0);
              addSeg(1, 2);
            }
            break;
          }
          case 6:
          case 9:
            addSeg(0, 2);
            break;
          case 7:
          case 8:
            addSeg(3, 2);
            break;
          case 10: {
            const center = 0.25 * (vBL + vBR + vTR + vTL);
            if (center >= lvl) {
              addSeg(3, 0);
              addSeg(1, 2);
            } else {
              addSeg(3, 2);
              addSeg(0, 1);
            }
            break;
          }
        }
      }
    }

    return {
      level: lvl,
      t: clamp((lvl - lo) / span, 0, 1),
      d: segs.join(""),
    };
  });
}

export interface HeatTile {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

/**
 * Build a padded low-resolution grid of elevation tiles meant to be paired with
 * an SVG feGaussianBlur + clipPath to create a silky warm-paper elevation wash.
 */
export function buildHeatmapTiles(
  fn: (x: number, y: number) => number,
  mapper: PlotMapper,
  zMin: number,
  zMax: number,
  gridN = 18
): HeatTile[] {
  const { box, toX, toY } = mapper;
  const dx = (box.xMax - box.xMin) / gridN;
  const dy = (box.yMax - box.yMin) / gridN;
  const span = Math.max(zMax - zMin, 1e-6);
  const tiles: HeatTile[] = [];

  // Extend 1 tile beyond plot edges so Gaussian blur doesn't fade near borders
  for (let j = -1; j <= gridN; j++) {
    const y0 = box.yMin + j * dy;
    const yMid = y0 + 0.5 * dy;
    const pyTop = toY(y0 + dy);
    const pyBot = toY(y0);
    const tileH = Math.abs(pyBot - pyTop) + 0.8;

    for (let i = -1; i <= gridN; i++) {
      const x0 = box.xMin + i * dx;
      const xMid = x0 + 0.5 * dx;
      const pxLeft = toX(x0);
      const pxRight = toX(x0 + dx);
      const tileW = Math.abs(pxRight - pxLeft) + 0.8;
      const v = fn(xMid, yMid);
      const t = clamp((v - zMin) / span, 0, 1);
      tiles.push({
        x: pxLeft - 0.4,
        y: Math.min(pyTop, pyBot) - 0.4,
        w: tileW,
        h: tileH,
        fill: elevationFillColor(t, 0.72),
      });
    }
  }
  return tiles;
}

/** Compute crisp SVG polygon points for an arrowhead at (x2, y2) pointing from (x1, y1). */
export function arrowHeadGeometry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  headLen = 10,
  headWidth = 7.5
): { shaftX2: number; shaftY2: number; points: string } | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return null;
  const ux = dx / len;
  const uy = dy / len;
  const actualHead = Math.min(headLen, len * 0.65);
  const halfW = (headWidth * (actualHead / headLen)) / 2;
  const bx = x2 - ux * actualHead;
  const by = y2 - uy * actualHead;
  const px = -uy * halfW;
  const py = ux * halfW;
  return {
    shaftX2: bx + ux * 1.2,
    shaftY2: by + uy * 1.2,
    points: `${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)}`,
  };
}

export interface Camera3D {
  cx: number;
  cy: number;
  scaleX: number;
  scaleZ: number;
  yawRad: number;
  pitchRad: number;
  zCenter: number;
}

export interface Projected3D {
  x: number;
  y: number;
  depth: number;
}

/**
 * Right-handed orthographic 3D projection for clean, distortion-free math surfaces.
 * x = East, y = North, z = Altitude (up).
 */
export function project3D(cam: Camera3D, x: number, y: number, z: number): Projected3D {
  const cosY = Math.cos(cam.yawRad);
  const sinY = Math.sin(cam.yawRad);
  const cosP = Math.cos(cam.pitchRad);
  const sinP = Math.sin(cam.pitchRad);

  // Rotate around Z axis by yaw
  const xr = x * cosY - y * sinY;
  const yr = x * sinY + y * cosY;

  // Pitch tilt: viewer looks slightly down from the front (-yr) and above (+z).
  // +yr goes deeper into the scene (higher on screen), keeping (x, y, z) right-handed.
  const zRel = z - cam.zCenter;
  const sx = cam.cx + xr * cam.scaleX;
  const sy = cam.cy - yr * sinP * cam.scaleX - zRel * cosP * cam.scaleZ;
  // Larger depth = closer to camera (for painter's sorting back -> front)
  const depth = -yr * cosP + zRel * sinP;

  return { x: sx, y: sy, depth };
}

export interface SurfaceQuad {
  points: string;
  depth: number;
  fill: string;
  stroke: string;
}

/**
 * Build painter-sorted shaded quads for a 3D surface z = f(x, y) over [xMin, xMax] x [yMin, yMax].
 */
export function buildSurfaceQuads(
  fn: (x: number, y: number) => number,
  cam: Camera3D,
  domain: { xMin: number; xMax: number; yMin: number; yMax: number; zMin: number; zMax: number },
  gridN = 20
): SurfaceQuad[] {
  const dx = (domain.xMax - domain.xMin) / gridN;
  const dy = (domain.yMax - domain.yMin) / gridN;
  const zSpan = Math.max(domain.zMax - domain.zMin, 1e-6);

  // Pre-project grid vertices
  const pts: Projected3D[][] = [];
  const zGrid: number[][] = [];
  for (let j = 0; j <= gridN; j++) {
    const y = domain.yMin + j * dy;
    const rowP: Projected3D[] = [];
    const rowZ: number[] = [];
    for (let i = 0; i <= gridN; i++) {
      const x = domain.xMin + i * dx;
      const z = fn(x, y);
      rowZ.push(z);
      rowP.push(project3D(cam, x, y, z));
    }
    pts.push(rowP);
    zGrid.push(rowZ);
  }

  // Light direction (top-left-front warm studio light)
  const lx = -0.45;
  const ly = -0.35;
  const lz = 0.82;

  const quads: SurfaceQuad[] = [];
  for (let j = 0; j < gridN; j++) {
    for (let i = 0; i < gridN; i++) {
      const p00 = pts[j]![i]!;
      const p10 = pts[j]![i + 1]!;
      const p11 = pts[j + 1]![i + 1]!;
      const p01 = pts[j + 1]![i]!;

      const z00 = zGrid[j]![i]!;
      const z10 = zGrid[j]![i + 1]!;
      const z11 = zGrid[j + 1]![i + 1]!;
      const z01 = zGrid[j + 1]![i]!;
      const zAvg = 0.25 * (z00 + z10 + z11 + z01);

      // Estimate surface normal for gentle shading
      const dzdx = ((z10 - z00) + (z11 - z01)) / (2 * dx);
      const dzdy = ((z01 - z00) + (z11 - z10)) / (2 * dy);
      const nLen = Math.hypot(-dzdx, -dzdy, 1) || 1;
      const diffuse = clamp(((-dzdx * lx - dzdy * ly + lz) / nLen) * 0.5 + 0.5, 0.2, 1);

      const t = clamp((zAvg - domain.zMin) / zSpan, 0, 1);
      // Blend base topographic color with subtle directional light
      const shade = 0.86 + 0.16 * diffuse;
      const base = elevationRGB(t);
      const r = clamp(Math.round(base[0] * shade), 0, 255);
      const g = clamp(Math.round(base[1] * shade), 0, 255);
      const b = clamp(Math.round(base[2] * shade), 0, 255);

      const depth = 0.25 * (p00.depth + p10.depth + p11.depth + p01.depth);
      quads.push({
        points: `${p00.x.toFixed(1)},${p00.y.toFixed(1)} ${p10.x.toFixed(1)},${p10.y.toFixed(1)} ${p11.x.toFixed(1)},${p11.y.toFixed(1)} ${p01.x.toFixed(1)},${p01.y.toFixed(1)}`,
        depth,
        fill: `rgb(${r}, ${g}, ${b})`,
        stroke: `rgba(88, 82, 74, 0.18)`,
      });
    }
  }

  quads.sort((a, b) => a.depth - b.depth);
  return quads;
}

function elevationRGB(tRaw: number): [number, number, number] {
  const t = clamp(tRaw, 0, 1);
  if (t < 0.5) {
    const u = t / 0.5;
    return [
      180 + (245 - 180) * u,
      208 + (241 - 208) * u,
      230 + (230 - 230) * u,
    ];
  }
  const u = (t - 0.5) / 0.5;
  return [
    245 + (222 - 245) * u,
    241 + (150 - 241) * u,
    230 + (126 - 230) * u,
  ];
}
