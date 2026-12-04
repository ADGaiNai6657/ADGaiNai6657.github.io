# 内容维护指南

新增文章时只需在对应集合中增加 Markdown 或 MDX 文件。文件名使用小写 ASCII 字母、数字和连字符，例如 `reading-notes.md`。每个集合使用平铺目录，详情 URL 由文件名决定。发布后如需改名，应同步处理已有链接。三套模板均设为 `draft: true`，录入经确认的内容并完成预览后再改为 `false`。源文件进入 Git 历史后仍可被有权访问仓库的人读取。

| 内容类型 | 文件目录 | 详情路径 |
| --- | --- | --- |
| Blog | `src/content/blog/` | `/blog/<文件名>/` |
| Research | `src/content/research/` | `/research/<文件名>/` |
| Project | `src/content/projects/` | `/project/<文件名>/` |

发布日期必填，更新时间可省略。使用引号包裹 `YYYY-MM-DD`。所有用户资料、项目成果、数据、论文和外部地址均需确认可公开。字段校验规则见 [内容 Schema](../src/content.config.ts)。

## Blog 模板

```markdown
---
title: "待替换的文章标题"
description: "待替换的一句话摘要。"
publishedAt: "2026-01-01"
# updatedAt: "2026-01-02"
category: learning
tags: [学习笔记]
draft: true
# cover:
#   image: ./blog-cover.webp
#   alt: "说明封面的实际内容"
---

## 背景

写明文章主题及上下文。

## 正文

填写正文、公式、代码和经确认的引用。

## 小结

记录需要保留的结论或后续工作。
```

`category` 可选 `computer-science`、`programming`、`engineering`、`learning` 或 `thoughts`。

## Research 模板

```markdown
---
title: "待替换的研究记录标题"
description: "待替换的研究记录摘要。"
publishedAt: "2026-01-01"
# updatedAt: "2026-01-02"
kind: note
tags: [研究笔记]
draft: true
# kind 可改为 paper、experiment 或 note。
# paper:
#   title: "真实论文标题"
#   authors: ["实际作者"]
#   venue: "实际发表会议或期刊"
#   doi: "填写可公开的真实 DOI"
#   sourceUrl: "填写经确认的 HTTP(S) 地址"
# experiment:
#   datasets: ["经许可公开的数据集名称"]
#   environment: "确认可公开的实验环境"
# relatedExperiments: [experiment-file-id]
# repositoryUrl: "填写经确认的 HTTP(S) 地址"
---

## 研究问题

说明目标或论文要解决的问题。

## 方法与记录

写明来源、实验过程、环境或研究思路。

## 观察与待验证事项

仅填写经核实且允许公开的内容。
```

`relatedExperiments`填写同一集合中类型为 `experiment` 的其他文件 ID。实验指标如需提供，使用 `experiment.metrics` 数组，每项填写 `name`、有限数值 `value` 和可选的 `unit`。

## Project 模板

```markdown
---
title: "待替换的项目标题"
description: "待替换的项目摘要。"
publishedAt: "2026-01-01"
# updatedAt: "2026-01-02"
status: in-progress
type: "待替换的项目类型"
stack: []
tags: []
featured: false
draft: true
# cover:
#   image: ./project-cover.webp
#   alt: "说明封面的实际内容"
# repositoryUrl: "填写经确认的 HTTP(S) 地址"
# demoUrl: "填写经确认的 HTTP(S) 地址"
---

## 项目背景与目标

说明项目要解决的问题。

## 核心功能与个人负责部分

填写可核实的工作和技术细节。

## 成果和当前状态

只记录已核实且允许公开的成果。
```

`status` 可选 `in-progress`、`completed` 或 `archived`。`featured: true` 的公开项目可出现在首页。缺少封面时显示明确占位。

## 图片、链接与技术写法

- 本地图片可使用相对于正文文件的路径，例如 `![实验结构图](./diagram.webp)`，为有信息作用的图片写替代文字。封面使用 `cover.image` 和 `cover.alt`。
- 正文使用 `/research/` 等站点根相对路径或 `../other-entry/` 等相对于详情页面的路径。内部链接适配 Pages base，构建会拒绝不存在的站内目标或 HTML 锚点。
- 正文从二级标题开始。行内公式用 `$...$`，独立公式用单独成行的 `$$`。代码围栏可指定语言、`title="main.cpp"` 和标记行范围 `{2,4-6}`。
- 普通文章可使用 Markdown。需要导入项目组件时使用 MDX，仅提交可信的 MDX 源码。
- 发布前运行 `npm run check`、`npm run test:content` 和 `npm run build`，再用 `npm run preview` 检查详情、图片、站内链接和中文搜索。`draft: true` 的条目不生成公开详情和索引。
