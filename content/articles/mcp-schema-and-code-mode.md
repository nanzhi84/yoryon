---
id: 4a7e2c91-5b38-4d1f-8e6a-9c2d1f4b8e30
title: 逃离上下文爆炸：MCP 数据契约、多模态与 Code Mode 运行时演进
description: 回溯 MCP 从纯文本返回到 2026 全类型 structuredContent 与原生多模态的数据契约演进，拆解 Code Mode 沙箱与 OAuth 2.1 外置边界如何反转上下文经济学，附步进动画与三代对照图。
publishedAt: "2026-11-26T18:00:00.000Z"
tags:
  - agents
  - engineering
---

### 本文要点

1. **Context Bloat 危机的根源**拆解 2024 首版 MCP 为何在 2025 下半年遭到全网反噬，以及社区一度转向 CLI 与 `SKILL.md` 的底层动机。
2. **数据契约的三次进化**梳理从仅有 `inputSchema` 的纯文本返回，到 2025 引入 `outputSchema` 与 `structuredContent`，再到 2026-07-28 放宽根类型限制并与原生多模态并行的完整历史。
3. **Code Mode 反转上下文经济学**回溯从 CodeAct、Cloudflare 到 2026 主流 Agent Harness 的演进脉络，拆解如何用沙箱 TypeScript 函数桩把多轮串行推理压成 1 段并发脚本。
4. **凭据与权限边界重塑**对比本地明文 API Key 与 2026 OAuth 2.1 + CIMD 外置代签机制，说明为何 Agent 脚本能调用远程工具却永远拿不到原始令牌。

上一篇我们沿着网络链路拆解了一包 MCP 请求如何从本地三管道演进到 2026 云原生无状态架构。然而，把路修得再宽，也不等于跑在上面的车就省油。

回顾过去一年半，MCP 经历了一次教科书级别的口碑过山车：2024 年底发布时万众追捧，到了 2025 年下半年却在开发者社区遭遇猛烈反噬，不少人宣称“MCP 上下文太重，不如写几份 `SKILL.md` 直接调 CLI”。真正把这场信任危机扭转过来的，并不是传输层微调，而是发生在**数据契约层**与**客户端调用运行时**的两次结构性升级。

## 为什么 2025 年下半年社区差点弃坑 MCP？

早期的 MCP 很像一个刚通电的万能插座，解决了“怎么连上外部系统”的问题，却把最昂贵的资源账单全记在了大模型的上下文窗口上。在 2024-11-05 首版规范和初代客户端实现里，每一次远程调用都背着三座大山：

- **工具菜单前置膨胀**：只要宿主连上 3 到 5 个企业 SaaS 的 MCP Server，系统提示词里立刻会被塞进 50 多个工具的完整 JSON Schema，还没开始干活，上下文先固定蒸发 30k 到 50k tokens。
- **把上下文当临时内存**：真实工作流几乎从来不是单次工具调用。以最常见的“找出 Linear 里所有 P0 开放工单，关联 Sentry 近 24 小时报错量并写摘要”为例，旧式 Tool Calling 只能每步消耗一轮模型推理，第 1 轮把 200 条原始工单（44 KB 纯文本）整坨倒进上下文，随后再逐条发起多轮查询，把中间 JSON 全堆在窗口里。
- **纯文本返回迫使模型硬读**：由于缺少输出类型定义，客户端写不了确定性的过滤逻辑，只能让昂贵的 LLM 充当人肉 JSON 解析器。

正是在这样的背景下，2025 年下半年社区迅速流行起 **Skills + CLI** 方案：命令行工具不需要提前把 50 个子命令塞进系统提示词，模型靠 `--help` 按需查阅，再用 `jq`、`grep` 在本地 shell 里把大块数据过滤干净后只看结果。这场论战直接倒逼 MCP 生态正面回答两个问题：协议本身能不能提供可靠的强类型返回契约？客户端能不能别再傻傻地一轮只调一个工具？

## 数据契约的三次进化：从纯文本到全类型 structuredContent

要想让程序而不是模型去消化海量中间数据，前提是工具调用在代码落笔之前就必须“有类型可依”。从 2024 年底到 2026 年 7 月，MCP 的工具数据契约经历了三次清晰迭代。

### 2024-11：单向输入契约与纯文本泥潭

