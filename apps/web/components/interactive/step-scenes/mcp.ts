import { easeInOut, PALETTE as C, samplePath } from "../canvas-draw";
import type { Point2D, StepSceneDefinition } from "../types";

const SSE_FWD: Point2D[] = [[160, 290], [488, 290], [554, 108]];
const SSE_REV: Point2D[] = [[554, 108], [488, 290], [160, 290]];
const SH_REQ: Point2D[] = [[164, 142], [516, 142]];
const SH_RES: Point2D[] = [[516, 170], [478, 232], [164, 232]];

type StdioWorld = {
  serverBusy: boolean;
  parserError: boolean;
  inFlight: string[];
  logs: string[];
};

type SseWorld = {
  multiNode: boolean;
  sseOpen: boolean;
  sseBroken: boolean;
  gotEndpoint: boolean;
  repABusy: boolean;
};

type StatefulWorld = {
  sessionActive: boolean;
  sessionId: string;
  lastEventId: number;
  mode: "json" | "sse";
  serverBusy: boolean;
  ring: string[];
};

type StatelessWorld = {
  alive: boolean[];
  busy: boolean[];
  xray: number;
  xrayLbl: string;
  mrtr: boolean;
  sub: boolean;
};

export const mcpStdioScene: StepSceneDefinition<StdioWorld> = {
  id: "mcp-stdio",
  defaultHeading: "stdio 内核三管道并发、取消与日志污染",
  baseWorld: () => ({
    serverBusy: false,
    parserError: false,
    inFlight: [],
    logs: ["ready root=/repo"],
  }),
  steps: [
    {
      title: "spawn 绑定三管道",
      caption: "Host 通过 <strong>spawn</strong> 拉起本地子进程，建立 <code>FD 0 stdin</code>、<code>FD 1 stdout</code> 与 <code>FD 2 stderr</code> 三条内核管道。",
      applyInstant(p) {
        p.pushWire(
          1,
          "tag-log",
          "IPC",
          "拉起本地子进程并绑定三条内核匿名管道（0 网络端口）",
          "Host → OS Kernel",
          `spawn("npx", ["@mcp/server-fs"], { stdio: ["pipe", "pipe", "pipe"] })`,
          true
        );
      },
      play(p) {
        p.pushWire(
          1,
          "tag-log",
          "IPC",
          "拉起本地子进程并绑定三条内核匿名管道（0 网络端口）",
          "Host → OS Kernel",
          `spawn("npx", ["@mcp/server-fs"], { stdio: ["pipe", "pipe", "pipe"] })`
        );
        p.ripple(174, 104, C.blue);
        p.ripple(586, 184, C.green);
        p.ripple(586, 282, C.amber);
        p.after(1.0, () => p.done());
      },
    },
    {
      title: "stdin 发送慢任务 #1",
      caption: "Client 将单行 JSON-RPC <strong>#1 (scan_repo)</strong> 按 <code>\\n</code> 写入 <strong>FD 0 stdin</strong>，抵达子进程进入执行队列。",
      applyInstant(p) {
        p.w.inFlight = ["#1"];
        p.w.serverBusy = true;
        p.pushWire(
          2,
          "tag-req",
          "FD 0",
          "tools/call · scan_repo 慢任务 (id: 1)",
          "Client → Server",
          `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"scan_repo"}}\\n`,
          true
        );
      },
      play(p) {
        p.pushWire(
          2,
          "tag-req",
          "FD 0",
          "tools/call · scan_repo 慢任务 (id: 1)",
          "Client → Server",
          `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"scan_repo"}}\\n`
        );
        p.packet({
          pts: [[174, 104], [586, 104]],
          label: "scan #1\\n",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.8,
          onArrive() {
            p.w.inFlight = ["#1"];
            p.w.serverBusy = true;
            p.ripple(586, 104, C.blue);
            p.done();
          },
        });
      },
    },
    {
      title: "交错并发快任务 #2",
      caption: "不等 #1 返回，Client 在同条 <strong>FD 0 stdin</strong> 交错写入快请求 <strong>#2 (git_status)</strong>，并发队列变为 <strong>[#1 · #2]</strong>。",
      applyInstant(p) {
        p.w.inFlight = ["#1", "#2"];
        p.w.serverBusy = true;
        p.pushWire(
          3,
          "tag-req",
          "FD 0",
          "tools/call · git_status 并发交错 (id: 2)",
          "Client → Server",
          `{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"git_status"}}\\n`,
          true
        );
      },
      play(p) {
        p.pushWire(
          3,
          "tag-req",
          "FD 0",
          "tools/call · git_status 并发交错 (id: 2)",
          "Client → Server",
          `{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"git_status"}}\\n`
        );
        p.packet({
          pts: [[174, 104], [586, 104]],
          label: "git #2\\n",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.8,
          onArrive() {
            p.w.inFlight = ["#1", "#2"];
            p.w.serverBusy = true;
            p.ripple(586, 104, C.blue);
            p.done();
          },
        });
      },
    },
    {
      title: "快任务 #2 抢先乱序返回",
      caption: "快任务 <strong>#2</strong> 率先执行完，经 <strong>FD 1 stdout</strong> 乱序抢先返回结果；此时慢任务 <strong>#1</strong> 仍在队列中运行。",
      applyInstant(p) {
        p.w.inFlight = ["#1"];
        p.w.serverBusy = true;
        p.pushWire(
          4,
          "tag-res",
          "FD 1",
          "result · #2 抢先乱序返回（#1 仍在执行）",
          "Server → Client",
          `{"jsonrpc":"2.0","id":2,"result":{"text":"clean main"}}\\n`,
          true
        );
      },
      play(p) {
        p.w.inFlight = ["#1"];
        p.pushWire(
          4,
          "tag-res",
          "FD 1",
          "result · #2 抢先乱序返回（#1 仍在执行）",
          "Server → Client",
          `{"jsonrpc":"2.0","id":2,"result":{"text":"clean main"}}\\n`
        );
        p.packet({
          pts: [[586, 184], [174, 184]],
          label: "result #2\\n",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.8,
          onArrive() {
            p.ripple(174, 184, C.green);
            p.float(99, 54, "✓ #2 抢先完成", C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "发送取消通知中止 #1",
      caption: "用户决定中止慢任务 #1：Client 发 <strong>notifications/cancelled</strong>，子进程释放 #1 且不再回包。",
      applyInstant(p) {
        p.w.inFlight = [];
        p.w.serverBusy = false;
        p.pushWire(
          5,
          "tag-clay",
          "CANCEL",
          "notifications/cancelled · 中止仍在运行的 #1",
          "Client → Server",
          `{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":1}}\\n`,
          true
        );
      },
      play(p) {
        p.pushWire(
          5,
          "tag-clay",
          "CANCEL",
          "notifications/cancelled · 中止仍在运行的 #1",
          "Client → Server",
          `{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":1}}\\n`
        );
        p.packet({
          pts: [[174, 104], [586, 104]],
          label: "cancel #1",
          color: C.clay,
          bg: C.claySoft,
          dur: 1.8,
          onArrive() {
            p.w.inFlight = [];
            p.w.serverBusy = false;
            p.burst(586, 104, C.clay, 12);
            p.float(661, 56, "✕ #1 已释放", C.clayInk);
            p.done();
          },
        });
      },
    },
    {
      title: "stderr 隔离输出日志",
      caption: "Server 把调试日志写进独立的 <strong>FD 2 stderr</strong> 旁路管道，宿主单独收集显示，永不污染协议帧。",
      applyInstant(p) {
        p.w.logs.push("DEBUG latency=3.4ms");
        p.pushWire(
          6,
          "tag-log",
          "FD 2",
          "纯文本诊断日志旁路（不经 JSON 拆帧器）",
          "Server → Host Log",
          `[23:55:08] DEBUG latency=3.4ms\n# 与 FD 1 协议管道完全物理隔离`,
          true
        );
      },
      play(p) {
        p.pushWire(
          6,
          "tag-log",
          "FD 2",
          "纯文本诊断日志旁路（不经 JSON 拆帧器）",
          "Server → Host Log",
          `[23:55:08] DEBUG latency=3.4ms\n# 与 FD 1 协议管道完全物理隔离`
        );
        p.packet({
          pts: [[586, 282], [174, 282]],
          label: "DEBUG log",
          color: C.amber,
          bg: C.amberSoft,
          dur: 1.8,
          onArrive() {
            p.w.logs.push("DEBUG latency=3.4ms");
            p.ripple(174, 282, C.amber);
            p.done();
          },
        });
      },
    },
    {
      title: "踩坑：stdout 误打日志崩毁",
      caption: "<strong>高频踩坑：</strong>若误向 <strong>FD 1 stdout</strong> 打印普通文本，抵达宿主 JSON 拆帧器瞬间触发 <strong>SyntaxError</strong> 崩溃。",
      applyInstant(p) {
        p.w.parserError = true;
        p.pushWire(
          7,
          "tag-log",
          "FD 1",
          "依赖库误向 stdout 输出非 JSON 文本",
          "Server → Client",
          `Server starting on root=/repo\\n`,
          true
        );
        p.pushWire(
          7,
          "tag-err",
          "ERR",
          "宿主 JSON.parse 崩毁，协议帧同步彻底破坏",
          "Host Parser",
          `SyntaxError: Unexpected token 'S', "Server sta..." is not valid JSON\n# 修复：所有日志必须显式输出至 process.stderr`,
          true
        );
      },
      play(p) {
        p.pushWire(
          7,
          "tag-log",
          "FD 1",
          "依赖库误向 stdout 输出非 JSON 文本",
          "Server → Client",
          `Server starting on root=/repo\\n`
        );
        p.packet({
          pts: [[586, 184], [174, 184]],
          label: `"Starting..."`,
          color: C.red,
          bg: C.redSoft,
          dur: 1.85,
          shape: "corrupt",
          onArrive() {
            p.w.parserError = true;
            p.burst(174, 184, C.red, 16);
            p.float(99, 54, "✕ SyntaxError!", C.red);
            p.pushWire(
              7,
              "tag-err",
              "ERR",
              "宿主 JSON.parse 崩毁，协议帧同步彻底破坏",
              "Host Parser",
              `SyntaxError: Unexpected token 'S', "Server sta..." is not valid JSON\n# 修复：所有日志必须显式输出至 process.stderr`
            );
            p.done();
          },
        });
      },
    },
  ],
  draw(ctx, w, t, D) {
    D.box(ctx, 12, 12, 174, 346, { r: 14, fill: "#F5F8FB", stroke: "none" });
    D.box(ctx, 198, 12, 364, 346, { r: 14, fill: "#F8F7F2", stroke: "none" });
    D.box(ctx, 574, 12, 174, 346, { r: 14, fill: "#F5F9F3", stroke: "none" });
    D.text(ctx, "宿主进程 · Host", 99, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "内核匿名管道 · Local IPC（0 端口）", 380, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "子进程 · Subprocess", 661, 28, { size: 11.5, color: C.muted });

    D.box(ctx, 24, 44, 150, 156, {
      fill: w.parserError ? C.redSoft : C.canvas,
      stroke: w.parserError ? C.red : C.blue,
      lw: 1.8,
    });
    D.text(ctx, "MCP Host", 99, 76, { size: 14, weight: 700 });
    D.text(ctx, "JSON-RPC 解析器", 99, 100, { size: 11.5, color: C.muted });
    D.pill(
      ctx,
      99,
      138,
      w.parserError ? "✕ 帧损坏!" : "1:1 独占管道",
      w.parserError ? C.canvas : C.blueSoft,
      w.parserError ? C.red : C.blue,
      w.parserError ? C.red : C.blue
    );
    D.text(ctx, "按 \\n 逐行拆帧", 99, 174, { size: 11, mono: true, color: C.muted });

    D.box(ctx, 24, 218, 150, 124, { fill: C.canvas, stroke: C.amber, lw: 1.5, dash: [4, 3] });
    D.text(ctx, "stderr 调试面板", 99, 244, { size: 12.5, weight: 700 });
    D.text(ctx, (w.logs[w.logs.length - 1] ?? "").slice(0, 19), 99, 280, {
      size: 10.5,
      mono: true,
      color: C.amber,
    });
    D.text(ctx, "与协议帧物理隔离", 99, 314, { size: 11, color: C.muted });

    D.box(ctx, 214, 84, 332, 40, { r: 20, fill: C.canvas, stroke: C.blue, lw: 1.4 });
    D.track(ctx, t, [[174, 104], [586, 104]], C.blue, { lw: 2, dash: [7, 5], flow: 18, arrow: true });
    D.pill(ctx, 380, 76, "FD 0 · stdin (Client → Server)", C.blueSoft, C.blue, C.blue, 10.5);

    D.box(ctx, 214, 164, 332, 40, { r: 20, fill: C.canvas, stroke: C.green, lw: 1.4 });
    D.track(ctx, t, [[586, 184], [174, 184]], C.green, { lw: 2, dash: [7, 5], flow: 18, arrow: true });
    D.pill(ctx, 380, 156, "FD 1 · stdout (仅合法 JSON-RPC)", C.greenSoft, C.green, C.green, 10.5);

    D.box(ctx, 214, 262, 332, 40, { r: 20, fill: C.amberSoft, stroke: C.amber, lw: 1.4, dash: [4, 3] });
    D.track(ctx, t, [[586, 282], [174, 282]], C.amber, { lw: 1.6, dash: [3, 5], flow: 12, arrow: true });
    D.pill(ctx, 380, 254, "FD 2 · stderr (诊断旁路)", C.canvas, C.amber, C.amber, 10.5);

    D.box(ctx, 586, 44, 150, 298, { fill: C.canvas, stroke: C.green, lw: 1.8 });
    D.text(ctx, "MCP Server", 661, 76, { size: 14, weight: 700 });
    D.text(ctx, "本地子进程", 661, 98, { size: 11.5, color: C.muted });
    D.spinner(ctx, t, 661, 152, 17, C.green, w.serverBusy);
    D.text(ctx, w.serverBusy ? "并发执行中..." : "等待 stdin 帧", 661, 188, {
      size: 11.5,
      color: w.serverBusy ? C.green : C.muted,
    });
    D.pill(
      ctx,
      661,
      236,
      w.inFlight.length ? `队列: ${w.inFlight.join(" · ")}` : "队列: 空闲",
      C.surface,
      C.lineStrong,
      C.body
    );
    D.text(ctx, "支持交错与取消", 661, 286, { size: 11, color: C.muted });
    D.text(ctx, "EOF 即安全退出", 661, 310, { size: 11, color: C.muted });
  },
};

export const mcpSseScene: StepSceneDefinition<SseWorld> = {
  id: "mcp-sse",
  defaultHeading: "2024 HTTP+SSE 双通道、404 粘性陷阱与 60s 断流",
  baseWorld: () => ({
    multiNode: false,
    sseOpen: false,
    sseBroken: false,
    gotEndpoint: false,
    repABusy: false,
  }),
  steps: [
    {
      title: "建连常驻 GET /sse",
      caption: "Client 先发起常驻长连 <strong>GET /sse</strong>，将下行事件流死死绑定在 <strong>Replica A 进程内存</strong>中。",
      applyInstant(p) {
        p.w.sseOpen = true;
        p.pushWire(1, "tag-sse", "GET", "请求建立常驻下行 SSE 事件流", "Client → Replica A", `GET /sse HTTP/1.1\nAccept: text/event-stream`, true);
      },
      play(p) {
        p.pushWire(1, "tag-sse", "GET", "请求建立常驻下行 SSE 事件流", "Client → Replica A", `GET /sse HTTP/1.1\nAccept: text/event-stream`);
        p.packet({
          pts: SSE_FWD,
          label: "GET /sse",
          color: C.purple,
          bg: C.purpleSoft,
          dur: 1.9,
          onArrive() {
            p.w.sseOpen = true;
            p.ripple(554, 108, C.purple);
            p.done();
          },
        });
      },
    },
    {
      title: "回推首帧 event: endpoint",
      caption: "Replica A 登记内存句柄 <code>s_9f3a</code> 后，沿紫色长流回推首帧 <strong>event: endpoint</strong> 告知上行地址。",
      applyInstant(p) {
        p.w.gotEndpoint = true;
        p.pushWire(
          2,
          "tag-sse",
          "SSE",
          "首帧下发专属上行地址 /messages?sessionId=s_9f3a",
          "Replica A → Client",
          `event: endpoint\ndata: /messages?sessionId=s_9f3a`,
          true
        );
      },
      play(p) {
        p.pushWire(
          2,
          "tag-sse",
          "SSE",
          "首帧下发专属上行地址 /messages?sessionId=s_9f3a",
          "Replica A → Client",
          `event: endpoint\ndata: /messages?sessionId=s_9f3a`
        );
        p.packet({
          pts: SSE_REV,
          label: "endpoint",
          color: C.purple,
          bg: C.canvas,
          dur: 1.9,
          onArrive() {
            p.w.gotEndpoint = true;
            p.ripple(160, 290, C.purple);
            p.done();
          },
        });
      },
    },
    {
      title: "单机上行 POST /messages",
      caption: "Client 沿独立短连接发 <strong>POST /messages?sid=s_9f3a</strong>；单机直连下刚好命中持有句柄的 Replica A。",
      applyInstant(p) {
        p.w.repABusy = true;
        p.pushWire(
          3,
          "tag-req",
          "POST",
          "单机直连发送 tools/call (id: 1)",
          "Client → Replica A",
          `POST /messages?sessionId=s_9f3a HTTP/1.1\n{"jsonrpc":"2.0","id":1,"method":"tools/call"}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          3,
          "tag-req",
          "POST",
          "单机直连发送 tools/call (id: 1)",
          "Client → Replica A",
          `POST /messages?sessionId=s_9f3a HTTP/1.1\n{"jsonrpc":"2.0","id":1,"method":"tools/call"}`
        );
        p.packet({
          pts: [[160, 126], [331, 126], [476, 126], [554, 82]],
          label: "POST #1",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.85,
          onArrive() {
            p.w.repABusy = true;
            p.ripple(554, 82, C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "POST 仅返回空体 202",
      caption: "因为通道割裂，POST 响应里拿不到工具结果，服务端只能先回一个空体 <strong>HTTP 202 Accepted</strong>。",
      applyInstant(p) {
        p.pushWire(4, "tag-res", "202", "POST 通道仅回空体确认，真实结果不在此返回", "Replica A → Client", `HTTP/1.1 202 Accepted\nContent-Length: 0`, true);
      },
      play(p) {
        p.pushWire(4, "tag-res", "202", "POST 通道仅回空体确认，真实结果不在此返回", "Replica A → Client", `HTTP/1.1 202 Accepted\nContent-Length: 0`);
        p.packet({
          pts: [[554, 82], [331, 148], [160, 148]],
          label: "202 空回",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.7,
          onArrive() {
            p.ripple(160, 148, C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "结果绕行底部 SSE 推送",
      caption: "Replica A 执行完工具，再把 JSON-RPC Result 塞回底部的 <strong>GET /sse</strong> 长流异步回推给 Client。",
      applyInstant(p) {
        p.w.repABusy = false;
        p.pushWire(
          5,
          "tag-sse",
          "SSE",
          "绕行底部常驻长流异步推送工具结果 (id: 1)",
          "Replica A → Client",
          `event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"temp":22}}`,
          true
        );
      },
      play(p) {
        p.w.repABusy = false;
        p.pushWire(
          5,
          "tag-sse",
          "SSE",
          "绕行底部常驻长流异步推送工具结果 (id: 1)",
          "Replica A → Client",
          `event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"temp":22}}`
        );
        p.packet({
          pts: SSE_REV,
          label: "result #1",
          color: C.purple,
          bg: C.purpleSoft,
          dur: 1.9,
          onArrive() {
            p.ripple(160, 290, C.green);
            p.float(91, 56, "✓ 收到 #1", C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "扩容 3 副本轮询 → 404 崩溃",
      caption: "<strong>多副本灾难：</strong>切换 3 副本轮询后，<code>POST #2</code> 落到 <strong>Replica B</strong>，内存查无 SSE 句柄瞬间爆 <strong>404</strong>。",
      applyInstant(p) {
        p.w.multiNode = true;
        p.pushWire(
          6,
          "tag-req",
          "POST",
          "L7 无粘性轮询将请求打向 Replica B",
          "Client → Replica B",
          `POST /messages?sessionId=s_9f3a HTTP/1.1\n{"jsonrpc":"2.0","id":2,"method":"tools/call"}`,
          true
        );
        p.pushWire(
          6,
          "tag-err",
          "404",
          "Replica B 内存查无 s_9f3a 句柄，拒绝请求",
          "Replica B → Client",
          `HTTP/1.1 404 Not Found\n{"error":"Unknown sessionId s_9f3a on Replica B"}`,
          true
        );
      },
      play(p) {
        p.w.multiNode = true;
        p.pushWire(
          6,
          "tag-req",
          "POST",
          "L7 无粘性轮询将请求打向 Replica B",
          "Client → Replica B",
          `POST /messages?sessionId=s_9f3a HTTP/1.1\n{"jsonrpc":"2.0","id":2,"method":"tools/call"}`
        );
        p.packet({
          pts: [[160, 126], [331, 126], [476, 126], [554, 182]],
          label: "POST #2",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.75,
          onArrive() {
            p.burst(554, 182, C.red, 16);
            p.float(647, 150, "✕ 404 无句柄!", C.red);
            p.pushWire(
              6,
              "tag-err",
              "404",
              "Replica B 内存查无 s_9f3a 句柄，拒绝请求",
              "Replica B → Client",
              `HTTP/1.1 404 Not Found\n{"error":"Unknown sessionId s_9f3a on Replica B"}`
            );
            p.packet({
              pts: [[554, 182], [331, 148], [160, 148]],
              label: "404 FAIL",
              color: C.red,
              bg: C.redSoft,
              dur: 1.45,
              onArrive() {
                p.burst(160, 148, C.red, 10);
                p.done();
              },
            });
          },
        });
      },
    },
    {
      title: "代理 60s 断流 → 在途蒸发",
      caption: "<strong>代理超时灾难：</strong>常驻 <strong>GET /sse</strong> 被代理 60s 剪断，在途的 <strong>result #9</strong> 蒸发且无续传机制。",
      applyInstant(p) {
        p.w.sseOpen = false;
        p.w.sseBroken = true;
        p.pushWire(
          7,
          "tag-sse",
          "SSE",
          "Replica A 正在下行通道推送在途结果 (id: 9)",
          "Replica A → Client",
          `event: message\ndata: {"jsonrpc":"2.0","id":9,"result":{"ok":true}}`,
          true
        );
        p.pushWire(
          7,
          "tag-err",
          "RST",
          "代理 60s 空闲超时掐断连接，在途结果永久丢失",
          "Proxy ✕ Client",
          `TCP RST / 504 Gateway Timeout on GET /sse\n# 2024 规范缺少 Last-Event-ID 重放，只能重连重建会话`,
          true
        );
      },
      play(p) {
        p.pushWire(
          7,
          "tag-sse",
          "SSE",
          "Replica A 正在下行通道推送在途结果 (id: 9)",
          "Replica A → Client",
          `event: message\ndata: {"jsonrpc":"2.0","id":9,"result":{"ok":true}}`
        );
        const pkt = p.packet({ pts: SSE_REV, label: "result #9", color: C.purple, bg: C.purpleSoft, dur: 2.2 });
        p.after(1.05, () => {
          p.w.sseOpen = false;
          p.w.sseBroken = true;
          pkt.dead = true;
          const pos = samplePath(pkt.pts, easeInOut(pkt.t));
          p.burst(pos.x, pos.y, C.red, 18);
          p.float(pos.x, pos.y - 24, "✕ 结果蒸发!", C.red);
          p.pushWire(
            7,
            "tag-err",
            "RST",
            "代理 60s 空闲超时掐断连接，在途结果永久丢失",
            "Proxy ✕ Client",
            `TCP RST / 504 Gateway Timeout on GET /sse\n# 2024 规范缺少 Last-Event-ID 重放，只能重连重建会话`
          );
          p.done();
        });
      },
    },
  ],
  draw(ctx, w, t, D) {
    D.box(ctx, 12, 12, 158, 346, { r: 14, fill: "#F5F8FB", stroke: "none" });
    D.box(ctx, 182, 12, 354, 346, { r: 14, fill: "#FAF5F1", stroke: "none" });
    D.box(ctx, 546, 12, 202, 346, { r: 14, fill: "#F5F9F3", stroke: "none" });
    D.text(ctx, "客户端域", 91, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "不对称双通道 · Split HTTP+SSE", 359, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "有状态服务端集群", 647, 28, { size: 11.5, color: C.muted });

    D.box(ctx, 22, 66, 138, 248, { fill: C.canvas, stroke: C.blue, lw: 1.8 });
    D.text(ctx, "MCP Client", 91, 102, { size: 14, weight: 700 });
    D.text(ctx, "强绑两套连接", 91, 124, { size: 11.5, color: C.muted });
    const okSid = w.gotEndpoint && !w.sseBroken;
    D.pill(
      ctx,
      91,
      174,
      w.sseBroken ? "✕ SSE 断开" : okSid ? "sid: s_9f3a" : "待领地址",
      w.sseBroken ? C.redSoft : okSid ? C.purpleSoft : C.surface,
      w.sseBroken ? C.red : okSid ? C.purple : C.lineStrong,
      w.sseBroken ? C.red : okSid ? C.purple : C.muted
    );
    D.text(ctx, okSid ? "/messages?sid=…" : "需先连 /sse", 91, 224, { size: 11, mono: true, color: C.muted });

    D.box(ctx, 256, 74, 150, 112, { fill: C.canvas, stroke: w.multiNode ? C.clay : C.blue, lw: 1.8 });
    D.text(ctx, "L7 负载均衡器", 331, 102, { size: 13, weight: 700 });
    D.pill(
      ctx,
      331,
      134,
      w.multiNode ? "3副本轮询(无粘性)" : "单机直连 A",
      w.multiNode ? C.redSoft : C.greenSoft,
      w.multiNode ? C.red : C.green,
      w.multiNode ? C.red : C.green,
      10.5
    );
    D.text(ctx, w.multiNode ? "打向 Replica B/C" : "命中单一进程", 331, 166, { size: 11, color: C.muted });

    D.track(ctx, t, [[160, 126], [256, 126]], C.blue, { lw: 2, arrow: true });
    D.text(ctx, "POST /messages", 208, 108, { size: 10.5, mono: true, color: C.blue });

    const repY = [92, 192, 292];
    (w.multiNode ? [0, 1, 2] : [0]).forEach((idx) => {
      D.track(ctx, t, [[406, 126], [476, 126], [554, repY[idx]! - 10]], idx === 0 ? C.blue : "#C9C4B9", {
        lw: 1.6,
        dash: idx === 0 ? null : [4, 4],
      });
    });

    if (w.sseOpen || w.sseBroken) {
      D.wave(ctx, t, SSE_FWD, C.purple, w.sseOpen && !w.sseBroken, "GET /sse 长连接（强绑 Replica A）", { x: 332, y: 318 });
    } else {
      D.track(ctx, t, SSE_FWD, "#D4CFC4", { lw: 1.6, dash: [5, 4] });
      D.pill(ctx, 332, 290, "GET /sse (待建立)", C.canvas, C.lineStrong, C.muted, 10.5);
    }

    ["Replica A", "Replica B", "Replica C"].forEach((name, idx) => {
      const cy = repY[idx]!;
      const dim = !w.multiNode && idx > 0;
      D.box(ctx, 554, cy - 41, 186, 82, {
        fill: dim ? "#F8F7F3" : C.canvas,
        stroke: dim ? C.line : idx === 0 ? C.purple : C.lineStrong,
        lw: idx === 0 ? 1.8 : 1.4,
      });
      D.text(ctx, name, 608, cy - 16, { size: 13, weight: 700, color: dim ? C.muted : C.ink });
      D.spinner(ctx, t, 718, cy - 14, 11, C.green, idx === 0 && w.repABusy);
      const hasSess = idx === 0 && w.sseOpen && !w.sseBroken;
      D.pill(
        ctx,
        647,
        cy + 16,
        hasSess ? "内存: s_9f3a → FD" : "内存: 空 (无句柄)",
        hasSess ? C.purpleSoft : C.surface,
        hasSess ? C.purple : C.line,
        hasSess ? C.purple : C.muted,
        10.5
      );
    });
  },
};

export const mcpStatefulScene: StepSceneDefinition<StatefulWorld> = {
  id: "mcp-stateful",
  defaultHeading: "2025 单端点 /mcp 动态协商、Last-Event-ID 续传与 404 过期",
  baseWorld: () => ({
    sessionActive: false,
    sessionId: "待握手",
    lastEventId: 40,
    mode: "json",
    serverBusy: false,
    ring: [],
  }),
  steps: [
    {
      title: "OAuth + initialize 建会话",
      caption: "Client 携 OAuth 2.1 令牌向单端点 <strong>POST /mcp</strong> 握手，服务端签发 <code>sess_84d</code> 并存 Redis。",
      applyInstant(p) {
        p.w.sessionActive = true;
        p.w.sessionId = "sess_84d";
        p.pushWire(
          1,
          "tag-req",
          "INIT",
          "initialize · 携带 OAuth 2.1 受众令牌建连",
          "Client → Server",
          `POST /mcp HTTP/1.1\nAuthorization: Bearer eyJhbGci...\n{"jsonrpc":"2.0","id":1,"method":"initialize"}`,
          true
        );
        p.pushWire(1, "tag-res", "200", "签发有状态会话 ID 并写入共享 Redis", "Server → Client", `HTTP/1.1 200 OK\nMcp-Session-Id: sess_84d`, true);
      },
      play(p) {
        p.pushWire(
          1,
          "tag-req",
          "INIT",
          "initialize · 携带 OAuth 2.1 受众令牌建连",
          "Client → Server",
          `POST /mcp HTTP/1.1\nAuthorization: Bearer eyJhbGci...\n{"jsonrpc":"2.0","id":1,"method":"initialize"}`
        );
        p.packet({
          pts: SH_REQ,
          label: "initialize",
          color: C.purple,
          bg: C.purpleSoft,
          dur: 1.6,
          onArrive() {
            p.w.sessionActive = true;
            p.w.sessionId = "sess_84d";
            p.ripple(516, 142, C.purple);
            p.pushWire(1, "tag-res", "200", "签发有状态会话 ID 并写入共享 Redis", "Server → Client", `HTTP/1.1 200 OK\nMcp-Session-Id: sess_84d`);
            p.packet({
              pts: SH_RES,
              label: "sess_84d",
              color: C.green,
              bg: C.greenSoft,
              dur: 1.6,
              onArrive() {
                p.done();
              },
            });
          },
        });
      },
    },
    {
      title: "短调用直回 JSON",
      caption: "普通工具走 <strong>POST /mcp</strong>，动态协商阀判定无需推流，同连接直回 <strong>application/json</strong> 并关闭。",
      applyInstant(p) {
        p.w.mode = "json";
        p.pushWire(
          2,
          "tag-req",
          "POST",
          "普通工具调用，声明接受 JSON 或 SSE",
          "Client → Server",
          `POST /mcp HTTP/1.1\nAccept: application/json, text/event-stream\nMcp-Session-Id: sess_84d`,
          true
        );
        p.pushWire(
          2,
          "tag-res",
          "JSON",
          "同连接直出 JSON 短包并立即关闭，零常驻连接",
          "Server → Client",
          `HTTP/1.1 200 OK\nContent-Type: application/json\n{"jsonrpc":"2.0","id":2,"result":{"price":42}}`,
          true
        );
      },
      play(p) {
        p.w.mode = "json";
        p.pushWire(
          2,
          "tag-req",
          "POST",
          "普通工具调用，声明接受 JSON 或 SSE",
          "Client → Server",
          `POST /mcp HTTP/1.1\nAccept: application/json, text/event-stream\nMcp-Session-Id: sess_84d`
        );
        p.packet({
          pts: SH_REQ,
          label: "POST /mcp",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.6,
          onArrive() {
            p.w.serverBusy = true;
            p.ripple(516, 142, C.blue);
            p.after(0.4, () => {
              p.w.serverBusy = false;
              p.pushWire(
                2,
                "tag-res",
                "JSON",
                "同连接直出 JSON 短包并立即关闭，零常驻连接",
                "Server → Client",
                `HTTP/1.1 200 OK\nContent-Type: application/json\n{"jsonrpc":"2.0","id":2,"result":{"price":42}}`
              );
              p.packet({
                pts: SH_RES,
                label: "200 JSON",
                color: C.green,
                bg: C.greenSoft,
                dur: 1.6,
                onArrive() {
                  p.float(93, 108, "✓ 200 JSON", C.green);
                  p.done();
                },
              });
            });
          },
        });
      },
    },
    {
      title: "长任务动态升级 SSE",
      caption: "耗时工具将本次响应按需升级为<strong>请求级 SSE</strong>，写入 Redis 事件环并推送进度帧 <strong>#41 (30%)</strong>。",
      applyInstant(p) {
        p.w.mode = "sse";
        p.w.serverBusy = true;
        p.w.lastEventId = 41;
        p.w.ring = ["#41"];
        p.pushWire(
          3,
          "tag-req",
          "POST",
          "发起耗时工具调用 (id: 3)",
          "Client → Server",
          `POST /mcp HTTP/1.1\nMcp-Session-Id: sess_84d\n{"jsonrpc":"2.0","id":3,"method":"tools/call"}`,
          true
        );
        p.pushWire(
          3,
          "tag-clay",
          "SSE",
          "动态升级请求级 SSE 并推送首帧进度 #41",
          "Server → Client",
          `Content-Type: text/event-stream\nid: 41\ndata: {"progress":30}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          3,
          "tag-req",
          "POST",
          "发起耗时工具调用 (id: 3)",
          "Client → Server",
          `POST /mcp HTTP/1.1\nMcp-Session-Id: sess_84d\n{"jsonrpc":"2.0","id":3,"method":"tools/call"}`
        );
        p.packet({
          pts: SH_REQ,
          label: "POST (长任务)",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.55,
          onArrive() {
            p.w.mode = "sse";
            p.w.serverBusy = true;
            p.w.ring = ["#41"];
            p.ripple(516, 142, C.clay);
            p.pushWire(
              3,
              "tag-clay",
              "SSE",
              "动态升级请求级 SSE 并推送首帧进度 #41",
              "Server → Client",
              `Content-Type: text/event-stream\nid: 41\ndata: {"progress":30}`
            );
            p.packet({
              pts: SH_RES,
              label: "evt #41",
              color: C.clay,
              bg: C.claySoft,
              dur: 1.65,
              onArrive() {
                p.w.lastEventId = 41;
                p.ripple(164, 232, C.clay);
                p.done();
              },
            });
          },
        });
      },
    },
    {
      title: "弱网闪断：#42 在途丢失",
      caption: "推送 <strong>#42 (80%)</strong>（已备份 Redis 环）时弱网闪断，客户端本地游标停留在 <strong>Last-Event-ID: #41</strong>。",
      applyInstant(p) {
        p.w.ring = ["#41", "#42", "#43"];
        p.pushWire(4, "tag-clay", "SSE", "发出进度帧 #42 并同步持久化至 Redis 事件环", "Server → Client", `id: 42\ndata: {"progress":80}`, true);
        p.pushWire(
          4,
          "tag-err",
          "DROP",
          "传输中途闪断，客户端游标停留在 #41",
          "Network ✕ Drop",
          `Connection Reset while streaming event #42\n# 客户端本地保留最后已收游标 Last-Event-ID = 41`,
          true
        );
      },
      play(p) {
        p.w.ring = ["#41", "#42", "#43"];
        p.pushWire(4, "tag-clay", "SSE", "发出进度帧 #42 并同步持久化至 Redis 事件环", "Server → Client", `id: 42\ndata: {"progress":80}`);
        const doomed = p.packet({ pts: SH_RES, label: "evt #42", color: C.clay, bg: C.claySoft, dur: 2.0 });
        p.after(1.0, () => {
          doomed.dead = true;
          const pos = samplePath(doomed.pts, easeInOut(doomed.t));
          p.burst(pos.x, pos.y, C.red, 16);
          p.float(pos.x, pos.y - 22, "✕ 闪断!", C.red);
          p.pushWire(
            4,
            "tag-err",
            "DROP",
            "传输中途闪断，客户端游标停留在 #41",
            "Network ✕ Drop",
            `Connection Reset while streaming event #42\n# 客户端本地保留最后已收游标 Last-Event-ID = 41`
          );
          p.done();
        });
      },
    },
    {
      title: "凭 Last-Event-ID 重连",
      caption: "客户端沿恢复通道发 <strong>GET /mcp</strong> 并携带 <strong>Last-Event-ID: 41</strong>，服务端直查 Redis 定位断点。",
      applyInstant(p) {
        p.pushWire(
          5,
          "tag-req",
          "GET",
          "携带断点游标请求断线无损重放",
          "Client → Server",
          `GET /mcp HTTP/1.1\nMcp-Session-Id: sess_84d\nLast-Event-ID: 41`,
          true
        );
      },
      play(p) {
        p.pushWire(
          5,
          "tag-req",
          "GET",
          "携带断点游标请求断线无损重放",
          "Client → Server",
          `GET /mcp HTTP/1.1\nMcp-Session-Id: sess_84d\nLast-Event-ID: 41`
        );
        p.packet({
          pts: [[164, 304], [516, 304]],
          label: "GET Last-ID:#41",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.8,
          onArrive() {
            p.ripple(516, 304, C.amber);
            p.done();
          },
        });
      },
    },
    {
      title: "Redis 环无损补发 #42+#43",
      caption: "Redis Event Ring 命中缓存，沿恢复流补发丢失的 <strong>#42</strong> 与终帧 <strong>#43</strong>，弱网零丢失。",
      applyInstant(p) {
        p.w.lastEventId = 43;
        p.w.mode = "json";
        p.w.serverBusy = false;
        p.pushWire(
          6,
          "tag-res",
          "REPLAY",
          "Redis 事件环补发 #42 与终帧 #43，流正常关闭",
          "Redis → Client",
          `id: 42\ndata: {"progress":80}\nid: 43\ndata: {"jsonrpc":"2.0","id":3,"result":{"ok":true}}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          6,
          "tag-res",
          "REPLAY",
          "Redis 事件环补发 #42 与终帧 #43，流正常关闭",
          "Redis → Client",
          `id: 42\ndata: {"progress":80}\nid: 43\ndata: {"jsonrpc":"2.0","id":3,"result":{"ok":true}}`
        );
        p.packet({
          pts: [[516, 304], [164, 304]],
          label: "补发 #42+#43",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.85,
          onArrive() {
            p.w.lastEventId = 43;
            p.w.mode = "json";
            p.w.serverBusy = false;
            p.ripple(164, 304, C.green);
            p.float(93, 108, "✓ 续传成功", C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "痛点：会话过期 → 404",
      caption: "<strong>2025 痛点：</strong>一旦 Redis 淘汰 <code>sess_84d</code>，请求立刻回 <strong>404</strong> 迫使重握手，这也催生了 2026 去会话化。",
      applyInstant(p) {
        p.w.sessionActive = false;
        p.pushWire(7, "tag-req", "POST", "携带已在 Redis 过期的旧会话 ID 发起调用", "Client → Server", `POST /mcp HTTP/1.1\nMcp-Session-Id: sess_84d`, true);
        p.pushWire(
          7,
          "tag-err",
          "404",
          "会话已淘汰，强制客户端清空状态重走 initialize",
          "Server → Client",
          `HTTP/1.1 404 Not Found\n# 共享状态存储运维成本高 → 推动 2026 SEP-2567 去会话化`,
          true
        );
      },
      play(p) {
        p.w.sessionActive = false;
        p.pushWire(7, "tag-req", "POST", "携带已在 Redis 过期的旧会话 ID 发起调用", "Client → Server", `POST /mcp HTTP/1.1\nMcp-Session-Id: sess_84d`);
        p.packet({
          pts: SH_REQ,
          label: "POST (旧 sess)",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.6,
          onArrive() {
            p.burst(516, 142, C.red, 14);
            p.pushWire(
              7,
              "tag-err",
              "404",
              "会话已淘汰，强制客户端清空状态重走 initialize",
              "Server → Client",
              `HTTP/1.1 404 Not Found\n# 共享状态存储运维成本高 → 推动 2026 SEP-2567 去会话化`
            );
            p.packet({
              pts: SH_RES,
              label: "404 重握手",
              color: C.red,
              bg: C.redSoft,
              dur: 1.55,
              onArrive() {
                p.float(93, 108, "✕ 404 重握手", C.red);
                p.done();
              },
            });
          },
        });
      },
    },
  ],
  draw(ctx, w, t, D) {
    D.box(ctx, 12, 12, 162, 346, { r: 14, fill: "#F5F8FB", stroke: "none" });
    D.box(ctx, 186, 12, 306, 346, { r: 14, fill: "#F8F7F2", stroke: "none" });
    D.box(ctx, 504, 12, 244, 346, { r: 14, fill: "#F5F9F3", stroke: "none" });
    D.text(ctx, "客户端与 OAuth", 93, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "统一单端点边界 · /mcp", 339, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "有状态服务端与 Redis", 626, 28, { size: 11.5, color: C.muted });

    D.box(ctx, 22, 44, 142, 52, { fill: C.purpleSoft, stroke: C.purple, lw: 1.4 });
    D.text(ctx, "OAuth 2.1 AS", 93, 62, { size: 12, weight: 700, color: C.purple });
    D.text(ctx, "RFC 8707 令牌", 93, 81, { size: 10.5, color: C.muted });
    D.track(ctx, t, [[93, 96], [93, 118]], C.purple, { lw: 1.4, dash: [3, 3], arrow: true });

    D.box(ctx, 22, 118, 142, 224, { fill: C.canvas, stroke: C.blue, lw: 1.8 });
    D.text(ctx, "MCP Client", 93, 152, { size: 14, weight: 700 });
    D.text(ctx, "Accept: json/sse", 93, 174, { size: 10.5, mono: true, color: C.muted });
    const sLbl = w.sessionActive ? `Sess: ${w.sessionId}` : w.sessionId === "待握手" ? "Sess: 待握手" : "✕ 已过期";
    D.pill(
      ctx,
      93,
      218,
      sLbl,
      w.sessionActive ? C.claySoft : w.sessionId === "待握手" ? C.surface : C.redSoft,
      w.sessionActive ? C.clay : w.sessionId === "待握手" ? C.lineStrong : C.red,
      w.sessionActive ? C.clayInk : w.sessionId === "待握手" ? C.muted : C.red,
      10.5
    );
    D.pill(ctx, 93, 258, `Last-ID: #${w.lastEventId}`, C.greenSoft, C.green, C.green, 10.5);
    D.text(ctx, "单端点 POST/GET", 93, 306, { size: 10.5, mono: true, color: C.muted });

    D.track(ctx, t, [[164, 142], [244, 142]], C.blue, { lw: 2.2, arrow: true });
    D.track(ctx, t, [[434, 142], [516, 142]], C.blue, { lw: 2.2, arrow: true });
    D.text(ctx, "POST /mcp", 204, 126, { size: 10.5, mono: true, color: C.blue });

    const isSse = w.mode === "sse";
    if (isSse) {
      D.wave(ctx, t, SH_RES, C.clay, true, "动态升级: text/event-stream", { x: 339, y: 208 });
    } else {
      D.track(ctx, t, SH_RES, C.clay, { lw: 2, dash: [5, 4], arrow: true });
    }

    D.box(ctx, 244, 98, 190, 86, { r: 16, fill: isSse ? C.claySoft : C.canvas, stroke: isSse ? C.clay : C.blue, lw: 1.8 });
    D.text(ctx, "单端点动态协商阀", 339, 122, { size: 13, weight: 700 });
    D.text(ctx, isSse ? "模式：请求级 SSE 流" : "模式：JSON 短包直出", 339, 146, { size: 11.5, color: isSse ? C.clayInk : C.blue });
    D.text(ctx, "结束即关 · 无常驻", 339, 168, { size: 10.5, color: C.muted });

    D.track(ctx, t, [[164, 304], [516, 304]], C.green, { lw: 1.8, dash: [7, 4, 2, 4], arrow: true });
    D.pill(ctx, 339, 304, "GET /mcp (Last-Event-ID 续传)", C.canvas, C.green, C.green, 10.5);

    D.box(ctx, 516, 50, 220, 132, { fill: C.canvas, stroke: C.green, lw: 1.8, stack: true });
    D.text(ctx, "MCP Server (RS ×N)", 612, 82, { size: 13, weight: 700 });
    D.text(ctx, "Origin + Bearer + Session", 612, 106, { size: 11, color: C.muted });
    D.spinner(ctx, t, 712, 84, 12, C.green, w.serverBusy);
    D.pill(ctx, 626, 148, "需共享会话层同步多副本", C.amberSoft, C.amber, C.amber, 10.5);

    D.track(ctx, t, [[626, 182], [626, 218]], C.amber, { lw: 1.8, dash: [4, 3], arrow: true });
    D.box(ctx, 516, 218, 220, 124, { fill: C.amberSoft, stroke: C.amber, lw: 1.6 });
    D.text(ctx, "Redis 会话与事件环", 626, 244, { size: 12.5, weight: 700 });
    D.pill(
      ctx,
      626,
      276,
      w.sessionActive ? "sess_84d ✓ 有效" : w.sessionId === "待握手" ? "Redis: 待签发" : "sess_84d ✕ 淘汰",
      C.canvas,
      w.sessionActive ? C.green : w.sessionId === "待握手" ? C.muted : C.red,
      w.sessionActive ? C.green : w.sessionId === "待握手" ? C.muted : C.red,
      10.5
    );
    D.pill(ctx, 626, 312, w.ring.length ? `Ring: ${w.ring.join(" ")}` : "Event Ring: 待写入", C.canvas, C.amber, C.amber, 10.5);
  },
};

export const mcpStatelessScene: StepSceneDefinition<StatelessWorld> = {
  id: "mcp-stateless",
  defaultHeading: "2026 无状态网关头扫描、MRTR 宕机跨副本续办与过滤订阅",
  baseWorld: () => ({
    alive: [true, true, true],
    busy: [false, false, false],
    xray: 0,
    xrayLbl: "等待扫头…",
    mrtr: false,
    sub: false,
  }),
  steps: [
    {
      title: "零握手 + 网关 X 光扫头",
      caption: "彻底删掉握手与 <code>Session-Id</code>，首包 <strong>query_ledger</strong> 经网关头扫描直发 <strong>Replica A</strong> 并回 200。",
      applyInstant(p) {
        p.w.xrayLbl = "命中: query_ledger";
        p.pushWire(
          1,
          "tag-req",
          "POST",
          "tools/call · query_ledger 经网关头扫描直发",
          "Client → Replica A",
          `POST /mcp HTTP/1.1\nMcp-Protocol-Version: 2026-07-28\nMcp-Method: tools/call\nMcp-Name: query_ledger`,
          true
        );
        p.pushWire(
          1,
          "tag-res",
          "200",
          "零握手 1 RTT 完成响应",
          "Replica A → Client",
          `HTTP/1.1 200 OK\n{"jsonrpc":"2.0","id":1,"result":{"handledBy":"Replica A"}}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          1,
          "tag-req",
          "POST",
          "tools/call · query_ledger 经网关头扫描直发",
          "Client → Replica A",
          `POST /mcp HTTP/1.1\nMcp-Protocol-Version: 2026-07-28\nMcp-Method: tools/call\nMcp-Name: query_ledger`
        );
        p.packet({
          pts: [[152, 104], [269, 104], [442, 118], [516, 118], [538, 78]],
          label: "query_ledger",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.8,
          midAt: 0.28,
          onMid() {
            p.w.xray = 1.0;
            p.w.xrayLbl = "命中: query_ledger";
          },
          onArrive() {
            p.w.busy[0] = true;
            p.ripple(538, 78, C.green);
            p.after(0.4, () => {
              p.w.busy[0] = false;
              p.pushWire(
                1,
                "tag-res",
                "200",
                "零握手 1 RTT 完成响应",
                "Replica A → Client",
                `HTTP/1.1 200 OK\n{"jsonrpc":"2.0","id":1,"result":{"handledBy":"Replica A"}}`
              );
              p.packet({
                pts: [[538, 78], [512, 148], [152, 148]],
                label: "200 (A)",
                color: C.green,
                bg: C.greenSoft,
                dur: 1.55,
                onArrive() {
                  p.float(85, 58, "✓ A 完成", C.green);
                  p.done();
                },
              });
            });
          },
        });
      },
    },
    {
      title: "无粘性轮询落 Replica B",
      caption: "下一包 <strong>check_stock</strong> 经 L7 标准轮询自由落向 <strong>Replica B</strong>，无需任何粘性会话或 Redis 同步。",
      applyInstant(p) {
        p.w.xrayLbl = "命中: check_stock";
        p.pushWire(
          2,
          "tag-req",
          "POST",
          "tools/call · check_stock 无粘性轮询分发",
          "Client → Replica B",
          `POST /mcp HTTP/1.1\nMcp-Method: tools/call\nMcp-Name: check_stock`,
          true
        );
        p.pushWire(
          2,
          "tag-res",
          "200",
          "等价无状态副本随接随算返回",
          "Replica B → Client",
          `HTTP/1.1 200 OK\n{"jsonrpc":"2.0","id":2,"result":{"handledBy":"Replica B"}}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          2,
          "tag-req",
          "POST",
          "tools/call · check_stock 无粘性轮询分发",
          "Client → Replica B",
          `POST /mcp HTTP/1.1\nMcp-Method: tools/call\nMcp-Name: check_stock`
        );
        p.packet({
          pts: [[152, 104], [269, 104], [442, 118], [516, 118], [538, 154]],
          label: "check_stock",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.8,
          midAt: 0.28,
          onMid() {
            p.w.xray = 1.0;
            p.w.xrayLbl = "命中: check_stock";
          },
          onArrive() {
            p.w.busy[1] = true;
            p.ripple(538, 154, C.green);
            p.after(0.4, () => {
              p.w.busy[1] = false;
              p.pushWire(
                2,
                "tag-res",
                "200",
                "等价无状态副本随接随算返回",
                "Replica B → Client",
                `HTTP/1.1 200 OK\n{"jsonrpc":"2.0","id":2,"result":{"handledBy":"Replica B"}}`
              );
              p.packet({
                pts: [[538, 154], [512, 148], [152, 148]],
                label: "200 (B)",
                color: C.green,
                bg: C.greenSoft,
                dur: 1.55,
                onArrive() {
                  p.float(85, 58, "✓ B 完成", C.green);
                  p.done();
                },
              });
            });
          },
        });
      },
    },
    {
      title: "MRTR 第 1 轮：input_required",
      caption: "高危退款 <strong>refund_order</strong> 命中 Replica A，返回结构化 <strong>input_required</strong> 请用户确认 ¥500。",
      applyInstant(p) {
        p.w.xrayLbl = "命中: refund_order";
        p.w.mrtr = true;
        p.pushWire(
          3,
          "tag-req",
          "POST",
          "tools/call · refund_order 第 1 轮调用",
          "Client → Replica A",
          `POST /mcp HTTP/1.1\nMcp-Name: refund_order\n{"jsonrpc":"2.0","id":3,"params":{"amount":500}}`,
          true
        );
        p.pushWire(
          3,
          "tag-clay",
          "MRTR",
          "返回 input_required 请用户确认退款，服务端不挂起会话",
          "Replica A → Client",
          `HTTP/1.1 200 OK\n{"id":3,"result":{"status":"input_required","msg":"确认退款 ¥500?"}}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          3,
          "tag-req",
          "POST",
          "tools/call · refund_order 第 1 轮调用",
          "Client → Replica A",
          `POST /mcp HTTP/1.1\nMcp-Name: refund_order\n{"jsonrpc":"2.0","id":3,"params":{"amount":500}}`
        );
        p.packet({
          pts: [[152, 104], [269, 104], [442, 118], [516, 118], [538, 78]],
          label: "refund_order",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.75,
          midAt: 0.28,
          onMid() {
            p.w.xray = 1.0;
            p.w.xrayLbl = "命中: refund_order";
          },
          onArrive() {
            p.ripple(538, 78, C.amber);
            p.pushWire(
              3,
              "tag-clay",
              "MRTR",
              "返回 input_required 请用户确认退款，服务端不挂起会话",
              "Replica A → Client",
              `HTTP/1.1 200 OK\n{"id":3,"result":{"status":"input_required","msg":"确认退款 ¥500?"}}`
            );
            p.packet({
              pts: [[538, 78], [512, 148], [152, 148]],
              label: "input_required",
              color: C.amber,
              bg: C.amberSoft,
              dur: 1.65,
              onArrive() {
                p.w.mrtr = true;
                p.ripple(152, 148, C.amber);
                p.done();
              },
            });
          },
        });
      },
    },
    {
      title: "确认期间 Replica A 突然宕机",
      caption: "<strong>极端容灾考验：</strong>客户端弹窗请用户确认期间，处理第 1 轮的 <strong>Replica A 突发宕机离线</strong>。",
      applyInstant(p) {
        p.w.alive[0] = false;
        p.w.mrtr = true;
        p.pushWire(
          4,
          "tag-err",
          "DOWN",
          "Replica A 突发宕机，无状态客户端不受影响",
          "Cluster Event",
          `Replica A OFFLINE (POD evicted)\n# MRTR 续办载荷保存在客户端，下一轮由任意健康副本接管`,
          true
        );
      },
      play(p) {
        p.packet({
          pts: [[58, 196], [58, 236]],
          label: "弹窗确认",
          color: C.amber,
          bg: C.amberSoft,
          dur: 1.1,
          onArrive() {
            p.w.alive[0] = false;
            p.burst(638, 78, C.red, 18);
            p.float(638, 80, "✕ Replica A 宕机!", C.red);
            p.pushWire(
              4,
              "tag-err",
              "DOWN",
              "Replica A 突发宕机，无状态客户端不受影响",
              "Cluster Event",
              `Replica A OFFLINE (POD evicted)\n# MRTR 续办载荷保存在客户端，下一轮由任意健康副本接管`
            );
            p.after(0.65, () => p.done());
          },
        });
      },
    },
    {
      title: "MRTR 第 2 轮：Replica C 续办",
      caption: "用户同意后携续办载荷发新 <strong>POST /mcp</strong>，L7 自动绕过 A 交由 <strong>Replica C</strong> 无损完成退款。",
      applyInstant(p) {
        p.w.mrtr = false;
        p.pushWire(
          5,
          "tag-req",
          "POST",
          "携带用户确认载荷续办 refund_order",
          "Client → Replica C",
          `POST /mcp HTTP/1.1\nMcp-Name: refund_order\n{"id":4,"params":{"elicitation":{"approved":true}}}`,
          true
        );
        p.pushWire(
          5,
          "tag-res",
          "200",
          "Replica C 跨副本无损完成退款",
          "Replica C → Client",
          `HTTP/1.1 200 OK\n{"id":4,"result":{"status":"refunded","amount":500}}`,
          true
        );
      },
      play(p) {
        p.packet({
          pts: [[112, 236], [112, 196]],
          label: "同意 ✓",
          color: C.green,
          bg: C.greenSoft,
          dur: 0.95,
          onArrive() {
            p.w.mrtr = false;
            p.pushWire(
              5,
              "tag-req",
              "POST",
              "携带用户确认载荷续办 refund_order",
              "Client → Replica C",
              `POST /mcp HTTP/1.1\nMcp-Name: refund_order\n{"id":4,"params":{"elicitation":{"approved":true}}}`
            );
            p.packet({
              pts: [[152, 104], [269, 104], [442, 118], [516, 118], [538, 230]],
              label: "refund (续办)",
              color: C.blue,
              bg: C.blueSoft,
              dur: 1.75,
              midAt: 0.28,
              onMid() {
                p.w.xray = 1.0;
                p.w.xrayLbl = "命中: refund_order";
              },
              onArrive() {
                p.w.busy[2] = true;
                p.ripple(538, 230, C.green);
                p.after(0.4, () => {
                  p.w.busy[2] = false;
                  p.pushWire(
                    5,
                    "tag-res",
                    "200",
                    "Replica C 跨副本无损完成退款",
                    "Replica C → Client",
                    `HTTP/1.1 200 OK\n{"id":4,"result":{"status":"refunded","amount":500}}`
                  );
                  p.packet({
                    pts: [[538, 230], [512, 148], [152, 148]],
                    label: "✓ C 完成!",
                    color: C.green,
                    bg: C.greenSoft,
                    dur: 1.6,
                    onArrive() {
                      p.float(85, 58, "✓ 跨副本续办!", C.green);
                      p.done();
                    },
                  });
                });
              },
            });
          },
        });
      },
    },
    {
      title: "显式订阅 subscriptions/listen",
      caption: "取消隐式 <code>GET /mcp</code>，改由 <strong>POST subscriptions/listen</strong> 显式过滤订阅，首帧回 <strong>acknowledged</strong>。",
      applyInstant(p) {
        p.w.sub = true;
        p.pushWire(
          6,
          "tag-clay",
          "SUB",
          "显式声明仅订阅 toolsListChanged 事件",
          "Client → Gateway",
          `POST /mcp HTTP/1.1\nMcp-Method: subscriptions/listen\n{"notifications":{"toolsListChanged":true}}`,
          true
        );
        p.pushWire(
          6,
          "tag-res",
          "ACK",
          "首帧确认过滤订阅生效",
          "Gateway → Client",
          `{"jsonrpc":"2.0","method":"notifications/subscriptions/acknowledged"}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          6,
          "tag-clay",
          "SUB",
          "显式声明仅订阅 toolsListChanged 事件",
          "Client → Gateway",
          `POST /mcp HTTP/1.1\nMcp-Method: subscriptions/listen\n{"notifications":{"toolsListChanged":true}}`
        );
        p.packet({
          pts: [[152, 178], [192, 290]],
          label: "listen",
          color: C.clay,
          bg: C.claySoft,
          dur: 1.35,
          onArrive() {
            p.w.sub = true;
            p.pushWire(
              6,
              "tag-res",
              "ACK",
              "首帧确认过滤订阅生效",
              "Gateway → Client",
              `{"jsonrpc":"2.0","method":"notifications/subscriptions/acknowledged"}`
            );
            p.packet({
              pts: [[192, 290], [152, 178]],
              label: "ack ✓",
              color: C.green,
              bg: C.greenSoft,
              dur: 1.35,
              onArrive() {
                p.ripple(152, 178, C.green);
                p.done();
              },
            });
          },
        });
      },
    },
    {
      title: "过滤杂音、精准放行事件",
      caption: "未订阅的 <strong>noise 杂音</strong> 在过滤网关入口直接弹回，匹配的 <strong>toolsChanged</strong> 顺流送达 Client，关流即退订。",
      applyInstant(p) {
        p.pushWire(
          7,
          "tag-log",
          "FILTER",
          "网关拦截未订阅杂音，仅放行 toolsListChanged",
          "Event Bus → Client",
          `# Blocked: notifications/resources/updated\ndata: {"method":"notifications/tools/list_changed"}`,
          true
        );
      },
      play(p) {
        p.packet({
          pts: [[538, 306], [502, 290]],
          label: "noise ✕",
          color: C.muted,
          bg: C.surface,
          dur: 1.0,
          onArrive() {
            p.burst(502, 290, C.muted, 10);
            p.float(518, 268, "✕ 杂音拦截", C.muted);
            p.after(0.35, () => {
              p.pushWire(
                7,
                "tag-log",
                "FILTER",
                "网关拦截未订阅杂音，仅放行 toolsListChanged",
                "Event Bus → Client",
                `# Blocked: notifications/resources/updated\ndata: {"method":"notifications/tools/list_changed"}`
              );
              p.packet({
                pts: [[538, 306], [347, 290], [192, 290], [152, 178]],
                label: "toolsChanged ✓",
                color: C.clay,
                bg: C.claySoft,
                dur: 1.9,
                onArrive() {
                  p.ripple(152, 178, C.clay);
                  p.done();
                },
              });
            });
          },
        });
      },
    },
  ],
  draw(ctx, w, t, D) {
    D.box(ctx, 10, 12, 150, 346, { r: 14, fill: "#F5F8FB", stroke: "none" });
    D.box(ctx, 170, 12, 346, 346, { r: 14, fill: "#F8F7F2", stroke: "none" });
    D.box(ctx, 526, 12, 224, 346, { r: 14, fill: "#F5F9F3", stroke: "none" });
    D.text(ctx, "无状态客户端", 85, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "L7 头路由网关与无粘性轮询", 343, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "弹性无状态副本池", 638, 28, { size: 11.5, color: C.muted });

    D.box(ctx, 18, 44, 134, 152, { fill: C.canvas, stroke: C.blue, lw: 1.8 });
    D.text(ctx, "MCP Client", 85, 74, { size: 13.5, weight: 700 });
    D.text(ctx, "零握手 · 携 _meta", 85, 96, { size: 11, color: C.muted });
    D.pill(ctx, 85, 134, "无 Session-Id", C.greenSoft, C.green, C.green, 10.5);
    D.text(ctx, "自带版本与路由头", 85, 170, { size: 10.5, color: C.muted });

    D.box(ctx, 18, 236, 134, 108, { r: 12, fill: w.mrtr ? C.amberSoft : C.canvas, stroke: C.amber, lw: w.mrtr ? 2.2 : 1.5 });
    D.text(ctx, "MRTR 用户确认", 85, 264, { size: 12.5, weight: 700 });
    D.text(ctx, w.mrtr ? "等待确认 ¥500" : "响应 input_required", 85, 290, { size: 10.5, color: w.mrtr ? C.amber : C.muted });
    D.text(ctx, "确认后发新 POST", 85, 316, { size: 10.5, color: C.muted });
    D.track(ctx, t, [[58, 196], [58, 236]], C.amber, { lw: 1.6, dash: [3, 3], arrow: true });
    D.track(ctx, t, [[112, 236], [112, 196]], C.amber, { lw: 1.6, dash: [3, 3], arrow: true });

    const gwX = 192;
    const gwY = 54;
    const gwW = 154;
    const gwH = 128;
    D.box(ctx, gwX, gwY, gwW, gwH, { r: 12, fill: C.canvas, stroke: C.blue, lw: 1.8 });
    if (w.xray > 0) {
      const sy = gwY + 12 + (1 - w.xray) * (gwH - 24);
      ctx.save();
      ctx.fillStyle = "rgba(54, 105, 150, 0.14)";
      ctx.fillRect(gwX + 5, sy - 10, gwW - 10, 20);
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gwX + 6, sy);
      ctx.lineTo(gwX + gwW - 6, sy);
      ctx.stroke();
      ctx.restore();
    }
    D.text(ctx, "API 网关 · 头扫描", 269, 80, { size: 12.5, weight: 700 });
    D.text(ctx, "免解 Body 路由", 269, 102, { size: 11, color: C.muted });
    D.pill(ctx, 269, 134, w.xrayLbl, w.xray > 0 ? C.blueSoft : C.surface, C.blue, C.blue, 10);
    D.text(ctx, "SEP-2243 · RFC 9207", 269, 164, { size: 10, mono: true, color: C.muted });

    D.track(ctx, t, [[152, 104], [192, 104]], C.blue, { lw: 2, arrow: true });
    D.track(ctx, t, [[192, 148], [152, 148]], C.clay, { lw: 1.8, dash: [5, 4], arrow: true });

    D.box(ctx, 382, 70, 120, 96, { r: 16, fill: C.greenSoft, stroke: C.green, lw: 1.8 });
    D.text(ctx, "L7 轮询均衡", 442, 98, { size: 12.5, weight: 700 });
    D.text(ctx, "Round-Robin", 442, 120, { size: 11, mono: true, color: C.green });
    D.text(ctx, "零粘性自由落", 442, 144, { size: 10.5, color: C.muted });
    D.track(ctx, t, [[346, 118], [382, 118]], C.blue, { lw: 2, arrow: true });

    const repY = [78, 154, 230];
    repY.forEach((cy, idx) => {
      const al = w.alive[idx] ?? true;
      D.track(ctx, t, [[502, 118], [518, 118], [538, cy]], al ? C.green : C.line, {
        lw: al ? 1.8 : 1.2,
        dash: al ? null : [4, 4],
        arrow: al,
      });
    });

    D.box(ctx, 192, 236, 310, 108, { r: 12, fill: w.sub ? C.claySoft : C.canvas, stroke: w.sub ? C.clay : C.lineStrong, lw: 1.6 });
    D.text(ctx, "POST subscriptions/listen (过滤订阅)", 347, 260, { size: 12, weight: 700 });
    D.pill(ctx, 278, 292, "toolsListChanged", C.canvas, C.clay, C.clayInk, 10);
    D.pill(ctx, 418, 292, w.sub ? "acknowledged ✓" : "按需建流退订", C.canvas, w.sub ? C.green : C.lineStrong, w.sub ? C.green : C.muted, 10);
    D.text(ctx, "严禁推送未订阅杂音 · 关流即退订", 347, 324, { size: 10.5, color: C.muted });
    if (w.sub) {
      D.wave(ctx, t, [[152, 178], [192, 290]], C.clay, true, "", null);
      D.wave(ctx, t, [[538, 306], [502, 290]], C.clay, true, "", null);
    } else {
      D.track(ctx, t, [[152, 178], [172, 178], [172, 290], [192, 290]], C.lineStrong, { lw: 1.4, dash: [4, 3] });
    }

    ["Replica A", "Replica B", "Replica C"].forEach((name, idx) => {
      const cy = repY[idx]!;
      const al = w.alive[idx] ?? true;
      D.box(ctx, 538, cy - 32, 200, 64, {
        fill: al ? C.canvas : C.redSoft,
        stroke: al ? C.green : C.red,
        lw: 1.6,
        dash: al ? null : [5, 3],
      });
      D.text(ctx, name, 586, cy - 10, { size: 13, weight: 700, color: al ? C.ink : C.red });
      D.text(ctx, al ? "无状态等价副本" : "✕ 已宕机离线", 594, cy + 14, { size: 10.5, color: al ? C.muted : C.red });
      if (al) D.spinner(ctx, t, 714, cy, 11, C.green, Boolean(w.busy[idx]));
      else D.pill(ctx, 700, cy, "OFFLINE", C.canvas, C.red, C.red, 10);
    });

    D.box(ctx, 538, 278, 200, 66, { r: 10, fill: C.purpleSoft, stroke: C.purple, lw: 1.4 });
    D.text(ctx, "外置 Tasks & TTL 缓存", 638, 300, { size: 12, weight: 700, color: C.purple });
    D.text(ctx, "taskId: tsk_88a · 事件源", 638, 322, { size: 10.5, mono: true, color: C.muted });
  },
};
