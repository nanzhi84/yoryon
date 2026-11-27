# Yoryon Blog — 纯静态站

`codex/static` 是纯静态图文博客仓库，不依赖数据库、API 服务器或对象存储。文章、短帖、合集、标签、搜索索引、交互图解与媒体均直接由仓库内的 Markdown / YAML 与静态资源构建并部署至 GitHub Pages。

保留首页文章、帖子原地展开、公开合集目录与正倒序/上下篇/浏览器续读、标签、本地全文搜索、图片大图预览及交互图解嵌入页。原付费文章继续只保留已有公开预览；含付费文章的合集整体隐藏。

## 本地开发与预览

需要 Node.js 22+ 与项目指定的 pnpm 版本：

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm preview --port 3100
```

访问 `http://127.0.0.1:3100/`。静态导出产物位于 `apps/web/out/`。开发调试可运行 `pnpm dev`。

## 写作与内容维护

所有内容直接以纯文本文件保存在 `content/`：

- `content/articles/<slug>.md`：长文（YAML frontmatter + Markdown 正文）。
- `content/posts/<slug>.md`：短帖（保留正文源码空行）。
- `content/collections/<slug>.yaml`：合集定义与章节顺序（只列 slug，构建期自动生成上下篇与合集关联）。
- `content/tags.yaml`：标签 slug 到中文显示名的映射（未登记的标签默认直接显示 slug）。
- `apps/web/public/media/`：站内图片与音视频文件，正文直接用 `/media/<文件名>` 引用，构建期自动读取图片尺寸并校验文件存在性。

新增一篇文章只需创建 `content/articles/<slug>.md`：

```markdown
---
title: 文章标题
publishedAt: 2026-11-27
tags: [engineering]
---

正文内容，插图直接写 `![图注](/media/example.webp)`。
```

更多目录约定、渲染规则与发布说明见 [静态站说明](docs/static-site.md) 与 [Markdown 写作与渲染规则](docs/markdown-rendering.md)。

## 目录结构

- `apps/web/`：Next.js 静态导出站点、页面、交互组件与构建期内容加载器（`apps/web/lib/content/`）。
- `content/`：逐篇 Markdown 文章/短帖、合集 YAML 与标签配置。
- `apps/web/public/media/`：随静态产物交付的媒体文件。
- `scripts/`：静态数据预构建脚本（`prepare-static-data.ts`）与本机纯静态预览服务（`preview-static.mjs`）。
- `docs/`：静态站说明、Markdown 渲染规范与静态架构 ADR（原动态站历史源码与文档保留在 `main` 分支及 Git 历史中）。

## 发布

推送 `codex/static` 后，GitHub Actions（`.github/workflows/pages.yml`）执行冻结依赖安装、`pnpm typecheck`、`pnpm build`，并将 `apps/web/out/` 部署至 GitHub Pages（`https://yoryon.com/`）。架构演进见 [ADR-0024](docs/adr/0024-pure-static-markdown-content.md)。
