# Phase 5 最终验收报告

验收日期 2026-12-04。候选版本 `1.0.0-rc.1`，分支 `feat/swiss-style-redesign`，本轮起点 `2245bbb`。当前报告随本地候选提交交付。

**可以交人工验收，尚未达到正式发布条件。** 本地功能、三引擎浏览矩阵和静态构建通过。复制权限和浏览器回退同时被拒绝时缺少失败提示。依赖审计报出一条低等级 KaTeX 公告及其三个依赖传播项。线上仓库、发布地址、资料公开范围及发布授权均待确认。本轮未推送、未公开仓库、未部署。

## 需求核对范围

逐项核对了 [AGENTS.md](../AGENTS.md)、[原始项目需求](project-ask.md)、[架构](architecture.md)、[开发计划](development-plan.md)及[验收清单](acceptance-checklist.md)。原始需求文件的两份正文一致，也与 [网站规范](website-spec.md) 一致。以 Astro 配置、路由、内容 Schema、模板、构建产物和本轮实测作为证据。正式三类集合仍为空，个人资料和经确认的外部地址以明确占位交付，功能验证使用隔离样本。

## 实际测试

环境为 macOS、Node 24.23.0、npm 11.21.3、Astro 7.4.14 和 Playwright Core 1.65.2。测试仓库名和站点地址均为本地模拟。

| 测试 | 结果 | 实际范围 |
| --- | --- | --- |
| 独立目录 `npm ci --offline` 与依赖树 | PASS | 从锁文件安装成功，使用已缓存的包。npm 提示可选的 macOS `fsevents` 安装脚本未运行，构建和验收通过。 |
| `npm run check` | PASS | 最终检查 50 个文件，0 错误、0 警告、0 提示。隔离的冲突栏目类型探针被拒绝。 |
| `npm run test:content` | PASS | 18 项通过，包含 Markdown／MDX、集合、排序、导航与错误元数据、链接、锚点及栏目类型。 |
| `npm run test:pages` | PASS | 5 项通过。Chrome 检查根路径、子路径和 `/audit/`，包括中文搜索、分页、元数据、键盘操作和 axe-core。 |
| `npm run test:reading` | PASS | 3 项通过。Chrome 验证公式、代码、剪贴板源码、主题与资源路径。 |
| `npm run test:release` | PASS | 9 项通过，包含 6 个引擎和部署路径组合。每个组合走完 8 组视口与主题、17 个页面的直接访问及 11 个详情的刷新。 |
| 默认、账号站点与项目站点生产构建 | PASS | 两种配置 origin 的干净产物各生成 7 个 HTML、RSS、Sitemap、Pagefind 索引与许可声明。正式产物无测试条目、Markdown 源、source map 或 dotenv 文件。 |
| GitHub Actions 静态配置 | PASS | YAML 可解析，安装、类型检查、内容测试、构建、上传和部署顺序及发布门控已核对。 |
| GitHub Actions 实际运行、Pages 部署与线上冒烟 | NOT TESTED | 当前无 Git 远程且未获线上授权。 |

### 三引擎矩阵

| 引擎 | 版本 | 根路径 | `/rc-preview/` |
| --- | --- | --- | --- |
| Chromium | 159.0.8154.6 | PASS | PASS |
| Firefox | 159.0 | PASS | PASS |
| WebKit | 27.2 | PASS | PASS |

每种引擎实测 390、768、1024、1440 CSS px，各覆盖浅色和深色。五栏、搜索页及 11 个公开详情可直接访问，详情刷新正常。检查了横向溢出、页面脚本异常和资源失败，允许 404 用例预期的 HTTP 404 和导航取消的请求。三引擎完成搜索、目录、跳至正文和主题保存的交互。三引擎均显示代码复制成功反馈，Chromium 额外实际读取并比对了剪贴板内容。Firefox 和 WebKit 的系统剪贴板回读未验证。触控设备真机、正式 Safari 应用、读屏器和线上场景均为 NOT TESTED。

补充的 Chromium Pages 测试在 320、360、768、1280 px 检查横向边界，在 200% CSS 布局缩放下复验首页和阅读详情。两种路径、五种页面、两套主题共 20 个 axe-core WCAG A/AA 状态未检出违规。移动本地样本中，首页 4 个请求、约 41–42 kB，技术阅读详情 13 个请求、约 191–193 kB；两者均未请求 Pagefind。两种样本构建各遍历 27 个站内 URL，未发现无效站内资源或锚点。保留域名和测试 DOI 未发出站外请求。数据来自回环地址，线上性能指标为 NOT TESTED。

