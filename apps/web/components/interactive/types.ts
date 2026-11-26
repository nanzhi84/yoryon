import type { ReactNode } from "react";

export type WireTagClass =
  | "tag-req"
  | "tag-res"
  | "tag-sse"
  | "tag-clay"
  | "tag-log"
  | "tag-err";

export interface StepPalette {
  canvas: string;
  surface: string;
  line: string;
  lineStrong: string;
  ink: string;
  body: string;
  muted: string;
  clay: string;
  clayInk: string;
  claySoft: string;
  blue: string;
  blueSoft: string;
  green: string;
  greenSoft: string;
  purple: string;
  purpleSoft: string;
  red: string;
  redSoft: string;
  amber: string;
  amberSoft: string;
}

export interface BoxOptions {
  r?: number;
  fill?: string;
  stroke?: string;
  lw?: number;
  dash?: number[] | null;
  stack?: boolean;
}

export interface TextOptions {
  size?: number;
  weight?: number;
  color?: string;
  mono?: boolean;
  align?: CanvasTextAlign;
  base?: CanvasTextBaseline;
}

export interface TrackOptions {
  lw?: number;
  dash?: number[] | null;
  flow?: number;
  arrow?: boolean;
}

export type Point2D = [number, number];

export interface CanvasDrawHelpers {
  box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, opts?: BoxOptions): void;
  text(ctx: CanvasRenderingContext2D, txt: string, x: number, y: number, opts?: TextOptions): void;
  pill(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string, bg: string, stroke: string, color: string, fontSize?: number): void;
  track(ctx: CanvasRenderingContext2D, time: number, pts: Point2D[], color: string, opts?: TrackOptions): void;
  wave(
    ctx: CanvasRenderingContext2D,
    time: number,
    pts: Point2D[],
    color: string,
    alive: boolean,
    label: string,
    labelPos: { x: number; y: number } | null
  ): void;
  spinner(ctx: CanvasRenderingContext2D, time: number, cx: number, cy: number, r: number, color: string, active: boolean): void;
}

export interface PacketOptions {
  pts: Point2D[];
  label?: string;
  color?: string;
  bg?: string;
  dur?: number;
  shape?: "pill" | "corrupt";
  onMid?: (() => void) | null;
  midAt?: number;
  onArrive?: (() => void) | null;
}

export interface ActivePacket {
  token: number;
  pts: Point2D[];
  label: string;
  color: string;
  bg: string;
  dur: number;
  t: number;
  trail: { x: number; y: number }[];
  shape: "pill" | "corrupt";
  onMid: (() => void) | null;
  midAt: number;
  midFired: boolean;
  onArrive: (() => void) | null;
  dead: boolean;
}

export interface WireFrameRecord {
  stepNum: number;
  channel: string;
  accent: string;
  isError: boolean;
  summary: string;
  direction: string;
  bytes: number;
  lines: string[];
}

export interface StepRuntime<TWorld extends Record<string, unknown> = Record<string, unknown>> {
  w: TWorld;
  pushWire(
    stepNum: number,
    tagClass: WireTagClass,
    tagText: string,
    summary: string,
    direction: string,
    rawPayload: string,
    silent?: boolean
  ): void;
  packet(opts: PacketOptions): ActivePacket;
  burst(x: number, y: number, color: string, count?: number): void;
  ripple(x: number, y: number, color: string): void;
  float(x: number, y: number, text: string, color: string): void;
  after(sec: number, fn: () => void): void;
  done(): void;
}

export interface StepDefinition<TWorld extends Record<string, unknown> = Record<string, unknown>> {
  title: string;
  caption: string;
  applyInstant(p: StepRuntime<TWorld>): void;
  play(p: StepRuntime<TWorld>): void;
}

export interface StepSceneDefinition<TWorld extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  defaultHeading: string;
  baseWorld(): TWorld;
  steps: StepDefinition<TWorld>[];
  draw(
    ctx: CanvasRenderingContext2D,
    world: TWorld,
    time: number,
    draw: CanvasDrawHelpers,
    palette: StepPalette
  ): void;
}

export interface ArchCompareLens {
  id: string;
  label: string;
  badge: string;
  summaryHtml: string;
}

export interface ArchCompareDiagram {
  id: string;
  defaultHeading: string;
  ariaLabel: string;
  lenses: readonly ArchCompareLens[];
  renderSvg: () => ReactNode;
}
