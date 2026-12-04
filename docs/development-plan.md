# 开发计划

以 [网站建设方案](website-spec.md) 为范围，以 [架构设计](architecture.md) 为实施方案。当前处于规划阶段。下列阶段各自产出可检查的交付物，在通过前置验收后可以分批实施与回退。阶段编号对应 [验收清单](acceptance-checklist.md)。

开发前阅读 AGENTS.md 与规范，检查当前仓库和上一阶段结果。每阶段提交前运行涉及的检查、类型检查和生产构建，再审查变更。临时测试内容置于隔离的本地构建环境或测试目录，发布时从干净检出构建。阶段报告记录完成事项、文件、依赖变化、命令与结果、已知限制和下一阶段建议。

## P0 依赖基线与最小兼容验证

**目标**　建立可重复安装和构建的 Astro 基线，尽早发现与技术阅读管线有关的版本问题。

- **任务**　核对 Astro 7、Node 24、TypeScript、@astrojs/check、Tailwind 4、MDX、Unified、Expressive Code 与行号插件的版本要求。建立 npm 锁文件、Node 版本约定、strict TypeScript 配置和 check/build 脚本。用临时 .md 和 .mdx 同时验证公式和代码高亮，再将最终阅读配置留到 P3。处理旧的 Node 占位入口和无效测试脚本前先确认无使用方。
- **涉及文件**　`package.json`、`package-lock.json`、`.nvmrc`、`tsconfig.json`、`astro.config.mjs`、`.gitignore`、最小 Astro 启动页及临时样本。
- **前置依赖**　规划获准实施。本地及 CI 构建所需的 Node/npm 与包注册表可用。
- **验收**　干净安装、`npm run check`、`npm run build` 成功。构建样本中两种格式均有 KaTeX 结果和唯一一套 Expressive Code 渲染，记录实际依赖树与版本。见 P0 清单。
- **风险**　复制旧集成配置导致 Markdown 插件不起效，或者 peer/engines 不重合。用最小组合定位，调整至有官方支持的发布版本后复验。

## P1 页面骨架、首页与主题

**目标**　交付五栏可浏览的基础 UI，验证全站样式和路径约定。

- **任务**　创建 BaseLayout、页头、导航、页脚、基础错误页与五栏入口。建立中文 UI 词典、全局 token、主题切换和 Bento 七区块。实现桌面、平板、窄屏布局，组织真实资料或明确占位。建立 GitHub Actions 构建与 Pages 部署工作流，先完成构建侧验证，发布条件留待 P5。
- **涉及文件**　`src/layouts/BaseLayout.astro`、`src/components/{layout,home,ui}/`、`src/i18n/messages.ts`、`src/data/profile.ts`、`src/pages/` 的栏目入口与 404、`src/styles/global.css`、`src/lib/urls.ts`、`.github/workflows/deploy.yml`。
- **前置依赖**　P0；站主资料可后补。本阶段可用本地测试子路径，待生产路径确认后替换。
- **验收**　五条一级路由可直接访问，并使用同一导航。Bento 顺序和断点与方案一致。首访跟随系统，手动切换后跨页面和刷新保持。根路径与测试子路径均可加载首屏 CSS、JS、图标与图片。见 P1 清单。
- **风险**　首屏主题闪烁、移动导航焦点顺序、子路径资源失效。尽早在生产产物而非仅开发服务器上验证。

## P2 内容系统与栏目页面

**目标**　通过可验证的 Markdown / MDX 内容更新栏目、详情与首页聚合。

- **任务**　定义三套集合和共享 Schema 规则。实现 Blog 分类标签、Research 三类清单及元数据、Project 状态和类型筛选。实现详情、空态、TOC、公开内容排序与首页聚合。编写作者可复用的 frontmatter 说明或样例，记录图片与链接写法。
- **涉及文件**　`src/content.config.ts`、`src/content/{blog,research,projects}/`、`src/lib/content.ts`、`src/pages/{blog,research,project}/`、`src/layouts/{Article,Research,Project}Layout.astro`、`src/components/{content,research,project,home}/`。
- **前置依赖**　P1。以明确标记的隔离样本验证结构，正式内容依赖站主确认。
- **验收**　新增合法 Markdown 可生成对应页面，无需改页面代码。MDX 能生成同等详情。错误元数据被拒绝，草稿不会混入公开列表、首页或详情。相同日期排序稳定。TOC 和筛选可操作。Blog 阅读时间与上下篇按本阶段要求提前交付，Research 可关联公开实验。见 [内容编写指南](content-authoring.md) 与 P2 清单。
- **风险**　重复 ID、日期解析、空集合、草稿泄漏、图片路径和重复标题锚点。使用正反样本与空集合构建检查。

