import type { WireTagClass } from "./types";

export const CHANNEL_ACCENT: Record<WireTagClass, string> = {
  "tag-req": "#366996",
  "tag-res": "#3a7039",
  "tag-sse": "#64549d",
  "tag-clay": "#c45938",
  "tag-log": "#a66e18",
  "tag-err": "#b53d2e",
};

const CORE_VALUE_RE =
  /^(tools\/call|tools\/list|initialize|server\/discover|subscriptions\/listen|notifications\/cancelled|notifications\/subscriptions\/acknowledged|skills\/list|skills\/get|resources\/read|events\/list|events\/subscribe|events\/stream|events\/poll|tasks\/create|tasks\/get|io\.modelcontextprotocol\/skills|io\.modelcontextprotocol\/events|io\.modelcontextprotocol\/tasks|io\.modelcontextprotocol\/ui|text\/html;profile=mcp-app|scan_repo|git_status|query_ledger|check_stock|refund_order|listIssues|getIssueStats|analyze_auth_logs|jira-triage|security\.alert\.opened|input_required|refunded|clean main|endpoint|message|text\/event-stream|application\/json|2026-07-28|sess_84d|s_9f3a|Replica [ABC]|pipe|webhook|working|completed|hot_swapped|p0)$/;

export function escHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function highlightJsonLine(line: string): string {
  const indentMatch = line.match(/^(\s*)/);
  const indent = indentMatch ? indentMatch[1]! : "";
  const rest = line.slice(indent.length);
  const tokenRe = /("(?:\\.|[^"\\])*")(\s*:)?|(\b(?:true|false|null)\b|-?\d+(?:\.\d+)?)|([{}[\],:])|(\s+)/g;
  let out = indent;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(rest)) !== null) {
    if (m.index > lastIdx) out += escHtml(rest.slice(lastIdx, m.index));
    lastIdx = tokenRe.lastIndex;

    if (m[1]) {
      const inner = m[1].slice(1, -1);
      const isKey = Boolean(m[2]);
      if (isKey) {
        out += `<span class="t-pun">"</span><span class="t-key">${escHtml(inner)}</span><span class="t-pun">":</span> `;
      } else {
        const cls = CORE_VALUE_RE.test(inner) ? "t-val-hi" : "t-val";
        out += `<span class="t-pun">"</span><span class="${cls}">${escHtml(inner)}</span><span class="t-pun">"</span>`;
      }
    } else if (m[3]) {
      out += `<span class="t-num">${escHtml(m[3])}</span>`;
    } else if (m[4]) {
      if (m[4] === ",") out += `<span class="t-pun">,</span>`;
      else if (m[4] === ":") out += `<span class="t-pun">:</span> `;
      else out += `<span class="t-pun">${escHtml(m[4])}</span>`;
    } else if (m[5]) {
      if (rest[m.index - 1] === ",") out += " ";
    }
  }
  if (lastIdx < rest.length) out += escHtml(rest.slice(lastIdx));
  return out;
}

function highlightJsLine(line: string): string {
  const indentMatch = line.match(/^(\s*)/);
  const indent = indentMatch ? indentMatch[1]! : "";
  const rest = line.slice(indent.length);
  const tok = /(\bspawn\b)|(\bstdio\b)|("[^"]*")|([()[\]{},:])/g;
  let out = indent;
  let last = 0;
  let tm: RegExpExecArray | null;
  while ((tm = tok.exec(rest)) !== null) {
    if (tm.index > last) out += escHtml(rest.slice(last, tm.index));
    last = tok.lastIndex;
    if (tm[1]) out += `<span class="t-val-hi">${tm[1]}</span>`;
    else if (tm[2]) out += `<span class="t-key">${tm[2]}</span>`;
    else if (tm[3]) {
      const inner = tm[3].slice(1, -1);
      const cls = CORE_VALUE_RE.test(inner) ? "t-val-hi" : "t-val";
      out += `<span class="t-pun">"</span><span class="${cls}">${escHtml(inner)}</span><span class="t-pun">"</span>`;
    } else if (tm[4]) {
      out += `<span class="t-pun">${escHtml(tm[4])}</span>`;
    }
  }
  if (last < rest.length) out += escHtml(rest.slice(last));
  return out;
}

