import type { ArchCompareDiagram } from "../types";

function McpRuntimeEvolutionSvg({ uid }: { uid: string }) {
  const mBlue = `${uid}-blue`;
  const mGreen = `${uid}-green`;
  const mPurple = `${uid}-purple`;
  const mRed = `${uid}-red`;
  const mMuted = `${uid}-muted`;

  return (
    <svg
      viewBox="0 0 1060 668"
      role="img"
      aria-label="MCP 2024、2025、2026 三代数据契约、执行运行时与安全边界四层对照图"
      style={{ ["--arr-muted" as string]: `url(#${mMuted})` }}
    >
      <title>MCP 三代数据契约与 Agent 运行时演进对照</title>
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
        <marker id={mRed} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#B53D2E" />
        </marker>
        <marker id={mMuted} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#D5D1C8" />
        </marker>
      </defs>

      {/* Borderless Macro Columns */}
      <rect x="92" y="12" width="304" height="644" rx="14" fill="#FCFBF8" />
      <rect x="412" y="12" width="304" height="644" rx="14" fill="#F8FAFC" />
      <rect x="732" y="12" width="304" height="644" rx="14" fill="#F7FAF7" />

      {/* Horizontal Tier Guides */}
      <line x1="88" y1="168" x2="1040" y2="168" stroke="#ECEAE2" strokeWidth="1" strokeDasharray="3 4" />
      <line x1="88" y1="326" x2="1040" y2="326" stroke="#ECEAE2" strokeWidth="1" strokeDasharray="3 4" />
      <line x1="88" y1="502" x2="1040" y2="502" stroke="#ECEAE2" strokeWidth="1" strokeDasharray="3 4" />

      {/* Left Tier Labels */}
      <g className="svg-sans" textAnchor="end">
        <text x="78" y="114" fontSize="12" fontWeight="600" fill="#47443F">上下文预算</text>
        <text x="78" y="130" fontSize="10.5" fill="#8C877E" className="svg-mono">Context</text>

        <text x="78" y="268" fontSize="12" fontWeight="600" fill="#47443F">调用运行时</text>
        <text x="78" y="284" fontSize="10.5" fill="#8C877E" className="svg-mono">Runtime</text>

        <text x="78" y="434" fontSize="12" fontWeight="600" fill="#47443F">数据与多模态</text>
        <text x="78" y="450" fontSize="10.5" fill="#8C877E" className="svg-mono">Contract</text>

        <text x="78" y="592" fontSize="12" fontWeight="600" fill="#47443F">凭据与边界</text>
        <text x="78" y="608" fontSize="10.5" fill="#8C877E" className="svg-mono">Auth</text>
      </g>

      {/* Column Headers */}
      <g className="svg-sans">
        <rect x="104" y="22" width="280" height="46" rx="9" fill="#FAF0ED" />
        <text x="116" y="41" fontSize="11" fontWeight="700" fill="#B53D2E" className="svg-mono">2024-11</text>
        <text x="180" y="41" fontSize="13" fontWeight="700" fill="#262523">纯文本单步 Tool Calling</text>
        <text x="116" y="58" fontSize="11" fill="#7D564E">全量注入 · 仅 inputSchema · 明文密钥</text>
      </g>
      <g className="svg-sans">
        <rect x="424" y="22" width="280" height="46" rx="9" fill="#ECF2F8" />
        <text x="436" y="41" fontSize="11" fontWeight="700" fill="#366996" className="svg-mono">2025-06~11</text>
        <text x="520" y="41" fontSize="13" fontWeight="700" fill="#262523">强类型契约 + 探索期</text>
        <text x="436" y="58" fontSize="11" fill="#4C6478">引入 outputSchema · Code Mode 萌芽</text>
      </g>
      <g className="svg-sans">
        <rect x="744" y="22" width="280" height="46" rx="9" fill="#EBF4EC" />
        <text x="756" y="41" fontSize="11" fontWeight="700" fill="#2F6B47" className="svg-mono">2026-07~11</text>
        <text x="840" y="41" fontSize="13" fontWeight="700" fill="#262523">Code Mode 默认运行时</text>
        <text x="756" y="58" fontSize="11" fill="#436951">TS Stubs · 全类型多模态 · OAuth 外置</text>
      </g>

      {/* TIER 1: CONTEXT BUDGET */}
      <g className="f-item" data-lenses="all context">
        <rect x="112" y="82" width="264" height="74" rx="10" fill="#FFFFFF" stroke="#D9B5AE" strokeWidth="1.5" className="n-card" />
        <text x="244" y="103" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">50+ 工具定义全量塞入</text>
        <text x="244" y="122" textAnchor="middle" fontSize="11" fill="#7A5A53" className="svg-mono n-sub">30k~80k tokens 固定开销</text>
        <rect x="160" y="131" width="168" height="19" rx="9.5" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="244" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">上下文当临时内存 · 严重过载</text>
      </g>

      <g className="f-item" data-lenses="all context">
        <rect x="432" y="82" width="264" height="74" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="564" y="103" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">工具搜索 / 延迟加载探索</text>
        <text x="564" y="122" textAnchor="middle" fontSize="11" fill="#4E6173" className="svg-mono n-sub">search() + 按需展开 Schema</text>
        <rect x="480" y="131" width="168" height="19" rx="9.5" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" className="n-pill-bg" />
        <text x="564" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#366996" className="svg-sans n-pill-txt">减少菜单体积 · 仍需多轮往返</text>
      </g>

      <g className="f-item" data-lenses="all context contract">
        <rect x="752" y="82" width="264" height="74" rx="10" fill="#FFFFFF" stroke="#8FB99C" strokeWidth="1.6" className="n-card" />
        <text x="884" y="103" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">紧凑 TS Stubs + 摘要入窗</text>
        <text x="884" y="122" textAnchor="middle" fontSize="11" fill="#3F604B" className="svg-mono n-sub">仅 ~2k tokens · 中间载荷留沙箱</text>
        <rect x="802" y="131" width="164" height="19" rx="9.5" fill="#EDF5EE" stroke="#B2D3BC" strokeWidth="1" className="n-pill-bg" />
        <text x="884" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#2F6B47" className="svg-sans n-pill-txt">✓ Token 消耗下降 90%+</text>
      </g>

      {/* CORRIDOR 1 -> 2 */}
      <g className="f-item" data-lenses="all context">
        <line x1="244" y1="156" x2="244" y2="225" stroke="#B53D2E" strokeWidth="2" markerEnd={`url(#${mRed})`} className="e-line" />
        <rect x="176" y="180" width="136" height="22" rx="11" fill="#FFFFFF" stroke="#E5B7AF" strokeWidth="1" className="e-pill-bg" />
        <text x="244" y="194.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B53D2E" className="svg-sans e-pill-txt">每步 1 次模型推理</text>
      </g>

      <g className="f-item" data-lenses="all context">
        <line x1="564" y1="156" x2="564" y2="225" stroke="#366996" strokeWidth="2" markerEnd={`url(#${mBlue})`} className="e-line" />
        <rect x="494" y="180" width="140" height="22" rx="11" fill="#FFFFFF" stroke="#C5D5E4" strokeWidth="1" className="e-pill-bg" />
        <text x="564" y="194.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#366996" className="svg-sans e-pill-txt">串行调用 / 早期脚本</text>
      </g>

      <g className="f-item" data-lenses="all context contract">
        <line x1="884" y1="156" x2="884" y2="225" stroke="#2F6B47" strokeWidth="2.2" markerEnd={`url(#${mGreen})`} className="e-line" />
        <rect x="814" y="180" width="140" height="22" rx="11" fill="#FFFFFF" stroke="#B2D3BC" strokeWidth="1.2" className="e-pill-bg" />
        <text x="884" y="194.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#2F6B47" className="svg-sans e-pill-txt">1 段脚本并发编排</text>
      </g>

      {/* TIER 2: RUNTIME */}
      <g className="f-item" data-lenses="all context">
        <rect x="112" y="228" width="264" height="86" rx="10" fill="#FFFFFF" stroke="#CFCAC0" strokeWidth="1.5" className="n-card" />
        <text x="244" y="250" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">纯 JSON 串行调工具循环</text>
        <rect x="130" y="261" width="110" height="20" rx="5" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="185" y="275" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">✕ 跨源 Join 极慢</text>
        <rect x="246" y="261" width="112" height="20" rx="5" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="302" y="275" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">✕ 无本地过滤能力</text>
        <text x="244" y="302" textAnchor="middle" fontSize="11" fill="#6E6A63" className="svg-sans n-sub">引发社区“转投 CLI + SKILL.md”浪潮</text>
      </g>

      <g className="f-item" data-lenses="all context">
        <rect x="432" y="228" width="264" height="86" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="564" y="250" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">Cloudflare / Anthropic 破局</text>
        <rect x="444" y="261" width="116" height="20" rx="5" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" className="n-pill-bg" />
        <text x="502" y="275" textAnchor="middle" fontSize="10" fontWeight="600" fill="#366996" className="svg-mono n-pill-txt">25.09 Code Mode</text>
        <rect x="566" y="261" width="118" height="20" rx="5" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" className="n-pill-bg" />
        <text x="625" y="275" textAnchor="middle" fontSize="10" fontWeight="600" fill="#366996" className="svg-mono n-pill-txt">25.11 Code Exec</text>
        <text x="564" y="302" textAnchor="middle" fontSize="11" fill="#4E6173" className="svg-sans n-sub">验证用沙箱代码批量调用 MCP 的可行性</text>
      </g>

      <g className="f-item" data-lenses="all context contract">
        <rect x="752" y="228" width="264" height="86" rx="10" fill="#FFFFFF" stroke="#2F6B47" strokeWidth="1.7" className="n-card" />
        <text x="884" y="250" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">主流 Harness 默认 Code Mode</text>
        <rect x="764" y="261" width="114" height="20" rx="5" fill="#EDF5EE" stroke="#A7CEB4" strokeWidth="1" className="n-pill-bg" />
        <text x="821" y="275" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2F6B47" className="svg-mono n-pill-txt">Claude Code/Codex</text>
        <rect x="884" y="261" width="120" height="20" rx="5" fill="#EDF5EE" stroke="#A7CEB4" strokeWidth="1" className="n-pill-bg" />
        <text x="944" y="275" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2F6B47" className="svg-mono n-pill-txt">OpenCode 2.0 / Pi</text>
        <text x="884" y="302" textAnchor="middle" fontSize="11" fontWeight="600" fill="#2F6B47" className="svg-sans n-sub">✓ 内存中并行过滤聚合，计算与推理分离</text>
      </g>

      {/* CORRIDOR 2 -> 3 */}
      <g className="f-item" data-lenses="all contract">
        <line x1="244" y1="314" x2="244" y2="386" stroke="#CFCAC0" strokeWidth="1.8" strokeDasharray="4 3" markerEnd={`url(#${mRed})`} className="e-line" />
        <rect x="176" y="340" width="136" height="20" rx="10" fill="#FFFFFF" stroke="#E5B7AF" strokeWidth="1" className="e-pill-bg" />
        <text x="244" y="353.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B53D2E" className="svg-sans e-pill-txt">返回非结构化文本块</text>
      </g>

      <g className="f-item" data-lenses="all contract">
        <line x1="564" y1="314" x2="564" y2="386" stroke="#366996" strokeWidth="1.9" markerEnd={`url(#${mBlue})`} className="e-line" />
        <rect x="492" y="340" width="144" height="20" rx="10" fill="#FFFFFF" stroke="#C5D5E4" strokeWidth="1" className="e-pill-bg" />
        <text x="564" y="353.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#366996" className="svg-mono e-pill-txt">object 根结构校验</text>
      </g>

      <g className="f-item" data-lenses="all contract">
        <line x1="884" y1="314" x2="884" y2="386" stroke="#2F6B47" strokeWidth="2.1" markerEnd={`url(#${mGreen})`} className="e-line" />
        <rect x="810" y="340" width="148" height="20" rx="10" fill="#FFFFFF" stroke="#B2D3BC" strokeWidth="1.2" className="e-pill-bg" />
        <text x="884" y="353.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F6B47" className="svg-mono e-pill-txt">强类型 + 多模态并行</text>
      </g>

      {/* TIER 3: DATA CONTRACT & MULTIMODAL */}
      <g className="f-item" data-lenses="all contract">
        <rect x="112" y="388" width="264" height="96" rx="10" fill="#FFFFFF" stroke="#CFCAC0" strokeWidth="1.5" className="n-card" />
        <text x="244" y="410" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">单向契约：仅有 inputSchema</text>
        <text x="244" y="430" textAnchor="middle" fontSize="11" fill="#6E6A63" className="svg-mono n-sub">content: [{"{"} type: "text" {"}"}]</text>
        <text x="244" y="447" textAnchor="middle" fontSize="10.5" fill="#7A5A53" className="svg-sans n-sub">写代码前不知返回字段，无法安全编译</text>
        <rect x="170" y="456" width="148" height="20" rx="5" fill="#FAF0ED" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="244" y="470" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">只能靠 LLM 肉眼解析文本</text>
      </g>

      <g className="f-item" data-lenses="all contract">
        <rect x="432" y="388" width="264" height="96" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="564" y="410" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">2025-06/11 双向 Schema</text>
        <text x="564" y="430" textAnchor="middle" fontSize="11" fill="#366996" className="svg-mono n-sub">outputSchema + structuredContent</text>
        <text x="564" y="447" textAnchor="middle" fontSize="10.5" fill="#4E6173" className="svg-sans n-sub">JSON Schema 2020-12，仅限根 object</text>
        <rect x="482" y="456" width="164" height="20" rx="5" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" className="n-pill-bg" />
        <text x="564" y="470" textAnchor="middle" fontSize="10" fontWeight="600" fill="#366996" className="svg-sans n-pill-txt">附带 text 回退兼容旧客户端</text>
      </g>

      <g className="f-item" data-lenses="all contract">
        <rect x="752" y="388" width="264" height="96" rx="10" fill="#FFFFFF" stroke="#2F6B47" strokeWidth="1.6" className="n-card" />
        <text x="884" y="410" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">2026-07 全类型 + 原生多模态</text>
        <text x="884" y="430" textAnchor="middle" fontSize="11" fill="#2F6B47" className="svg-mono n-sub">任意 JSON 根值 (Array / Primitive)</text>
        <text x="884" y="447" textAnchor="middle" fontSize="10.5" fill="#3F604B" className="svg-sans n-sub">结构化数据给代码，图片/音频块直给模型</text>
        <rect x="794" y="456" width="180" height="20" rx="5" fill="#EDF5EE" stroke="#8FB99C" strokeWidth="1" className="n-pill-bg" />
        <text x="884" y="470" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F6B47" className="svg-sans n-pill-txt">✓ 超越纯文本 CLI 的表达上限</text>
      </g>

      {/* CORRIDOR 3 -> 4 */}
      <g className="f-item" data-lenses="all auth">
        <line x1="244" y1="484" x2="244" y2="546" stroke="#B53D2E" strokeWidth="1.7" strokeDasharray="3 3" markerEnd={`url(#${mRed})`} className="e-line" />
        <rect x="182" y="506" width="124" height="20" rx="10" fill="#FFFFFF" stroke="#E5B7AF" strokeWidth="1" className="e-pill-bg" />
        <text x="244" y="519.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B53D2E" className="svg-sans e-pill-txt">高危权限直落本机</text>
      </g>

      <g className="f-item" data-lenses="all auth">
        <line x1="564" y1="484" x2="564" y2="546" stroke="#64549D" strokeWidth="1.8" strokeDasharray="6 3" markerEnd={`url(#${mPurple})`} className="e-line" />
        <rect x="498" y="506" width="132" height="20" rx="10" fill="#FFFFFF" stroke="#CFC7E4" strokeWidth="1" className="e-pill-bg" />
        <text x="564" y="519.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64549D" className="svg-mono e-pill-txt">OAuth 2.1 + DCR</text>
      </g>

      <g className="f-item" data-lenses="all auth">
        <line x1="884" y1="484" x2="884" y2="546" stroke="#2F6B47" strokeWidth="2" markerEnd={`url(#${mGreen})`} className="e-line" />
        <rect x="812" y="506" width="144" height="20" rx="10" fill="#FFFFFF" stroke="#B2D3BC" strokeWidth="1.1" className="e-pill-bg" />
        <text x="884" y="519.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F6B47" className="svg-sans e-pill-txt">凭据隔离在沙箱外</text>
      </g>

      {/* TIER 4: AUTH & SECURITY BOUNDARY */}
      <g className="f-item" data-lenses="all auth">
        <rect x="112" y="548" width="264" height="92" rx="10" fill="#FFFFFF" stroke="#DFBEB7" strokeWidth="1.5" strokeDasharray="5 4" className="n-card" />
        <text x="244" y="570" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#8C3729" className="svg-sans n-title">本地明文 API Key / Env</text>
        <text x="244" y="590" textAnchor="middle" fontSize="11" fill="#6E6A63" className="svg-sans n-sub">与 CLI / curl 一样落盘，宽泛权限易泄露</text>
        <rect x="150" y="605" width="188" height="22" rx="6" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="244" y="619.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#B53D2E" className="svg-sans n-pill-txt">✕ Agent 沙箱可直接读密钥</text>
      </g>

      <g className="f-item" data-lenses="all auth">
        <rect x="432" y="548" width="264" height="92" rx="10" fill="#FFFFFF" stroke="#ACA0CF" strokeWidth="1.5" className="n-card" />
        <text x="564" y="570" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">OAuth 2.1 RS + RFC 8707</text>
        <text x="564" y="590" textAnchor="middle" fontSize="11" fill="#4E6173" className="svg-sans n-sub">按用户登录与受众绑定，但 DCR 接入繁琐</text>
        <rect x="466" y="605" width="196" height="22" rx="6" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
        <text x="564" y="619.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#64549D" className="svg-sans n-pill-txt">企业 SaaS 远程接入开始规模化</text>
      </g>

      <g className="f-item" data-lenses="all auth">
        <rect x="752" y="548" width="264" height="92" rx="10" fill="#FFFFFF" stroke="#2F6B47" strokeWidth="1.6" className="n-card" />
        <text x="884" y="570" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">OAuth 2.1 + CIMD + 沙箱外代签</text>
        <text x="884" y="590" textAnchor="middle" fontSize="11" fill="#3F604B" className="svg-sans n-sub">弃用 DCR，Harness 在沙箱外注入工具作用域</text>
        <rect x="782" y="605" width="204" height="22" rx="6" fill="#EDF5EE" stroke="#8FB99C" strokeWidth="1.1" className="n-pill-bg" />
        <text x="884" y="619.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#2F6B47" className="svg-sans n-pill-txt">✓ 代码能调工具，但拿不到凭证</text>
      </g>
    </svg>
  );
}