## P3 技术阅读体验

**目标**　交付支持数学、代码、图片和文章导航的阅读页面。

- **任务**　启用 P0 验证过的 Unified 和 KaTeX 配置，引入本地公式 CSS 与字体。完成 Expressive Code 代码主题、复制、行号、行标记和标题。实现 Blog 阅读时间、上下篇和相关文章，调整图片、长公式、宽表格与代码排版。阅读时间按去除 frontmatter、代码围栏及公式后可提取正文估算，初值为中文 400 字/分钟、拉丁词 200 词/分钟，向上取整并至少显示 1 分钟。无法获取正文时省略该项。
- **涉及文件**　`astro.config.mjs`、`ec.config.mjs`、`package.json`、`package-lock.json`、`src/styles/prose.css`、`src/lib/content.ts`、`src/layouts/`、`src/components/content/`。
- **前置依赖**　P0 兼容性结果与 P2 详情页。
- **验收**　Markdown 与 MDX 通过公式、常见语言代码块、复制和双主题测试。手机端无页面级横向溢出。上下篇、推荐及阅读时间在单篇和多篇情形下符合规则。见 P3 清单。
- **风险**　KaTeX 字体路径、主题冲突、浏览器剪贴板条件以及中英混排估算偏差。通过实际页面复核并固定估算规则。

## P4 站点完善、发现与质量检查

**目标**　完成 About、全文搜索、订阅、SEO 及移动端质量验证。

- **任务**　补齐 About 已确认资料。实现 Search 公共入口和 Pagefind 搜索页，构建后生成中文索引，定制中文 UI 文案。添加 Blog RSS、Sitemap、canonical、Open Graph 与订阅发现。检查手机、平板和桌面上的导航、主题表单、键盘操作及性能。
- **涉及文件**　`src/pages/{about,search}.astro`、`src/pages/rss.xml.ts`、`src/data/profile.ts`、`src/components/ui/Search.astro`、`src/i18n/messages.ts`、`src/layouts/BaseLayout.astro`、`src/lib/urls.ts`、`astro.config.mjs`、`package.json`、`package-lock.json`、`.github/workflows/deploy.yml`。
- **前置依赖**　P2 的公开内容规则及 P3 构建结果。正式绝对 URL 和头像、封面、社交资料需要站主确认。
- **验收**　生产构建包含 Pagefind 索引、RSS、Sitemap 和元数据。中文及混合查询可打开正确的根路径和子路径详情。键盘可完成导航、筛选、主题和搜索，中文界面与空态完整。见 P4 清单。
- **风险**　中文分词命中不符合预期、搜索结果路径重复 base、RSS 和 Sitemap 包含临时域名、交互脚本增大首屏成本。用目标查询与生成文件定位，搜索资源仅在搜索页需要时加载。

## P5 发布准备与授权后的线上验收

**目标**　形成可复现的 GitHub Pages 发布流程，完成真实环境验证。

- **任务**　核对实际仓库、域名、base 与发布分支。使用 GitHub Pages Actions 来源，构建成功后上传包括索引在内的 dist，部署 job 使用 github-pages 环境。构建与发布权限分离。获得推送和首次生产发布授权后启用自动发布链路，核对线上 URL、失败回退和发布记录。
- **涉及文件**　`.github/workflows/deploy.yml`、`astro.config.mjs`、`package.json`、`package-lock.json`，以及 GitHub 的 Pages 和部署环境设置。
- **前置依赖**　P0–P4，站主确认生产 origin/base、发布分支与资料。远程推送与生产部署有明确授权。
- **验收**　记录 Actions 构建与部署成功证据。对线上入口、详情直达与刷新、静态资源、搜索、RSS、Sitemap 和未知路由完成冒烟验证。未获授权时记录本地或 CI 构建证据，线上项保留待验。见 P5 清单。
- **风险**　仓库名与 base 不一致、GitHub 环境权限不足、索引未进入上传产物、错误 URL 被外部索引。上线前验证完整产物，回退时重新发布上一已知可用版本。

## 范围约束

初期范围维持静态网站。登录、数据库、动态评论、在线编辑或发布后台、多用户协作、英文文章和复杂动态交互均留在规范的非目标范围。自定义域名属于后续可选配置。
