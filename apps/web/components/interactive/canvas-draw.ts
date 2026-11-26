import type { CanvasDrawHelpers, Point2D, StepPalette } from "./types";

export const STAGE_WIDTH = 760;
export const STAGE_HEIGHT = 370;

export const PALETTE: StepPalette = {
  canvas: "#FFFFFF",
  surface: "#F3F3F2",
  line: "#E5E3DC",
  lineStrong: "#CCC8BE",
  ink: "#282828",
  body: "#3D3936",
  muted: "#6B6866",
  clay: "#C85C3A",
  clayInk: "#9C3D22",
  claySoft: "#FCEEE9",
  blue: "#366996",
  blueSoft: "#ECF3F9",
  green: "#3F6F36",
  greenSoft: "#EDF4EA",
  purple: "#64549D",
  purpleSoft: "#F1EEF8",
  red: "#B53D2E",
  redSoft: "#FAEAE7",
  amber: "#9B6618",
  amberSoft: "#F9F1DF",
};

export function pathLength(pts: Point2D[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]!;
    const curr = pts[i]!;
    total += Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
  }
  return total || 1;
}

export function samplePath(pts: Point2D[], t: number): { x: number; y: number; ang: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const total = pathLength(pts);
  let target = clamped * total;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]!;
    const curr = pts[i]!;
    const dx = curr[0] - prev[0];
    const dy = curr[1] - prev[1];
    const seg = Math.hypot(dx, dy);
    if (target <= seg || i === pts.length - 1) {
      const u = seg ? target / seg : 0;
      return { x: prev[0] + dx * u, y: prev[1] + dy * u, ang: Math.atan2(dy, dx) };
    }
    target -= seg;
  }
  const last = pts[pts.length - 1] ?? [0, 0];
  return { x: last[0], y: last[1], ang: 0 };
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export const DRAW: CanvasDrawHelpers = {
  box(ctx, x, y, w, h, opts = {}) {
    const r = opts.r ?? 10;
    ctx.save();
    if (opts.stack) {
      ctx.beginPath();
      ctx.roundRect(x + 5, y - 5, w, h, r);
      ctx.fillStyle = "#F4F3EE";
      ctx.fill();
      ctx.strokeStyle = "#DAD7CE";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = opts.fill || PALETTE.canvas;
    ctx.fill();
    if (opts.stroke !== "none") {
      ctx.strokeStyle = opts.stroke || PALETTE.lineStrong;
      ctx.lineWidth = opts.lw ?? 1.6;
      if (opts.dash) ctx.setLineDash(opts.dash);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  },

  text(ctx, txt, x, y, opts = {}) {
    ctx.save();
    ctx.font = `${opts.weight || 600} ${opts.size || 13}px ${
      opts.mono
        ? '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace'
        : '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    }`;
    ctx.fillStyle = opts.color || PALETTE.ink;
    ctx.textAlign = opts.align || "center";
    ctx.textBaseline = opts.base || "middle";
    ctx.fillText(txt, x, y);
    ctx.restore();
  },

  pill(ctx, cx, cy, text, bg, stroke, color, fontSize = 11) {
    ctx.save();
    ctx.font = `600 ${fontSize}px "JetBrains Mono", "SF Mono", ui-monospace, "PingFang SC", sans-serif`;
    const tw = ctx.measureText(text).width;
    const bw = tw + 14;
    const bh = 20;
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 10);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  },

  track(ctx, time, pts, color, opts = {}) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0]![0], pts[0]![1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = opts.lw || 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (opts.dash) {
      ctx.setLineDash(opts.dash);
      if (opts.flow) ctx.lineDashOffset = -time * opts.flow;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (opts.arrow) {
      const a = pts[pts.length - 2]!;
      const b = pts[pts.length - 1]!;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      ctx.translate(b[0], b[1]);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-8, -4);
      ctx.lineTo(-8, 4);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.restore();
  },

  wave(ctx, time, pts, color, alive, label, labelPos) {
    if (pts.length < 2) return;
    ctx.save();
    if (!alive) {
      const cut = labelPos || samplePath(pts, 0.45);
      ctx.strokeStyle = PALETTE.red;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(pts[0]![0], pts[0]![1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
      ctx.stroke();
      ctx.setLineDash([]);
      DRAW.pill(ctx, cut.x, cut.y, "✕ SSE 连接已断", PALETTE.redSoft, PALETTE.red, PALETTE.red);
      ctx.restore();
      return;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const steps = 56;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const p = samplePath(pts, u);
      const nx = -Math.sin(p.ang);
      const ny = Math.cos(p.ang);
      const env = Math.sin(u * Math.PI);
      const amp = Math.sin(u * 16 + time * 3.4) * 3.2 * env;
      const x = p.x + nx * amp;
      const y = p.y + ny * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (label && labelPos) {
      DRAW.pill(ctx, labelPos.x, labelPos.y, label, PALETTE.canvas, color, color);
    }
    ctx.restore();
  },

  spinner(ctx, time, cx, cy, r, color, active) {
    ctx.save();
    ctx.translate(cx, cy);
    if (active) ctx.rotate(time * 3.1);
    ctx.strokeStyle = active ? color : PALETTE.lineStrong;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = active ? color : "#DDD9CE";
    ctx.fill();
    ctx.restore();
  },
};
