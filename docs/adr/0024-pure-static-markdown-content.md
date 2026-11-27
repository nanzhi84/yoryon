# ADR-0024：彻底纯静态化与按篇 Markdown 内容源

日期：2026-11-26。分支：`codex/static`。

## 背景

ADR-0018 建立 `codex/static` 时，出于从原 Neon/OSS 定期同步快照的考虑，保留了完整的动态站源码（`apps/api`、`apps/cli`、`packages/db`、`packages/core`、`packages/config` 动态模块、`deploy/`、旧部署与动态文档），并将全部内容汇总存放在单个 `content/site.json`。

随着站点稳定运行在 GitHub Pages 且后续文章与交互组件均直接在仓库维护，上述遗留带来三个问题：

1. **仓库与 CI 负担重**：每次 GitHub Pages 发布都安装/编译 `argon2`、`sharp`、`drizzle-orm`、`pg`、`ali-oss`、`react-email` 等后端依赖，并全量 typecheck 与打包 `apps/api`、`apps/cli` 后直接丢弃；历史动态验收文件 `artifacts/`（2,763 个文件 / 95 MB）仍残留在 Git 索引中。
2. **单文件 JSON 难以演进**：随着文章数增长，在单个 `content/site.json` 中手改转义 Markdown 易错、diff 难读，且重复维护了文章合集上下篇与媒体尺寸元数据。
3. **遗留死代码与过时产物**：`apps/web` 内仍残留动态埋点（`/api/analytics/events`）、旧会话常量、通知事件、未用 UI 组件及已被 ADR-0022 取代的 68 个 `apps/web/public/data/references/*.json`。

## 决策

1. **剥离全部非静态代码与历史部署配置**
   - 从 `codex/static` 移除 `apps/api/`、`apps/cli/`（含 `static-export`）、`packages/`、`deploy/`、动态站配置（`.env.example`、`.dockerignore`、`.vercelignore`、`vercel.json`、`apps/web/vercel.json`）、动态历史文档及 `apps/web` 内无引用死代码。原动态站完整代码与文档继续保留在 `main` 分支及 Git 历史中。
   - 从 Git 索引移除历史 `artifacts/`（保留 `.gitignore` 规则，本地验收工件仍存放在 `artifacts/` 且不进仓库）。
   - 工作区收敛为单一包 `apps/web`，移除 `argon2`、`sharp` 等原生依赖构建，根 `typecheck` 覆盖 `apps/web` 与 `scripts/`。

2. **将内容源拆分为逐篇 Markdown + 合集 YAML**
   - `content/articles/<slug>.md` 与 `content/posts/<slug>.md`：每篇独立文件，YAML frontmatter 仅保留精简元信息，正文为标准 Markdown（短帖保留源码空行）。
   - `content/collections/<slug>.yaml`：单点声明合集元信息与章节 slug 顺序；构建期自动校验、过滤含付费预览成员的合集、计算更新时间与每篇上下篇链接。
   - `content/tags.yaml`：维护标签 slug 到显示名的可选映射。
   - 取消 `content/site.json`、`content/media.json` 与 `/api/media/<uuid>` 间接寻址：正文直接使用 `/media/<文件名>`，构建加载器（`apps/web/lib/content/catalog.ts`）直接扫描 `apps/web/public/media/`、校验引用存在性并通过纯 JS 的 `image-size` 自动读取图片宽高。

3. **保持对外契约与兼容性不变**
   - 保留现有全部 78 篇内容、6 个公开合集、URL 路径（`/p/<slug>/`、`/c/<slug>/`、`/tags/<slug>/`、`/embed/...`）、40 个媒体文件路径（`/media/<uuid>.<ext>`）、既有内容与合集 UUID（保障读者浏览器已有 `localStorage` 续读记录继续生效）以及原付费文章的公开预览边界。
   - 搜索文本投影与标题自动规范化收敛到 `apps/web/lib/content/markdown-parser.ts`，在构建期统一计算，消除手工维护 `searchText` 产生偏移的风险。

## 权衡与边界

- 移除 `static-export` 后，本分支不再自动从旧 Neon/OSS 拉取快照；若未来需要找回历史动态站工具，可随时从 `main` 分支检出。
- 静态托管仍受 GitHub Pages 1 GB 产物限制与构建时间约束；后续图片建议优先压缩为 WebP/AVIF，大体积音视频按需外置对象存储。
