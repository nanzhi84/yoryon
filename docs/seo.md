# SEO 元信息边界

静态站点在构建期直接消费 `content/` 中的公开元信息生成页面 metadata、JSON-LD 结构化数据、sitemap 与 robots。

## 规范地址与收录

- `apps/web/lib/seo.ts` 统一组装绝对地址；`yoryon.com` 与 `www.yoryon.com` 的规范域名为 `https://yoryon.com`。本地预览可使用 `SITE_URL` 指定隔离 origin。
- 首页、帖子列表、合集列表/详情、标签列表/详情及文章分别声明各自的 canonical，忽略站内导航参数。
- 搜索页使用 `noindex, follow`；嵌入式交互图解路由 `/embed/` 通过 `robots.ts` 禁止爬虫抓取。

## 摘要与结构化数据

- `description` 通过 remark parser 转为单行纯文本，保留链接文字，移除 Markdown 格式与原始 HTML；缺失时回退到标题。
- `apps/web/lib/seo-structured.ts` 仅从公开元信息（标题、摘要、发布时间、可见性、公开合集目录）生成 JSON-LD，不序列化正文或未公开内容；输出转义 `<` 防止脚本注入。
- 作者使用站点单作者身份 Yoryon；含付费成员的合集已在目录层隐藏，不进入页面、关联或 sitemap。

## sitemap

- `apps/web/app/sitemap.ts` 在构建期直接枚举首页、分页、帖子、公开合集（仅正序）、标签与所有文章/帖子详情路径。
- 省略不稳定的 `lastmod`，仅在文章结构化数据中保留真实 `datePublished`。