### 实测截图

截图来自 `/rc-preview/` 的隔离构建。页面中的示例标签和占位字段均用于验收。

| 引擎 | 1440 px 浅色首页 | 390 px 深色阅读 |
| --- | --- | --- |
| Chromium | [首页](acceptance-screenshots/chromium-home-1440-light.png) | [阅读](acceptance-screenshots/chromium-reading-390-dark.png) |
| Firefox | [首页](acceptance-screenshots/firefox-home-1440-light.png) | [阅读](acceptance-screenshots/firefox-reading-390-dark.png) |
| WebKit | [首页](acceptance-screenshots/webkit-home-1440-light.png) | [阅读](acceptance-screenshots/webkit-reading-390-dark.png) |

补充的 Chromium 移动端截图为 [中文搜索结果](acceptance-screenshots/chromium-search-390-dark.png)和[项目详情](acceptance-screenshots/chromium-project-390-light.png)。

## 对照验收清单

| 编号 | 结果 | 当前证据 |
| --- | --- | --- |
| P0.1 干净安装 | PASS | 干净目录从锁文件安装成功。 |
| P0.2 类型与构建 | PASS | 类型检查、负例和静态构建通过。 |
| P0.3 兼容性样本 | PASS | Markdown 和 MDX 均生成 KaTeX HTML/MathML 和单套 Expressive Code。 |
| P1.1 五栏与导航 | PASS | 两路径三引擎实测五栏、详情、栏目导航及自定义 404。 |
| P1.2 首页聚合 | PASS | 七个 Bento 区块可见；样本和空集构建分别验证近期、精选与占位。 |
| P1.3 响应式 | PASS | 完成四档三引擎矩阵、320 px 长文本回归及 200% CSS 布局缩放。 |
| P1.4 主题 | PASS | 系统和手动主题、跨页、刷新、另开标签、禁用 JS 或存储的回退已测。首次绘制的逐帧观测为 NOT TESTED。 |
| P1.5 国际化 | PASS | 页面为 zh-CN，UI 字典有 en 扩展类型，产物无空英文路线。 |
| P1.6 构建与路径 | PASS | 根路径与项目子路径的列表、详情、资源及链接通过；真实 Actions 见 P5.2。 |
| P2.1 新增内容 | PASS | 样本仅增加 Markdown／MDX 文件即可生成列表、详情和首页聚合。另将交付文档的三套 Markdown 模板复制进隔离目录，验证草稿状态不生成详情，改为公开后生成各自的详情。 |
| P2.2 Schema | PASS | 拒绝非法日期、必填缺失、错误枚举、地址、封面、关联与重复 ID。 |
| P2.3 公开边界 | PASS | 同日顺序稳定，草稿不进入详情、上下篇、推荐、RSS、Sitemap 和索引。 |
| P2.4 Blog | PASS | 分类、标签、清除、日期、图像和替代文字通过。 |
| P2.5 Research | PASS | 三组正确，论文、实验元数据及关联链接可访问。 |
| P2.6 Project | PASS | 三状态、两类型、筛选、无 JS 降级、详情与无封面占位通过。 |
| P2.7 目录 | PASS | 中文、同名、多层目录和无目录样本通过，验证键盘跳转。 |
| P3.1 KaTeX | PASS | 行内、独立、多行、矩阵和分段公式，以及本地字体和局部滚动通过。 |
| P3.2 语法高亮 | PASS | 六种代码类别的语法、行号、标记、标题和主题均已验证。 |
| P3.3 复制反馈 | FAIL | 常规复制通过。独立 Chromium 测试同时拒绝 Clipboard API 与回退后，未收到可感知失败提示。 |
| P3.4 阅读体验 | PASS | 阅读估算、上下篇、相关文章、图片和局部滚动通过。 |
| P4.1 About | PASS | 结构完整，当前仅含明确占位。真实资料及外链公开性为 NOT TESTED。 |
| P4.2 索引范围 | PASS | 每种路径 11 条公开样本详情，草稿、导航、目录和推荐排除。 |
| P4.3 中文搜索 | PASS | 正文、标题、中英混合、无匹配、请求失败提示和第 21 条结果可访问。 |
| P4.4 RSS、Sitemap、SEO | PASS | XML 可解析，canonical、Open Graph、图片地址和 base 正确。真实域名为 NOT TESTED。 |
| P4.5 基本无障碍 | PASS | 已执行键盘操作和 20 个 axe-core 状态。复制拒绝场景单列 P3.3。 |
| P4.6 性能与链接 | PASS | 本地移动采样、站内链接、图片和静态资源通过。真实外链和线上性能为 NOT TESTED。 |
| P5.1 目标与权限 | NOT TESTED | 正式仓库、默认分支、域名、可见性及 Pages 环境权限待确认。 |
| P5.2 自动发布 | NOT TESTED | 只核对了本地配置和制品。没有远程工作流、上传及部署记录。 |
| P5.3 线上冒烟 | NOT TESTED | 等待获准部署后的真实 URL。 |
| P5.4 交付记录 | PASS | 已交付候选提交、文档、测试截图和回滚流程。 |