首版规范（[`2024-11-05`](https://modelcontextprotocol.io/specification/2024-11-05/basic/transports)）只要求工具声明 `inputSchema` 来告诉模型“怎么传参”，却完全没有约束“返回长什么样”。服务端返回的 `result` 几乎清一色塞进非结构化的 `content: [{ type: "text", text: "..." }]` 数组里。即使服务端好心把一段 JSON 序列化成了字符串放进 `text`，调用方在运行前依然无从得知字段名、嵌套层级与枚举值，自动化编排寸步难行。

### 2025-06 至 2025-11：引入 outputSchema，确立双向契约

转折出现在 [`2025-06-18` 规范](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)：MCP 首次引入可选字段 `outputSchema`（工具定义侧）与 `structuredContent`（执行结果侧），并在 [`2025-11-25` 规范](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)中进一步锚定 JSON Schema `2020-12` 标准。服务端一旦声明了 `outputSchema`，就必须保证返回的 `structuredContent` 严格符合契约；同时规范建议服务端继续在 `content` 中附带一段人类可读文本，以平滑兼容尚未升级的旧客户端。

这里需要厘清一个常见混淆：MCP 的 `structuredContent` 约束的是**服务端执行结果返回给宿主的数据形状**，与大模型推理侧的 Structured Outputs（受限解码）属于两个不同环节。但在 2025 年版本中，规范还留有一条保守限制：`outputSchema` 与 `structuredContent` 的顶层根节点强制要求必须是 JSON `object`，直接返回数组或标量时不得不额外包一层外框。

### 2026-07-28：放宽根类型限制，与原生多模态正交并行

随着 [`2026-07-28` 无状态里程碑规范](https://modelcontextprotocol.io/specification/2026-07-28/changelog)落地，数据契约完成了最后一块拼图：`outputSchema` 与 `structuredContent` 正式放宽根类型约束，允许直接承载数组、字符串、数值、布尔值等任意合法 JSON 顶层值。

更关键的是，与只能向 `stdout` 输出字符流的 CLI 不同，MCP 的单次返回天然支持**结构化数据与原生多模态块正交并行**：一份响应里既能把强类型 JSON 放进 `structuredContent` 交给代码做聚合过滤，也能同时把截图、延迟趋势图或音频片段放进 `content` 的 `image`、`audio` 或嵌入资源块交给模型直读。

```json
{
  "structuredContent": [
    { "id": "COR-102", "title": "Auth timeout", "events24h": 412, "p95Ms": 1840 },
    { "id": "COR-118", "title": "Webhook retry storm", "events24h": 95, "p95Ms": 620 }
  ],
  "content": [
    { "type": "text", "text": "Found 2 P0 incidents in core team over the past 24h." },
    { "type": "image", "mimeType": "image/png", "data": "<base64-p95-latency-chart>" }
  ]
}
```

**代码 1** 单次 MCP 工具响应同时携带给沙箱代码消费的 `structuredContent`（2026 规范允许顶层直接为数组）与给模型直读的多模态图片块。

## Code Mode 演进史：把跨系统 Join 搬进隔离沙箱

有了 `inputSchema` 与 `outputSchema` 的双向契约，客户端运行时的范式革命随之水到渠成。这场被称为 **[Code Mode（代码模式）](https://www.philschmid.de/code-mode)** 的演进，前后经历了四个清晰阶段：

- **2024 学术铺垫（[CodeAct](https://arxiv.org/abs/2402.01030)）**：研究界率先验证，让 Agent 输出可执行代码而非单步 JSON 工具调用，能天然利用编程语言的循环、分支与数据结构处理复杂组合任务。
- **2025 年 9 月（[Cloudflare 提出 Code Mode for MCP](https://blog.cloudflare.com/code-mode/)）**：Cloudflare 正式把这一思路工程化落地到 MCP 生态。他们不再把几十个工具定义直接丢给模型逐个调用，而是将 MCP 工具转换成干净的 TypeScript API 放进边缘隔离沙箱（Workers），让模型写一小段脚本完成多步查询与过滤。
- **2025 年 11 月（[Anthropic 发布 Code Execution with MCP](https://www.anthropic.com/research/code-execution-with-mcp)）**：Anthropic 系统总结了编程式工具调用与按需工具发现的工程收益，实测跨服务数据筛选与聚合场景可砍掉 90% 以上的中间 Token 浪费。
- **2026 年成为主流 Harness 默认范式**：据 [Philipp Schmid（2026）综述](https://www.philschmid.de/mcp-2027)，OpenCode 2.0、Claude Code、OpenAI Codex、Pi 与 Factory Droid 相继把 Code Mode 纳入核心调度路径，彻底终结了“连上 MCP 就必然爆上下文”的旧印象。

之所以说 Code Mode 和 `outputSchema` 是绝配，核心在于**编译期可知性**：只要服务端把输入与输出 Schema 声明清楚，Harness 就能在模型动笔前自动生成极度紧凑的 TypeScript 函数桩（Typed Stubs）。模型看一眼接口签名，只需 **1 轮推理** 就能写出并发脚本，在廉价的沙箱内存里完成过滤、排序与跨系统 Join，最后只把几十到几百字节的精简摘要送回上下文窗口。

::step-player{scene="mcp-code-mode" heading="传统多轮 Tool Calling 上下文膨胀 vs. Code Mode 沙箱单轮并发"}

**图 1** 点击步进条对比前 3 步传统模式如何一步步把上下文撑爆到 71.2k tokens，以及第 4 至 7 步切换 Code Mode 后如何靠 TypeScript 函数桩与沙箱内存并发 Join 将消耗压回 1 轮推理、2.6k tokens。

下面这段自动生成的类型桩与编排脚本，浓缩了 2026 主流 Agent Harness 消费远程 MCP Server 的标准写法：

```ts
// 由 MCP inputSchema + outputSchema 自动生成的轻量类型桩
interface LinearIssue { identifier: string; title: string; priority: number }
interface SentryStats { count24h: number; p95Ms: number }

declare const linear: {
  listIssues(args: { team: string; state: "open" | "closed" }): Promise<{ items: LinearIssue[] }>;
};
declare const sentry: {
  getIssueStats(args: { query: string }): Promise<SentryStats>;
};

// 模型仅需 1 轮推理生成 1 段脚本，在沙箱内存中过滤并并发 Join
const { items } = await linear.listIssues({ team: "core", state: "open" });
const p0s = items.filter((i) => i.priority === 1);
const stats = await Promise.all(
  p0s.map((i) => sentry.getIssueStats({ query: i.identifier }))
);

// 只有最终精简摘要进入模型上下文
return p0s.map((i, idx) => ({
  id: i.identifier,
  title: i.title,
  events24h: stats[idx].count24h,
}));
```

**代码 2** Code Mode 将“控制流与数据聚合”交还给沙箱内的通用编程语言，把大模型的注意力与上下文留给真正需要推理的决策步骤。

## 凭据与权限边界：为什么企业 SaaS 偏爱 MCP 而非 CLI？

除了上下文效率与多模态表达，决定 2026 年企业采用曲线陡峭攀升的另一个分水岭，是**身份鉴权与非研发人群的可用性**。

看看来自一线生态的公开数据：[Linear](https://linear.app/now/sharing-growth-with-the-people-building-linear) 与 [Notion](https://www.notion.com/blog/the-next-era-of-notion) 平台上如今约一半的工单（每周约 240 万条）与页面已由 Agent 创建，Notion 披露其 MCP 流量实现 60 倍增长；[Atlassian](https://www.atlassian.com/blog/company-news/inside-rovo-mcp-usage) 仅工作日每天就通过 MCP 处理超过 500 万次工具调用，其中 **44% 的使用者根本不在软件工程团队**，对于产品、法务、运营与客服同事而言，在终端里安装维护 CLI 从来都不是选项；[Neon](https://neon.com/mcp-server/stats) 的 MCP Agent 用量保持每周 14% 的环比增长；据 [Philipp Schmid（2026）观察](https://www.philschmid.de/mcp-2027)，甚至 Apple 也已为 Pages、Numbers 与 Keynote 原生内置本地 MCP Server。

从安全工程视角看，CLI 与裸 `curl` 还有一个难以根治的短板：它们通常迫使你在本机磁盘或环境变量里保存宽权限的静态 API Key。一旦把沙箱执行权限交给 Agent，任何注入脚本只要读一遍 `process.env` 或 `~/.config` 就可能把凭据整包带走。

MCP 在安全层的演进恰好堵住了这个口子：

1. **2024 初期**：本地 `stdio` 服务多沿用环境变量传静态密钥，权限粒度粗糙。
2. **2025 规范**：确立远程 MCP Server 作为 **OAuth 2.1 资源服务器（RS）**，引入 **[RFC 8707](https://datatracker.ietf.org/doc/html/rfc8707) 资源受众校验**，确保发给 A 服务的令牌不能被重放到 B 服务，实现按登录用户授权与工具级权限范围控制。
3. **[2026-07-28 授权规范](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)**：正式弃用实际落地繁琐的动态客户端注册（DCR），转向更轻量的 **OAuth CIMD（Client ID Metadata Documents）**。配合 Code Mode 时，整个 OAuth 登录流程与令牌代签完全运行在**沙箱之外的 Harness 代理层**，沙箱里的代码可以按作用域调用 `linear.listIssues`，却永远接触不到原始凭证。

## 三代运行时与契约演进横向对照

把 2024 到 2026 年的数据契约、调用运行时与安全边界放在同一张四层结构图里横向对照，就能清楚看出 MCP 是如何从“被群嘲上下文爆炸”一步步反转为主流集成标准的。点击右上角视角按钮，可分别聚焦**上下文开销**、**数据契约**与**凭据隔离**三个核心维度：

::arch-compare{diagram="mcp-runtime-evolution" heading="2024 vs 2025 vs 2026 MCP 数据契约、执行运行时与安全边界对照"}

**图 2** 按「上下文预算、调用运行时、数据与多模态、凭据与边界」四层对齐的三代演进全景图。切换右上角镜头可分别对比 Token 消耗、Schema 契约与 OAuth 沙箱外置机制。

最后用一张速查表收束不同工具集成方式在 2026 年底的适用边界：

| 集成范式 | 上下文开销 | 返回表达能力 | 安全与鉴权边界 | 典型适用场景 |
| --- | --- | --- | --- | --- |
| **本地 CLI + Shell** | 低（按需帮助文档） | 仅纯文本 `stdout` | 密钥落盘 / 环境变量 | 本机研发自动化、系统运维工具 |
| **传统单步 MCP** | 高（全量 Schema + 中间回灌） | 文本或 `object` JSON | 支持 OAuth 2.1 | 极少工具、单步查改的简单连接 |
| **2026 MCP + Code Mode** | **极低（TS Stubs + 内存 Join）** | **全类型 JSON + 原生多模态** | **OAuth 2.1 + CIMD 沙箱外置** | 跨 SaaS 复杂编排、企业全员协作 |

把传输层变成无状态微服务（篇 1），再用强类型契约和 Code Mode 把上下文成本打下来（篇 2），MCP 终于修好了地基、造好了发动机。但真正让它迈向 2027“Agent 运行时协议”的，是架构最上层的四块新拼图：如何把领域经验（Skills）、离线事件（Events）、长程任务（Tasks）与交互界面（MCP Apps）统一收进协议。这正是本合集下一篇要拆解的主题。

## 参考资料

\[1] Model Context Protocol. (2025). Tools Specification (2025-06-18 & 2025-11-25). https://modelcontextprotocol.io/specification/2025-06-18/server/tools ; https://modelcontextprotocol.io/specification/2025-11-25/server/tools

\[2] Model Context Protocol. (2026). Specification Changelog & Authorization (2026-07-28). https://modelcontextprotocol.io/specification/2026-07-28/changelog ; https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization

\[3] Wang, X., et al. (2024). Executable Code Actions Elicit Better LLM Agents (CodeAct). arXiv. https://arxiv.org/abs/2402.01030

\[4] Cloudflare. (2025). Code Mode: the better way to use MCP. Cloudflare Blog. https://blog.cloudflare.com/code-mode/

\[5] Anthropic. (2025). Code execution with MCP: Building more efficient agents. Anthropic Research. https://www.anthropic.com/research/code-execution-with-mcp

\[6] Schmid, P. (2026). Why I'm Bullish on MCP for 2027. https://www.philschmid.de/mcp-2027

\[7] Schmid, P. (2026). Code Mode. https://www.philschmid.de/code-mode

\[8] Linear. (2026). Sharing growth with the people building Linear. https://linear.app/now/sharing-growth-with-the-people-building-linear

\[9] Notion. (2026). The Next Era of Notion. https://www.notion.com/blog/the-next-era-of-notion

\[10] Atlassian. (2026). Inside Rovo MCP Usage. https://www.atlassian.com/blog/company-news/inside-rovo-mcp-usage

\[11] Neon. (2026). Neon MCP Server Stats. https://neon.com/mcp-server/stats

\[12] IETF. (2020). RFC 8707: Resource Indicators for OAuth 2.0. https://datatracker.ietf.org/doc/html/rfc8707