function tryParseJson(str: string): unknown | null {
  if (!/^[[{]/.test(str)) return null;
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

function formatProtocolSingleLine(core: string, isError: boolean): string {
  if (!core.trim()) return "";

  if (core.trim().startsWith("#") || core.trim().startsWith("//")) {
    return `<span class="t-cmt">${escHtml(core)}</span>`;
  }

  if (isError || /^(SyntaxError|TCP RST|Connection Reset|Replica A OFFLINE|HTTP\/1\.1 [45]\d\d)/.test(core.trim())) {
    const [head = "", ...rest] = core.split("  #");
    const cmt = rest.length ? `  <span class="t-cmt">#${escHtml(rest.join("  #"))}</span>` : "";
    return `<span class="t-err">${escHtml(head)}</span>${cmt}`;
  }

  const reqMatch = core.match(/^(GET|POST|DELETE)\s+(\S+)(\s+HTTP\/[\d.]+)?(.*)$/);
  if (reqMatch) {
    const [, method = "", path = "", ver = "", rest = ""] = reqMatch;
    return `<span class="t-val-hi">${method}</span> <span class="t-key">${escHtml(path)}</span><span class="t-pun">${escHtml(ver)}</span>${rest ? " " + escHtml(rest.trim()) : ""}`;
  }

  const resMatch = core.match(/^(HTTP\/[\d.]+)\s+(\d{3}\s+[A-Za-z ]+?)(\s{2,}.*)?$/);
  if (resMatch) {
    const [, ver = "", status = "", rest = ""] = resMatch;
    const stCls = status.startsWith("2") ? "t-ok" : "t-err";
    const restHtml = rest.trim() ? "  " + escHtml(rest.trim()) : "";
    return `<span class="t-pun">${escHtml(ver)}</span> <span class="${stCls}">${escHtml(status.trim())}</span>${restHtml}`;
  }

  const hdrMatch = core.match(/^([A-Za-z][A-Za-z0-9-]*)\s*:\s*(.+)$/);
  if (hdrMatch) {
    const [, k = "", v = ""] = hdrMatch;
    const trimmedV = v.trim();
    const valHtml = /^[[{]/.test(trimmedV)
      ? highlightJsonLine(trimmedV)
      : `<span class="${CORE_VALUE_RE.test(trimmedV) || k === "Mcp-Name" || k === "Mcp-Method" || k === "Last-Event-ID" ? "t-val-hi" : "t-val"}">${escHtml(trimmedV)}</span>`;
    return `<span class="t-key">${escHtml(k)}</span><span class="t-pun">:</span> ${valHtml}`;
  }

  return `<span class="t-val">${escHtml(core)}</span>`;
}

export function formatWireLines(rawText: string, isError = false): string[] {
  const inputLines = rawText.split("\n");
  const outLines: string[] = [];
  let sawHttpHeader = false;

  for (const rawLine of inputLines) {
    const hasLf = rawLine.endsWith("\\n");
    const core = hasLf ? rawLine.slice(0, -2) : rawLine;
    const lfBadge = hasLf ? ` <span class="lf-badge">\\n</span>` : "";
    const trimmed = core.trim();

    if (!trimmed) {
      outLines.push("");
      continue;
    }

    const spawnMatch = trimmed.match(/^spawn\(([^,]+),\s*(\[[^\]]+\]),\s*\{\s*(.+?)\s*\}\)$/);
    if (spawnMatch) {
      const [, cmd = "", args = "", body = ""] = spawnMatch;
      outLines.push(highlightJsLine(`spawn(${cmd}, ${args}, {`));
      outLines.push(highlightJsLine(`  ${body}`));
      outLines.push(highlightJsLine(`})`) + lfBadge);
      continue;
    }

    const parsed = tryParseJson(trimmed);
    if (parsed !== null) {
      if (sawHttpHeader && outLines.length > 0 && outLines[outLines.length - 1] !== "") {
        outLines.push("");
      }
      const pretty = JSON.stringify(parsed, null, 2).split("\n");
      pretty.forEach((jl, idx) => {
        outLines.push(highlightJsonLine(jl) + (idx === pretty.length - 1 ? lfBadge : ""));
      });
      continue;
    }

    const sseDataMatch = trimmed.match(/^data\s*:\s*([[{].*)$/);
    if (sseDataMatch) {
      const jsonPart = sseDataMatch[1] ?? "";
      const sseJson = tryParseJson(jsonPart.trim());
      if (sseJson !== null && jsonPart.length > 34) {
        const pretty = JSON.stringify(sseJson, null, 2).split("\n");
        outLines.push(`<span class="t-key">data</span><span class="t-pun">:</span> ${highlightJsonLine(pretty[0] ?? "")}`);
        for (let i = 1; i < pretty.length; i++) {
          outLines.push(highlightJsonLine(pretty[i] ?? "") + (i === pretty.length - 1 ? lfBadge : ""));
        }
        continue;
      }
    }

    if (/^(GET|POST|DELETE|HTTP\/[\d.]+)\s/.test(trimmed) || /^[A-Za-z][A-Za-z0-9-]*\s*:/.test(trimmed)) {
      sawHttpHeader = true;
    }

    outLines.push(formatProtocolSingleLine(core, isError) + lfBadge);
  }

  return outLines;
}

export function computeByteLength(rawText: string): number {
  const wireText = rawText.replace(/\\n$/gm, "\n");
  return new TextEncoder().encode(wireText).length;
}
