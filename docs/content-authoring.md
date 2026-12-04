# 内容编写指南

Blog、Research 和 Project 分别从 `src/content/blog/`、`src/content/research/` 和 `src/content/projects/` 读取 Markdown 或 MDX。使用小写英文、数字和连字符命名，例如 `learning-note.md`。目录保持平铺。文件名直接决定详情 URL，已发布的文件改名会改变地址。相同集合内两个扩展名不能共用一个文件名。

## 通用字段

| 字段 | 要求 |
| --- | --- |
| `title`、`description` | 必填，非空文字。description 用于列表和页面摘要。 |
| `publishedAt`、`updatedAt` | 日期使用带引号的 `"YYYY-MM-DD"`。发布日期必填，更新日期可省略并须不早于发布日期。 |
| `tags` | 可选字符串数组。 |
| `draft` | 默认 false。设为 true 后不生成公开详情，也不进入公开列表、首页和文章导航。 |
| `cover` | 可选对象。包含 `image`（例如 `./cover.png`）和描述图像的 `alt`。将本地图片放在内容文件旁。 |

正文写在 frontmatter 的结束分隔线之后。章节标题从 `##` 开始，二、三级标题自动进入目录。站内链接可从网站根开始，例如 `/research/`，部署到仓库子路径时会使用配置的 base。文章详情使用尾部斜杠，同栏目详情链接可写成 `../other-entry/`，跨栏目可用 `../../research/research-id/`。构建会检查 Markdown 和 MDX 正文中的站内页面、静态文件与 HTML 锚点。已有文章时才显示上一页或下一页链接。排序依次按发布日期降序和文件 ID 升序，上一篇指向这一顺序中的后一条（较早条目），下一篇指向前一条（较新条目）。

## 栏目字段

| 栏目 | 必填 | 可选 |
| --- | --- | --- |
| Blog | `category`，值为 `computer-science`、`programming`、`engineering`、`learning` 或 `thoughts`。 | 其余使用通用字段。 |
| Research | `kind`，值为 `paper`、`experiment` 或 `note`。 | `paper`（title、authors、venue、doi、sourceUrl），`experiment`（datasets、environment、metrics），`relatedExperiments`，`repositoryUrl`。 |
| Project | `status`，值为 `completed`、`in-progress` 或 `archived`。还需要 `type` 字符串和 `stack` 字符串数组。 | `repositoryUrl`、`demoUrl`、`featured`。精选项目在首页聚合。 |

`relatedExperiments` 使用同一 Research 集合中其他实验的文件 ID 数组，例如 `[my-experiment]`。不存在的 ID、指向论文或笔记的 ID，以及指向自身的 ID 会使构建失败。草稿实验的链接不会在公开页面显示。实验指标条目包含 `name`、有限数值 `value` 和可选 `unit`。外部 URLs 使用 HTTP 或 HTTPS。请仅填写已核实且可以公开的资料。

## 验证

### 技术阅读

- 行内公式用 `$...$`。独立公式用单独成行的 `$$` 围住，支持 KaTeX 的 `aligned`、`pmatrix` 和 `cases` 等环境。
- 代码围栏可写语言、`title="文件名"` 和 `{2,4-6}`。这个范围会标记第 2 行和第 4 至 6 行。行号默认显示，代码可以单独横向滚动。
- 本地图片可用 `![说明](./image.png)`。请提供有意义的替代文字，并把图片放在内容文件旁。封面与正文图片会随阅读栏缩放。
- 阅读时间以正文中的中文字符和拉丁文字词汇估算，分别按每分钟 400 字和 200 词计。公式、代码与图片替代文字不参与计数。
- [技术阅读验收文章](../tests/fixtures/reading/technical-reading.md) 专门覆盖公式、代码和排版边界。`npm run test:reading` 用已安装的 Google Chrome 在临时构建中验证 Markdown、MDX、根路径和部署子路径。可用 `READING_CHROME_PATH` 指定 Chrome 或 Chromium 的可执行文件。

### 内容系统

- [测试样本](../tests/fixtures/content/) 各条目都有“示例”标记，包含测试占位数据与 `example.invalid` 地址。示例文件不在网站加载目录内。
- `npm run test:content` 在临时工作区复制样本，检查正常构建、排序、目录、公开内容边界和应拒绝的元数据，再清理临时工作区。
- `npm run check` 和 `npm run build` 检查正式内容。真实内容目录为空时，Astro 会报告空集合，站点仍会生成各栏目空态。
