"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DRAW, easeInOut, PALETTE, samplePath, STAGE_HEIGHT, STAGE_WIDTH } from "./canvas-draw";
import { getStepScene } from "./step-scenes";
import styles from "./step-player.module.css";
import type { ActivePacket, PacketOptions, StepRuntime, StepSceneDefinition, WireFrameRecord, WireTagClass } from "./types";
import { CHANNEL_ACCENT, computeByteLength, escHtml, formatWireLines } from "./wire-format";

const AUTO_HOLD_SEC = 2.6;
const SPEEDS = [
  { v: 0.6, lbl: "0.6×" },
  { v: 1.0, lbl: "1.0×" },
  { v: 1.4, lbl: "1.4×" },
] as const;

type Particle = { x: number; y: number; vx: number; vy: number; r: number; color: string; life: number; maxLife: number };
type Ripple = { x: number; y: number; r: number; maxR: number; color: string; life: number; maxLife: number };
type FloatText = { x: number; y: number; text: string; color: string; life: number; maxLife: number };
type TimerItem = { left: number; fn: () => void };

interface SurfaceProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sceneDef: StepSceneDefinition<any>;
  headingText: string;
  stepIdx: number;
  replaySeq: number;
  speedIdx: number;
  autoPlay: boolean;
  pausedByModal: boolean;
  isZoomView: boolean;
  zoomButtonLabel: string;
  zoomButtonAriaLabel: string;
  onSelectStep: (idx: number) => void;
  onReplay: () => void;
  onCycleSpeed: () => void;
  onToggleAuto: () => void;
  onToggleZoom: () => void;
}

