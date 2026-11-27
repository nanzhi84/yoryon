# 纯静态站说明

`codex/static` 是完全脱离数据库、常驻 API 与私有 OSS 的纯静态博客。所有文章、短帖、合集、标签、交互图解与媒体都直接维护在仓库内，构建输出到 `apps/web/out/` 并托管于 GitHub Pages。

原付费文章仅保留已有公开预览；含付费预览成员的合集整体隐藏（不生成目录页、上下篇关联或站点地图记录）。登录、注册、账号、订阅、兑换、会员问答、通知、评论、点赞与服务端埋点模块均已彻底移除；原动态站完整源码与历史文档保留在 `main` 分支和 Git 历史中。

## 内容组织与写作约定

内容目录结构如下：

- `content/articles/<slug>.md`：长文，文件名即 URL slug（`/p/<slug>/`），须满足 `^[a-z0-9][a-z0-9-]*$`。
- `content/posts/<slug>.md`：短帖，保留正文源码空行。
- `content/collections/<slug>.yaml`：合集元数据与按顺序排列的章节 `items`（内容 slug 列表）。
- `content/tags.yaml`：标签 slug 与显示名称映射（例如 `vibe-coder-crash-course: Vibe Coder速成科普`）。
- `apps/web/public/media/`：站内静态媒体文件，正文中直接写 `/media/<文件名>`。

### Frontmatter 字段

```yaml
---
title: 文章标题          # article 必填；post 可省略
description: 可选简介    # 可选，展示为顶部要点卡片与摘要
publishedAt: 2026-11-27  # 支持 YYYY-MM-DD 或 ISO 8601 时间戳
updatedAt: 2026-11-27    # 可选，默认取 publishedAt
tags: [engineering]      # 可选，填写标签 slug 数组
showInHome: true         # 可选，默认 true（设为 false 则不在首页信息流展示）
isPinned: false          # 可选，默认 false
visibility: public       # 可选，默认 public（原付费预览为 paid）
cover: /media/foo.webp   # 可选封面路径
id: <uuid>               # 可选，历史文章保留原 UUID 以兼容续读记录；新文章自动按 slug 确定性生成
---
```

构建加载器位于 `apps/web/lib/content/catalog.ts`，构建时会自动完成以下校验与生成：

1. 校验 slug 唯一性、frontmatter 合法性与文章非空标题；
2. 校验正文及封面引用的 `/media/<文件名>` 在 `apps/web/public/media/` 中真实存在，并自动读取图片宽高注入渲染层（防止 CLS）；拒绝已废弃的 `/api/media/` 路径；
3. 对长文自动应用 `normalizeArticleHeadings`（清理手写章节编号、将纯 H3 章节提升为 H2），并按与 `MarkdownSurface` 一致的 HAST 规则计算全文搜索文本投影；
4. 校验合集引用的章节 slug 存在且无重复，过滤掉非公开或含付费成员的合集，自动推导合集更新时间与每篇文章的上下篇链接。

## 构建和预览

```sh
pnpm typecheck
pnpm build
pnpm preview --port 3100
```

打开 `http://127.0.0.1:3100/`。`pnpm build` 与 `pnpm dev` 会先执行 `scripts/prepare-static-data.ts`，按全站内容与媒体的内容哈希生成 `apps/web/public/data/static/<版本哈希>/`（含分块列表 JSON、分片搜索索引、合集单章续读 JSON 与作品引用 JSON），该目录不提交 Git，构建时一并进入 `apps/web/out/`。

不要同时并发运行两个构建进程；若异常退出留下 `.local/static-data.lock`，确认无残留构建进程后再删除。

## 首次加载、分块与无限滚动

- 页头复用 `components/header-avatar.png`（48×48 PNG，6044 字节）内联为 data URI，消除头像请求；原图 `apps/web/public/images/author-avatar.jpg` 保留供既有公开链接访问。
- 帖子 Markdown 与合集介绍在构建时编译为受限展示节点，客户端只接收轻量节点树。
- 首页（最多展示最新 10 篇允许上首页的文章）、帖子、合集列表/目录、标签列表/内容按 12 条生成静态数据块，支持无限下滑、近底部预取及远离视口块 DOM 卸载，同时保留 `/page/<number>/`、`/c/<slug>/reverse/` 等静态深链。设计见 [ADR-0022](adr/0022-static-content-scale.md) 与 [ADR-0023](adr/0023-static-infinite-scroll.md)。
- Next 15.5.27 的网络失败回退存在静态 URL 问题，已通过 `patches/next@15.5.27.patch` 修复；原因与移除条件见 [ADR-0019](adr/0019-static-loading.md)。

## 本地全文搜索与合集续读

- 搜索在 Web Worker 中按约 64 KiB 目标分片与 64 个倒排索引桶执行连续字符串字面匹配（不区分大小写），换词取消旧查询，结果按块追加并在浏览器完成首处命中片段高亮。
- 合集续读保存在当前浏览器 `localStorage`（按合集 UUID 与章节 UUID 记录），跨页续读按需拉取单个章节 JSON，不下载整本目录；存储不可用时正常降级。

## 社交账号入口

页头「关注我」统一展示 X、GitHub、公众号、小红书与抖音，唯一配置位于 `apps/web/lib/social-links.ts`。桌面端使用原生 `popover`，移动端（小于 640px）使用原生 `dialog`，支持键盘导航与焦点归还。

## GitHub Pages 发布与回滚

工作流为 `.github/workflows/pages.yml`：推送 `codex/static` 后执行冻结依赖安装、`pnpm typecheck`、`pnpm build` 并部署 `apps/web/out/` 到 GitHub Pages（`https://yoryon.com/`，`www.yoryon.com` 跳转至主域名）。

内容更新只需修改 `content/` 或 `apps/web/public/media/` 后提交推送；回滚使用 `git revert <提交>` 推送即可自动重新构建部署。
