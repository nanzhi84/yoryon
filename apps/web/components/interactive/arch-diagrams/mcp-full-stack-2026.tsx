import type { ArchCompareDiagram } from "../types";

function McpFullStack2026Svg({ uid }: { uid: string }) {
  const mBlue = `${uid}-blue`;
  const mGreen = `${uid}-green`;
  const mPurple = `${uid}-purple`;
  const mClay = `${uid}-clay`;
  const mMuted = `${uid}-muted`;

  return (
    <svg
      viewBox="0 0 1060 680"
      role="img"
      aria-label="MCP 2026 五层全景架构图：从底层传输网络、安全发现、数据契约、官方扩展到上层 Agent 运行时"
      style={{ ["--arr-muted" as string]: `url(#${mMuted})` }}
    >
      <title>MCP 2026 五层全景架构图</title>
      <defs>
        <marker id={mBlue} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#366996" />
        </marker>
        <marker id={mGreen} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#2F6B47" />
        </marker>
        <marker id={mPurple} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#64549D" />
        </marker>
        <marker id={mClay} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#B5442E" />
        </marker>
        <marker id={mMuted} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#D5D1C8" />
        </marker>
      </defs>

      {/* 5 Borderless Horizontal Layer Bands */}
      <rect x="98" y="14" width="884" height="112" rx="14" fill="#F4FAF5" />
      <rect x="98" y="148" width="884" height="114" rx="14" fill="#F7F5FC" />
      <rect x="98" y="284" width="884" height="106" rx="14" fill="#F4F8FC" />
      <rect x="98" y="412" width="884" height="106" rx="14" fill="#FCF9F2" />
      <rect x="98" y="540" width="884" height="122" rx="14" fill="#FAF6F3" />

      {/* Left Layer Labels */}
      <g className="svg-sans" textAnchor="end">
        <text x="86" y="62" fontSize="12" fontWeight="700" fill="#2F6B47" className="svg-mono">L5</text>
        <text x="86" y="79" fontSize="11.5" fontWeight="600" fill="#47443F">Agent 运行时</text>

        <text x="86" y="198" fontSize="12" fontWeight="700" fill="#64549D" className="svg-mono">L4</text>
        <text x="86" y="215" fontSize="11.5" fontWeight="600" fill="#47443F">官方扩展层</text>

        <text x="86" y="330" fontSize="12" fontWeight="700" fill="#366996" className="svg-mono">L3</text>
        <text x="86" y="347" fontSize="11.5" fontWeight="600" fill="#47443F">数据契约层</text>

        <text x="86" y="458" fontSize="12" fontWeight="700" fill="#9B6618" className="svg-mono">L2</text>
        <text x="86" y="475" fontSize="11.5" fontWeight="600" fill="#47443F">发现与治理</text>

        <text x="86" y="594" fontSize="12" fontWeight="700" fill="#B5442E" className="svg-mono">L1</text>
        <text x="86" y="611" fontSize="11.5" fontWeight="600" fill="#47443F">传输底座层</text>
      </g>

      {/* Right Chapter Attribution Pills */}
      <g className="svg-sans">
        <rect x="994" y="46" width="54" height="46" rx="8" fill="#EBF4EC" stroke="#B2D3BC" strokeWidth="1" />
        <text x="1021" y="66" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#2F6B47">篇 2+3</text>
        <text x="1021" y="82" textAnchor="middle" fontSize="9.5" fill="#436951">运行时</text>

        <rect x="994" y="182" width="54" height="46" rx="8" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" />
        <text x="1021" y="202" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#64549D">篇 3</text>
        <text x="1021" y="218" textAnchor="middle" fontSize="9.5" fill="#5D5188">扩展体系</text>

        <rect x="994" y="314" width="54" height="46" rx="8" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" />
        <text x="1021" y="334" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#366996">篇 2</text>
        <text x="1021" y="350" textAnchor="middle" fontSize="9.5" fill="#4C6478">契约范式</text>

        <rect x="994" y="442" width="54" height="46" rx="8" fill="#F9F1DF" stroke="#E2C78F" strokeWidth="1" />
        <text x="1021" y="462" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#9B6618">篇 1~3</text>
        <text x="1021" y="478" textAnchor="middle" fontSize="9.5" fill="#8C5B14">横切面</text>

        <rect x="994" y="578" width="54" height="46" rx="8" fill="#FAF0ED" stroke="#E5B7AF" strokeWidth="1" />
        <text x="1021" y="598" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#B5442E">篇 1</text>
        <text x="1021" y="614" textAnchor="middle" fontSize="9.5" fill="#7D564E">网络传输</text>
      </g>

      {/* L5: AGENT RUNTIME & MULTI-AGENT */}
      <g className="f-item" data-lenses="all contract">
        <rect x="114" y="28" width="272" height="84" rx="10" fill="#FFFFFF" stroke="#8FB99C" strokeWidth="1.6" className="n-card" />
        <text x="250" y="52" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">Code Mode 沙箱执行引擎</text>
        <text x="250" y="72" textAnchor="middle" fontSize="11" fill="#3F604B" className="svg-mono n-sub">TS Stubs · 单轮并发 Join</text>
        <rect x="158" y="83" width="184" height="20" rx="10" fill="#EDF5EE" stroke="#B2D3BC" strokeWidth="1" className="n-pill-bg" />
        <text x="250" y="96.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2F6B47" className="svg-sans n-pill-txt">Claude Code / Codex / OpenCode</text>
      </g>

      <g className="f-item" data-lenses="all extensions">
        <rect x="404" y="28" width="272" height="84" rx="10" fill="#FFFFFF" stroke="#8FB99C" strokeWidth="1.6" className="n-card" />
        <text x="540" y="52" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">Always-on 离线唤醒与轨迹续接</text>
        <text x="540" y="72" textAnchor="middle" fontSize="11" fill="#3F604B" className="svg-sans n-sub">注入原对话线程或新开隔离轨迹</text>
        <rect x="454" y="83" width="172" height="20" rx="10" fill="#EDF5EE" stroke="#B2D3BC" strokeWidth="1" className="n-pill-bg" />
        <text x="540" y="96.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2F6B47" className="svg-sans n-pill-txt">从被动问答升级为常驻值守</text>
      </g>

      <g className="f-item" data-lenses="all extensions">
        <rect x="694" y="28" width="272" height="84" rx="10" fill="#FFFFFF" stroke="#2F6B47" strokeWidth="1.7" className="n-card" />
        <text x="830" y="52" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">Harness 自身即 MCP Server</text>
        <text x="830" y="72" textAnchor="middle" fontSize="11" fill="#3F604B" className="svg-mono n-sub">Subagent = Task · Swarm = Tools</text>
        <rect x="738" y="83" width="184" height="20" rx="10" fill="#EDF5EE" stroke="#8FB99C" strokeWidth="1" className="n-pill-bg" />
        <text x="830" y="96.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F6B47" className="svg-sans n-pill-txt">同一协议打通多智能体协作</text>
      </g>

      {/* INTER-LAYER L5 <-> L4 ARROWS */}
      <g className="f-item" data-lenses="all extensions contract">
        <line x1="250" y1="112" x2="250" y2="160" stroke="#64549D" strokeWidth="1.8" markerEnd={`url(#${mPurple})`} className="e-line" />
        <line x1="540" y1="160" x2="540" y2="112" stroke="#2F6B47" strokeWidth="1.8" strokeDasharray="5 3" markerEnd={`url(#${mGreen})`} className="e-line" />
        <line x1="830" y1="112" x2="830" y2="160" stroke="#64549D" strokeWidth="1.8" markerEnd={`url(#${mPurple})`} className="e-line" />
      </g>

      {/* L4: OFFICIAL EXTENSIONS (io.modelcontextprotocol/*) */}
      <g className="f-item" data-lenses="all extensions">
        <rect x="114" y="162" width="202" height="86" rx="10" fill="#FFFFFF" stroke="#ACA0CF" strokeWidth="1.6" className="n-card" />
        <text x="215" y="185" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Skills 扩展</text>
        <text x="215" y="203" textAnchor="middle" fontSize="10" fill="#64549D" className="svg-mono n-sub">SEP-2640 · skill://</text>
        <rect x="132" y="215" width="166" height="20" rx="5" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
        <text x="215" y="229" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64549D" className="svg-sans n-pill-txt">按需披露 + SHA-256 热更</text>
      </g>

      <g className="f-item" data-lenses="all extensions">
        <rect x="331" y="162" width="202" height="86" rx="10" fill="#FFFFFF" stroke="#ACA0CF" strokeWidth="1.6" className="n-card" />
        <text x="432" y="185" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Events 扩展</text>
        <text x="432" y="203" textAnchor="middle" fontSize="10" fill="#64549D" className="svg-mono n-sub">SEP-3415 · Webhook/Push</text>
        <rect x="349" y="215" width="166" height="20" rx="5" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
        <text x="432" y="229" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64549D" className="svg-sans n-pill-txt">cursor + eventId 去重唤醒</text>
      </g>

      <g className="f-item" data-lenses="all extensions">
        <rect x="548" y="162" width="202" height="86" rx="10" fill="#FFFFFF" stroke="#ACA0CF" strokeWidth="1.6" className="n-card" />
        <text x="649" y="185" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Tasks 扩展</text>
        <text x="649" y="203" textAnchor="middle" fontSize="10" fill="#64549D" className="svg-mono n-sub">SEP-1686 · 5 态句柄</text>
        <rect x="566" y="215" width="166" height="20" rx="5" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
        <text x="649" y="229" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64549D" className="svg-sans n-pill-txt">长程异步作业不锁连接</text>
      </g>

      <g className="f-item" data-lenses="all extensions">
        <rect x="765" y="162" width="201" height="86" rx="10" fill="#FFFFFF" stroke="#ACA0CF" strokeWidth="1.6" className="n-card" />
        <text x="865" y="185" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">MCP Apps (UI)</text>
        <text x="865" y="203" textAnchor="middle" fontSize="10" fill="#64549D" className="svg-mono n-sub">SEP-1865 · profile=mcp-app</text>
        <rect x="783" y="215" width="165" height="20" rx="5" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
        <text x="865" y="229" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64549D" className="svg-sans n-pill-txt">对话内嵌沙箱交互 HTML</text>
      </g>

      {/* INTER-LAYER L4 <-> L3 ARROWS */}
      <g className="f-item" data-lenses="all contract extensions">
        <line x1="250" y1="248" x2="250" y2="296" stroke="#366996" strokeWidth="1.8" markerEnd={`url(#${mBlue})`} className="e-line" />
        <line x1="540" y1="248" x2="540" y2="296" stroke="#366996" strokeWidth="1.8" markerEnd={`url(#${mBlue})`} className="e-line" />
        <line x1="830" y1="248" x2="830" y2="296" stroke="#366996" strokeWidth="1.8" markerEnd={`url(#${mBlue})`} className="e-line" />
      </g>

      {/* L3: CORE PRIMITIVES & DATA CONTRACT */}
      <g className="f-item" data-lenses="all contract">
        <rect x="114" y="298" width="272" height="78" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="250" y="322" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">核心原语：Tools / Resources / Prompts</text>
        <text x="250" y="342" textAnchor="middle" fontSize="10.5" fill="#4E6173" className="svg-sans n-sub">常规 SaaS 暴露干净原子工具，拒绝黑盒 ask_agent</text>
        <text x="250" y="362" textAnchor="middle" fontSize="10" fill="#366996" className="svg-mono n-sub">tools/call · resources/read · prompts/get</text>
      </g>

      <g className="f-item" data-lenses="all contract">
        <rect x="404" y="298" width="272" height="78" rx="10" fill="#FFFFFF" stroke="#366996" strokeWidth="1.6" className="n-card" />
        <text x="540" y="322" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">双向类型契约：input + outputSchema</text>
        <text x="540" y="342" textAnchor="middle" fontSize="10.5" fill="#4E6173" className="svg-sans n-sub">2026-07 放宽根类型，支持任意 JSON 顶层结构</text>
        <text x="540" y="362" textAnchor="middle" fontSize="10" fill="#366996" className="svg-mono n-sub">JSON Schema 2020-12 → TS Stub 生成底座</text>
      </g>

      <g className="f-item" data-lenses="all contract extensions">
        <rect x="694" y="298" width="272" height="78" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="830" y="322" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">structuredContent + 原生多模态块</text>
        <text x="830" y="342" textAnchor="middle" fontSize="10.5" fill="#4E6173" className="svg-sans n-sub">一次返回同时服务代码解析、视觉理解与 UI 渲染</text>
        <text x="830" y="362" textAnchor="middle" fontSize="10" fill="#366996" className="svg-mono n-sub">JSON + image / audio / embedded resource</text>
      </g>

      {/* INTER-LAYER L3 <-> L2 ARROWS */}
      <g className="f-item" data-lenses="all infra contract extensions">
        <line x1="250" y1="376" x2="250" y2="424" stroke="#9B6618" strokeWidth="1.7" markerEnd={`url(#${mClay})`} className="e-line" />
        <line x1="540" y1="376" x2="540" y2="424" stroke="#9B6618" strokeWidth="1.7" markerEnd={`url(#${mClay})`} className="e-line" />
        <line x1="830" y1="376" x2="830" y2="424" stroke="#9B6618" strokeWidth="1.7" markerEnd={`url(#${mClay})`} className="e-line" />
      </g>

      {/* L2: DISCOVERY, AUTH & GOVERNANCE */}
      <g className="f-item" data-lenses="all infra extensions">
        <rect x="114" y="426" width="272" height="78" rx="10" fill="#FFFFFF" stroke="#D9BE87" strokeWidth="1.5" className="n-card" />
        <text x="250" y="450" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">能力发现：server/discover &amp; well-known</text>
        <text x="250" y="470" textAnchor="middle" fontSize="10.5" fill="#6E6A63" className="svg-sans n-sub">按 TTL 缓存扩展清单，去中心化发现演进中</text>
        <text x="250" y="490" textAnchor="middle" fontSize="10" fill="#9B6618" className="svg-mono n-sub">SEP-1724 / SEP-3392 扩展生命周期</text>
      </g>

      <g className="f-item" data-lenses="all infra contract">
        <rect x="404" y="426" width="272" height="78" rx="10" fill="#FFFFFF" stroke="#D9BE87" strokeWidth="1.5" className="n-card" />
        <text x="540" y="450" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">鉴权与隔离：OAuth 2.1 RS + CIMD</text>
        <text x="540" y="470" textAnchor="middle" fontSize="10.5" fill="#6E6A63" className="svg-sans n-sub">RFC 8707 资源受众校验，凭据留在沙箱外</text>
        <text x="540" y="490" textAnchor="middle" fontSize="10" fill="#9B6618" className="svg-mono n-sub">按登录账号下发工具与组织级 Skills</text>
      </g>

      <g className="f-item" data-lenses="all extensions">
        <rect x="694" y="426" width="272" height="78" rx="10" fill="#FFFFFF" stroke="#D9BE87" strokeWidth="1.5" strokeDasharray="4 3" className="n-card" />
        <text x="830" y="450" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">2027 待补齐：观测与提示词注入面</text>
        <text x="830" y="470" textAnchor="middle" fontSize="10.5" fill="#6E6A63" className="svg-sans n-sub">telemetry.intent 透传意图 + 防不可信载荷注入</text>
        <text x="830" y="490" textAnchor="middle" fontSize="10" fill="#B5442E" className="svg-mono n-sub">Webhook / 沙箱 / iframe 安全治理</text>
      </g>

      {/* INTER-LAYER L2 <-> L1 ARROWS */}
      <g className="f-item" data-lenses="all infra">
        <line x1="250" y1="504" x2="250" y2="552" stroke="#B5442E" strokeWidth="1.8" markerEnd={`url(#${mClay})`} className="e-line" />
        <line x1="540" y1="504" x2="540" y2="552" stroke="#B5442E" strokeWidth="1.8" markerEnd={`url(#${mClay})`} className="e-line" />
        <line x1="830" y1="504" x2="830" y2="552" stroke="#B5442E" strokeWidth="1.8" markerEnd={`url(#${mClay})`} className="e-line" />
      </g>

      {/* L1: TRANSPORT & CLOUD-NATIVE INFRASTRUCTURE */}
      <g className="f-item" data-lenses="all infra">
        <rect x="114" y="554" width="272" height="92" rx="10" fill="#FFFFFF" stroke="#D9B5AE" strokeWidth="1.5" className="n-card" />
        <text x="250" y="578" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">本地 stdio 三管道（0 端口）</text>
        <text x="250" y="598" textAnchor="middle" fontSize="10.5" fill="#6E6A63" className="svg-mono n-sub">FD 0 stdin · FD 1 stdout · FD 2 stderr</text>
        <rect x="158" y="612" width="184" height="20" rx="5" fill="#FAF0ED" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="250" y="626" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B5442E" className="svg-sans n-pill-txt">桌面 IDE / 本地 CLI 并发与取消</text>
      </g>

      <g className="f-item" data-lenses="all infra">
        <rect x="404" y="554" width="272" height="92" rx="10" fill="#FFFFFF" stroke="#B5442E" strokeWidth="1.6" className="n-card" />
        <text x="540" y="578" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">2026 无状态 Streamable HTTP</text>
        <text x="540" y="598" textAnchor="middle" fontSize="10.5" fill="#6E6A63" className="svg-mono n-sub">去握手去 Session · SEP-2243 头路由</text>
        <rect x="444" y="612" width="192" height="20" rx="5" fill="#FAF0ED" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="540" y="626" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B5442E" className="svg-sans n-pill-txt">1 RTT 直达 · 原生 K8s / Serverless</text>
      </g>

      <g className="f-item" data-lenses="all infra extensions">
        <rect x="694" y="554" width="272" height="92" rx="10" fill="#FFFFFF" stroke="#D9B5AE" strokeWidth="1.5" className="n-card" />
        <text x="830" y="578" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">MRTR 跨副本续办 &amp; 过滤订阅</text>
        <text x="830" y="598" textAnchor="middle" fontSize="10.5" fill="#6E6A63" className="svg-mono n-sub">SEP-2322 · POST subscriptions/listen</text>
        <rect x="738" y="612" width="184" height="20" rx="5" fill="#FAF0ED" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="830" y="626" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B5442E" className="svg-sans n-pill-txt">无状态底座支撑上层异步与事件</text>
      </g>
    </svg>
  );
}

