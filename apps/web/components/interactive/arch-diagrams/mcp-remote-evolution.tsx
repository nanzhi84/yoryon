import type { ArchCompareDiagram } from "../types";

function McpRemoteEvolutionSvg({ uid }: { uid: string }) {
  const mBlue = `${uid}-blue`;
  const mGreen = `${uid}-green`;
  const mPurple = `${uid}-purple`;
  const mRed = `${uid}-red`;
  const mMuted = `${uid}-muted`;

  return (
    <svg
      viewBox="0 0 1060 668"
      role="img"
      aria-label="MCP 2024、2025、2026 三代远程传输架构四层细粒度对照图"
      style={{ ["--arr-muted" as string]: `url(#${mMuted})` }}
    >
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

      {/* Borderless Macro Column Regions */}
      <rect x="92" y="12" width="304" height="644" rx="14" fill="#FCFBF8" />
      <rect x="412" y="12" width="304" height="644" rx="14" fill="#F8FAFC" />
      <rect x="732" y="12" width="304" height="644" rx="14" fill="#F7FAF7" />

      {/* Horizontal Layer Alignment Guides */}
      <line x1="88" y1="168" x2="1040" y2="168" stroke="#ECEAE2" strokeWidth="1" strokeDasharray="3 4" />
      <line x1="88" y1="326" x2="1040" y2="326" stroke="#ECEAE2" strokeWidth="1" strokeDasharray="3 4" />
      <line x1="88" y1="502" x2="1040" y2="502" stroke="#ECEAE2" strokeWidth="1" strokeDasharray="3 4" />

      {/* Left Tier Labels */}
      <g className="svg-sans" textAnchor="end">
        <text x="78" y="114" fontSize="12" fontWeight="600" fill="#47443F">客户端</text>
        <text x="78" y="130" fontSize="10.5" fill="#8C877E" className="svg-mono">Client</text>

        <text x="78" y="268" fontSize="12" fontWeight="600" fill="#47443F">边缘网关</text>
        <text x="78" y="284" fontSize="10.5" fill="#8C877E" className="svg-mono">Gateway</text>

        <text x="78" y="434" fontSize="12" fontWeight="600" fill="#47443F">服务副本</text>
        <text x="78" y="450" fontSize="10.5" fill="#8C877E" className="svg-mono">Replicas</text>

        <text x="78" y="592" fontSize="12" fontWeight="600" fill="#47443F">状态存储</text>
        <text x="78" y="608" fontSize="10.5" fill="#8C877E" className="svg-mono">State</text>
      </g>

      {/* Column Headers */}
      <g className="svg-sans">
        <rect x="104" y="22" width="280" height="46" rx="9" fill="#FAF0ED" />
        <text x="116" y="41" fontSize="11" fontWeight="700" fill="#B53D2E" className="svg-mono">2024-11-05</text>
        <text x="202" y="41" fontSize="13" fontWeight="700" fill="#262523">HTTP + SSE 双端点</text>
        <text x="116" y="58" fontSize="11" fill="#7D564E">不对称双连接 · 强粘性 · 4 RTT 冷启动</text>
      </g>
      <g className="svg-sans">
        <rect x="424" y="22" width="280" height="46" rx="9" fill="#ECF2F8" />
        <text x="436" y="41" fontSize="11" fontWeight="700" fill="#366996" className="svg-mono">2025-03~11</text>
        <text x="520" y="41" fontSize="13" fontWeight="700" fill="#262523">有状态 Streamable</text>
        <text x="436" y="58" fontSize="11" fill="#4C6478">统一 /mcp · 依赖 Redis 环 · 3 RTT 冷启动</text>
      </g>
      <g className="svg-sans">
        <rect x="744" y="22" width="280" height="46" rx="9" fill="#EBF4EC" />
        <text x="756" y="41" fontSize="11" fontWeight="700" fill="#2F6B47" className="svg-mono">2026-07-28</text>
        <text x="840" y="41" fontSize="13" fontWeight="700" fill="#262523">无状态云原生架构</text>
        <text x="756" y="58" fontSize="11" fill="#436951">零握手去会话 · L7 头路由 · 1 RTT 直达</text>
      </g>

      {/* TIER 1: CLIENT */}
      <g className="f-item" data-lenses="all rtt failover">
        <rect x="112" y="82" width="264" height="74" rx="10" fill="#FFFFFF" stroke="#CFCAC0" strokeWidth="1.5" className="n-card" />
        <text x="244" y="103" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">MCP Client（双连接）</text>
        <text x="244" y="122" textAnchor="middle" fontSize="11" fill="#5C5852" className="svg-mono n-sub">常驻 GET /sse + 短连 POST</text>
        <rect x="166" y="131" width="156" height="19" rx="9.5" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="244" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">无事件游标 · 断流全盘重连</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover">
        <rect x="432" y="82" width="264" height="74" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="564" y="103" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">MCP Client（有状态单端点）</text>
        <text x="564" y="122" textAnchor="middle" fontSize="11" fill="#4E6173" className="svg-mono n-sub">initialize → Mcp-Session-Id</text>
        <rect x="478" y="131" width="172" height="19" rx="9.5" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" className="n-pill-bg" />
        <text x="564" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#366996" className="svg-mono n-pill-txt">OAuth 2.1 + Last-Event-ID</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover gateway">
        <rect x="752" y="82" width="264" height="74" rx="10" fill="#FFFFFF" stroke="#8FB99C" strokeWidth="1.6" className="n-card" />
        <text x="884" y="103" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">MCP Client（无状态直发）</text>
        <text x="884" y="122" textAnchor="middle" fontSize="11" fill="#3F604B" className="svg-mono n-sub">删握手 · 自带 _meta 与路由头</text>
        <rect x="802" y="131" width="164" height="19" rx="9.5" fill="#EDF5EE" stroke="#B2D3BC" strokeWidth="1" className="n-pill-bg" />
        <text x="884" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#2F6B47" className="svg-sans n-pill-txt">客户端自持 MRTR 续办上下文</text>
      </g>

      {/* CORRIDOR 1 -> 2 */}
      <g className="f-item" data-lenses="all rtt gateway">
        <line x1="178" y1="156" x2="178" y2="225" stroke="#366996" strokeWidth="2" markerEnd={`url(#${mBlue})`} className="e-line" />
        <rect x="122" y="175" width="112" height="22" rx="11" fill="#FFFFFF" stroke="#C5D5E4" strokeWidth="1" className="e-pill-bg" />
        <text x="178" y="189.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#366996" className="svg-mono e-pill-txt">POST /messages</text>
        <rect x="148" y="200" width="60" height="15" rx="4" fill="#FCFBF8" />
        <text x="178" y="211" textAnchor="middle" fontSize="10" fill="#8C877E" className="svg-mono e-pill-txt">RTT 2~4</text>
      </g>
      <g className="f-item" data-lenses="all rtt failover">
        <line x1="310" y1="227" x2="310" y2="158" stroke="#64549D" strokeWidth="2" strokeDasharray="5 4" markerEnd={`url(#${mPurple})`} className="e-line" />
        <rect x="252" y="175" width="116" height="22" rx="11" fill="#FFFFFF" stroke="#CFC7E4" strokeWidth="1" className="e-pill-bg" />
        <text x="310" y="189.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#64549D" className="svg-mono e-pill-txt">GET /sse 常驻</text>
        <rect x="266" y="200" width="88" height="15" rx="4" fill="#FCFBF8" />
        <text x="310" y="211" textAnchor="middle" fontSize="10" fill="#B53D2E" className="svg-mono e-pill-txt">RTT 1 · 易超时</text>
      </g>

      <g className="f-item" data-lenses="all rtt gateway">
        <line x1="498" y1="156" x2="498" y2="225" stroke="#366996" strokeWidth="2" markerEnd={`url(#${mBlue})`} className="e-line" />
        <rect x="438" y="175" width="120" height="22" rx="11" fill="#FFFFFF" stroke="#C5D5E4" strokeWidth="1" className="e-pill-bg" />
        <text x="498" y="189.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#366996" className="svg-mono e-pill-txt">POST /mcp + SID</text>
        <rect x="454" y="200" width="88" height="15" rx="4" fill="#F8FAFC" />
        <text x="498" y="211" textAnchor="middle" fontSize="10" fill="#6E6A63" className="svg-mono e-pill-txt">3 RTT (含握手)</text>
      </g>
      <g className="f-item" data-lenses="all failover">
        <line x1="630" y1="227" x2="630" y2="158" stroke="#64549D" strokeWidth="2" strokeDasharray="5 4" markerEnd={`url(#${mPurple})`} className="e-line" />
        <rect x="574" y="175" width="112" height="22" rx="11" fill="#FFFFFF" stroke="#CFC7E4" strokeWidth="1" className="e-pill-bg" />
        <text x="630" y="189.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#64549D" className="svg-sans e-pill-txt">按需 JSON / SSE</text>
        <rect x="594" y="200" width="72" height="15" rx="4" fill="#F8FAFC" />
        <text x="630" y="211" textAnchor="middle" fontSize="10" fill="#64549D" className="svg-mono e-pill-txt">支持断线重放</text>
      </g>

      <g className="f-item" data-lenses="all rtt gateway">
        <line x1="818" y1="156" x2="818" y2="225" stroke="#2F6B47" strokeWidth="2.2" markerEnd={`url(#${mGreen})`} className="e-line" />
        <rect x="756" y="175" width="124" height="22" rx="11" fill="#FFFFFF" stroke="#B2D3BC" strokeWidth="1.2" className="e-pill-bg" />
        <text x="818" y="189.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#2F6B47" className="svg-mono e-pill-txt">POST /mcp + 头</text>
        <rect x="774" y="200" width="88" height="15" rx="4" fill="#F7FAF7" />
        <text x="818" y="211" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F6B47" className="svg-mono e-pill-txt">1 RTT 首包直达</text>
      </g>
      <g className="f-item" data-lenses="all rtt failover">
        <line x1="950" y1="227" x2="950" y2="158" stroke="#2F6B47" strokeWidth="2" strokeDasharray="5 4" markerEnd={`url(#${mGreen})`} className="e-line" />
        <rect x="894" y="175" width="112" height="22" rx="11" fill="#FFFFFF" stroke="#B2D3BC" strokeWidth="1" className="e-pill-bg" />
        <text x="950" y="189.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#2F6B47" className="svg-sans e-pill-txt">200 / 过滤订阅</text>
        <rect x="914" y="200" width="72" height="15" rx="4" fill="#F7FAF7" />
        <text x="950" y="211" textAnchor="middle" fontSize="10" fill="#436951" className="svg-sans e-pill-txt">关流自动退订</text>
      </g>

      {/* TIER 2: EDGE / API GATEWAY */}
      <g className="f-item" data-lenses="all failover gateway">
        <rect x="112" y="228" width="264" height="86" rx="10" fill="#FFFFFF" stroke="#D9B5AE" strokeWidth="1.5" className="n-card" />
        <text x="244" y="249" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">传统 L7 反向代理 / LB</text>
        <rect x="128" y="260" width="112" height="20" rx="5" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="184" y="274" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">✕ 需强配粘性</text>
        <rect x="248" y="260" width="112" height="20" rx="5" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="304" y="274" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">✕ 60s 超时断流</text>
        <text x="244" y="301" textAnchor="middle" fontSize="11" fill="#7A5A53" className="svg-sans n-sub">双端点割裂，网关看不到工具名</text>
      </g>

      <g className="f-item" data-lenses="all gateway">
        <rect x="432" y="228" width="264" height="86" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="564" y="249" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">API 网关 + OAuth 2.1 RS</text>
        <rect x="446" y="260" width="108" height="20" rx="5" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" className="n-pill-bg" />
        <text x="500" y="274" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#366996" className="svg-mono n-pill-txt">RFC 8707 鉴权</text>
        <rect x="560" y="260" width="122" height="20" rx="5" fill="#FBF3E2" stroke="#E2C78F" strokeWidth="1" className="n-pill-bg" />
        <text x="621" y="274" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#9B6618" className="svg-sans n-pill-txt">△ 须解 JSON Body</text>
        <text x="564" y="301" textAnchor="middle" fontSize="11" fill="#5A6B7A" className="svg-sans n-sub">限流需反序列化载荷，CPU 开销高</text>
      </g>

      <g className="f-item" data-lenses="all rtt gateway">
        <rect x="752" y="228" width="264" height="86" rx="10" fill="#FFFFFF" stroke="#2F6B47" strokeWidth="1.7" className="n-card" />
        <text x="884" y="249" textAnchor="middle" fontSize="13" fontWeight="700" fill="#262523" className="svg-sans n-title">L7 头路由网关（SEP-2243）</text>
        <rect x="766" y="260" width="110" height="20" rx="5" fill="#EDF5EE" stroke="#A7CEB4" strokeWidth="1" className="n-pill-bg" />
        <text x="821" y="274" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#2F6B47" className="svg-mono n-pill-txt">Mcp-Method</text>
        <rect x="882" y="260" width="120" height="20" rx="5" fill="#EDF5EE" stroke="#A7CEB4" strokeWidth="1" className="n-pill-bg" />
        <text x="942" y="274" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#2F6B47" className="svg-mono n-pill-txt">Mcp-Name: *</text>
        <text x="884" y="301" textAnchor="middle" fontSize="11" fontWeight="600" fill="#2F6B47" className="svg-sans n-sub">✓ 0ms 免解 Body 精准限流与路由</text>
      </g>

      {/* CORRIDOR 2 -> 3 */}
      <g className="f-item" data-lenses="all rtt">
        <line x1="178" y1="314" x2="178" y2="386" stroke="#366996" strokeWidth="1.9" markerEnd={`url(#${mBlue})`} className="e-line" />
        <rect x="136" y="340" width="84" height="20" rx="10" fill="#FFFFFF" stroke="#C5D5E4" strokeWidth="1" className="e-pill-bg" />
        <text x="178" y="353.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#366996" className="svg-sans e-pill-txt">仅单机可用</text>
      </g>
      <g className="f-item" data-lenses="all failover">
        <line x1="310" y1="314" x2="310" y2="386" stroke="#B53D2E" strokeWidth="2" strokeDasharray="5 3" markerEnd={`url(#${mRed})`} className="e-line" />
        <rect x="256" y="340" width="108" height="20" rx="10" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="e-pill-bg" />
        <text x="310" y="353.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B53D2E" className="svg-sans e-pill-txt">轮询落 B → 404</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover">
        <path d="M 564 314 L 564 342 L 498 342 L 498 386" fill="none" stroke="#366996" strokeWidth="1.9" strokeLinejoin="round" markerEnd={`url(#${mBlue})`} className="e-line" />
        <path d="M 564 342 L 630 342 L 630 386" fill="none" stroke="#366996" strokeWidth="1.9" strokeLinejoin="round" markerEnd={`url(#${mBlue})`} className="e-line" />
        <rect x="510" y="331" width="108" height="20" rx="10" fill="#FFFFFF" stroke="#C5D5E4" strokeWidth="1" className="e-pill-bg" />
        <text x="564" y="344.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#366996" className="svg-sans e-pill-txt">L7 无粘性轮询</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover">
        <path d="M 884 314 L 884 342 L 818 342 L 818 386" fill="none" stroke="#2F6B47" strokeWidth="2" strokeLinejoin="round" markerEnd={`url(#${mGreen})`} className="e-line" />
        <path d="M 884 342 L 950 342 L 950 386" fill="none" stroke="#2F6B47" strokeWidth="2" strokeLinejoin="round" markerEnd={`url(#${mGreen})`} className="e-line" />
        <rect x="826" y="331" width="116" height="20" rx="10" fill="#FFFFFF" stroke="#B2D3BC" strokeWidth="1.2" className="e-pill-bg" />
        <text x="884" y="344.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F6B47" className="svg-sans e-pill-txt">零粘性自由扩缩</text>
      </g>

      {/* TIER 3: REPLICA POOL x3 */}
      <g className="f-item" data-lenses="all rtt failover">
        <rect x="112" y="388" width="124" height="96" rx="10" fill="#FFFFFF" stroke="#CFCAC0" strokeWidth="1.5" className="n-card" />
        <text x="174" y="409" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Replica A</text>
        <text x="174" y="427" textAnchor="middle" fontSize="10.5" fill="#64549D" className="svg-mono n-sub">绑定 /sse 句柄</text>
        <text x="174" y="443" textAnchor="middle" fontSize="10.5" fill="#6E6A63" className="svg-sans n-sub">内存 Session 表</text>
        <rect x="126" y="454" width="96" height="20" rx="5" fill="#FAF0ED" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="174" y="468" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B53D2E" className="svg-sans n-pill-txt">宕机即失联</text>

        <rect x="256" y="383" width="124" height="96" rx="10" fill="#F5F3EE" stroke="#DFDBD1" strokeWidth="1.2" className="n-stack" />
        <rect x="250" y="388" width="124" height="96" rx="10" fill="#FFFFFF" stroke="#D9A8A0" strokeWidth="1.5" className="n-card" />
        <text x="312" y="409" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Replica B / C</text>
        <text x="312" y="427" textAnchor="middle" fontSize="10.5" fill="#7D564E" className="svg-sans n-sub">查无 sessionId</text>
        <text x="312" y="443" textAnchor="middle" fontSize="10.5" fill="#7D564E" className="svg-sans n-sub">无法推送下行流</text>
        <rect x="266" y="454" width="92" height="20" rx="5" fill="#FAEAE7" stroke="#D98F84" strokeWidth="1" className="n-pill-bg" />
        <text x="312" y="468" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#B53D2E" className="svg-mono n-pill-txt">HTTP 404</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover">
        <rect x="432" y="388" width="124" height="96" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="494" y="409" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Replica A</text>
        <text x="494" y="427" textAnchor="middle" fontSize="10.5" fill="#4E6173" className="svg-sans n-sub">短调用直回 JSON</text>
        <text x="494" y="443" textAnchor="middle" fontSize="10.5" fill="#64549D" className="svg-sans n-sub">长任务升请求级 SSE</text>
        <rect x="446" y="454" width="96" height="20" rx="5" fill="#ECF3F9" stroke="#B7CFE3" strokeWidth="1" className="n-pill-bg" />
        <text x="494" y="468" textAnchor="middle" fontSize="10" fontWeight="600" fill="#366996" className="svg-sans n-pill-txt">写会话到 Redis</text>

        <rect x="576" y="383" width="124" height="96" rx="10" fill="#EFF3F7" stroke="#D1DCE6" strokeWidth="1.2" className="n-stack" />
        <rect x="570" y="388" width="124" height="96" rx="10" fill="#FFFFFF" stroke="#9EB7CE" strokeWidth="1.5" className="n-card" />
        <text x="632" y="409" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Replica B / C</text>
        <text x="632" y="427" textAnchor="middle" fontSize="10.5" fill="#4E6173" className="svg-sans n-sub">跨节点查会话环</text>
        <text x="632" y="443" textAnchor="middle" fontSize="10.5" fill="#4E6173" className="svg-sans n-sub">接力补发丢失帧</text>
        <rect x="584" y="454" width="96" height="20" rx="5" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
        <text x="632" y="468" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64549D" className="svg-sans n-pill-txt">靠 Redis 容灾</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover">
        <rect x="752" y="388" width="124" height="96" rx="10" fill="#FFFFFF" stroke="#8FB99C" strokeWidth="1.5" className="n-card" />
        <text x="814" y="409" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Replica A</text>
        <text x="814" y="427" textAnchor="middle" fontSize="10.5" fill="#3F604B" className="svg-sans n-sub">无状态即时执行</text>
        <text x="814" y="443" textAnchor="middle" fontSize="10.5" fill="#3F604B" className="svg-sans n-sub">MRTR 返人工确认</text>
        <rect x="766" y="454" width="96" height="20" rx="5" fill="#EDF5EE" stroke="#B2D3BC" strokeWidth="1" className="n-pill-bg" />
        <text x="814" y="468" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2F6B47" className="svg-sans n-pill-txt">随时可安全缩容</text>

        <rect x="896" y="383" width="124" height="96" rx="10" fill="#ECF4ED" stroke="#C8DFCE" strokeWidth="1.2" className="n-stack" />
        <rect x="890" y="388" width="124" height="96" rx="10" fill="#FFFFFF" stroke="#2F6B47" strokeWidth="1.6" className="n-card" />
        <text x="952" y="409" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Replica B / C</text>
        <text x="952" y="427" textAnchor="middle" fontSize="10.5" fill="#3F604B" className="svg-sans n-sub">等价无状态副本</text>
        <text x="952" y="443" textAnchor="middle" fontSize="10.5" fill="#3F604B" className="svg-sans n-sub">A 宕机直接接力</text>
        <rect x="902" y="454" width="100" height="20" rx="5" fill="#EDF5EE" stroke="#8FB99C" strokeWidth="1" className="n-pill-bg" />
        <text x="952" y="468" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F6B47" className="svg-sans n-pill-txt">✓ 0 损耗跨副本</text>
      </g>

      {/* CORRIDOR 3 -> 4 */}
      <g className="f-item" data-lenses="all failover">
        <line x1="244" y1="490" x2="244" y2="546" stroke="#D5CFC5" strokeWidth="1.5" strokeDasharray="2 4" className="e-line" />
        <rect x="190" y="508" width="108" height="20" rx="10" fill="#FFFFFF" stroke="#E5B7AF" strokeWidth="1" className="e-pill-bg" />
        <text x="244" y="521.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B53D2E" className="svg-sans e-pill-txt">✕ 无共享状态层</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover">
        <line x1="534" y1="484" x2="534" y2="546" stroke="#64549D" strokeWidth="1.8" strokeDasharray="7 3 2 3" markerEnd={`url(#${mPurple})`} className="e-line" />
        <line x1="594" y1="548" x2="594" y2="486" stroke="#64549D" strokeWidth="1.8" strokeDasharray="7 3 2 3" markerEnd={`url(#${mPurple})`} className="e-line" />
        <rect x="494" y="508" width="140" height="20" rx="10" fill="#FFFFFF" stroke="#CFC7E4" strokeWidth="1" className="e-pill-bg" />
        <text x="564" y="521.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64549D" className="svg-sans e-pill-txt">读写会话 + 事件环</text>
      </g>

      <g className="f-item" data-lenses="all failover">
        <line x1="884" y1="484" x2="884" y2="546" stroke="#64549D" strokeWidth="1.6" strokeDasharray="4 4" markerEnd={`url(#${mPurple})`} className="e-line" />
        <rect x="810" y="508" width="148" height="20" rx="10" fill="#FFFFFF" stroke="#D5CEE8" strokeWidth="1" className="e-pill-bg" />
        <text x="884" y="521.5" textAnchor="middle" fontSize="10" fontWeight="500" fill="#64549D" className="svg-sans e-pill-txt">仅异步任务按需外置</text>
      </g>

      {/* TIER 4: STATE & RECOVERY */}
      <g className="f-item" data-lenses="all rtt failover">
        <rect x="112" y="548" width="264" height="92" rx="10" fill="#FFFFFF" stroke="#DFBEB7" strokeWidth="1.5" strokeDasharray="5 4" className="n-card" />
        <text x="244" y="570" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#8C3729" className="svg-sans n-title">单机进程内存（无共享层）</text>
        <text x="244" y="590" textAnchor="middle" fontSize="11" fill="#6E6A63" className="svg-sans n-sub">节点重启或 60s 代理断流即丢在途结果</text>
        <rect x="148" y="605" width="192" height="22" rx="6" fill="#FAEAE7" stroke="#E5B7AF" strokeWidth="1" className="n-pill-bg" />
        <text x="244" y="619.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#B53D2E" className="svg-mono n-pill-txt">4 RTT · 2 连接 · 难水平扩展</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover">
        <rect x="432" y="548" width="264" height="92" rx="10" fill="#FFFFFF" stroke="#ACA0CF" strokeWidth="1.5" className="n-card" />
        <text x="564" y="569" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">Redis 会话表 + Event Ring</text>
        <g className="svg-mono" fontSize="9.5" fontWeight="600" textAnchor="middle">
          <rect x="458" y="579" width="40" height="18" rx="4" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
          <text x="478" y="591.5" fill="#64549D" className="n-pill-txt">#40</text>
          <rect x="502" y="579" width="40" height="18" rx="4" fill="#F1EEF8" stroke="#CFC7E4" strokeWidth="1" className="n-pill-bg" />
          <text x="522" y="591.5" fill="#64549D" className="n-pill-txt">#41</text>
          <rect x="546" y="579" width="40" height="18" rx="4" fill="#E6DFF5" stroke="#8F7EC2" strokeWidth="1.2" className="n-pill-bg" />
          <text x="566" y="591.5" fill="#514087" className="n-pill-txt">#42</text>
          <rect x="590" y="579" width="40" height="18" rx="4" fill="#E6DFF5" stroke="#8F7EC2" strokeWidth="1.2" className="n-pill-bg" />
          <text x="610" y="591.5" fill="#514087" className="n-pill-txt">#43</text>
          <rect x="634" y="579" width="36" height="18" rx="4" fill="#FAF9F6" stroke="#DFDCD3" strokeWidth="1" className="n-pill-bg" />
          <text x="652" y="591.5" fill="#9A968D" className="n-pill-txt">…</text>
        </g>
        <rect x="456" y="605" width="216" height="22" rx="6" fill="#FBF3E2" stroke="#E2C78F" strokeWidth="1" className="n-pill-bg" />
        <text x="564" y="619.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#8C5B14" className="svg-mono n-pill-txt">3 RTT · 需运维 Redis &amp; 防 TTL 404</text>
      </g>

      <g className="f-item" data-lenses="all rtt failover gateway">
        <rect x="752" y="548" width="264" height="92" rx="10" fill="#FFFFFF" stroke="#2F6B47" strokeWidth="1.6" className="n-card" />
        <text x="884" y="570" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#262523" className="svg-sans n-title">传输层 0 状态（按需 Tasks TTL）</text>
        <text x="884" y="590" textAnchor="middle" fontSize="11" fill="#3F604B" className="svg-sans n-sub">原生适配 K8s 弹性扩缩与 Serverless</text>
        <rect x="776" y="605" width="216" height="22" rx="6" fill="#EDF5EE" stroke="#8FB99C" strokeWidth="1.1" className="n-pill-bg" />
        <text x="884" y="619.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#2F6B47" className="svg-mono n-pill-txt">1 RTT · 0 Session · 零粘性容灾</text>
      </g>
    </svg>
  );
}

