---
id: 9e3b5d17-2f64-4c89-b7a3-6d1e8f5c2b94
title: 超越远程调工具：MCP 官方扩展体系、常驻事件与 Agent 运行时全景
description: 梳理 MCP 官方扩展体系（SEP-1724 / SEP-3392）演进，深度拆解 Skills、Events、Tasks 与 MCP Apps 四大核心扩展及 Harness 即 MCP Server 架构，拼出 2026–2027 五层全景图。
publishedAt: "2026-11-26T19:00:00.000Z"
tags:
  - agents
  - engineering
---

### 本文要点

1. **官方扩展体系的诞生**梳理 MCP 如何走出 2025 核心规范臃肿与双向原语遇阻的困局，经由 SEP-1724 命名空间、2026-07-28 核心瘦身与 SEP-3392 生命周期治理完成模块化转型。
2. **Skills over MCP（SEP-2640）**拆解 `skill://` URI、按需渐进式披露与 SHA-256 摘要校验机制，说明它为何正在终结“CLI + 本地 `SKILL.md` vs MCP”的社区分裂。
3. **Events、Tasks 与 MCP Apps**串联事件驱动（Webhook / Push / Poll）、5 态异步任务句柄与沙箱内嵌交互视图，让 Agent 从一问一答升级为可凌晨值守且自带界面的常驻应用。
4. **走向 2027 的架构哲学与三大缺口**解析“Harness 自身即 MCP Server”的多智能体协作蓝图、“暴露工具而非黑盒 Agent”的设计原则，以及可观测性、服务发现与安全注入面的未解挑战。

如果说合集前两篇解决的是“包怎么无状态过网（篇 1）”与“怎么省 Token 地强类型调用（篇 2）”，那么站在 2026 年底往 2027 年看，MCP 最具想象力的跃迁其实发生在更上面的两层：**官方协议扩展体系**与**常驻多智能体运行时**。

很多人熟悉早期 MCP，印象还停留在“远程调一个同步工具，等它返回一段文字”。但随着 `2026-07-28` 规范正式确立扩展框架，短短几个月内，Skills、Events、Tasks 与 MCP Apps 接连落地，把原本单一的 RPC 协议撑开成了一整套面向 Agent 的应用集成操作系统。

## 从“把一切塞进核心”到官方扩展体系（SEP-1724 与 SEP-3392）

协议演进到一定规模，必然面临同一个架构岔路口：新能力是继续往核心规范里堆，还是像浏览器 Web API 和 Kubernetes CRD 那样走向核心极简、扩展分治？

2024 年底到 2025 年期间，MCP 曾尝试在核心规范里承载越来越多职责，但很快暴露出两类矛盾：

- **早期双向原语在云端水土不服**：初代规范设计的 `Roots`、`Sampling` 与 `Logging` 隐含着服务端随时反向询问客户端的假设，放在本机 `stdio` 管道里顺理成章，一到多副本无状态 HTTP 网关里就极难运维。
- **垂直能力节奏差异巨大**：有人急需异步长任务，有人关心聊天内嵌图表，有人需要上游 Webhook 触发。如果全部锁死在主版本号里齐步走，核心规范很快会变得又重又慢。

过去一年，MCP 治理层用四次关键落子彻底重构了协议边界：