export function createMcpFullStack2026Diagram(uid: string): ArchCompareDiagram {
  return {
    id: "mcp-full-stack-2026",
    defaultHeading: "2026–2027 MCP 五层全景技术栈：从传输底座到 Agent 运行时",
    ariaLabel: "MCP 2026 五层全景技术栈架构图",
    lenses: [
      {
        id: "all",
        label: "五层全景",
        badge: "完整技术栈",
        summaryHtml:
          "将本合集三篇文章拼合为一张完整地图：<strong>L1–L2</strong> 解决网络无状态传输与安全发现，<strong>L3</strong> 补齐双向类型与多模态契约，<strong>L4–L5</strong> 通过四大官方扩展与 Code Mode 把 MCP 升级为完整的 Agent 运行时协议。",
      },
      {
        id: "infra",
        label: "① 网络底座 (篇 1)",
        badge: "L1–L2 传输基座",
        summaryHtml:
          "合集第一篇聚焦 <strong>L1–L2</strong>：通过去掉 <code>initialize</code> 握手与传输会话、引入 L7 头路由（SEP-2243）和 MRTR 跨副本续办（SEP-2322），让远程 MCP 服务变得像标准无状态微服务一样轻盈，为上层扩展铺平道路。",
      },
      {
        id: "contract",
        label: "② 契约与代码 (篇 2)",
        badge: "L3 + Code Mode",
        summaryHtml:
          "合集第二篇聚焦 <strong>L3 与 L5 Code Mode</strong>：<code>outputSchema</code> 与全类型 <code>structuredContent</code> 让 Harness 能自动生成 TypeScript 函数桩，把跨服务数据 Join 移进隔离沙箱，同时靠 OAuth 2.1 + CIMD 将凭据留在沙箱之外。",
      },
      {
        id: "extensions",
        label: "③ 扩展与运行时 (篇 3)",
        badge: "L4–L5 扩展生态",
        summaryHtml:
          "合集第三篇聚焦 <strong>L4–L5</strong>：<strong>Skills</strong> 终结与 CLI 的分裂，<strong>Events + Tasks</strong> 让 Agent 具备凌晨告警唤醒与后台异步执行能力，<strong>MCP Apps</strong> 把产品 UI 嵌进对话，而 <strong>Harness 即 MCP Server</strong> 则用同一套原语统一多智能体协作。",
      },
    ],
    renderSvg: () => <McpFullStack2026Svg uid={uid} />,
  };
}
