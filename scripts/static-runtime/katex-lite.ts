/**
 * Ultra-lightweight KaTeX runtime replacement for interactive MathLab islands.
 *
 * 1. Static formulas (all ~200+ presets, integrals, piecewise cases, headings)
 *    are pre-rendered at build time with real `katex.renderToString()` and injected
 *    into each lab's chunk via `registerPreRenderedTex(...)`.
 * 2. Dynamic numeric readouts (e.g. `\Delta x = 0.50`, `f'(1.25) = +2.50`,
 *    `\frac{\partial f}{\partial x} = -0.30`, `\tfrac{(2 \times 1.0 + ...)}{2} = 4.00`)
 *    are rendered with KaTeX's exact CSS classes so they display in the exact same
 *    KaTeX_Main / KaTeX_Math webfonts — saving ~255 KB of client JS!
 */

const PRE_RENDERED = new Map<string, string>();

export function registerPreRenderedTex(entries: Record<string, string>): void {
  for (const [k, v] of Object.entries(entries)) PRE_RENDERED.set(k, v);
}

const SYMBOLS: Record<string, { ch: string; cls: string }> = {
  Delta: { ch: "Δ", cls: "mord" },
  eta: { ch: "η", cls: "mord mathnormal" },
  nabla: { ch: "∇", cls: "mord" },
  varphi: { ch: "φ", cls: "mord mathnormal" },
  phi: { ch: "ϕ", cls: "mord mathnormal" },
  partial: { ch: "∂", cls: "mord" },
  pi: { ch: "π", cls: "mord mathnormal" },
  theta: { ch: "θ", cls: "mord mathnormal" },
  alpha: { ch: "α", cls: "mord mathnormal" },
  beta: { ch: "β", cls: "mord mathnormal" },
  gamma: { ch: "γ", cls: "mord mathnormal" },
  lambda: { ch: "λ", cls: "mord mathnormal" },
  infty: { ch: "∞", cls: "mord" },
  circ: { ch: "∘", cls: "mord" },
  times: { ch: "×", cls: "mbin" },
  cdot: { ch: "⋅", cls: "mbin" },
  pm: { ch: "±", cls: "mbin" },
  le: { ch: "≤", cls: "mrel" },
  ge: { ch: "≥", cls: "mrel" },
  neq: { ch: "≠", cls: "mrel" },
  approx: { ch: "≈", cls: "mrel" },
  to: { ch: "→", cls: "mrel" },
  sin: { ch: "sin", cls: "mop" },
  cos: { ch: "cos", cls: "mop" },
  tan: { ch: "tan", cls: "mop" },
  ln: { ch: "ln", cls: "mop" },
  log: { ch: "log", cls: "mop" },
  exp: { ch: "exp", cls: "mop" },
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function readGroup(src: string, pos: number): [string, number] {
  while (pos < src.length && src[pos] === " ") pos++;
  if (pos >= src.length) return ["", pos];
  if (src[pos] === "{") {
    let depth = 1;
    let i = pos + 1;
    while (i < src.length && depth > 0) {
      if (src[i] === "\\" && i + 1 < src.length) {
        i += 2;
        continue;
      }
      if (src[i] === "{") depth++;
      else if (src[i] === "}") depth--;
      i++;
    }
    return [src.slice(pos + 1, i - 1), i];
  }
  if (src[pos] === "\\") {
    const m = /^\\([a-zA-Z]+|.)/.exec(src.slice(pos));
    if (m) return [m[0], pos + m[0].length];
  }
  return [src[pos]!, pos + 1];
}

function renderInner(src: string): string {
  let out = "";
  let i = 0;
  let prevWasAtom = false;

  while (i < src.length) {
    const ch = src[i]!;

    if (ch === " " || ch === "\t" || ch === "\n") {
      i++;
      continue;
    }

    if (ch === "{") {
      const [grp, next] = readGroup(src, i);
      out += `<span class="mord">${renderInner(grp)}</span>`;
      i = next;
      prevWasAtom = true;
      continue;
    }

    if (ch === "\\") {
      const rest = src.slice(i);
      if (rest.startsWith("\\,")) {
        out += `<span class="mspace" style="margin-right:0.1667em"></span>`;
        i += 2;
        continue;
      }
      if (rest.startsWith("\\;")) {
        out += `<span class="mspace" style="margin-right:0.2778em"></span>`;
        i += 2;
        continue;
      }
      if (rest.startsWith("\\quad")) {
        out += `<span class="mspace" style="margin-right:1em"></span>`;
        i += 5;
        continue;
      }
      if (rest.startsWith("\\|")) {
        out += `<span class="mord">∥</span>`;
        i += 2;
        prevWasAtom = true;
        continue;
      }
      if (rest.startsWith("\\left") || rest.startsWith("\\right")) {
        i += rest.startsWith("\\left") ? 5 : 6;
        continue;
      }
      const cmdMatch = /^\\([a-zA-Z]+)/.exec(rest);
      if (cmdMatch) {
        const cmd = cmdMatch[1]!;
        i += cmdMatch[0].length;
        if (cmd === "frac" || cmd === "tfrac" || cmd === "dfrac") {
          const [num, p1] = readGroup(src, i);
          const [den, p2] = readGroup(src, p1);
          i = p2;
          const sz = cmd === "tfrac" ? "font-size:0.74em;" : "font-size:0.82em;";
          out += `<span class="mord" style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.05;margin:0 0.12em;${sz}"><span style="padding:0 0.14em 0.08em;border-bottom:1px solid currentColor">${renderInner(num)}</span><span style="padding:0.08em 0.14em 0">${renderInner(den)}</span></span>`;
          prevWasAtom = true;
          continue;
        }
        if (cmd === "hat" || cmd === "vec" || cmd === "bar") {
          const [arg, p1] = readGroup(src, i);
          i = p1;
          const accent = cmd === "hat" ? "\u0302" : cmd === "bar" ? "\u0304" : "\u20d7";
          const plain = arg.trim();
          if (/^[a-zA-Z]$/.test(plain)) {
            out += `<span class="mord mathnormal">${esc(plain)}${accent}</span>`;
          } else {
            out += `<span class="mord">${renderInner(arg)}${accent}</span>`;
          }
          prevWasAtom = true;
          continue;
        }
        if (cmd === "text" || cmd === "mathrm" || cmd === "operatorname") {
          const [arg, p1] = readGroup(src, i);
          i = p1;
          out += `<span class="mord text">${esc(arg)}</span>`;
          prevWasAtom = true;
          continue;
        }
        if (cmd === "mathbf" || cmd === "boldsymbol") {
          const [arg, p1] = readGroup(src, i);
          i = p1;
          out += `<span class="mord" style="font-weight:700">${renderInner(arg)}</span>`;
          prevWasAtom = true;
          continue;
        }
        const sym = SYMBOLS[cmd];
        if (sym) {
          const pad = sym.cls === "mbin" ? ' style="margin:0 0.22em"' : sym.cls === "mrel" ? ' style="margin:0 0.28em"' : "";
          out += `<span class="${sym.cls}"${pad}>${sym.ch}</span>`;
          prevWasAtom = sym.cls.startsWith("mord");
          continue;
        }
        out += `<span class="mord">${esc(cmd)}</span>`;
        prevWasAtom = true;
        continue;
      }
      // Escaped single char like \{ \} \%
      if (i + 1 < src.length) {
        out += `<span class="mord">${esc(src[i + 1]!)}</span>`;
        i += 2;
        prevWasAtom = true;
        continue;
      }
    }

    if (ch === "^" || ch === "_") {
      const isSup = ch === "^";
      const [grp, next] = readGroup(src, i + 1);
      i = next;
      if (isSup && grp === "\\circ") {
        out += `<span class="mord">°</span>`;
      } else {
        const tag = isSup ? "sup" : "sub";
        const style = isSup
          ? "font-size:0.72em;line-height:0;vertical-align:0.42em"
          : "font-size:0.72em;line-height:0;vertical-align:-0.24em";
        out += `<${tag} style="${style}">${renderInner(grp)}</${tag}>`;
      }
      prevWasAtom = true;
      continue;
    }

    if (ch === "'") {
      let primes = "";
      while (i < src.length && src[i] === "'") {
        primes += "′";
        i++;
      }
      out += `<span class="mord">${primes}</span>`;
      prevWasAtom = true;
      continue;
    }

    if (ch === "+" || ch === "-") {
      const glyph = ch === "-" ? "−" : "+";
      if (prevWasAtom) {
        out += `<span class="mbin" style="margin:0 0.22em">${glyph}</span>`;
      } else {
        out += `<span class="mord">${glyph}</span>`;
      }
      i++;
      prevWasAtom = false;
      continue;
    }

    if (ch === "=" || ch === "<" || ch === ">") {
      out += `<span class="mrel" style="margin:0 0.28em">${esc(ch)}</span>`;
      i++;
      prevWasAtom = false;
      continue;
    }

    if (ch === "(" || ch === "[") {
      out += `<span class="mopen">${ch}</span>`;
      i++;
      prevWasAtom = false;
      continue;
    }

    if (ch === ")" || ch === "]") {
      out += `<span class="mclose">${ch}</span>`;
      i++;
      prevWasAtom = true;
      continue;
    }

    if (ch === "," || ch === ";") {
      out += `<span class="mpunct" style="margin-right:0.17em">${ch}</span>`;
      i++;
      prevWasAtom = false;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j]!)) j++;
      out += `<span class="mord">${src.slice(i, j)}</span>`;
      i = j;
      prevWasAtom = true;
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      out += `<span class="mord mathnormal">${ch}</span>`;
      i++;
      prevWasAtom = true;
      continue;
    }

    out += `<span class="mord">${esc(ch)}</span>`;
    i++;
    prevWasAtom = true;
  }

  return out;
}

export function renderToString(
  tex: string,
  options?: { displayMode?: boolean; throwOnError?: boolean; strict?: boolean; output?: string }
): string {
  const modeKey = `${options?.displayMode ? "D" : "I"}:${tex}`;
  const pre = PRE_RENDERED.get(modeKey) ?? PRE_RENDERED.get(tex);
  if (pre !== undefined) return pre;

  const inner = renderInner(tex);
  const html = `<span class="katex"><span class="katex-html" aria-hidden="true"><span class="base">${inner}</span></span></span>`;
  return options?.displayMode ? `<span class="katex-display">${html}</span>` : html;
}

export default { renderToString };