function StepPlayerSurface({
  sceneDef,
  headingText,
  stepIdx,
  replaySeq,
  speedIdx,
  autoPlay,
  pausedByModal,
  isZoomView,
  zoomButtonLabel,
  zoomButtonAriaLabel,
  onSelectStep,
  onReplay,
  onCycleSpeed,
  onToggleAuto,
  onToggleZoom,
}: SurfaceProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paneRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);

  const [wireFrames, setWireFrames] = useState<WireFrameRecord[]>([]);
  const [expectedFrames, setExpectedFrames] = useState(1);

  const stepIdxRef = useRef(stepIdx);
  stepIdxRef.current = stepIdx;
  const speedRef = useRef<number>(SPEEDS[speedIdx]?.v ?? 1.0);
  speedRef.current = SPEEDS[speedIdx]?.v ?? 1.0;
  const autoPlayRef = useRef(autoPlay);
  autoPlayRef.current = autoPlay;
  const pausedByModalRef = useRef(pausedByModal);
  pausedByModalRef.current = pausedByModal;
  const onSelectStepRef = useRef(onSelectStep);
  onSelectStepRef.current = onSelectStep;
  const onToggleAutoRef = useRef(onToggleAuto);
  onToggleAutoRef.current = onToggleAuto;

  const engineRef = useRef({
    token: 0,
    settled: false,
    autoHold: AUTO_HOLD_SEC,
    time: 0,
    lastTs: 0,
    offscreen: false,
    rafId: 0 as number | null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    w: sceneDef.baseWorld() as Record<string, any>,
    timers: [] as TimerItem[],
    packets: [] as ActivePacket[],
    particles: [] as Particle[],
    ripples: [] as Ripple[],
    floats: [] as FloatText[],
    wireLogs: [] as WireFrameRecord[],
  });

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const eng = engineRef.current;

    ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    ctx.fillStyle = "#ECEAE2";
    for (let gx = 24; gx < STAGE_WIDTH; gx += 28) {
      for (let gy = 24; gy < STAGE_HEIGHT; gy += 28) ctx.fillRect(gx, gy, 1.2, 1.2);
    }

    sceneDef.draw(ctx, eng.w, eng.time, DRAW, PALETTE);

    for (const rp of eng.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rp.life / rp.maxLife) * 0.55;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of eng.packets) {
      if (p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          ctx.save();
          ctx.globalAlpha = (i / p.trail.length) * 0.35;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4.5 * (i / p.trail.length);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.trail[i - 1]!.x, p.trail[i - 1]!.y);
          ctx.lineTo(p.trail[i]!.x, p.trail[i]!.y);
          ctx.stroke();
          ctx.restore();
        }
      }
      const pos = samplePath(p.pts, easeInOut(Math.min(1, p.t)));
      ctx.save();
      ctx.font = '600 11px "JetBrains Mono", "SF Mono", ui-monospace, "PingFang SC", sans-serif';
      const tw = ctx.measureText(p.label).width;
      const pw = Math.max(52, tw + 16);
      const ph = 24;
      ctx.beginPath();
      ctx.roundRect(pos.x - pw / 2, pos.y - ph / 2, pw, ph, p.shape === "corrupt" ? 4 : 12);
      ctx.fillStyle = p.bg;
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.label, pos.x, pos.y + 0.5);
      ctx.restore();
    }

    for (const pt of eng.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of eng.floats) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      DRAW.pill(ctx, ft.x, ft.y, ft.text, PALETTE.canvas, ft.color, ft.color, 10.5);
      ctx.restore();
    }
  }, [sceneDef]);

  const resizeCanvas = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(canvas.width / STAGE_WIDTH, 0, 0, canvas.height / STAGE_HEIGHT, 0, 0);
    }
    renderCanvas();
  }, [renderCanvas]);

  const stopLoop = useCallback(() => {
    const eng = engineRef.current;
    if (eng.rafId) {
      cancelAnimationFrame(eng.rafId);
      eng.rafId = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    const eng = engineRef.current;
    if (eng.rafId || eng.offscreen || pausedByModalRef.current || document.hidden) return;
    eng.lastTs = 0;

    const tick = (ts: number) => {
      if (eng.offscreen || pausedByModalRef.current || document.hidden) {
        eng.rafId = null;
        return;
      }
      const dt = (eng.lastTs ? Math.min(0.05, (ts - eng.lastTs) / 1000) : 0.016) * speedRef.current;
      eng.lastTs = ts;
      eng.time += dt;

      for (let i = eng.timers.length - 1; i >= 0; i--) {
        eng.timers[i]!.left -= dt;
        if (eng.timers[i]!.left <= 0) {
          const fn = eng.timers[i]!.fn;
          eng.timers.splice(i, 1);
          fn();
        }
      }
      if (typeof eng.w.xray === "number" && eng.w.xray > 0) {
        eng.w.xray = Math.max(0, eng.w.xray - dt * 1.15);
      }

      for (let i = eng.packets.length - 1; i >= 0; i--) {
        const p = eng.packets[i]!;
        if (p.dead || p.token !== eng.token) {
          eng.packets.splice(i, 1);
          continue;
        }
        p.t += dt / p.dur;
        const pos = samplePath(p.pts, easeInOut(Math.min(1, p.t)));
        p.trail.push({ x: pos.x, y: pos.y });
        if (p.trail.length > 14) p.trail.shift();
        if (!p.midFired && p.t >= p.midAt) {
          p.midFired = true;
          p.onMid?.();
        }
        if (p.t >= 1) {
          eng.packets.splice(i, 1);
          p.onArrive?.();
        }
      }

      for (let i = eng.particles.length - 1; i >= 0; i--) {
        const pt = eng.particles[i]!;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.life -= dt;
        if (pt.life <= 0) eng.particles.splice(i, 1);
      }

      for (let i = eng.ripples.length - 1; i >= 0; i--) {
        const rp = eng.ripples[i]!;
        rp.life -= dt;
        rp.r = rp.maxR * (1 - rp.life / rp.maxLife);
        if (rp.life <= 0) eng.ripples.splice(i, 1);
      }

      for (let i = eng.floats.length - 1; i >= 0; i--) {
        const ft = eng.floats[i]!;
        ft.y -= 10 * dt;
        ft.life -= dt;
        if (ft.life <= 0) eng.floats.splice(i, 1);
      }

      if (autoPlayRef.current && eng.settled) {
        eng.autoHold -= dt;
        const pct = Math.max(0, Math.min(100, (1 - eng.autoHold / AUTO_HOLD_SEC) * 100));
        if (progressRef.current) progressRef.current.style.inlineSize = `${pct.toFixed(1)}%`;
        if (eng.autoHold <= 0) {
          if (stepIdxRef.current < sceneDef.steps.length - 1) {
            onSelectStepRef.current(stepIdxRef.current + 1);
          } else {
            onToggleAutoRef.current();
          }
        }
      } else if (!autoPlayRef.current && progressRef.current && progressRef.current.style.inlineSize !== "0%") {
        progressRef.current.style.inlineSize = "0%";
      }

      renderCanvas();
      eng.rafId = requestAnimationFrame(tick);
    };

    eng.rafId = requestAnimationFrame(tick);
  }, [renderCanvas, sceneDef]);

  // Execute active step deterministically whenever stepIdx or replaySeq changes
  useEffect(() => {
    const eng = engineRef.current;
    const total = sceneDef.steps.length;
    const target = Math.max(0, Math.min(total - 1, stepIdx));
    eng.token++;
    const myToken = eng.token;
    eng.settled = false;
    eng.autoHold = AUTO_HOLD_SEC;
    if (progressRef.current) progressRef.current.style.inlineSize = "0%";

    eng.timers = [];
    eng.packets = [];
    eng.particles = [];
    eng.ripples = [];
    eng.floats = [];
    eng.wireLogs = [];
    eng.w = sceneDef.baseWorld();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const runtime: StepRuntime<any> = {
      get w() {
        return eng.w;
      },
      set w(val) {
        eng.w = val;
      },
      pushWire(stepNum, tagClass: WireTagClass, tagText, summary, direction, rawPayload, silent = false) {
        if (myToken !== eng.token) return;
        const accent = CHANNEL_ACCENT[tagClass] || "#64748b";
        const bytes = computeByteLength(rawPayload);
        eng.wireLogs.push({
          stepNum,
          channel: tagText,
          accent,
          isError: tagClass === "tag-err",
          summary,
          direction,
          bytes,
          lines: formatWireLines(rawPayload, tagClass === "tag-err"),
        });
        if (!silent) {
          setWireFrames([...eng.wireLogs]);
        }
      },
      packet(opts: PacketOptions): ActivePacket {
        const pkt: ActivePacket = {
          token: myToken,
          pts: opts.pts,
          label: opts.label || "",
          color: opts.color || PALETTE.blue,
          bg: opts.bg || PALETTE.canvas,
          dur: opts.dur || 1.8,
          t: 0,
          trail: [],
          shape: opts.shape || "pill",
          onMid: opts.onMid ?? null,
          midAt: opts.midAt ?? 0.45,
          midFired: false,
          onArrive: opts.onArrive ?? null,
          dead: false,
        };
        eng.packets.push(pkt);
        return pkt;
      },
      burst(x, y, color, count = 14) {
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
          const spd = 34 + Math.random() * 80;
          eng.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: 2.2 + Math.random() * 2.4,
            color,
            life: 0.85,
            maxLife: 0.85,
          });
        }
      },
      ripple(x, y, color) {
        eng.ripples.push({ x, y, r: 6, maxR: 40, color, life: 0.75, maxLife: 0.75 });
      },
      float(x, y, text, color) {
        eng.floats.push({ x, y, text, color, life: 1.75, maxLife: 1.75 });
      },
      after(sec, fn) {
        eng.timers.push({
          left: sec,
          fn: () => {
            if (myToken === eng.token) fn();
          },
        });
      },
      done() {
        if (myToken !== eng.token) return;
        eng.settled = true;
        eng.autoHold = AUTO_HOLD_SEC;
      },
    };

    for (let i = 0; i < target; i++) {
      sceneDef.steps[i]!.applyInstant(runtime);
    }

    const cur = sceneDef.steps[target]!;
    eng.wireLogs = [];

    // Probe frame count of active step upfront so multi-frame steps show # comments from frame 1 (0px jump)
    let probedCount = 0;
    try {
      const probeWorld = typeof structuredClone === "function" ? structuredClone(eng.w) : JSON.parse(JSON.stringify(eng.w));
      cur.applyInstant({
        ...runtime,
        w: probeWorld,
        pushWire() {
          probedCount++;
        },
      });
    } catch {
      probedCount = 1;
    }
    setExpectedFrames(Math.max(1, probedCount));
    if (paneRef.current) paneRef.current.scrollTop = 0;

    const prefersReduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (replaySeq === 0 && target === 0 && prefersReduced) {
      cur.applyInstant(runtime);
      eng.settled = true;
    } else {
      cur.play(runtime);
    }

    setWireFrames([...eng.wireLogs]);
    resizeCanvas();
    startLoop();
  }, [sceneDef, stepIdx, replaySeq, resizeCanvas, startLoop]);

  // Kick autoplay immediately when toggled on while settled
  useEffect(() => {
    if (autoPlay && engineRef.current.settled) {
      engineRef.current.autoHold = 0.6;
      startLoop();
    } else if (!autoPlay && progressRef.current) {
      progressRef.current.style.inlineSize = "0%";
    }
  }, [autoPlay, startLoop]);

  // Pause/resume when modal opens/closes
  useEffect(() => {
    if (pausedByModal) stopLoop();
    else {
      resizeCanvas();
      startLoop();
    }
  }, [pausedByModal, resizeCanvas, startLoop]);

  // ResizeObserver + Off-screen content-visibility / IntersectionObserver + Page Visibility
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(stage);

    const ac = new AbortController();
    const { signal } = ac;
    let io: IntersectionObserver | null = null;

    if ("contentVisibility" in document.documentElement.style) {
      stage.addEventListener(
        "contentvisibilityautostatechange",
        (ev: Event) => {
          const skipped = Boolean((ev as Event & { skipped?: boolean }).skipped);
          engineRef.current.offscreen = skipped;
          if (skipped) stopLoop();
          else startLoop();
        },
        { signal }
      );
    } else {
      io = new IntersectionObserver(
        (entries) => {
          const off = !entries[0]?.isIntersecting;
          engineRef.current.offscreen = off;
          if (off) stopLoop();
          else startLoop();
        },
        { rootMargin: "150px" }
      );
      io.observe(stage);
    }

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) stopLoop();
        else startLoop();
      },
      { signal }
    );

    resizeCanvas();
    startLoop();

    return () => {
      stopLoop();
      ro.disconnect();
      io?.disconnect();
      ac.abort();
    };
  }, [resizeCanvas, startLoop, stopLoop]);

  const total = sceneDef.steps.length;
  const curStep = sceneDef.steps[stepIdx] ?? sceneDef.steps[0]!;
  const isLast = stepIdx === total - 1;
  const padCur = String(stepIdx + 1).padStart(2, "0");
  const padTot = String(total).padStart(2, "0");

  const isMulti = expectedFrames > 1 || wireFrames.length > 1;
  const totalBytes = useMemo(() => wireFrames.reduce((sum, f) => sum + f.bytes, 0), [wireFrames]);

  const renderedLines = useMemo(() => {
    const out: { html: string; append: boolean; key: string }[] = [];
    wireFrames.forEach((f, fi) => {
      if (fi > 0) out.push({ html: " ", append: true, key: `sep-${fi}` });
      if (isMulti) {
        out.push({
          html: `<span class="t-cmt"># ${escHtml(f.channel)} · ${escHtml(f.direction)} · ${f.bytes} B</span>`,
          append: fi > 0,
          key: `cmt-${fi}`,
        });
      }
      f.lines.forEach((lineHtml, li) => {
        out.push({ html: lineHtml || " ", append: fi > 0, key: `f${fi}-l${li}` });
      });
    });
    return out;
  }, [wireFrames, isMulti]);

  return (
    <div className={styles.shell}>
      <div className={styles.workspace}>
        <div className={styles.stageCol}>
          <div className={styles.stageHead}>
            <span className={styles.heading}>{headingText}</span>
            <div className={styles.tools}>
              <button
                type="button"
                className={`${styles.quietBtn} ${styles.quietBtnMono}`}
                title="切换播放倍速"
                aria-label={`${SPEEDS[speedIdx]?.lbl ?? "1.0×"} 切换播放倍速`}
                onClick={onCycleSpeed}
              >
                {SPEEDS[speedIdx]?.lbl ?? "1.0×"}
              </button>
              <span className={styles.toolDot} aria-hidden="true">·</span>
              <button
                type="button"
                className={styles.quietBtn}
                aria-label={zoomButtonAriaLabel}
                autoFocus={isZoomView}
                onClick={onToggleZoom}
              >
                {zoomButtonLabel}
              </button>
            </div>
          </div>

          <div className={styles.stagePad}>
            <div className={styles.stage} ref={stageRef}>
              <canvas ref={canvasRef} aria-label={`${headingText} 分步动画画布`} />
            </div>
          </div>

          <div className={styles.stageFoot} role="group" aria-label="分步播放控制">
            <div className={styles.progressTrack} aria-hidden="true">
              <div className={styles.progressFill} ref={progressRef} style={{ inlineSize: "0%" }} />
            </div>
            <div className={styles.pager}>
              <button
                type="button"
                className={styles.pagerArrow}
                title="上一步"
                aria-label="上一步"
                disabled={stepIdx === 0}
                onClick={() => stepIdx > 0 && onSelectStep(stepIdx - 1)}
              >
                ←
              </button>
              <div className={styles.dots}>
                {sceneDef.steps.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`${styles.dot} ${i === stepIdx ? styles.dotCurrent : i < stepIdx ? styles.dotDone : ""}`}
                    title={`第 ${i + 1} 步：${s.title}`}
                    aria-label={`跳至第 ${i + 1} 步：${s.title}`}
                    aria-current={i === stepIdx ? "step" : undefined}
                    onClick={() => onSelectStep(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={styles.pagerArrow}
                title={isLast ? "重看第 1 步" : "下一步"}
                aria-label={isLast ? "重看第 1 步" : "下一步"}
                onClick={() => onSelectStep(isLast ? 0 : stepIdx + 1)}
              >
                {isLast ? "↺" : "→"}
              </button>
              <button
                type="button"
                className={`${styles.pagerArrow} ${styles.pagerReplay}`}
                title="重播本步"
                aria-label="重播本步"
                onClick={onReplay}
              >
                ↻
              </button>
            </div>
            <button
              type="button"
              className={`${styles.autoToggle} ${autoPlay ? styles.autoActive : ""}`}
              aria-pressed={autoPlay}
              onClick={onToggleAuto}
            >
              <span className={styles.autoDot} aria-hidden="true" />
              <span>{autoPlay ? "暂停播放" : "自动播放"}</span>
            </button>
          </div>
        </div>

        <aside className={styles.sideCol} aria-label="步骤讲解与本步报文">
          <div className={styles.sideInner}>
            <section className={styles.narrationSection}>
              <div className={styles.narrationTitleRow}>
                <span className={styles.stepBadge} aria-hidden="true">
                  {padCur} <span className={styles.stepBadgeTotal}>/ {padTot}</span>
                </span>
                <span className={styles.stepTitle}>{curStep.title}</span>
              </div>
              <p
                className={styles.captionText}
                aria-live="polite"
                dangerouslySetInnerHTML={{ __html: curStep.caption }}
              />
            </section>

            <section className={styles.inspectorSection} aria-label="本步抓包报文">
              {wireFrames.length > 0 && (
                <div className={styles.metaLine}>
                  {!isMulti ? (
                    <>
                      <span className={styles.metaCh} style={{ color: wireFrames[0]!.accent }}>
                        {wireFrames[0]!.channel}
                      </span>
                      <span className={styles.metaSep}>·</span>
                      <span>{wireFrames[0]!.direction}</span>
                      <span className={styles.metaSep}>·</span>
                      <span>{wireFrames[0]!.bytes} B</span>
                    </>
                  ) : (
                    <>
                      {wireFrames.map((f, idx) => (
                        <Fragment key={`${f.stepNum}-${f.channel}-${idx}`}>
                          {idx > 0 && <span className={styles.metaArrow}>→</span>}
                          <span className={styles.metaCh} style={{ color: f.accent }}>
                            {f.channel}
                          </span>
                        </Fragment>
                      ))}
                      <span className={styles.metaSep}>·</span>
                      <span>
                        {wireFrames.length < expectedFrames
                          ? `${wireFrames.length}/${expectedFrames} 帧`
                          : `${wireFrames.length} 帧`}
                      </span>
                      <span className={styles.metaSep}>·</span>
                      <span>{totalBytes} B</span>
                    </>
                  )}
                </div>
              )}

              <div className={styles.viewportPane} ref={paneRef}>
                <pre className={styles.packetPre}>
                  <code className={styles.codeGrid}>
                    {renderedLines.length === 0 ? (
                      <span className={styles.emptyState}>等待协议帧…</span>
                    ) : (
                      renderedLines.map((line, idx) => (
                        <span
                          key={line.key}
                          className={`${styles.codeLine} ${line.append ? styles.codeLineAppend : ""}`}
                        >
                          <span className={styles.ln} aria-hidden="true">
                            {idx + 1}
                          </span>
                          <span className={styles.lc} dangerouslySetInnerHTML={{ __html: line.html }} />
                        </span>
                      ))
                    )}
                  </code>
                </pre>
              </div>
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function StepPlayer({
  scene,
  sceneDef: providedSceneDef,
  heading,
  embed = false,
  bare = false,
}: {
  scene: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sceneDef?: StepSceneDefinition<any> | null | undefined;
  heading?: string | undefined;
  embed?: boolean | undefined;
  bare?: boolean | undefined;
}) {
  const sceneDef = providedSceneDef ?? getStepScene(scene);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [stepIdx, setStepIdx] = useState(0);
  const [replaySeq, setReplaySeq] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [autoPlay, setAutoPlay] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isFramed, setIsFramed] = useState(false);

  useEffect(() => {
    if (!embed) return;
    try {
      setIsFramed(window.self !== window.top);
    } catch {
      setIsFramed(true);
    }
  }, [embed]);

  const handleToggleZoom = useCallback(() => {
    if (embed && isFramed) {
      window.open(window.location.href, "_blank", "noopener,noreferrer");
      return;
    }
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (dlg.open) {
      dlg.close();
    } else {
      setIsZoomed(true);
      dlg.showModal();
    }
  }, [embed, isFramed]);

  // Safari fallback for closedby="any" light dismiss
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    const ac = new AbortController();
    const { signal } = ac;

    dlg.addEventListener(
      "close",
      () => {
        dlg.returnValue = "";
        setIsZoomed(false);
      },
      { signal }
    );

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOut = false;
      dlg.addEventListener(
        "pointerdown",
        (e) => {
          pressedOut = outside(e);
        },
        { signal }
      );
      dlg.addEventListener(
        "pointerup",
        (e) => {
          if (pressedOut && outside(e)) dlg.close();
        },
        { signal }
      );
    }

    return () => ac.abort();
  }, []);

  if (!sceneDef) return null;
  const headingText = heading?.trim() || sceneDef.defaultHeading;

  const sharedProps = {
    sceneDef,
    headingText,
    stepIdx,
    replaySeq,
    speedIdx,
    autoPlay,
    onSelectStep: (idx: number) => {
      setStepIdx(idx);
      setReplaySeq((n) => n + 1);
    },
    onReplay: () => setReplaySeq((n) => n + 1),
    onCycleSpeed: () => setSpeedIdx((i) => (i + 1) % SPEEDS.length),
    onToggleAuto: () => setAutoPlay((a) => !a),
    onToggleZoom: handleToggleZoom,
  };

  const openInNewTab = embed && isFramed;
  const content = (
    <>
      <StepPlayerSurface
        {...sharedProps}
        pausedByModal={isZoomed}
        isZoomView={false}
        zoomButtonLabel={openInNewTab ? "↗ 全屏" : "⛶ 放大"}
        zoomButtonAriaLabel={openInNewTab ? "在新窗口全屏打开交互动画" : "放大查看交互动画"}
      />
      <dialog
        ref={dialogRef}
        className={styles.zoomDialog}
        aria-label={headingText}
        {...({ closedby: "any" } as Record<string, string>)}
      >
        <div className={styles.zoomSlot}>
          {isZoomed && (
            <StepPlayerSurface
              {...sharedProps}
              pausedByModal={false}
              isZoomView={true}
              zoomButtonLabel="✕ 关闭 (Esc)"
              zoomButtonAriaLabel="退出放大视图 (Esc)"
            />
          )}
        </div>
      </dialog>
    </>
  );

  if (bare) {
    return content;
  }

  const wrapperClass = embed
    ? `not-prose ${styles.embedContainer} ${styles.root}`
    : `not-prose editorial-breakout ${styles.root}`;

  return <div className={wrapperClass}>{content}</div>;
}
