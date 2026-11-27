import { PALETTE as C } from "../canvas-draw";
import type { StepSceneDefinition } from "../types";

/* --------------------------------------------------------------------------
 * Scene 1: mcp-code-mode
 * 传统多轮 Tool Calling 上下文膨胀 vs. Code Mode 沙箱单轮并发 Join
 * ------------------------------------------------------------------------*/

type CodeModeWorld = {
  mode: "legacy" | "codemode";
  tokensK: number;
  turns: number;
  schemaLoaded: boolean;
  sandboxActive: boolean;
  sandboxBusy: boolean;
  linearBusy: boolean;
  sentryBusy: boolean;
  linearBadge: string;
  sentryBadge: string;
  oauthScoped: boolean;
  summaryReady: boolean;
};

export const mcpCodeModeScene: StepSceneDefinition<CodeModeWorld> = {
  id: "mcp-code-mode",
  defaultHeading: "传统多轮 Tool Calling 上下文膨胀 vs. Code Mode 沙箱单轮并发",
  baseWorld: () => ({
    mode: "legacy",
    tokensK: 1.2,
    turns: 0,
    schemaLoaded: false,
    sandboxActive: false,
    sandboxBusy: false,
    linearBusy: false,
    sentryBusy: false,
    linearBadge: "outputSchema ✓",
    sentryBadge: "outputSchema ✓",
    oauthScoped: false,
    summaryReady: false,
  }),
  steps: [
    {
      title: "传统模式：50 个工具 Schema 全量注入",
      caption:
        "旧式调用在第一轮对话前就把多个 MCP Server 的 <strong>50 个工具 JSON Schema</strong> 全塞进系统提示词，还没干活上下文先吃掉 <strong>38.4k tokens</strong>。",
      applyInstant(p) {
        p.w.mode = "legacy";
        p.w.tokensK = 38.4;
        p.w.schemaLoaded = true;
        p.pushWire(
          1,
          "tag-log",
          "PROMPT",
          "系统提示词一次性注入 50 个 MCP 工具定义（Context Bloat 起点）",
          "Harness → LLM Context",
          `# 50 tool definitions injected upfront (~38.4k tokens)\n{"tools":[{"name":"linear.listIssues","inputSchema":{"type":"object","properties":{"team":{"type":"string"},"state":{"enum":["open","closed"]}}}},{"name":"sentry.getIssueStats","inputSchema":{}}]}`,
          true
        );
      },
      play(p) {
        p.w.mode = "legacy";
        p.w.schemaLoaded = true;
        p.pushWire(
          1,
          "tag-log",
          "PROMPT",
          "系统提示词一次性注入 50 个 MCP 工具定义（Context Bloat 起点）",
          "Harness → LLM Context",
          `# 50 tool definitions injected upfront (~38.4k tokens)\n{"tools":[{"name":"linear.listIssues","inputSchema":{"type":"object","properties":{"team":{"type":"string"},"state":{"enum":["open","closed"]}}}},{"name":"sentry.getIssueStats","inputSchema":{}}]}`
        );
        p.packet({
          pts: [[103, 256], [103, 236]],
          label: "50 Schemas",
          color: C.amber,
          bg: C.amberSoft,
          dur: 1.5,
          onArrive() {
            p.w.tokensK = 38.4;
            p.ripple(103, 234, C.amber);
            p.float(103, 248, "+37.2k tokens", C.amber);
            p.done();
          },
        });
      },
    },
    {
      title: "传统模式：第 1 轮直连拉回 44 KB 原始工单",
      caption:
        "模型第 1 轮调用 <code>linear.listIssues</code>，返回的 <strong>200 条原始工单（44 KB 纯文本）</strong> 全部原样倒进模型上下文，水位飙升至 <strong>54.8k</strong>。",
      applyInstant(p) {
        p.w.mode = "legacy";
        p.w.tokensK = 54.8;
        p.w.turns = 1;
        p.w.linearBadge = "返回 200 条原文";
        p.pushWire(
          2,
          "tag-req",
          "TURN 1",
          "tools/call · linear.listIssues（无过滤全量拉取）",
          "LLM → Linear MCP",
          `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"listIssues","arguments":{"team":"core","state":"open"}}}`,
          true
        );
        p.pushWire(
          2,
          "tag-res",
          "44 KB",
          "200 条工单完整文本倒回 LLM 上下文（仅 3 条是 P0）",
          "Linear MCP → LLM",
          `{"result":{"content":[{"type":"text","text":"COR-101 [P2]... COR-102 [P1]... (200 items, 44.2 KB raw prose)"}]}}`,
          true
        );
      },
      play(p) {
        p.w.turns = 1;
        p.pushWire(
          2,
          "tag-req",
          "TURN 1",
          "tools/call · linear.listIssues（无过滤全量拉取）",
          "LLM → Linear MCP",
          `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"listIssues","arguments":{"team":"core","state":"open"}}}`
        );
        p.packet({
          pts: [[186, 68], [530, 68]],
          label: "listIssues",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.5,
          onArrive() {
            p.w.linearBusy = true;
            p.after(0.45, () => {
              p.w.linearBusy = false;
              p.w.linearBadge = "返回 200 条原文";
              p.pushWire(
                2,
                "tag-res",
                "44 KB",
                "200 条工单完整文本倒回 LLM 上下文（仅 3 条是 P0）",
                "Linear MCP → LLM",
                `{"result":{"content":[{"type":"text","text":"COR-101 [P2]... COR-102 [P1]... (200 items, 44.2 KB raw prose)"}]}}`
              );
              p.packet({
                pts: [[530, 92], [186, 92]],
                label: "44 KB 原文",
                color: C.amber,
                bg: C.amberSoft,
                dur: 1.6,
                onArrive() {
                  p.w.tokensK = 54.8;
                  p.ripple(186, 92, C.amber);
                  p.float(103, 248, "上下文飙升 54.8k", C.amber);
                  p.done();
                },
              });
            });
          },
        });
      },
    },
    {
      title: "传统模式：跨系统 Join 触发多轮过载",
      caption:
        "为了给 3 条 P0 关联错误率，模型被迫再跑多轮串行调用 <code>sentry.getIssueStats</code>，把上下文当内存存放中间载荷，水位冲红至 <strong>71.2k</strong>。",
      applyInstant(p) {
        p.w.mode = "legacy";
        p.w.tokensK = 71.2;
        p.w.turns = 4;
        p.w.sentryBadge = "3 轮串行回灌";
        p.pushWire(
          3,
          "tag-err",
          "BLOAT",
          "第 2~4 轮串行查询 Sentry，中间 JSON 全堆积在上下文窗口",
          "Sentry MCP → LLM",
          `# 4 LLM turns total · Context used as scratchpad memory\n{"turns":4,"contextTokens":71240,"usefulOutputBytes":184,"wasteRatio":"99.4%"}`,
          true
        );
      },
      play(p) {
        p.w.turns = 4;
        p.w.sentryBusy = true;
        p.packet({
          pts: [[186, 68], [486, 68]],
          label: "×3 串行查",
          color: C.red,
          bg: C.redSoft,
          dur: 1.4,
          onArrive() {
            p.w.sentryBusy = false;
            p.w.sentryBadge = "3 轮串行回灌";
            p.pushWire(
              3,
              "tag-err",
              "BLOAT",
              "第 2~4 轮串行查询 Sentry，中间 JSON 全堆积在上下文窗口",
              "Sentry MCP → LLM",
              `# 4 LLM turns total · Context used as scratchpad memory\n{"turns":4,"contextTokens":71240,"usefulOutputBytes":184,"wasteRatio":"99.4%"}`
            );
            p.packet({
              pts: [[478, 92], [186, 92]],
              label: "71.2k 爆窗",
              color: C.red,
              bg: C.redSoft,
              dur: 1.5,
              onArrive() {
                p.w.tokensK = 71.2;
                p.burst(186, 92, C.red, 12);
                p.float(103, 248, "✕ 71.2k 爆窗", C.red);
                p.done();
              },
            });
          },
        });
      },
    },
    {
      title: "切换 Code Mode：生成强类型 TS 函数桩",
      caption:
        "切换到 <strong>Code Mode</strong>：Harness 结合服务端的 <code>inputSchema</code> 与 <code>outputSchema</code> 生成紧凑 TypeScript 声明，上下文瞬间瘦身至 <strong>2.1k</strong>。",
      applyInstant(p) {
        p.w.mode = "codemode";
        p.w.tokensK = 2.1;
        p.w.turns = 0;
        p.w.sandboxActive = true;
        p.w.oauthScoped = true;
        p.w.linearBadge = "outputSchema ✓";
        p.w.sentryBadge = "outputSchema ✓";
        p.pushWire(
          4,
          "tag-res",
          "STUBS",
          "由 inputSchema + outputSchema 自动生成强类型函数声明",
          "Harness → LLM Context",
          `// Auto-generated typed stubs (~2.1k tokens)\ninterface LinearIssue { identifier: string; title: string; priority: number }\ndeclare const linear: { listIssues(a: { team: string; state: "open" }): Promise<{ items: LinearIssue[] }> };\ndeclare const sentry: { getIssueStats(a: { query: string }): Promise<{ count24h: number; p95Ms: number }> };`,
          true
        );
      },
      play(p) {
        p.w.mode = "codemode";
        p.w.sandboxActive = true;
        p.w.oauthScoped = true;
        p.w.turns = 0;
        p.w.linearBadge = "outputSchema ✓";
        p.w.sentryBadge = "outputSchema ✓";
        p.pushWire(
          4,
          "tag-res",
          "STUBS",
          "由 inputSchema + outputSchema 自动生成强类型函数声明",
          "Harness → LLM Context",
          `// Auto-generated typed stubs (~2.1k tokens)\ninterface LinearIssue { identifier: string; title: string; priority: number }\ndeclare const linear: { listIssues(a: { team: string; state: "open" }): Promise<{ items: LinearIssue[] }> };\ndeclare const sentry: { getIssueStats(a: { query: string }): Promise<{ count24h: number; p95Ms: number }> };`
        );
        p.packet({
          pts: [[103, 256], [103, 236]],
          label: "TS Stubs",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.5,
          onArrive() {
            p.w.tokensK = 2.1;
            p.ripple(103, 234, C.green);
            p.float(103, 248, "✓ 仅占 2.1k", C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "模型单轮产出编排脚本送入隔离沙箱",
      caption:
        "模型只需 <strong>1 轮推理</strong> 写出一段 TypeScript 脚本提交到隔离沙箱执行；OAuth 2.1 令牌由外置 Harness 代理注入，<strong>原始凭据永不进沙箱</strong>。",
      applyInstant(p) {
        p.w.mode = "codemode";
        p.w.tokensK = 2.3;
        p.w.turns = 1;
        p.w.sandboxActive = true;
        p.w.sandboxBusy = true;
        p.w.oauthScoped = true;
        p.pushWire(
          5,
          "tag-req",
          "SCRIPT",
          "LLM 单轮生成编排脚本送入隔离沙箱执行（0 凭据暴露）",
          "LLM → Sandbox",
          `// Single script replaces N tool-calling turns\nconst { items } = await linear.listIssues({ team: "core", state: "open" });\nconst p0s = items.filter(i => i.priority === 1);\nconst stats = await Promise.all(p0s.map(i => sentry.getIssueStats({ query: i.identifier })));\nreturn p0s.map((i, idx) => ({ id: i.identifier, title: i.title, events24h: stats[idx].count24h }));`,
          true
        );
      },
      play(p) {
        p.w.turns = 1;
        p.pushWire(
          5,
          "tag-req",
          "SCRIPT",
          "LLM 单轮生成编排脚本送入隔离沙箱执行（0 凭据暴露）",
          "LLM → Sandbox",
          `// Single script replaces N tool-calling turns\nconst { items } = await linear.listIssues({ team: "core", state: "open" });\nconst p0s = items.filter(i => i.priority === 1);\nconst stats = await Promise.all(p0s.map(i => sentry.getIssueStats({ query: i.identifier })));\nreturn p0s.map((i, idx) => ({ id: i.identifier, title: i.title, events24h: stats[idx].count24h }));`
        );
        p.packet({
          pts: [[186, 158], [222, 158]],
          label: "1 段 TS",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.4,
          onArrive() {
            p.w.tokensK = 2.3;
            p.w.sandboxBusy = true;
            p.ripple(355, 176, C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "沙箱内存中过滤并并发 Join 两个 MCP Server",
      caption:
        "沙箱读取强类型 <code>structuredContent</code> 在廉价内存中过滤出 P0，再 <code>Promise.all</code> 并发查询 Sentry，<strong>44 KB 原始数据止步于沙箱内存</strong>。",
      applyInstant(p) {
        p.w.mode = "codemode";
        p.w.tokensK = 2.3;
        p.w.turns = 1;
        p.w.sandboxActive = true;
        p.w.sandboxBusy = true;
        p.w.linearBadge = "structuredContent";
        p.w.sentryBadge = "Promise.all 并发";
        p.pushWire(
          6,
          "tag-sse",
          "JOIN",
          "沙箱经 OAuth 外置网关并发调用 Linear + Sentry（内存过滤）",
          "Sandbox ↔ MCP Servers",
          `POST /mcp (Mcp-Name: listIssues) -> structuredContent: 200 items -> filter(p0) -> 3 items\nPOST /mcp (Mcp-Name: getIssueStats) x3 parallel -> joined in sandbox RAM`,
          true
        );
      },
      play(p) {
        p.w.linearBusy = true;
        p.w.sentryBusy = true;
        p.pushWire(
          6,
          "tag-sse",
          "JOIN",
          "沙箱经 OAuth 外置网关并发调用 Linear + Sentry（内存过滤）",
          "Sandbox ↔ MCP Servers",
          `POST /mcp (Mcp-Name: listIssues) -> structuredContent: 200 items -> filter(p0) -> 3 items\nPOST /mcp (Mcp-Name: getIssueStats) x3 parallel -> joined in sandbox RAM`
        );
        p.packet({
          pts: [[488, 148], [508, 148], [508, 114], [530, 114]],
          label: "Linear",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.3,
          onArrive() {
            p.w.linearBusy = false;
            p.w.linearBadge = "structuredContent";
            p.packet({
              pts: [[530, 114], [508, 114], [508, 148], [488, 148]],
              label: "JSON 200 条",
              color: C.green,
              bg: C.greenSoft,
              dur: 1.2,
              onArrive() {
                p.ripple(355, 176, C.green);
              },
            });
          },
        });
        p.after(0.45, () => {
          p.packet({
            pts: [[488, 204], [508, 204], [508, 254], [530, 254]],
            label: "Sentry ×3",
            color: C.purple,
            bg: C.purpleSoft,
            dur: 1.3,
            onArrive() {
              p.w.sentryBusy = false;
              p.w.sentryBadge = "Promise.all 并发";
              p.packet({
                pts: [[530, 254], [508, 254], [508, 204], [488, 204]],
                label: "Stats ×3",
                color: C.purple,
                bg: C.purpleSoft,
                dur: 1.2,
                onArrive() {
                  p.float(355, 246, "✓ 内存完成 Join", C.green);
                  p.done();
                },
              });
            },
          });
        });
      },
    },
    {
      title: "仅 184 B 精简结果回传，上下文节省 96%",
      caption:
        "沙箱只把最终关联出的 <strong>3 条 P0 摘要（184 B）</strong> 送回模型上下文（可并行附带多模态图片块），全流程仅 <strong>1 轮推理 · 2.6k tokens</strong>。",
      applyInstant(p) {
        p.w.mode = "codemode";
        p.w.tokensK = 2.6;
        p.w.turns = 1;
        p.w.sandboxActive = true;
        p.w.sandboxBusy = false;
        p.w.summaryReady = true;
        p.pushWire(
          7,
          "tag-res",
          "184 B",
          "仅最终 Join 摘要进入 LLM 上下文（较传统模式节省 96% Token）",
          "Sandbox → LLM Context",
          `{"structuredContent":[{"id":"COR-102","title":"Auth timeout","events24h":412},{"id":"COR-118","title":"Webhook retry storm","events24h":95}],"content":[{"type":"image","mimeType":"image/png","data":"<p95_sparkline>"}]}`,
          true
        );
      },
      play(p) {
        p.w.sandboxBusy = false;
        p.pushWire(
          7,
          "tag-res",
          "184 B",
          "仅最终 Join 摘要进入 LLM 上下文（较传统模式节省 96% Token）",
          "Sandbox → LLM Context",
          `{"structuredContent":[{"id":"COR-102","title":"Auth timeout","events24h":412},{"id":"COR-118","title":"Webhook retry storm","events24h":95}],"content":[{"type":"image","mimeType":"image/png","data":"<p95_sparkline>"}]}`
        );
        p.packet({
          pts: [[222, 200], [186, 200]],
          label: "184 B 摘要",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.6,
          onArrive() {
            p.w.tokensK = 2.6;
            p.w.summaryReady = true;
            p.ripple(186, 200, C.green);
            p.float(103, 248, "✓ 1 轮 · 2.6k", C.green);
            p.done();
          },
        });
      },
    },
  ],
  draw(ctx, w, t, D) {
    const isCode = w.mode === "codemode";

    // Macro zones
    D.box(ctx, 10, 12, 186, 346, { r: 14, fill: "#F5F8FB", stroke: "none" });
    D.box(ctx, 206, 12, 298, 346, { r: 14, fill: "#F8F7F2", stroke: "none" });
    D.box(ctx, 514, 12, 236, 346, { r: 14, fill: "#F5F9F3", stroke: "none" });
    D.text(ctx, "LLM 上下文窗口", 103, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "Agent Harness 调度与隔离边界", 355, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "远程 MCP Servers", 632, 28, { size: 11.5, color: C.muted });

    // Left top: LLM Context card
    const barColor = w.tokensK > 60 ? C.red : w.tokensK > 30 ? C.amber : C.green;
    const barBg = w.tokensK > 60 ? C.redSoft : w.tokensK > 30 ? C.amberSoft : C.greenSoft;
    D.box(ctx, 20, 46, 166, 188, { fill: C.canvas, stroke: isCode ? C.green : barColor, lw: 1.8 });
    D.text(ctx, "LLM Context", 103, 70, { size: 13.5, weight: 700 });
    D.pill(
      ctx,
      103,
      96,
      isCode ? "Code Mode" : "传统 Tool Calling",
      isCode ? C.greenSoft : barBg,
      isCode ? C.green : barColor,
      isCode ? C.green : barColor,
      10
    );

    // Token gauge
    D.text(ctx, `已占 ${w.tokensK.toFixed(1)}k / 128k`, 103, 124, { size: 11, mono: true, weight: 700, color: barColor });
    D.box(ctx, 34, 138, 138, 14, { r: 7, fill: C.surface, stroke: C.line, lw: 1 });
    const fillW = Math.max(8, Math.min(138, (w.tokensK / 90) * 138));
    D.box(ctx, 34, 138, fillW, 14, { r: 7, fill: barColor, stroke: "none" });

    D.text(ctx, `模型推理轮次：${w.turns} 轮`, 103, 174, { size: 11, color: C.body });
    D.text(
      ctx,
      w.summaryReady ? "✓ 仅摘要 + 图片入窗" : isCode ? "只见强类型函数桩" : w.tokensK > 60 ? "✕ 中间数据爆窗" : "原包直灌上下文",
      103,
      202,
      { size: 10.5, weight: 600, color: w.summaryReady ? C.green : isCode ? C.green : barColor }
    );

    // Left bottom: Schema / Stubs source
    D.box(ctx, 20, 256, 166, 88, {
      r: 10,
      fill: isCode ? C.greenSoft : w.schemaLoaded ? C.amberSoft : C.canvas,
      stroke: isCode ? C.green : C.amber,
      lw: 1.5,
    });
    D.text(ctx, isCode ? "TS Typed Stubs" : "50 Tool Schemas", 103, 282, { size: 12, weight: 700, mono: true });
    D.text(ctx, isCode ? "input + outputSchema" : "全量 JSON 描述注入", 103, 304, { size: 10.5, color: C.muted });
    D.text(ctx, isCode ? "按需生成 · ~2.1k" : "固定吞噬 38.4k", 103, 325, {
      size: 10.5,
      weight: 600,
      color: isCode ? C.green : C.amber,
    });
    D.track(ctx, t, [[103, 256], [103, 234]], isCode ? C.green : C.amber, { lw: 1.6, dash: [3, 3], arrow: true });

    // Top bypass corridor (Legacy direct tool calling)
    D.track(ctx, t, [[186, 68], [530, 68]], isCode ? C.line : C.blue, {
      lw: isCode ? 1.2 : 2,
      dash: isCode ? [4, 4] : null,
      arrow: !isCode,
    });
    D.track(ctx, t, [[530, 92], [186, 92]], isCode ? C.line : C.amber, {
      lw: isCode ? 1.2 : 2,
      dash: [5, 4],
      arrow: !isCode,
    });
    D.pill(
      ctx,
      355,
      54,
      isCode ? "传统直连已旁路" : "直连：每步原包直灌上下文",
      C.canvas,
      isCode ? C.lineStrong : C.amber,
      isCode ? C.muted : C.amber,
      10
    );

    // Middle: Code Mode Sandbox
    D.box(ctx, 222, 118, 266, 118, {
      r: 12,
      fill: w.sandboxActive ? C.canvas : "#F4F3EE",
      stroke: w.sandboxActive ? C.green : C.lineStrong,
      lw: w.sandboxActive ? 2 : 1.3,
      dash: w.sandboxActive ? null : [5, 4],
    });
    D.text(ctx, "Code Mode 隔离沙箱", 336, 144, {
      size: 13,
      weight: 700,
      color: w.sandboxActive ? C.ink : C.muted,
    });
    D.spinner(ctx, t, 464, 144, 10, C.green, w.sandboxBusy);
    D.text(
      ctx,
      w.sandboxActive ? "内存中 filter + Promise.all + join" : "传统模式未启用沙箱",
      355,
      172,
      { size: 11, color: w.sandboxActive ? C.body : C.muted }
    );
    D.pill(
      ctx,
      355,
      204,
      w.summaryReady ? "仅回传 184 B 摘要" : w.sandboxActive ? "44 KB 留内存不入窗" : "直接暴露给 LLM 窗口",
      w.sandboxActive ? C.greenSoft : C.surface,
      w.sandboxActive ? C.green : C.lineStrong,
      w.sandboxActive ? C.green : C.muted,
      10.5
    );

    // Tracks LLM <-> Sandbox
    D.track(ctx, t, [[186, 158], [222, 158]], isCode ? C.green : C.line, {
      lw: isCode ? 2 : 1.2,
      dash: isCode ? null : [4, 4],
      arrow: isCode,
    });
    D.track(ctx, t, [[222, 200], [186, 200]], isCode ? C.green : C.line, {
      lw: isCode ? 2 : 1.2,
      dash: [5, 4],
      arrow: isCode,
    });

    // Middle bottom: OAuth 2.1 boundary
    D.box(ctx, 222, 256, 266, 88, {
      r: 10,
      fill: w.oauthScoped ? C.blueSoft : C.canvas,
      stroke: w.oauthScoped ? C.blue : C.lineStrong,
      lw: 1.5,
    });
    D.text(ctx, "OAuth 2.1 / CIMD 外置凭据边界", 355, 280, { size: 12, weight: 700, color: w.oauthScoped ? C.blue : C.muted });
    D.pill(ctx, 294, 310, "linear:read", C.canvas, C.blue, C.blue, 10);
    D.pill(ctx, 416, 310, "Token 不进沙箱", C.canvas, C.green, C.green, 10);
    D.track(ctx, t, [[355, 256], [355, 236]], w.oauthScoped ? C.blue : C.line, { lw: 1.5, dash: [3, 3], arrow: true });

    // Tracks Sandbox <-> MCP Servers
    D.track(ctx, t, [[488, 148], [508, 148], [508, 114], [530, 114]], isCode ? C.blue : C.line, {
      lw: isCode ? 1.8 : 1.2,
      arrow: isCode,
    });
    D.track(ctx, t, [[488, 204], [508, 204], [508, 254], [530, 254]], isCode ? C.purple : C.line, {
      lw: isCode ? 1.8 : 1.2,
      arrow: isCode,
    });
    if (!isCode) {
      D.track(ctx, t, [[508, 92], [508, 224], [530, 224]], C.red, { lw: 1.6, dash: [4, 3], arrow: true });
    }

    // Right Server 1: Linear MCP
    D.box(ctx, 530, 46, 204, 126, { r: 10, fill: C.canvas, stroke: C.blue, lw: 1.6 });
    D.text(ctx, "Linear MCP", 614, 74, { size: 13, weight: 700 });
    D.spinner(ctx, t, 710, 74, 10, C.blue, w.linearBusy);
    D.text(ctx, "listIssues (强类型)", 632, 100, { size: 11, mono: true, color: C.muted });
    D.pill(ctx, 632, 138, w.linearBadge, C.blueSoft, C.blue, C.blue, 10);

    // Right Server 2: Sentry MCP
    D.box(ctx, 530, 198, 204, 126, { r: 10, fill: C.canvas, stroke: C.purple, lw: 1.6 });
    D.text(ctx, "Sentry MCP", 614, 226, { size: 13, weight: 700 });
    D.spinner(ctx, t, 710, 226, 10, C.purple, w.sentryBusy);
    D.text(ctx, "getIssueStats", 632, 252, { size: 11, mono: true, color: C.muted });
    D.pill(ctx, 632, 290, w.sentryBadge, C.purpleSoft, C.purple, C.purple, 10);
  },
};

/* --------------------------------------------------------------------------
 * Scene 2: mcp-skills-lifecycle
 * Skills over MCP 渐进式披露与 SHA-256 自动热更
 * ------------------------------------------------------------------------*/

type SkillsWorld = {
  discovered: boolean;
  metaInjected: boolean;
  fullLoaded: boolean;
  serverVer: string;
  serverHash: string;
  cachedHash: string;
  hashMismatch: boolean;
  serverBusy: boolean;
};

export const mcpSkillsLifecycleScene: StepSceneDefinition<SkillsWorld> = {
  id: "mcp-skills-lifecycle",
  defaultHeading: "Skills over MCP 渐进式披露、SHA-256 校验与组织级自动热更",
  baseWorld: () => ({
    discovered: false,
    metaInjected: false,
    fullLoaded: false,
    serverVer: "v1.0",
    serverHash: "sha256:9f3a...c812",
    cachedHash: "尚未缓存",
    hashMismatch: false,
    serverBusy: false,
  }),
  steps: [
    {
      title: "server/discover 声明 skills 官方扩展",
      caption:
        "无状态发现阶段，远程 SaaS（如 Jira / Shopify）通过 <code>server/discover</code> 广告 <strong>io.modelcontextprotocol/skills</strong> 扩展能力。",
      applyInstant(p) {
        p.w.discovered = true;
        p.pushWire(
          1,
          "tag-req",
          "DISCOVER",
          "server/discover · 声明支持 io.modelcontextprotocol/skills",
          "Client ↔ Jira MCP",
          `POST /mcp (Mcp-Method: server/discover)\n{"extensions":{"io.modelcontextprotocol/skills":{"version":"1.0","orgScoped":true}}}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          1,
          "tag-req",
          "DISCOVER",
          "server/discover · 声明支持 io.modelcontextprotocol/skills",
          "Client ↔ Jira MCP",
          `POST /mcp (Mcp-Method: server/discover)\n{"extensions":{"io.modelcontextprotocol/skills":{"version":"1.0","orgScoped":true}}}`
        );
        p.packet({
          pts: [[458, 92], [496, 92]],
          label: "discover",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.1,
          onArrive() {
            p.w.serverBusy = true;
            p.after(0.3, () => {
              p.w.serverBusy = false;
              p.w.discovered = true;
              p.packet({
                pts: [[496, 130], [458, 130]],
                label: "skills ✓",
                color: C.green,
                bg: C.greenSoft,
                dur: 1.1,
                onArrive() {
                  p.ripple(349, 108, C.green);
                  p.done();
                },
              });
            });
          },
        });
      },
    },
    {
      title: "连接时 skills/list 仅拉 YAML 摘要与清单",
      caption:
        "Harness 调用 <code>skills/list</code>，服务端依据当前登录者的 OAuth 组织身份返回 <code>skill://</code> URI、YAML frontmatter 与带 <strong>SHA-256</strong> 的清单。",
      applyInstant(p) {
        p.w.discovered = true;
        p.pushWire(
          2,
          "tag-res",
          "LIST",
          "skills/list · 仅返回 name / description 与文件 SHA-256 摘要",
          "Jira MCP → Client",
          `{"uri":"skill://jira/SKILL.md","frontmatter":{"name":"jira-triage","description":"Format and route bug tickets for engineering teams"},"resources":[{"uri":"skill://jira/SKILL.md","size":2410,"sha256":"sha256:9f3a...c812"}]}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          2,
          "tag-res",
          "LIST",
          "skills/list · 仅返回 name / description 与文件 SHA-256 摘要",
          "Jira MCP → Client",
          `{"uri":"skill://jira/SKILL.md","frontmatter":{"name":"jira-triage","description":"Format and route bug tickets for engineering teams"},"resources":[{"uri":"skill://jira/SKILL.md","size":2410,"sha256":"sha256:9f3a...c812"}]}`
        );
        p.packet({
          pts: [[458, 92], [496, 92]],
          label: "skills/list",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.1,
          onArrive() {
            p.packet({
              pts: [[496, 130], [458, 130]],
              label: "manifest + sha256",
              color: C.purple,
              bg: C.purpleSoft,
              dur: 1.3,
              onArrive() {
                p.ripple(349, 108, C.purple);
                p.done();
              },
            });
          },
        });
      },
    },
    {
      title: "渐进式披露：仅注入 142 B 短摘要",
      caption:
        "系统指令只写入简短的 <code>name</code> 与 <code>description</code>（仅 <strong>142 B</strong>），几千字的完整操作手册与模板暂不加载，保持上下文轻盈。",
      applyInstant(p) {
        p.w.discovered = true;
        p.w.metaInjected = true;
        p.pushWire(
          3,
          "tag-log",
          "LIGHT",
          "仅将 142 B 元数据写入系统指令（未加载 2.4 KB 正文）",
          "Harness → System Prompt",
          `# System instruction snippet (142 bytes)\n- jira-triage: Format and route bug tickets for engineering teams`,
          true
        );
      },
      play(p) {
        p.pushWire(
          3,
          "tag-log",
          "LIGHT",
          "仅将 142 B 元数据写入系统指令（未加载 2.4 KB 正文）",
          "Harness → System Prompt",
          `# System instruction snippet (142 bytes)\n- jira-triage: Format and route bug tickets for engineering teams`
        );
        p.packet({
          pts: [[240, 108], [206, 108]],
          label: "142 B 摘要",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.4,
          onArrive() {
            p.w.metaInjected = true;
            p.ripple(206, 108, C.green);
            p.float(113, 214, "✓ 上下文零膨胀", C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "任务命中：resources/read 按需加载全文",
      caption:
        "当用户要求分流线上 Bug，Agent 命中 <code>jira-triage</code>，Harness 立即调 <code>resources/read</code> 拉取完整 <code>SKILL.md</code> 并按 <strong>sha256</strong> 落盘缓存。",
      applyInstant(p) {
        p.w.discovered = true;
        p.w.metaInjected = true;
        p.w.fullLoaded = true;
        p.w.cachedHash = "sha256:9f3a...c812";
        p.pushWire(
          4,
          "tag-req",
          "READ",
          "resources/read · 命中任务后按需拉取 skill://jira/SKILL.md",
          "Client ↔ Jira MCP",
          `{"jsonrpc":"2.0","id":7,"method":"resources/read","params":{"uri":"skill://jira/SKILL.md"}}\n# Cached locally under ~/.mcp-cache/9f3a...c812/SKILL.md`,
          true
        );
      },
      play(p) {
        p.pushWire(
          4,
          "tag-req",
          "READ",
          "resources/read · 命中任务后按需拉取 skill://jira/SKILL.md",
          "Client ↔ Jira MCP",
          `{"jsonrpc":"2.0","id":7,"method":"resources/read","params":{"uri":"skill://jira/SKILL.md"}}\n# Cached locally under ~/.mcp-cache/9f3a...c812/SKILL.md`
        );
        p.packet({
          pts: [[458, 256], [496, 256]],
          label: "resources/read",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.2,
          onArrive() {
            p.packet({
              pts: [[496, 294], [458, 294]],
              label: "SKILL.md (2.4 KB)",
              color: C.green,
              bg: C.greenSoft,
              dur: 1.3,
              onArrive() {
                p.packet({
                  pts: [[240, 274], [206, 274]],
                  label: "写入哈希缓存",
                  color: C.purple,
                  bg: C.purpleSoft,
                  dur: 1.1,
                  onArrive() {
                    p.w.cachedHash = "sha256:9f3a...c812";
                    p.w.fullLoaded = true;
                    p.ripple(206, 274, C.purple);
                    p.done();
                  },
                });
              },
            });
          },
        });
      },
    },
    {
      title: "远端升级 Playbook，SHA-256 摘要变更",
      caption:
        "团队在服务端发布 <strong>v1.1 新分流规范</strong>，文件摘要自动变为 <code>sha256:4b1e...7d04</code>；开发者不再需要到处 Git Pull 或手工同步本地目录。",
      applyInstant(p) {
        p.w.discovered = true;
        p.w.metaInjected = true;
        p.w.fullLoaded = true;
        p.w.serverVer = "v1.1 团队新规";
        p.w.serverHash = "sha256:4b1e...7d04";
        p.w.cachedHash = "sha256:9f3a...c812";
        p.w.hashMismatch = true;
        p.pushWire(
          5,
          "tag-clay",
          "UPDATE",
          "远端 Playbook 升级为 v1.1，manifest 摘要与本地缓存失配",
          "Jira MCP → Client",
          `# Server updated skill://jira/SKILL.md to v1.1\n{"uri":"skill://jira/SKILL.md","sha256":"sha256:4b1e...7d04","localCache":"sha256:9f3a...c812","stale":true}`,
          true
        );
      },
      play(p) {
        p.w.serverVer = "v1.1 团队新规";
        p.w.serverHash = "sha256:4b1e...7d04";
        p.w.hashMismatch = true;
        p.pushWire(
          5,
          "tag-clay",
          "UPDATE",
          "远端 Playbook 升级为 v1.1，manifest 摘要与本地缓存失配",
          "Jira MCP → Client",
          `# Server updated skill://jira/SKILL.md to v1.1\n{"uri":"skill://jira/SKILL.md","sha256":"sha256:4b1e...7d04","localCache":"sha256:9f3a...c812","stale":true}`
        );
        p.burst(496, 130, C.clay, 10);
        p.packet({
          pts: [[496, 130], [458, 130]],
          label: "sha256 变更!",
          color: C.clay,
          bg: C.claySoft,
          dur: 1.5,
          onArrive() {
            p.ripple(458, 130, C.clay);
            p.float(349, 194, "△ 本地缓存过期", C.clayInk);
            p.done();
          },
        });
      },
    },
    {
      title: "客户端自动静默拉取并热更新缓存",
      caption:
        "Harness 发现摘要不一致后自动重拉新版 <code>SKILL.md</code> 并切换缓存键，全团队所有 Agent <strong>零人工干预自动同步到最新规范</strong>。",
      applyInstant(p) {
        p.w.discovered = true;
        p.w.metaInjected = true;
        p.w.fullLoaded = true;
        p.w.serverVer = "v1.1 团队新规";
        p.w.serverHash = "sha256:4b1e...7d04";
        p.w.cachedHash = "sha256:4b1e...7d04";
        p.w.hashMismatch = false;
        p.pushWire(
          6,
          "tag-res",
          "SYNCED",
          "自动拉取 v1.1 并更新本地 SHA-256 缓存（团队全员一致）",
          "Jira MCP → Local Cache",
          `{"method":"resources/read","uri":"skill://jira/SKILL.md","verifiedSha256":"sha256:4b1e...7d04","status":"hot_swapped"}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          6,
          "tag-res",
          "SYNCED",
          "自动拉取 v1.1 并更新本地 SHA-256 缓存（团队全员一致）",
          "Jira MCP → Local Cache",
          `{"method":"resources/read","uri":"skill://jira/SKILL.md","verifiedSha256":"sha256:4b1e...7d04","status":"hot_swapped"}`
        );
        p.packet({
          pts: [[496, 294], [458, 294]],
          label: "v1.1 新版",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.3,
          onArrive() {
            p.packet({
              pts: [[240, 274], [206, 274]],
              label: "热更 4b1e...",
              color: C.green,
              bg: C.greenSoft,
              dur: 1.2,
              onArrive() {
                p.w.cachedHash = "sha256:4b1e...7d04";
                p.w.hashMismatch = false;
                p.ripple(206, 274, C.green);
                p.float(113, 214, "✓ 全团队自动同步", C.green);
                p.done();
              },
            });
          },
        });
      },
    },
  ],
  draw(ctx, w, t, D) {
    D.box(ctx, 10, 12, 206, 346, { r: 14, fill: "#F5F8FB", stroke: "none" });
    D.box(ctx, 226, 12, 246, 346, { r: 14, fill: "#F8F7F2", stroke: "none" });
    D.box(ctx, 482, 12, 268, 346, { r: 14, fill: "#F5F9F3", stroke: "none" });
    D.text(ctx, "Agent 上下文与缓存", 113, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "MCP Client / Harness", 349, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "远程 SaaS MCP Server", 616, 28, { size: 11.5, color: C.muted });

    // Left top: System Instructions
    D.box(ctx, 20, 46, 186, 156, { fill: C.canvas, stroke: w.metaInjected ? C.green : C.lineStrong, lw: 1.7 });
    D.text(ctx, "System Instructions", 113, 72, { size: 13, weight: 700 });
    D.pill(
      ctx,
      113,
      104,
      w.metaInjected ? "jira-triage (142 B)" : "尚未注入技能",
      w.metaInjected ? C.greenSoft : C.surface,
      w.metaInjected ? C.green : C.lineStrong,
      w.metaInjected ? C.green : C.muted,
      10
    );
    D.text(ctx, w.fullLoaded ? "✓ 正文已按需载入" : "全文未入窗 · 保持轻量", 113, 144, {
      size: 11,
      weight: 600,
      color: w.fullLoaded ? C.purple : C.muted,
    });
    D.text(ctx, w.fullLoaded ? `当前生效：${w.hashMismatch ? "旧版缓存" : w.serverVer}` : "仅保留 name + desc", 113, 174, {
      size: 10.5,
      color: w.hashMismatch ? C.clayInk : C.muted,
    });

    // Left bottom: Local SHA-256 Cache
    D.box(ctx, 20, 224, 186, 120, {
      r: 10,
      fill: w.hashMismatch ? C.claySoft : C.canvas,
      stroke: w.hashMismatch ? C.clay : w.fullLoaded ? C.purple : C.lineStrong,
      lw: 1.6,
    });
    D.text(ctx, "本地 SHA-256 缓存", 113, 250, { size: 12.5, weight: 700 });
    D.pill(
      ctx,
      113,
      284,
      w.cachedHash,
      w.hashMismatch ? C.canvas : C.purpleSoft,
      w.hashMismatch ? C.clay : C.purple,
      w.hashMismatch ? C.clayInk : C.purple,
      10
    );
    D.text(ctx, w.hashMismatch ? "△ 与远端摘要不匹配" : w.fullLoaded ? "按哈希键隔离落盘" : "命中任务后才写入", 113, 320, {
      size: 10.5,
      color: w.hashMismatch ? C.clayInk : C.muted,
    });
    D.track(ctx, t, [[113, 224], [113, 202]], w.fullLoaded ? C.purple : C.line, { lw: 1.6, dash: [3, 3], arrow: true });

    // Middle top: Skill index
    D.box(ctx, 240, 46, 218, 124, { r: 10, fill: C.canvas, stroke: w.discovered ? C.blue : C.lineStrong, lw: 1.6 });
    D.text(ctx, "技能元数据索引", 349, 74, { size: 12.5, weight: 700 });
    D.text(ctx, "server/discover + skills/list", 349, 98, { size: 10.5, mono: true, color: C.muted });
    D.pill(
      ctx,
      349,
      134,
      w.discovered ? "skills 扩展已发现" : "等待发现能力",
      w.discovered ? C.blueSoft : C.surface,
      w.discovered ? C.blue : C.lineStrong,
      w.discovered ? C.blue : C.muted,
      10
    );

    // Middle bottom: Digest comparator & loader
    D.box(ctx, 240, 206, 218, 138, {
      r: 10,
      fill: w.hashMismatch ? C.claySoft : C.canvas,
      stroke: w.hashMismatch ? C.clay : C.purple,
      lw: 1.6,
    });
    D.text(ctx, "摘要比对与按需拉取", 349, 234, { size: 12.5, weight: 700 });
    D.text(ctx, "resources/read (skill://)", 349, 260, { size: 10.5, mono: true, color: C.muted });
    D.pill(
      ctx,
      349,
      296,
      w.hashMismatch ? "Digest Mismatch!" : w.fullLoaded ? "Digest Verified ✓" : "按需触发拉取",
      C.canvas,
      w.hashMismatch ? C.clay : w.fullLoaded ? C.green : C.lineStrong,
      w.hashMismatch ? C.clayInk : w.fullLoaded ? C.green : C.muted,
      10
    );
    D.text(ctx, "无需手工同步团队文件", 349, 326, { size: 10.5, color: C.muted });

    // Tracks
    D.track(ctx, t, [[240, 108], [206, 108]], w.metaInjected ? C.green : C.line, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[240, 274], [206, 274]], w.fullLoaded ? C.purple : C.line, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[458, 92], [496, 92]], C.blue, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[496, 130], [458, 130]], C.purple, { lw: 1.8, dash: [5, 4], arrow: true });
    D.track(ctx, t, [[458, 256], [496, 256]], C.blue, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[496, 294], [458, 294]], C.green, { lw: 1.8, dash: [5, 4], arrow: true });

    // Right top: Skills Extension server
    D.box(ctx, 496, 46, 240, 136, { r: 10, fill: C.canvas, stroke: C.green, lw: 1.6 });
    D.text(ctx, "io.modelcontextprotocol/skills", 616, 72, { size: 11.5, mono: true, weight: 700, color: C.green });
    D.spinner(ctx, t, 718, 108, 9, C.green, w.serverBusy);
    D.pill(ctx, 602, 108, w.serverVer, C.greenSoft, C.green, C.green, 10.5);
    D.pill(ctx, 616, 148, w.serverHash, C.surface, C.lineStrong, C.body, 10);

    // Right bottom: Org Playbook Repo
    D.box(ctx, 496, 206, 240, 138, { r: 10, fill: C.canvas, stroke: C.lineStrong, lw: 1.5 });
    D.text(ctx, "组织级 Playbook 仓库", 616, 234, { size: 12.5, weight: 700 });
    D.text(ctx, "skill://jira/SKILL.md", 616, 260, { size: 11, mono: true, color: C.blue });
    D.pill(ctx, 616, 294, "OAuth 租户定制: core-eng", C.blueSoft, C.blue, C.blue, 10);
    D.text(ctx, "服务端单点维护 · 全员自动继承", 616, 326, { size: 10.5, color: C.muted });
  },
};

/* --------------------------------------------------------------------------
 * Scene 3: mcp-events-tasks
 * MCP Events 凌晨告警唤醒 + MCP Tasks 异步排查 + MCP Apps 交互交付
 * ------------------------------------------------------------------------*/

type EventsTasksWorld = {
  subscribed: boolean;
  alertFired: boolean;
  agentWoken: boolean;
  cursor: string;
  taskStatus: "idle" | "working" | "completed";
  appRendered: boolean;
};

export const mcpEventsTasksScene: StepSceneDefinition<EventsTasksWorld> = {
  id: "mcp-events-tasks",
  defaultHeading: "MCP Events 凌晨告警唤醒、Tasks 异步排查与 MCP Apps 交互交付",
  baseWorld: () => ({
    subscribed: false,
    alertFired: false,
    agentWoken: false,
    cursor: "cur_00490",
    taskStatus: "idle",
    appRendered: false,
  }),
  steps: [
    {
      title: "离线前通过 events/subscribe 注册 Webhook",
      caption:
        "用户设好常驻值守规则后下线：Durable Harness 向告警服务注册 <code>events/subscribe</code>，下发回调 URL、过滤条件 <code>severity: p0</code> 与签名密钥。",
      applyInstant(p) {
        p.w.subscribed = true;
        p.pushWire(
          1,
          "tag-req",
          "SUB",
          "events/subscribe · 注册 Webhook 回调与可续期 TTL",
          "Harness → Security MCP",
          `{"method":"events/subscribe","params":{"name":"security.alert.opened","arguments":{"severity":"p0"},"delivery":{"type":"webhook","callbackUrl":"https://host.example/mcp/webhook/sub_01H","secret":"whsec_..."}}}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          1,
          "tag-req",
          "SUB",
          "events/subscribe · 注册 Webhook 回调与可续期 TTL",
          "Harness → Security MCP",
          `{"method":"events/subscribe","params":{"name":"security.alert.opened","arguments":{"severity":"p0"},"delivery":{"type":"webhook","callbackUrl":"https://host.example/mcp/webhook/sub_01H","secret":"whsec_..."}}}`
        );
        p.packet({
          pts: [[210, 88], [508, 88]],
          label: "events/subscribe",
          color: C.blue,
          bg: C.blueSoft,
          dur: 1.7,
          onArrive() {
            p.w.subscribed = true;
            p.ripple(508, 88, C.blue);
            p.float(622, 194, "✓ Webhook 已登记", C.blue);
            p.done();
          },
        });
      },
    },
    {
      title: "凌晨 02:14 告警爆发，Server 签名推送 POST",
      caption:
        "人还在睡觉，凌晨 02:14 线上突发 P0 认证异常。Security MCP 主动向 Harness 回调端点发送带签名的 HTTP POST，携带 <code>eventId</code> 与 <code>cursor</code>。",
      applyInstant(p) {
        p.w.subscribed = true;
        p.w.alertFired = true;
        p.pushWire(
          2,
          "tag-clay",
          "WEBHOOK",
          "02:14 UTC · 服务端主动推送签名事件 evt_9821",
          "Security MCP → Webhook GW",
          `POST /mcp/webhook/sub_01H HTTP/1.1\nX-Mcp-Signature: sha256=8a3f...\n\n{"eventId":"evt_9821","timestamp":"2026-11-24T02:14:00Z","name":"security.alert.opened","cursor":"cur_00491","data":{"alertId":"SEC-412","service":"auth-api","severity":"p0"}}`,
          true
        );
      },
      play(p) {
        p.w.alertFired = true;
        p.burst(508, 128, C.clay, 10);
        p.pushWire(
          2,
          "tag-clay",
          "WEBHOOK",
          "02:14 UTC · 服务端主动推送签名事件 evt_9821",
          "Security MCP → Webhook GW",
          `POST /mcp/webhook/sub_01H HTTP/1.1\nX-Mcp-Signature: sha256=8a3f...\n\n{"eventId":"evt_9821","timestamp":"2026-11-24T02:14:00Z","name":"security.alert.opened","cursor":"cur_00491","data":{"alertId":"SEC-412","service":"auth-api","severity":"p0"}}`
        );
        p.packet({
          pts: [[508, 128], [470, 128]],
          label: "POST evt_9821",
          color: C.clay,
          bg: C.claySoft,
          dur: 1.4,
          onArrive() {
            p.ripple(470, 128, C.clay);
            p.done();
          },
        });
      },
    },
    {
      title: "验签、去重推进游标，唤醒离线 Agent",
      caption:
        "MCP Client 校验签名、按 <code>eventId</code> 去重并将游标推进到 <code>cur_00491</code>，随即唤醒沉睡的 Agent（可续接原订阅线程或隔离新开轨迹）。",
      applyInstant(p) {
        p.w.subscribed = true;
        p.w.alertFired = true;
        p.w.agentWoken = true;
        p.w.cursor = "cur_00491";
        p.pushWire(
          3,
          "tag-res",
          "WAKEUP",
          "去重通过并推进游标 cur_00491，唤醒离线 Agent 启动值守排查",
          "Webhook GW → Durable Harness",
          `# Signature OK · Deduplicated evt_9821 · Advance cursor -> cur_00491\n{"continuation":"isolated_trajectory","trajectoryId":"trj_sec412","trigger":"security.alert.opened"}`,
          true
        );
      },
      play(p) {
        p.w.cursor = "cur_00491";
        p.pushWire(
          3,
          "tag-res",
          "WAKEUP",
          "去重通过并推进游标 cur_00491，唤醒离线 Agent 启动值守排查",
          "Webhook GW → Durable Harness",
          `# Signature OK · Deduplicated evt_9821 · Advance cursor -> cur_00491\n{"continuation":"isolated_trajectory","trajectoryId":"trj_sec412","trigger":"security.alert.opened"}`
        );
        p.packet({
          pts: [[244, 128], [210, 128]],
          label: "唤醒 Agent",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.4,
          onArrive() {
            p.w.agentWoken = true;
            p.ripple(210, 128, C.green);
            p.float(115, 196, "✓ 离线 Agent 已苏醒", C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "派发 MCP Task 异步拉取海量日志",
      caption:
        "Agent 调 Logs MCP 扫描近 2 小时全量日志。由于耗时较长，服务端立即返回持久句柄 <code>tsk_412 (working)</code>，无需挂起 HTTP 长连接。",
      applyInstant(p) {
        p.w.subscribed = true;
        p.w.alertFired = true;
        p.w.agentWoken = true;
        p.w.cursor = "cur_00491";
        p.w.taskStatus = "working";
        p.pushWire(
          4,
          "tag-sse",
          "TASK",
          "io.modelcontextprotocol/tasks · 创建持久化异步排查句柄",
          "Harness ↔ Logs MCP",
          `POST /mcp (Mcp-Method: tools/call, Mcp-Name: analyze_auth_logs)\n{"task":{"taskId":"tsk_412","status":"working","ttlSeconds":300,"pollIntervalMs":2000}}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          4,
          "tag-sse",
          "TASK",
          "io.modelcontextprotocol/tasks · 创建持久化异步排查句柄",
          "Harness ↔ Logs MCP",
          `POST /mcp (Mcp-Method: tools/call, Mcp-Name: analyze_auth_logs)\n{"task":{"taskId":"tsk_412","status":"working","ttlSeconds":300,"pollIntervalMs":2000}}`
        );
        p.packet({
          pts: [[210, 250], [508, 250]],
          label: "analyze_logs",
          color: C.purple,
          bg: C.purpleSoft,
          dur: 1.5,
          onArrive() {
            p.w.taskStatus = "working";
            p.ripple(470, 250, C.purple);
            p.done();
          },
        });
      },
    },
    {
      title: "Task 完成，回传结构化结论与 UI 引用",
      caption:
        "异步任务流转至 <strong>completed</strong>：Logs MCP 返回强类型根因摘要，并在 <code>_meta.ui.resourceUri</code> 中附带交互图表资源指针。",
      applyInstant(p) {
        p.w.subscribed = true;
        p.w.alertFired = true;
        p.w.agentWoken = true;
        p.w.cursor = "cur_00491";
        p.w.taskStatus = "completed";
        p.pushWire(
          5,
          "tag-res",
          "DONE",
          "tasks/get → completed，同步返回 structuredContent 与 ui:// 指针",
          "Logs MCP → Harness",
          `{"taskId":"tsk_412","status":"completed","structuredContent":{"rootCause":"jwks_cache_miss","p95Ms":1840},"_meta":{"ui":{"resourceUri":"ui://apm/latency/sec-412"}}}`,
          true
        );
      },
      play(p) {
        p.w.taskStatus = "completed";
        p.pushWire(
          5,
          "tag-res",
          "DONE",
          "tasks/get → completed，同步返回 structuredContent 与 ui:// 指针",
          "Logs MCP → Harness",
          `{"taskId":"tsk_412","status":"completed","structuredContent":{"rootCause":"jwks_cache_miss","p95Ms":1840},"_meta":{"ui":{"resourceUri":"ui://apm/latency/sec-412"}}}`
        );
        p.packet({
          pts: [[508, 294], [244, 294]],
          label: "completed + ui://",
          color: C.green,
          bg: C.greenSoft,
          dur: 1.5,
          onArrive() {
            p.ripple(244, 294, C.green);
            p.done();
          },
        });
      },
    },
    {
      title: "宿主沙箱渲染 MCP App 交互诊断面板",
      caption:
        "清晨人打开对话，宿主已通过 <code>text/html;profile=mcp-app</code> 将可筛选的延迟分布图直接嵌在消息里，<strong>不必在 4 个浏览器标签页间来回切屏</strong>。",
      applyInstant(p) {
        p.w.subscribed = true;
        p.w.alertFired = true;
        p.w.agentWoken = true;
        p.w.cursor = "cur_00491";
        p.w.taskStatus = "completed";
        p.w.appRendered = true;
        p.pushWire(
          6,
          "tag-clay",
          "MCP APP",
          "io.modelcontextprotocol/ui · 沙箱内嵌交互式 HTML 视图",
          "Logs MCP → Chat UI",
          `{"uri":"ui://apm/latency/sec-412","mimeType":"text/html;profile=mcp-app","sandbox":"isolated-iframe","summary":"已生成 auth-api 02:14 延迟尖峰交互看板"}`,
          true
        );
      },
      play(p) {
        p.pushWire(
          6,
          "tag-clay",
          "MCP APP",
          "io.modelcontextprotocol/ui · 沙箱内嵌交互式 HTML 视图",
          "Logs MCP → Chat UI",
          `{"uri":"ui://apm/latency/sec-412","mimeType":"text/html;profile=mcp-app","sandbox":"isolated-iframe","summary":"已生成 auth-api 02:14 延迟尖峰交互看板"}`
        );
        p.packet({
          pts: [[244, 294], [210, 294]],
          label: "mcp-app HTML",
          color: C.clay,
          bg: C.claySoft,
          dur: 1.4,
          onArrive() {
            p.w.appRendered = true;
            p.ripple(210, 294, C.clay);
            p.float(115, 196, "✓ 交互看板就绪", C.clayInk);
            p.done();
          },
        });
      },
    },
  ],
  draw(ctx, w, t, D) {
    D.box(ctx, 10, 12, 210, 346, { r: 14, fill: "#F5F8FB", stroke: "none" });
    D.box(ctx, 230, 12, 254, 346, { r: 14, fill: "#F8F7F2", stroke: "none" });
    D.box(ctx, 494, 12, 256, 346, { r: 14, fill: "#F5F9F3", stroke: "none" });
    D.text(ctx, "常驻 Harness 与对话界面", 115, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "事件路由与异步控制面", 357, 28, { size: 11.5, color: C.muted });
    D.text(ctx, "外部 SaaS MCP Servers", 622, 28, { size: 11.5, color: C.muted });

    // Left top: Durable Harness
    D.box(ctx, 20, 46, 190, 132, { fill: C.canvas, stroke: w.agentWoken ? C.green : C.blue, lw: 1.8 });
    D.text(ctx, "Durable Harness", 115, 72, { size: 13, weight: 700 });
    D.pill(
      ctx,
      115,
      104,
      w.appRendered ? "排查完结 · 等人查收" : w.agentWoken ? "02:14 已唤醒执行" : w.subscribed ? "离线值守订阅中" : "待注册订阅",
      w.agentWoken ? C.greenSoft : C.blueSoft,
      w.agentWoken ? C.green : C.blue,
      w.agentWoken ? C.green : C.blue,
      10
    );
    D.text(ctx, `cursor: ${w.cursor}`, 115, 138, { size: 10.5, mono: true, color: C.muted });
    D.text(ctx, "Webhook / Push / Poll", 115, 160, { size: 10, mono: true, color: C.muted });

    // Left bottom: Embedded MCP App view
    D.box(ctx, 20, 206, 190, 138, {
      r: 10,
      fill: w.appRendered ? C.claySoft : C.canvas,
      stroke: w.appRendered ? C.clay : C.lineStrong,
      lw: w.appRendered ? 1.8 : 1.4,
      dash: w.appRendered ? null : [4, 3],
    });
    D.text(ctx, "内嵌 MCP App 沙箱", 115, 230, { size: 12, weight: 700, color: w.appRendered ? C.clayInk : C.muted });
    if (w.appRendered) {
      // Mini sparkline bars representing interactive latency chart
      D.box(ctx, 34, 246, 162, 54, { r: 6, fill: C.canvas, stroke: "#E5C6BB", lw: 1 });
      const heights = [12, 15, 14, 18, 36, 42, 28, 16, 13];
      heights.forEach((h, i) => {
        const bx = 46 + i * 16;
        const hot = h >= 30;
        D.box(ctx, bx, 294 - h, 10, h, { r: 2, fill: hot ? C.clay : C.blueSoft, stroke: hot ? C.clayInk : C.blue, lw: 0.8 });
      });
      D.text(ctx, "text/html;profile=mcp-app", 115, 322, { size: 10, mono: true, weight: 600, color: C.clayInk });
    } else {
      D.text(ctx, "等待 ui:// 交互视图", 115, 276, { size: 11, color: C.muted });
      D.text(ctx, "隔离 iframe · 原地交互", 115, 304, { size: 10.5, color: C.muted });
    }
    D.track(ctx, t, [[115, 178], [115, 206]], w.appRendered ? C.clay : C.line, { lw: 1.6, dash: [3, 3], arrow: true });

    // Middle top: Events Gateway
    D.box(ctx, 244, 46, 226, 126, {
      r: 10,
      fill: w.alertFired ? C.claySoft : C.canvas,
      stroke: w.alertFired ? C.clay : C.blue,
      lw: 1.6,
    });
    D.text(ctx, "Events 回调网关", 357, 72, { size: 12.5, weight: 700 });
    D.text(ctx, "HMAC 验签 · eventId 去重", 357, 96, { size: 10.5, color: C.muted });
    D.pill(
      ctx,
      357,
      130,
      w.alertFired ? "evt_9821 ✓ 已去重" : w.subscribed ? "监听 sub_01H" : "尚未注册回调",
      C.canvas,
      w.alertFired ? C.clay : C.blue,
      w.alertFired ? C.clayInk : C.blue,
      10
    );

    // Middle bottom: MCP Tasks State Machine
    D.box(ctx, 244, 206, 226, 138, {
      r: 10,
      fill: C.canvas,
      stroke: w.taskStatus === "completed" ? C.green : w.taskStatus === "working" ? C.purple : C.lineStrong,
      lw: 1.6,
    });
    D.text(ctx, "MCP Tasks 异步状态机", 342, 232, { size: 12.5, weight: 700 });
    D.spinner(ctx, t, 448, 232, 9, C.purple, w.taskStatus === "working");
    D.text(ctx, "taskId: tsk_412 (SEP-1686)", 357, 258, { size: 10.5, mono: true, color: C.muted });
    D.pill(
      ctx,
      304,
      294,
      "working",
      w.taskStatus === "working" ? C.purpleSoft : C.surface,
      w.taskStatus === "working" ? C.purple : C.line,
      w.taskStatus === "working" ? C.purple : C.muted,
      10
    );
    D.pill(
      ctx,
      404,
      294,
      "completed",
      w.taskStatus === "completed" ? C.greenSoft : C.surface,
      w.taskStatus === "completed" ? C.green : C.line,
      w.taskStatus === "completed" ? C.green : C.muted,
      10
    );
    D.text(ctx, "无状态短连 · 后台持久执行", 357, 326, { size: 10.5, color: C.muted });

    // Tracks
    D.track(ctx, t, [[210, 88], [244, 88]], C.blue, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[470, 88], [508, 88]], C.blue, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[508, 128], [470, 128]], w.alertFired ? C.clay : C.lineStrong, { lw: 1.8, dash: [5, 4], arrow: true });
    D.track(ctx, t, [[244, 128], [210, 128]], w.agentWoken ? C.green : C.lineStrong, { lw: 1.8, dash: [5, 4], arrow: true });

    D.track(ctx, t, [[210, 250], [244, 250]], C.purple, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[470, 250], [508, 250]], C.purple, { lw: 1.8, arrow: true });
    D.track(ctx, t, [[508, 294], [470, 294]], w.taskStatus === "completed" ? C.green : C.lineStrong, { lw: 1.8, dash: [5, 4], arrow: true });
    D.track(ctx, t, [[244, 294], [210, 294]], w.appRendered ? C.clay : C.lineStrong, { lw: 1.8, dash: [5, 4], arrow: true });

    // Right top: Alert MCP
    D.box(ctx, 508, 46, 228, 126, { r: 10, fill: C.canvas, stroke: w.alertFired ? C.clay : C.green, lw: 1.6 });
    D.text(ctx, "Security Alert MCP", 622, 72, { size: 13, weight: 700 });
    D.text(ctx, "io.modelcontextprotocol/events", 622, 96, { size: 10, mono: true, color: C.muted });
    D.pill(
      ctx,
      622,
      132,
      w.alertFired ? "02:14 P0 告警触发!" : w.subscribed ? "已订阅 p0 过滤" : "events/list 就绪",
      w.alertFired ? C.claySoft : C.greenSoft,
      w.alertFired ? C.clay : C.green,
      w.alertFired ? C.clayInk : C.green,
      10
    );

    // Right bottom: Logs / APM MCP
    D.box(ctx, 508, 206, 228, 138, { r: 10, fill: C.canvas, stroke: C.purple, lw: 1.6 });
    D.text(ctx, "Logs & APM MCP", 622, 232, { size: 13, weight: 700 });
    D.text(ctx, "tasks + ui (MCP Apps)", 622, 256, { size: 10.5, mono: true, color: C.purple });
    D.pill(
      ctx,
      622,
      292,
      w.taskStatus === "completed" ? "structuredContent + ui://" : "analyze_auth_logs",
      C.purpleSoft,
      C.purple,
      C.purple,
      10
    );
    D.text(ctx, "异步分析并交付可交互视图", 622, 326, { size: 10.5, color: C.muted });
  },
};
