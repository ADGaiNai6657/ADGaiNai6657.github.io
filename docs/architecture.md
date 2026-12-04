# 项目架构设计

本文依据 [AGENTS.md](../AGENTS.md) 和 [网站建设方案](website-spec.md) 编写。仓库当前只有 Node 占位入口、初始 package.json 和规划文档，尚无 Astro 配置、依赖锁文件、页面或部署工作流。本文的方案供实施使用，官方文档核查与实际运行验收分别记录。实施顺序见 [开发计划](development-plan.md)，验证方法见 [验收清单](acceptance-checklist.md)。

## 一、技术方案审查

| 模块 | 建议方案与理由 | 兼容性及实施注意点 |
| --- | --- | --- |
| Astro、Node.js、TypeScript | 以 Astro 7、Node 24 LTS 和 Astro strict 配置作为实施基线。使用 Astro 原生组件和静态构建，交互仅加载必要的浏览器脚本。沿用 npm 并提交锁文件。 | Astro 安装文档当前要求 Node ≥22.23.4，Astro 与各集成的共同要求以实际发布包的 engines、peerDependencies 为准。本地与 CI 使用相同的 Node 24 补丁版本。用 `astro check` 检查 .astro 和 TypeScript，生产构建单独执行。实施时确定 TypeScript 和 @astrojs/check 的版本。 [安装要求](https://docs.astro.build/en/install-and-setup/) · [TypeScript](https://docs.astro.build/en/guides/typescript/) |
| Tailwind CSS | 使用 Tailwind CSS 4 与 @tailwindcss/vite。布局和状态采用 utility class，主题 token 和文章排版采用原生 CSS。 | 从 v4 的 CSS 入口导入 Tailwind。避开旧的 @astrojs/tailwind 集成和 v3 的三条 @tailwind 指令。v4 的官方基础浏览器范围为 Safari 16.4+、Chrome 111+、Firefox 128+，旧浏览器支持范围待确认。 [Astro 集成指南](https://tailwindcss.com/docs/installation/framework-guides/astro) · [兼容性](https://tailwindcss.com/docs/compatibility) |
| Markdown、MDX、KaTeX | Astro 7 显式采用 @astrojs/markdown-remark 的 `unified()`。由 remark-math 识别公式，rehype-katex 在构建时渲染，直接安装 KaTeX 用于导入本地 CSS 和字体。MDX 采用官方 @astrojs/mdx 并继承 Markdown 配置。 | Astro 7 默认使用 Sätteri，不能把原来的 remark/rehype 配置直接套在默认处理器上。将插件传入 `unified()`。默认安全配置保持 KaTeX `trust: false`。内容只在受维护的 Git 仓库中编译。 [Astro 7 迁移指南](https://docs.astro.build/en/guides/upgrade-to/v7/) · [MDX](https://docs.astro.build/en/guides/integrations-guide/mdx/) · [数学插件](https://github.com/remarkjs/remark-math) |
| Shiki、Expressive Code | 使用 `astro-expressive-code` 0.44 系列的兼容补丁版，由其内置 Shiki 插件统一高亮，附加同系列的官方行号插件。使用内置复制、标题、行标记和双主题。 | 0.44.0 开始支持 Astro 7。集成放在 MDX 前，检查两种格式都只生成一套代码块。独立的 Astro 高亮交给集成关闭。选择 `themes` 数组，避开已弃用的单数 `theme`。 [发布说明](https://expressive-code.com/releases/) · [集成源码](https://github.com/expressive-code/expressive-code/blob/main/packages/astro-expressive-code/src/index.ts) · [配置](https://expressive-code.com/reference/configuration/) · [行号插件](https://expressive-code.com/plugins/line-numbers/) |
| Content Collections | 使用构建期加载器、`astro/zod` 和类型安全的查询，静态生成条目详情。 | 采用 `src/content.config.ts`、`glob()` 和 `render(entry)`。旧资料中的 `src/content/config.ts`、`entry.render()` 和依赖旧 `slug` 字段的写法不适用。 [内容集合](https://docs.astro.build/en/guides/content-collections/) |
| Lucide | 使用 Astro 组件，仅导入实际使用的图标。导航、主题和搜索保持统一图标语义。 | 包名和与 Astro 的 peer 范围在安装阶段按官方 Astro 指南、发布元数据确认。图标按钮提供可访问名称。 [Lucide Astro](https://lucide.dev/guide/astro) |
| Pagefind | 用锁定版本的 Pagefind extended 构建中文索引，使用官方查询 API 和原生搜索表单提供中文状态反馈。入口放在公共导航。页面生成之后、产物上传之前执行索引。 | 中文采用分词，效果用项目的标题、正文和中英混合查询样本验证。索引 bundle 和结果 URL 分别验证部署子路径。 [安装](https://pagefind.app/docs/installation/) · [多语言](https://pagefind.app/docs/multilingual/) · [浏览器路径](https://pagefind.app/docs/search-config/) |
| RSS、Sitemap、GitHub Pages | 用 @astrojs/rss 和 @astrojs/sitemap 生成标准文件。GitHub Actions 构建并上传静态产物，部署 job 依赖构建成功。 | 以确认后的站点 origin 和 base 生成 canonical、订阅与静态资源路径。生产环境从 GitHub Pages 设置启用 Actions 来源。 [RSS](https://docs.astro.build/en/recipes/rss/) · [Sitemap](https://docs.astro.build/en/guides/integrations-guide/sitemap/) · [GitHub Pages](https://docs.astro.build/en/guides/deploy/github/) |

减少实现复杂度的方案是直接复用 Astro 布局、内容集合、原生 CSS、原生表单控件和 Expressive Code 的代码复制能力。项目筛选采用浏览器本地逻辑。小规模公开内容由 Pagefind 静态索引覆盖。客户端框架、额外 CSS 组件库、独立 Shiki 集成、浏览器端 KaTeX 渲染和独立搜索服务均无当前依赖理由。

首个开发阶段需以临时 Markdown 与 MDX 样本验证组合兼容，记录实际安装的版本、Node 版本、干净安装、类型检查和构建结果。官方支持范围无法替代这一步。

## 二、项目目录与职责

```text
public/
  favicon.svg
  images/                         # 确认可公开且按原样提供的资源
  fonts/                          # 有授权且确有需要时放置自托管字体
src/
  assets/                         # 由 Astro 导入并处理的图片
  components/
    layout/                       # Header、Navigation、Footer
    home/                         # BentoGrid、Hero、RecentEntries
    content/                      # ArticleCard、ArticleHeader、TagList、TableOfContents、ArticleNavigation
    research/                     # ResearchMetadata、ResearchGroups
    project/                      # ProjectCard、ProjectFilters
    ui/                           # ThemeToggle、CopyButton、Search、EmptyState
  content/{blog,research,projects}/ # Markdown 和 MDX 及相邻图片
  content.config.ts               # 构建期加载器与 Schema
  data/profile.ts                 # 已确认的个人资料、研究方向、经历及联系方式
  i18n/messages.ts                # UI 文本、地区配置和类型接口
  layouts/
    BaseLayout.astro
    ArticleLayout.astro
    ResearchLayout.astro
    ProjectLayout.astro
  lib/{content,urls}.ts           # 公共查询、排序、相关内容、站内路径
  pages/
    index.astro
    about.astro
    404.astro
    blog/{index,[id]}.astro
    research/{index,[id]}.astro
    project/{index,[id]}.astro
    search.astro
    rss.xml.ts
  styles/{global,prose}.css
.github/workflows/deploy.yml
astro.config.mjs
ec.config.mjs
tsconfig.json
package.json
package-lock.json
```

页面负责路由、加载数据和组织区块。布局负责页面框架。组件接收已确定的展示数据。正文与科研或项目记录由内容文件维护。将组件留在实际使用的层级，出现复用需求后再拆分。Expressive Code 提供代码块复制。公共 CopyButton 用于已确认可公开且需要复制的文本，例如 About 联系方式，有可用数据时接入。

## 三、内容组织与 Schema

三个集合分别命名为 `blog`、`research`、`projects`，从相应内容目录加载 .md 和 .mdx。首版条目按集合平铺，文件名使用小写 ASCII kebab-case，条目 ID 对应详情路由。避免修改已发布文件的 ID。若后续需要多级目录或改名，另行设计路径迁移和链接检查。普通文章采用 Markdown，确实需要嵌入组件时采用 MDX。

| 公共字段 | 类型与规则 |
| --- | --- |
| `title`、`description` | 必填、去首尾空白后的非空字符串。description 供摘要和元数据共用。 |
| `publishedAt`、`updatedAt` | 发布日期必填，更新日期可选。约定在 frontmatter 使用带引号的 YYYY-MM-DD，验证真实日历日期，按统一时区显示和排序。更新日期不得早于发布日期。 |
| `tags` | 非空字符串数组，默认空，去除重复值。 |
| `draft` | 布尔值，默认 false。所有公开列表、首页、详情、推荐、RSS 和搜索均使用同一公开数据规则。 |
| `cover` | 可选对象，包含本地 `image()` 资源和有意义的 `alt`。缺少封面时保留文字卡片。 |

| 集合 | 字段 | 正文与使用方式 |
| --- | --- | --- |
| Blog | 必填 `category`，取 `computer-science`、`programming`、`engineering`、`learning`、`thoughts`。 | 公开条目按发布日期降序，同日按 ID 排。列表支持类别和标签浏览。详情基于排序取上下篇，按共同标签数、同分类、发布日期及 ID 稳定排序后取最多三篇相关条目。候选须有共同标签或同分类。 |
| Research | 必填 `kind`，取 `paper`、`experiment`、`note`。可选 `paper` 对象包含可选非空字符串 `title`、`venue`、`doi`、`sourceUrl`，以及可选字符串数组 `authors`。可选 `experiment` 对象含可选字段 `datasets` 字符串数组、`environment` 非空字符串、`metrics` 列表，指标条目含必填 `name`、有限数值 `value` 和可选 `unit`。可选 `repositoryUrl`。 | 按类型组织，组内按日期倒序，展示更新时间和已知元数据。论文评述、实验步骤、数据来源、对比和结论写在正文。论文与实验元数据可同时用于需要复现论文的记录。 |
| Project | 必填 `status`，取 `completed`、`in-progress`、`archived`。必填 `type` 使用非空稳定标识，首期允许内容决定类型，不预设真实项目分类。必填 `stack` 字符串数组。可选 `repositoryUrl`、`demoUrl`，`featured` 布尔值默认 false。 | 背景、目标、核心功能、个人职责、项目成果写在正文。首页从公开且 `featured` 的条目选取，项目列表支持按状态和类型组合筛选。 |

以一套校验保证枚举、日期、可选字段和 HTTP(S) 外部地址合法。DOI 有值时按标识展示，经确认后构造解析链接。资料缺失时使用明确的待补充文案，或在可选区域省略无数据条目。GitHub、社交链接、身份和科研成果仅使用站主确认的信息。发布内容与测试样本分开，后者只进入临时验收产物。

## 四、路由、国际化与页面框架

| 路由，不含部署 base | 生成方式与内容 |
| --- | --- |
| `/`、`/about/` | 独立页面。Home 聚合公开内容，About 使用经确认的资料。 |
| `/blog/`、`/research/`、`/project/` | 三个集合入口。筛选在当前列表内完成，Research 用组标题与锚点。 |
| `/blog/[id]/`、`/research/[id]/`、`/project/[id]/` | 用 `getStaticPaths()` 为公开条目生成静态详情，输出目录式 `index.html`。 |
| `/search/`、`/rss.xml`、Sitemap | 搜索为辅助页面。RSS 使用公开 Blog 条目。Sitemap 覆盖规范化的公开内容与栏目路由。 |
| `404.html` | 自定义错误页，导航可回到站点首页。 |

公共 URL 函数以 `import.meta.env.BASE_URL` 正规化站内链接，通过配置的站点 origin 生成绝对 URL。内部页面统一尾斜杠，XML、字体、图片等文件路径维持文件形式。根部署与项目子路径均纳入验收，实际引导 URL 以 GitHub Pages 环境为准。Markdown 和 MDX 正文的站内链接遵循相同的 base 规则。构建在生成搜索索引前检查正文的指向，发现缺失页面、静态文件或 HTML 锚点时报告来源并失败。 [Astro 配置参考](https://docs.astro.build/en/reference/configuration-reference/)

搜索页通过公共 Search 入口打开。原生表单为 Pagefind 官方查询 API 提供中文的加载、空结果和失败反馈。只索引带 `data-pagefind-body` 的公开详情区域，排除导航、页脚、占位和重复的推荐项。构建先生成 HTML，再对 dist 建索引。搜索页通过 base 获取 bundle，结果链接也由 Pagefind 按 base 生成一次。CI 完成检查、构建与索引后再上传产物。 [Pagefind 索引范围](https://pagefind.app/docs/indexing/)

`messages.ts` 用类型定义 `Locale = 'zh-CN' | 'en'` 及可用文案键，当前仅启用中文词典。公共导航、按钮、枚举标签、表单反馈、可访问名称、空态和第三方控件可配置文案均通过词典传入。BaseLayout 设置 `lang="zh-CN"`，日期格式使用统一地区配置。未来开通英文时增加词典、内容映射、语言切换、英文路由及 SEO 多语言元数据。默认中文 URL 保持不带语言前缀。

`BaseLayout` 管理 head、跳至正文链接、Header、主区域、Footer 和主题初始化。ArticleLayout 管理文章头、正文栏、TOC 和文末导航插槽。ResearchLayout 复用 ArticleLayout，在正文前加可追溯元数据。ProjectLayout 复用通用阅读排版，提供封面、状态、技术栈和经过确认的外链。TOC 读取 `render(entry)` 返回的标题 ID，只显示二、三级标题，移动端可以折叠。

### 主题

站点根节点使用 `data-theme="light|dark"`，主题选项为跟随系统、浅色和深色。头部的小脚本在首次绘制前优先读取 `localStorage` 中的有效偏好，否则读取 `prefers-color-scheme`。跟随系统时响应系统变化。存储不可用时本次交互仍有效，关闭 JS 时 CSS 媒体查询继续提供系统主题。应用 `color-scheme`，以同一个根属性驱动站点、Expressive Code 与主题按钮表现。KaTeX 继承正文前景色，长公式在内容边界内横向滚动。Expressive Code 选择 GitHub Light / Dark，使用 `themeCssSelector` 对应主题标识，验证媒体查询回退与显式覆盖的优先顺序。 [Expressive Code 主题](https://expressive-code.com/guides/themes/)

## 五、UI 与布局规范

### 设计语言、颜色和字体

采用严格的瑞士国际主义取向（简化、适配网页）：中性暖白底、清晰字号层级、单一克莱因蓝强调、1 px 细线与大留白组织信息。状态同时以文本表达。大标题使用 300 字重并显著大于正文，元数据使用等宽大写。所有卡片与控件使用直角（圆角 0），不使用阴影与渐变，仅以 1 px 细线分隔层次。选用 4、8、12、16、24、32、48、64 px 间距。遵循系统减少动效偏好，不引入大面积色块或装饰动画。

| 语义 token | 浅色 | 深色 |
| --- | --- | --- |
| 页面背景 | `#FAFAF8` | `#0A0A0A` |
| 卡片背景 | `#FFFFFF` | `#141414` |
| 正文 | `#0A0A0A` | `#FAFAF8` |
| 次要文字 | `#737373` | `#A3A3A3` |
| 细线与边框 | `#D4D4D2` | `#2A2A2A` |
| 强调与焦点 | `#002FA7` | `#5B7BFF` |
| 强调底色上的文字 | `#FFFFFF` | `#0A0A0A` |

以上为设计初值。输入框边界和焦点样式按实际相邻颜色验收，普通正文目标 WCAG AA 4.5:1，大字号和必要的非文本控件对比度 3:1。链接与当前项可用下划线识别。正文字体用系统 sans-serif（Inter / Helvetica 优先，中文回退 PingFang SC、Microsoft YaHei、Noto Sans SC），元数据与代码用等宽栈。正文 16–17 px、行高 1.75；标签与元数据 13–14 px；页面标题 28–40 px，首页 Hero 可使用更大展示字号（约 36–60 px）；代码 13–14 px。初期沿用系统字体，KaTeX 例外，验收其本地字体资源。

### 容器和响应式

全站容器最大 1160 px，文章正文最大 720 px，About 单列内容最大 880 px。手机两侧留白各 16 px，平板 24 px，桌面 32 px。窄屏小于 640 px，平板从 640 px 起，桌面从 1024 px 起。预览可用 360、768、1280 px，额外验证 320 px。桌面导航展示五栏，窄屏以原生 disclosure 展开相同导航。桌面文章采用正文与右侧约 216 px 的目录栏，间距 32 px，平板和手机将目录置于标题下方。触控主要入口目标 44 × 44 px。卡片内套格允许收缩，长表格、公式和代码各自在局部滚动。正文和正文标题的换行优先保证中文阅读。

### 首页 Bento Grid

区域顺序按键盘阅读顺序排列。桌面 12 列，平板两等列，手机单列。尺寸以内容自适应。首页卡片展示摘要或真实条目。

```text
桌面                         平板                 手机
┌────────────┬──────┐        ┌────────────────┐    Hero
│ Hero 8     │方向 4│        │ Hero 整行       │    研究方向
├──────┬─────┴┬─────┤        ├───────┬────────┤    精选项目
│精选 4│博客 4 │科研 4│        │研究方向│精选项目 │    近期博客
├──────┴──────┼─────┤        ├───────┼────────┤    近期科研
│ GitHub 8    │社交 4│        │近期博客│近期科研 │    GitHub
└────────────┴─────┘        ├───────┼────────┤    社交与联系
                           │GitHub │社交与联系│
                           └───────┴────────┘
```

`Hero` 展示头像、经确认的身份资料或明确占位、简介与身份描述。`BentoGrid` 容纳七个区块。精选项目、博客、科研最多各三条。GitHub 提供主页与已确认的仓库入口，社交卡提供公开联系方式。

### 栏目页面与组件

| 栏目 | 结构 | 窄屏处理 |
| --- | --- | --- |
| Home | Header → BentoGrid → Footer。Hero 提供首屏视觉重心。精选、近期条目为可读摘要。 | 单列保持 DOM 顺序，图片比例固定，链接触控区域保留。 |
| Blog | 列表为页标题、分类／标签控件、ArticleCard 列表。详情为 ArticleHeader、正文、TOC、上下篇和相关文章。 | 列表变单列。TOC 移至文章标题下并可折叠，文末导航上下堆叠。 |
| Research | 列表为分类锚点、Papers／Experiments／Research Notes 三组按时间排列。详情在正文前展示来源、数据集、环境及指标，正文使用 TOC。 | 科研元数据纵排。内容较宽的表格局部滚动。 |
| Project | 列表为状态和类型控件加 ProjectCard 网格，桌面三列、平板两列。详情为封面、核心元信息、正文、经过确认的外部入口。 | 卡片网格单列，筛选控件纵向或换行。无 JS 时仍显示全部项目。 |
| About | 个人简介、教育时间线、技能标签、研究兴趣、项目经历、联系方式。项目经历优先链接站内项目详情。 | 单列时间线，技能标签自然换行，按阅读顺序展示。 |

## 六、待确认及实施验证

- **部署目标待确认。** 需要 GitHub 账号或组织、实际仓库名、Pages 发布分支与域名。可先使用本地根路径和明确标记为测试的子路径构建。正式 canonical、Sitemap 和 RSS 以确认地址为准。
- **真实资料待提供。** 头像、简介、教育与项目经历、研究方向、联系方式、项目封面、可公开仓库和 Demo 由站主确认。缺失项允许按占位方案验证布局，真实内容验收保留待办。
- **目标浏览器范围待确认。** 暂以 Tailwind 4 官方支持范围为基线。若需要更老的设备，评估具体范围和样式兼容成本。
- **依赖组合待验证。** Astro 7 与 Expressive Code 0.44 的支持有发布记录。MDX 继承、数学与代码组合、主题覆盖、KaTeX 字体、Pagefind 中文结果和真实 Pages 路径均待实施验收。已知旧版组合不能替代本仓库构建结果。
