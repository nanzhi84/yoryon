# Markdown 写作与渲染规则

本文记录当前纯静态站点的 Markdown 写作与渲染实现，适用于长文（`content/articles/*.md`）与短帖（`content/posts/*.md`），统一由 `MarkdownSurface` 与构建期管线处理。

## 文件与普通语法

每篇内容为独立 Markdown 文件，以 YAML frontmatter 开头：

```yaml
---
title: 一篇文章
description: 标题下方的说明，也用于内容列表。
publishedAt: 2026-11-27
tags: [engineering]
---
```

`article` 必须有标题；`post` 标题可空。`description` 是元信息，不是正文要点块。合集在 `content/collections/<slug>.yaml` 中声明并通过 `items` 列出章节 slug。

正文支持标题、段落、粗体、斜体、引用、有序与无序列表、嵌套列表、链接、图片、行内代码、围栏代码块、GFM 管道表格与裸网址自动转链接。段落之间用空行；中文标点旁的粗体采用 `remark-cjk-friendly` 解析规则。从 Notion 同步时，独立空段落（`<p />`）代表作者额外留出的一行，须逐个转换为独立的 `&#160;` 空白段落；不能删除或只增加源码空行（文章解析会合并），也不能直接写 `<br>`（原始 HTML 会显示为字面文本）。

GFM 仅启用管道表格与裸网址自动转链接：任务复选框、删除线和通用脚注不属于已实现约定。数学公式通过 `remark-math` 与 `rehype-katex` 在构建期静态渲染为 KaTeX HTML（支持行内 `$...$` 与块级 `$$...$$`，数学字体随静态产物本地打包，无外链 CDN）。不渲染作者提供的原始 HTML，也没有启用 Mermaid 扩展；不能靠贴 `<figcaption>` 获得图注组件。

## 可选的本文要点

文章的简介（`description`）会自动显示为「本文要点」卡片，支持一句话；日期下方不再重复展示简介。简介为空或只有空白时不渲染。若正文已有明确的要点块，优先显示正文的要点，不重复简介。

正文也可以在顶层写标题“本文要点”，紧接一个非空段落、有序列表或无序列表：

```markdown
### 本文要点

1. **第一个要点标题**这里写说明。
2. **第二个要点标题**这里写说明，可加 [相关资料](https://example.com)。
```

渲染器将标题与内容包成有名称的 `section`：浅灰底；有序列表使用圆形序号，每条首个粗体标题独立一行。识别条件：正文顶层 `h2` 到 `h6`，标题去除首尾空白后恰好是“本文要点”，紧随其后接一个非空段落或列表。嵌套在引用或列表里的标题不触发；空列表或仅有标题时保持普通 Markdown 显示。

## 统一 Caption

图注、代码说明与列表说明使用同一个 `Caption` 组件：无衬线字体、13px、行高 1.55、字重 400、弱化文字颜色；粗体标签为字重 600，保持在同一行。

### 推荐写法：明确的粗体标签

使用独立的顶层段落，首个元素是以下标签之一：`**图 N**`、`**代码 N**`、`**列表 N**`、`**卡片组**`。N 为数字，标签与数字之间可有空白；粗体内只放标签，说明写在粗体外：

````markdown
```ts
const title = "示例";
```

**代码 1** 这段代码展示标题的定义。

![一张图片](/media/photo.webp)

**图 1** 图片来源与内容说明。
````

### 图片后的整段斜体

同时支持以下已有图文写法：

```markdown
![一张图片](/media/photo.webp)

*图 1：这张图片的说明。*
```

必须紧邻前一个含图片的顶层块；整段只有一个斜体元素，且文字以“图 + 数字 + 中文或英文冒号”开头。渲染后使用普通图注字体，不保留斜体。

## 图片、音视频、作品引用与交互图解