独立审查中的五项回归均重跑通过。包含 `/audit/` 正文链接、缺失目标及锚点构建失败、140 字符长文本在 320 px 的排版、无封面提示、第 21 条搜索结果和栏目类型冲突。

## 安全、隐私和许可证

| 检查 | 结果 | 说明 |
| --- | --- | --- |
| 工作区及可达历史中的凭据 | PASS | 扫描候选源文件和 3 个既有历史提交中的 54 个不同文本或二进制 blob 记录，使用常见令牌、PEM 私钥、凭据 URL 和赋值规则检查文本，未发现匹配。规则扫描无法证明不存在自定义格式密钥。 |
| 作者元数据公开授权 | NOT TESTED | 既有历史及本地 Git 配置包含非 noreply 联系地址。没有输出具体值。公开仓库前需由拥有者确认公开许可。 |
| 个人资料和科研数据 | PASS | 正式内容目录没有资料或研究数据。About 使用占位；测试图片与实验样本不含真实成果。 |
| npm 依赖公告 | FAIL | `npm audit --json` 返回 4 个 Low 条目，均关联同一 KaTeX 公告；无中高危或严重条目。当前 KaTeX 仅在构建期处理受控内容，`trust: false`。公告触发需要现有原型污染或外部可控的渲染选项原型。修补版本超出现有 KaTeX 版本范围，本轮保留锁文件，待批准后升级并回归。 [GitHub Advisory](https://github.com/advisories/GHSA-238p-pmpm-9mq7) |
| 分发许可 | PASS | 核对已锁定软件的上游许可和 KaTeX 字体内嵌的 SIL OFL 1.1 声明，补齐 [随静态站点发布的第三方许可](../public/third-party-notices.txt)。公网资源只使用项目 favicon；样本图与截图只出现在测试或文档中。 |
| 站点源代码公开许可 | NOT TESTED | 第三方声明已随制品保留。网站自有代码与未来自有素材的公开范围须由拥有者决定。 |
| 静态产物与运行时依赖 | PASS | 无服务端入口、数据库、账号模块或生产 npm 依赖。页面使用静态 HTML/CSS 和必要的浏览器脚本。两种正式路径的文件检查确认测试、截图、编辑器目录和调试产物均未打包。 |

## 未完成事项、发布及回滚

1. 审核候选提交、确认仓库可见性和 Git 作者元数据，确认可公开的资料并决定采用空态还是填充实际内容。
2. 对复制拒绝反馈和低等级依赖公告作发布前处置或明确人工签核。依赖升级应经过批准并重新执行三引擎和静态构建。
3. 确认目标仓库、分支和生产 origin。获得授权后，依 [部署与回滚指南](deployment-guide.md) 配置 Pages 来源、部署环境和 `ENABLE_PAGES_DEPLOY`，记录 Actions 运行、制品、SHA 和真实 URL。
4. 在真实站点执行 P5.3 冒烟。需要回退时，授权后以已验收的旧提交重建并通过同一流程发布。

[README](../README.md) · [内容维护指南与完整模板](content-guide.md) · [项目维护指南](maintenance-guide.md) · [候选版本变更记录](../CHANGELOG.md)