1. **2025 年底（SEP-1724 扩展框架）**：确立反向域名扩展命名约定（`{vendor-prefix}/{extension-name}`），官方扩展统一归入 `io.modelcontextprotocol/*` 命名空间，客户端与服务端按需协商组合。
2. **2025 年 12 月（中立基金会治理）**：Anthropic 宣布将 MCP [捐赠给 Linux 基金会旗下的 Agentic AI Foundation](https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation)，为 Anthropic、OpenAI、Google、Microsoft 等多方共同制定扩展标准铺平道路。
3. **[2026-07-28（核心瘦身里程碑）](https://modelcontextprotocol.io/specification/2026-07-28/changelog)**：正式弃用 `Roots`、`Sampling`、`Logging` 与 DCR，把核心层收敛为极简的无状态调用与 `server/discover` 发现协议，并将原本实验性的 `Tasks` 正式迁出核心成为官方扩展。
4. **2026 年 10 月（SEP-3392 生命周期规范）**：明确所有扩展遵循 **Experimental → Beta → Stable** 三段成熟度分级，清晰界定实验试错与生产承诺的边界。

在这套新骨架之上，四项最核心的官方扩展先后成型，逐一补齐了 Agent 落地生产环境最痛的四块短板。

## Skills over MCP（SEP-2640）：终结“CLI + Skills vs MCP”之争

过去半年，许多工程团队陷入一种割裂的维护成本：一边要给内部系统写 CLI 或 MCP Server，另一边还得单独维护一堆 `SKILL.md` 放在 Git 仓库里教 Agent 怎么按规范走流程。文件一多，团队同步就成了噩梦：流程改了，半数开发者的本地目录还停在三个月前的旧手册上；更麻烦的是，面向外部客户的 SaaS 产品无法根据每个登录用户的组织配置动态定制操作剧本（Playbook）。

**Skills 扩展（`io.modelcontextprotocol/skills`，[SEP-2640](https://modelcontextprotocol.io/seps/2640-skills-extension)）** 正是为了终结这种割裂而生。它把 Agent Skills 原生装进了 MCP 协议，随着规范在 2026 年底定稿并陆续进入 [Claude 与 Claude Code 公测](https://claude.com/resources/articles/skills-over-mcp-tasks-and-more)、VS Code 及 Shopify、HubSpot、Atlassian 等服务端落地，每一项远程技能由三个要素构成：

- 统一的 `skill://` 资源 URI；
- 服务端预先解析好的 YAML frontmatter（精简名称与触发说明）；
- 附带 **SHA-256 内容摘要** 的文件清单（manifest）。

它的精妙之处在于既保留了本地 Skills 的**渐进式披露（Progressive Disclosure）**，又借 MCP 补齐了远程分发与组织隔离：连接初始化时，Harness 只调用 `skills/list`，将极短的 `name` 与 `description` 写入系统指令，几乎不占上下文；只有当 Agent 真正命中该任务场景时，才通过 `resources/read`（未公开列出的技能走 `skills/get`）按需拉取完整 `SKILL.md`，或按 SHA-256 哈希缓存在本地磁盘。一旦厂商或管理员更新了远端手册，摘要立刻变化，所有客户端自动静默拉取最新版。

::step-player{scene="mcp-skills-lifecycle" heading="Skills over MCP 渐进式披露、SHA-256 校验与组织级自动热更"}

**图 1** 点击步进条观察 Skills 扩展如何在连接期保持 142 B 极轻上下文占用，命中任务后按需拉取正文，并在第 5 至 6 步远端发布 v1.1 时凭 SHA-256 摘要失配完成全员自动热更。

## 从被动 Pull 到常驻值守：MCP Events 与 MCP Tasks

即便有了无状态传输、Code Mode 和 Skills，直到 2026 年中，绝大多数 MCP 集成仍受限于一个根本假设：**严格 Pull（拉取）模型**。人不敲回车，Agent 就永远不会醒；工具一旦跑超过几十秒，同步等待链就会撞上代理超时。而下一代生产级 Agent 的核心形态，恰恰是**常驻值守（Always-on）**与**多方协作（Multiplayer）**。

MCP 用一对搭档扩展打通了这套异步与事件驱动控制面：

### MCP Tasks（io.modelcontextprotocol/tasks，SEP-1686）

[Tasks 提案（SEP-1686）](https://modelcontextprotocol.io/seps/1686-tasks)在 2025 年 11 月 MCP 一周年时亮相，并于 `2026-07-28` 正式独立为[官方扩展](https://modelcontextprotocol.io/extensions/tasks/overview)。面对日志全量扫描、CI 构建或跨部门审批这类耗时作业，服务端不再死扛着 HTTP 连接干等，而是立刻返回一个持久化任务句柄（`taskId`），围绕五态状态机（`working`、`input_required`、`completed`、`failed`、`cancelled`）让客户端随时查询进度、补充人工输入或异步取回最终结果。这与第一篇介绍的 2026 无状态副本池形成了天然互补：连接可以随时断，任务状态稳稳落在外置持久层。

### MCP Events（io.modelcontextprotocol/events，SEP-3415 / SEP-2133）

由 Tasks 与 Events 工作组在 2026 中后期孵化并进入 Beta 的 [MCP Events 扩展](https://modelcontextprotocol.io/extensions/events/overview)，则彻底打破了“人问一句 Agent 才动一下”的限制。服务端在 `server/discover` 中声明支持 `io.modelcontextprotocol/events` 并通过 `events/list` 列出可订阅事件目录（例如 [Shop MCP](https://shop.dev) 的订单状态变更、Vercel 的 `deployment.succeeded` 或安全系统的 `security.alert.opened`）。为了同时覆盖云端与本机不同网络环境，规范一次性定义了三种标准投递模式：

- **Webhook（`events/subscribe`）**：面向云端 Durable Harness（如 [OpenAI / ChatGPT MCP Events](https://developers.openai.com/plugins/build/mcp-events) 等托管回调宿主）。人离线前由客户端在可续期 TTL 下注册回调地址与签名密钥，事件触发时服务端主动发起签名 HTTP POST 唤醒 Agent。
- **Push（`events/stream`）**：面向持续涌出的实时流，例如构建日志或灰度部署进度，通过长连接流实时推送。
- **Poll（`events/poll`）**：面向没有公网回调 URL 的本地 CLI 与桌面客户端，由 MCP Client 定时增量拉取，开发者不必再自己折腾内网穿透或胶水脚本。

事件到达后，客户端统一维护 `cursor` 游标并按 `eventId` 去重，随后交由 Harness 执行**轨迹续接（Continuation）**：既可以把事件注入原来的订阅对话线程，也可以为每起高危告警派生一条干净的隔离轨迹独立排查。

## MCP Apps（SEP-1865）：让软件以原生交互界面进入对话

当凌晨的自动排查跑完、或者白天的业务分析收敛出结果，纯文本与 JSON 往往成了最后的体验瓶颈：看一条 p95 延迟尖峰曲线、筛一张发版看板、挑一份设计稿，用字符画拼表格远不如一个可点击的交互视图来得直观。

**[MCP Apps（`io.modelcontextprotocol/ui`，SEP-1865）](https://modelcontextprotocol.io/extensions/apps/overview)** 由 Anthropic、OpenAI 与社区共同制定，并在 **2026 年 1 月率先进入 Stable**，成为落地最快的官方扩展之一。如今 [Slack 新版 MCP Client](https://slack.com/blog/news/slackbots-mcp-client)、Claude 交互式连接器与 [Google Antigravity](https://antigravity.google/docs/mcp-apps/) 均已原生支持这一模式。

它的核心设计非常克制：不重新发明一套跨平台私有 UI DSL，而是直接拥抱 Web 沙箱。工具执行结果在返回 `structuredContent` 供模型推理的同时，通过 `_meta.ui.resourceUri` 指向一个带特定 MIME 类型的交互视图（`text/html;profile=mcp-app`）。兼容宿主在严格隔离的 iframe 沙箱中将其直接渲染于对话流内嵌区域、侧边面板或自定义文件查看器中，用户不必再在 4 个浏览器标签页之间反复跳转。

把 **Events 凌晨唤醒**、**Tasks 异步排查** 与 **MCP Apps 交互交付** 拼在一起，就是 2026 年底最典型的常驻 Agent 工作闭环：

::step-player{scene="mcp-events-tasks" heading="MCP Events 凌晨告警唤醒、Tasks 异步排查与 MCP Apps 交互交付"}

**图 2** 按步演示凌晨 02:14 线上 P0 告警触发后的全自动流转：Security MCP 签名推送 Webhook，网关去重推进游标并唤醒离线 Harness，Logs MCP 以异步 Task 完成分析并最终通过 MCP App 交付交互延迟图表。

## 走向 2027：Harness 即 MCP Server，以及三大未竟之功

当 Code Mode、强类型输出、Skills、Tasks、Events 与 MCP Apps 全部汇入同一套协议后，MCP 已经悄然越过了“远程调工具”的边界。结合 [Philipp Schmid（2026）对 2027 MCP 生态的展望](https://www.philschmid.de/mcp-2027)，两条架构共识与三个待解缺口正变得越来越清晰。

### 用同一套 MCP 原语统一多智能体协作

过去一年，行业里冒出过不少互不兼容的多智能体私有通信协议。进入 2027 年，一个更简洁的架构方向正在胜出：**最好的 Agent Harness 不仅是最强的 MCP Client，它自身也应当暴露为一个 MCP Server**。

这样一来，多智能体编排完全不需要另造轮子，直接复用同一套标准原语即可闭环：

- 每个异步运行的子智能体，本质上就是一个 **MCP Task**；
- 供多个智能体认领任务、张贴中间发现的共享协作看板（Swarm Board），本质上是一组 **MCP Tools**；
- 子任务完成或协作板出现关键更新时，靠 **MCP Events** 精准唤醒协调者或同伴 Agent。

### 黄金架构原则：暴露工具给 Agent，而不是把 Agent 包成工具

伴随企业纷纷接入 MCP，一个极易踩中的反模式也在浮现：不少 SaaS 厂商图省事，不愿梳理清晰的数据模型，直接把自家产品包成一个黑盒 `ask_agent` 工具暴露出去。

这种“把 Agent 包成工具（Agents as Tools）”的做法在绝大多数业务集成中都会适得其反：内部黑盒 Agent 根本看不到用户侧宿主已经掌握的跨系统全局上下文，来回传话不仅信息严重失真，还彻底废掉了 Code Mode 的精准编排优势。更健康的分工铁律是：**常规 SaaS 服务端应当聚焦“为 Agent 提供工具（Tools for Agents）”**，交付干净、强类型、可组合的原子工具与结构化数据；仅在跨越子智能体、跨部门或跨公司的长程自治协作边界上，才把 Agent 本身暴露为 MCP Server。

### 2027 仍需攻克的三大工程缺口

协议演进很快，但距离真正无痛的大规模生产普及，还有三道实打实的关口尚未完全合拢：

- **可观测性与意图缺失**：远程 MCP Server 目前只能看见零散的 `tools/call` 参数，完全看不见用户对话上下文，因而不知道“为什么会被调用、结果到底帮没帮上忙”。类似 `telemetry.intent` 意图元数据与反馈收集工具（如 [Cloudflare 的 `submit_feedback`](https://developers.cloudflare.com/changelog/post/2026-11-23-agent-feedback/)）正在尝试补位，但尚未形成全生态标准。
- **去中心化服务发现**：每写一个 MCP Server 就要手动向 5 个不同目录与注册中心重复提交，显然无法长期扩展。社区正探索类似 [`/.well-known` 发现提案](https://rhys.dev/blog/mcp-discovery-proposal)的标准端点，并配套自动化的能力校验与安全扫描。
- **成倍放大的提示词注入攻击面**：不可信的外部 Webhook 载荷、Code Mode 动态执行沙箱以及内嵌交互的 MCP Apps iframe，每一项都在拓宽间接 Prompt Injection 的入口。如何把数据平面与指令平面做硬隔离、并对高危动作保持确定性人工确认（如篇 1 的 MRTR 机制），将是 2027 年安全工程的重头戏。

## 串起三篇：2026–2027 MCP 五层全景技术栈

走到这里，本合集三篇文章终于严丝合缝地拼成了一张完整的 **MCP 五层架构全景图**。从最底层保证请求 1 RTT 稳定过网的无状态传输底座，到中间的鉴权发现与强类型数据契约，再到顶层的四大官方扩展与多智能体运行时，每一层都在为上一层扫清障碍。点击右上角聚焦按钮，可以按合集篇章逐层回看整套体系的咬合关系：

::arch-compare{diagram="mcp-full-stack-2026" heading="2026–2027 MCP 五层全景技术栈：从传输底座到 Agent 运行时"}

**图 3** 将本合集三篇文章映射为 L1 至 L5 五层全景架构。切换右上角镜头可分别高亮「网络底座（篇 1）」「契约与代码（篇 2）」与「扩展与运行时（篇 3）」的职责边界。

最后用一张速查表收束四项官方核心扩展的定位与现状，方便后续选型与追踪规范动态：

| 官方扩展标识 | 核心提案 | 解决的核心痛点 | 代表机制与载体 |
| --- | --- | --- | --- |
| `io.modelcontextprotocol/skills` | SEP-2640 | 本地 `SKILL.md` 难同步、难按组织定制 | `skill://` URI、按需加载、SHA-256 自动热更 |
| `io.modelcontextprotocol/events` | SEP-3415 / 2133 | 纯 Pull 模型无法被动唤醒离线 Agent | Webhook / Push / Poll 三模式、`cursor` + `eventId` 去重 |
| `io.modelcontextprotocol/tasks` | SEP-1686 | 长任务锁死 HTTP 连接、易超时中断 | 持久 `taskId` 句柄、5 态异步状态机 |
| `io.modelcontextprotocol/ui` | SEP-1865 | 纯 JSON 难承载图表、看板与复杂交互 | `_meta.ui.resourceUri`、`text/html;profile=mcp-app` 沙箱视图 |

回头看 MCP 诞生至今的这两年，它走过了一条极少有新协议能如此迅速跑通的进化曲线：先用两年时间把底层网络从单机管道磨成云原生无状态微服务，再用强类型契约与 Code Mode 翻盘上下文成本，最终靠官方扩展体系长出知识分发、事件唤醒与交互界面的完整血肉。理解了这五层各自负责什么、为何演进至此，以后无论看到哪家新出的 MCP 扩展、哪种 Agent Harness 架构，都能立刻在脑海里给它找到精准的坐标。

## 参考资料

\[1] Model Context Protocol. (2026). Specification Introduction & Changelog (2026-07-28). https://modelcontextprotocol.io/docs/2026-07-28/getting-started/intro ; https://modelcontextprotocol.io/specification/2026-07-28/changelog

\[2] Anthropic. (2025). Donating the Model Context Protocol and establishing of the Agentic AI Foundation. https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation

\[3] Model Context Protocol. (2026). SEP-2640: Skills Extension. https://modelcontextprotocol.io/seps/2640-skills-extension

\[4] Anthropic / Claude. (2026). Skills over MCP, Tasks, and More. https://claude.com/resources/articles/skills-over-mcp-tasks-and-more

\[5] Model Context Protocol. (2026). Tasks Extension Overview & SEP-1686. https://modelcontextprotocol.io/extensions/tasks/overview ; https://modelcontextprotocol.io/seps/1686-tasks

\[6] Model Context Protocol. (2026). Events Extension Overview. https://modelcontextprotocol.io/extensions/events/overview

\[7] OpenAI Developers. (2026). Build with MCP Events. https://developers.openai.com/plugins/build/mcp-events

\[8] Model Context Protocol. (2026). MCP Apps Extension Overview (SEP-1865). https://modelcontextprotocol.io/extensions/apps/overview

\[9] Slack. (2026). Slackbot's New MCP Client. https://slack.com/blog/news/slackbots-mcp-client

\[10] Google Antigravity. (2026). MCP Apps Documentation. https://antigravity.google/docs/mcp-apps/

\[11] Schmid, P. (2026). Why I'm Bullish on MCP for 2027. https://www.philschmid.de/mcp-2027

\[12] Cloudflare Developers. (2026). Agent Feedback Tool (`submit_feedback`) Changelog. https://developers.cloudflare.com/changelog/post/2026-11-23-agent-feedback/

\[13] Rhys. (2026). MCP Discovery Proposal (`/.well-known`). https://rhys.dev/blog/mcp-discovery-proposal