```markdown
![替代文字](/media/photo.webp)

::audio{src="/media/audio.mp3"}

::video{src="/media/video.mp4"}

::work{id="目标作品的UUID"}

::step-player{scene="mcp-stdio" heading="可选自定义标题"}

::arch-compare{diagram="mcp-remote-evolution" heading="可选自定义标题"}
```

本地媒体文件直接放入 `apps/web/public/media/`，正文以 `/media/<文件名>` 引用（不再支持旧的 `/api/media/<uuid>`）。构建期会校验本地媒体文件是否存在，并自动读取图片尺寸防止布局抖动。图片支持点击大图预览、Esc 关闭。

交互图解指令 `::step-player`（步进 Canvas 动画与协议报文面板）和 `::arch-compare`（多维度镜头静态架构对比 SVG）独占一行并以空行分隔，在桌面端自动横向扩展至最高 1080px（`.editorial-breakout`），窄屏回落为全宽；其后紧跟的 `**图 N**` 保持在 660px 阅读列内。两类交互指令通过 `next/dynamic` 按需加载，不计入正文搜索文本节点，保持 UTF-16 偏移一致；新增场景或架构图分别在 `apps/web/components/interactive/step-scenes/` 与 `apps/web/components/interactive/arch-diagrams/` 注册即可复用。所有已注册场景与对照图同时自动导出纯净嵌入页 `/embed/step-player/<scene>/` 与 `/embed/arch-compare/<diagram>/`（支持 `?theme=dark` 与 `?heading=` 参数，供 Notion 等外部平台 iframe 嵌入）。

代码块指定语言时，构建期由 Shiki 按已支持语言生成浅/深色双主题高亮；详情页围栏代码块统一由 `CodeBlockPre` 包裹 1px 暖灰细边框、极简顶栏（语言标签与一键复制按钮均经 CSS `attr()` 渲染，不向 `[data-search-body]` 注入多余文本节点）与横向溢出滚动阴影。未知语言与未标注代码块保持普通代码样式，独立横向滚动。

## 当前排印参数

| 内容 | 字体类别 | 字号 / 行高 | 字重 |
| --- | --- | --- | --- |
| 详情标题 | 衬线 | `clamp(1.5625rem, 0.75rem + 3.2vw, 1.9375rem)` / 1.38 | 600 |
| 详情正文 | 衬线 | 桌面 `1.0625rem`（17px）/ 1.85；≤640px 为 `1rem`（16px）/ 1.85 | 400 |
| 正文粗体 | 继承正文 | 继承 | 700（深墨色 + `0.015em` 细微描边，行内代码置零） |
| 二级标题 | 衬线 | `1.375rem`（22px）/ 1.45；≤640px 为 `1.3125rem`（21px） | 700 |
| 三级标题 | 衬线 | `1.125rem`（18px）/ 1.45 | 700 |
| 引用块 | 衬线 | `1rem`（16px）/ 1.8（左侧 2px 细线，无自动引号，暖灰文字） | 400 |
| 日期、说明 | 无衬线 | 13px / 1.6 | 400 |
| Caption | 无衬线 | `0.8125rem`（13px）/ 1.55 | 400；标签 600 |
| 参考资料 | 无衬线 | `0.84375rem`（13.5px）/ 1.65（`[N]` 悬挂缩进） | 400 |
| 详情代码块 | 等宽 | `0.8125rem`（13px）/ 1.6；≤640px 为 `0.75rem`（12px） | 400 |
| 信息流正文 | 衬线 | `0.9375rem`（15px）/ 1.6 | 400 |

字体使用系统回退栈，不下载 Web Font。页面背景：浅色 `#ffffff`，深色 `#151514`；要点卡片浅色 `#f3f3f2`、深色 `#1f1e1c`。阅读列最大 660px，标题居中；全站页面、顶部品牌栏和主导航共享最大 660px 内容列（外壳 708px 含左右各 24px 留白）。阅读区行内代码采用半透明中性底色（浅色 `rgb(0 0 0 / 0.055)`、深色 `rgb(255 255 255 / 0.09)`），在白底正文与灰底要点卡片内均清晰可见；标题与粗体内的行内代码采用字重 600，链接内嵌代码继承链接色。