export function createMcpRuntimeEvolutionDiagram(uid: string): ArchCompareDiagram {
  return {
    id: "mcp-runtime-evolution",
    defaultHeading: "2024 vs 2025 vs 2026 MCP 数据契约、执行运行时与安全边界对照",
    ariaLabel: "MCP 三代数据契约、执行运行时与安全边界对照图",
    lenses: [
      {
        id: "all",
        label: "全景演进",
        badge: "三代全景",
        summaryHtml:
          "横向对齐 <strong>上下文预算 → 调用运行时 → 数据与多模态 → 凭据与边界</strong> 四层：从 2024 纯文本爆窗，到 2025 补齐 <code>outputSchema</code> 与 OAuth，再到 2026 以 Code Mode 彻底反转上下文经济学。",
      },
      {
        id: "context",
        label: "① 上下文开销",
        badge: "上下文经济学",
        summaryHtml:
          "<strong>2024</strong> 将几十个工具定义和全部原始返回直灌窗口（动辄 70k+ tokens）；<strong>2026</strong> 只向模型暴露紧凑 TypeScript 函数桩，由沙箱内存完成过滤与 Join，仅回传精简摘要，Token 开销直降 <strong>90% 以上</strong>。",
      },
      {
        id: "contract",
        label: "② 数据契约",
        badge: "Schema 与多模态",
        summaryHtml:
          "<strong>2025-06/11</strong> 引入 <code>outputSchema</code>（仅限根对象）与 <code>structuredContent</code>；<strong>2026-07-28</strong> 放宽至任意合法 JSON 根值，并与原生图片/音频块并行返回，让代码消费结构化数据、模型直读多模态。",
      },
      {
        id: "auth",
        label: "③ 凭据隔离",
        badge: "OAuth 沙箱外置",
        summaryHtml:
          "CLI 与早期本地 MCP 常把宽权限 API Key 写在磁盘环境变量里；<strong>2026</strong> 全面转向 <strong>OAuth 2.1 + CIMD</strong>，凭据完全托管在沙箱外的 Harness 代理层，Agent 脚本只能按授权作用域调用工具，无法窃取原始令牌。",
      },
    ],
    renderSvg: () => <McpRuntimeEvolutionSvg uid={uid} />,
  };
}