export function createMcpRemoteEvolutionDiagram(uid: string): ArchCompareDiagram {
  return {
    id: "mcp-remote-evolution",
    defaultHeading: "2024 vs 2025 vs 2026 三代远程传输架构细粒度对照",
    ariaLabel: "MCP 三代远程传输架构细粒度对照图",
    lenses: [
      {
        id: "all",
        label: "全景结构",
        badge: "全景对照",
        summaryHtml:
          "横向对齐 <strong>客户端 → 边缘网关 → 服务副本 → 状态存储</strong> 四层结构：从 2024 双端点强粘性，到 2025 统一 <code>/mcp</code> 依赖 Redis，再到 2026 彻底去会话化与 L7 头路由。",
      },
      {
        id: "rtt",
        label: "① 冷启动 RTT",
        badge: "冷启动首调",
        summaryHtml:
          "首次工具调用的网络往返对比：<strong>2024</strong> 需 <code>GET /sse</code> + 握手共 <strong>4 RTT</strong>；<strong>2025</strong> 需 <code>initialize</code> 握手共 <strong>3 RTT</strong>；<strong>2026</strong> 取消握手，首包 <code>POST /mcp</code> <strong>1 RTT 直达</strong>。",
      },
      {
        id: "failover",
        label: "② 宕机容灾",
        badge: "节点宕机容灾",
        summaryHtml:
          "当 <strong>Replica A 突然宕机</strong> 并触发轮询切换：<strong>2024</strong> 因 SSE 句柄锁死在 A 内存直接报 <strong>404</strong>；<strong>2025</strong> 借助 <strong>Redis</strong> 会话环跨节点续传；<strong>2026</strong> 客户端自带 MRTR 载荷，任意健康副本零损耗接管。",
      },
      {
        id: "gateway",
        label: "③ 网关限流",
        badge: "网关按工具限流",
        summaryHtml:
          "对高危工具 <code>refund_order</code> 实施按名限流：<strong>2024</strong> 双端点割裂形成网关盲区；<strong>2025</strong> 必须反序列化 JSON Body 才能识别工具名；<strong>2026</strong> 直接扫描 HTTP 头 <code>Mcp-Name</code>，<strong>0ms 零解析</strong>放行或限流。",
      },
    ],
    renderSvg: () => <McpRemoteEvolutionSvg uid={uid} />,
  };
}