正文二、三级标题移动端使用自然换行（`text-wrap: wrap`），桌面端（≥768px）启用 `text-wrap: pretty` 防行尾孤字；正文通过 `text-autospace: normal` 改善中英文混排间距；文章详情正文采用左对齐（`text-align: start`），段落、列表与引用块启用 `text-wrap: pretty`、`line-break: strict` 与 `hanging-punctuation: allow-end`（渐进增强）。

### 自动章节编号、锚点与目录

文章标题由页面提供 H1。写正文时主章节用 `##`，小节用 `###`，标题文字不再写手写章节号。页面自动渲染 `01`、`02`、`2.1`、`2.2` 等砖红色悬挂对齐编号（浅色 `#b5442e`、深色 `#d29a8b`），并为每个编号标题生成稳定锚点 `id`（`sec-01`、`sec-2-1`）；编号是显示装饰，不进入搜索文本索引。包含 ≥3 个二级章节的长文自动渲染目录导航（`ArticleToc`）：宽屏（≥1280px）在右侧留白处展示极简目录（滚动高亮当前节、遇宽幅交互图自动避让），窄屏自动折叠为顶部目录条。

所有文章按标题结构编号，短帖不编号。“本文要点”及“参考文章”“参考文献”“参考资料”“参考链接”“References”不编号；参考资料区由 `rehypeReferences` 自动包裹为 `.editorial-references` 附录块。构建加载器（`apps/web/lib/content/markdown-parser.ts`）对文章自动运行 `normalizeArticleHeadings`：清理 H2 的“一、”式前缀及 H3 的“2.1 ”式前缀；若文章所有正文标题都为 H3，自动提升为 H2。标题中的版本号可写成行内代码（例如 ``### `2.1` 版本的变化``）避免被当作手写编号。

## 渲染边界与维护位置

数据流：仓库 Markdown / YAML → `apps/web/lib/content/catalog.ts`（校验、标题规范化、搜索投影）→ `MarkdownSurface` → 搜索文本节点装饰 → 要点卡片、图注、章节编号与锚点、参考资料附录 → 静态 HTML / RSC。

核心入口：

- `apps/web/lib/content/`：Markdown 解析、标题规范化、搜索投影、Schema 与目录加载。
- `apps/web/components/markdown-surface.tsx`：Markdown、媒体与交互指令渲染。
- `apps/web/components/code-block.tsx`、`apps/web/components/article-toc.tsx`：围栏代码块顶栏复制与长文目录导航。
- `apps/web/components/interactive/`：可复用步进动画（`StepPlayer`）、架构对比图（`ArchCompare`）及注册表。
- `apps/web/lib/heading-toc.ts`、`rehype-editorial-summary.ts`、`rehype-caption.ts`、`rehype-heading-numbers.ts`、`rehype-references.ts`、`rehype-hard-breaks.ts`、`rehype-post-spacing.ts`：排版与语义插件。
- `apps/web/components/markdown.tsx`：构建期 Shiki 代码高亮。
- `apps/web/app/globals.css`：字体、排印、背景与主题参数。

### 段内硬换行与短帖原文空行

- 两个行末空格或反斜杠触发段内换行，渲染管线在搜索节点装饰后隐藏 `<br>` 后的格式化换行符，保持搜索节点 ID 与 UTF-16 偏移不变。
- 短帖详情与信息流使用 `preserveBlankLines`：解析 frontmatter 时仅移除约定的一行分隔空行，完整保留正文内开头、连续与末尾空行；`rehypePostSpacing` 仅调节行高几何样式，不改写文本节点。
- 合集简介支持段落、粗体、斜体与换行，不执行原始 HTML。
