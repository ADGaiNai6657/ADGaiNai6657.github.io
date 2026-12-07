# 视觉系统：Academic Minimalism × Swiss Typography

本文件记录 2026-12 视觉重构后的设计令牌与排版规范。
令牌集中在 `src/styles/global.css`，文章阅读排版在 `src/styles/prose.css`。
修改视觉时优先改令牌，不要在组件中散落硬编码色值与字号。

## 1. 色彩

浅色为纸张白 + 近黑 + 单一钴蓝；深色为独立中性色板，不是浅色反色。
蓝色只用于链接、栏目索引、选中态与少量几何元素（品牌方点、句号、section 短横），不做大面积背景。

| 令牌 | 浅色 | 深色 | 用途 |
|---|---|---|---|
| `--page` | `#F7F7F4` | `#121212` | 页面背景 |
| `--surface` | `#FDFDFB` | `#1A1A1A` | 浮层 / 输入框 |
| `--wash` | `#EFEFEA` | `#212121` | 行内代码底 |
| `--ink` | `#171717` | `#ECECEA` | 主要文字 |
| `--muted` | `#666666` | `#A0A09A` | 次要文字 / 元数据 |
| `--line` | `#D4D4D4` | `#343434` | 分割线 |
| `--control` | `#8C8C8C` | `#7A7A7A` | 控件描边 / 装饰箭头 |
| `--accent` | `#0044CC` | `#7AA2FF` | 链接 / 索引 / 选中 |
| `--accent-on` | `#FFFFFF` | `#101014` | 强调色上的文字 |

主题机制保持不变：`data-theme` + `light-dark()` + `prefers-color-scheme` 回退（无 JS 可用）。
所有文字色对 `--page` 的对比度 ≥ 4.5（含深色），由 `scripts/visual-audit.mjs` 校验。

## 2. 字体

本地优先字体栈，不下载 webfont（控制静态资源体积）：

- 正文 / 标题：`Helvetica Neue → Inter → Noto Sans SC → PingFang SC → …`
- 元数据 / 代码：`JetBrains Mono → ui-monospace → SF Mono → Menlo → Consolas`

字号令牌（`clamp()` 适配中文与窄屏）：

| 令牌 | 值 | 应用 |
|---|---|---|
| `--text-hero` | `clamp(2.75rem, 8vw, 6rem)` | 首页主标题 700 |
| `--text-article` | `clamp(2rem, 4.2vw, 3rem)` | 文章标题 700 |
| `--text-section` | `clamp(1.625rem, 2.6vw, 2rem)` | 栏目标题 700 |
| `--text-entry` | `1.1875rem` | 列表标题 600 |
| `--text-body` | `1.0625rem` | 正文 400，行高 1.8 |
| `--text-meta` | `0.75rem` | 日期 / 分类 /  kicker，等宽 |
| `--text-nav` | `0.8125rem` | 导航 500，选中 700 + 蓝色下划线 |

## 3. 网格与间距

- 内容最大宽度 `80rem`（1280px），`.site-container` 统一对齐导航 / Hero / 内容 / 页脚。
- 十二列 `.grid-layout`，≥768px 生效；桌面列距 `--grid-gap` 24px；8px 基础间距单位。
- 首页非对称构图统一 **8:4**：Hero 与索引区共用同一十二列基准、同一纵向分割线 x 与
  `md:pl-6` 内距，右栏 `self-end` 下沉；研究方向与精选项目的文字起始位置纵向连续。
  （曾比较 7:5：右栏文字 x 与索引区错位，故弃用。）
- 移动端按内容优先级折叠为单列。

## 4. 组件语言

- 出版物目录式列表：`EntryCard`（`layout="row"` 元数据列 + 标题 + 摘要 + 出处行 + 标签 + ↗；
  `layout="stack"` 用于首页侧栏）。全站 Blog / Research / Project / 首页共用，不做卡片化。
  `detail` 只承载真实元数据：paper 的 `venue`、project 的 `stack`，不虚构内容。
  `density="compact"` 仅用于首页科研导览：摘要 `line-clamp-2`、标签 ≤2 个（无 +N 计数），
  标题/日期/分类/↗ 保留；Research 等栏目页用 `default` 保持信息完整。
- Hero 研究方向三级层级：`meta-label` 小标 → 英文主标题 22px/600（`--ink`）→
  中文说明 15px/400（`--muted`）；数据源 `profile.research.{title,summary}`，
  About 以 `title - summary` 拼接保持原文本。头像置于小标同行右侧，低视觉权重。
- 栏目 masthead：`PageHeading` 的 kicker 行左为英文 kicker、右为 `stats` 记录计数；
  空栏目为细线夹住的编辑式空态（`kicker / 00` + 提示文案），不占过多首页空间。
- Research 分组头：等宽编号 + 英文 kicker + 组内计数（`01 / PAPERS · 5`）+ 中文标题；
  分组跳转导航带等宽编号前缀。
- About 为学术档案式：左栏头像 / 姓名 / 简介 / CONTACT 联系块，右栏双语标签档案行
  （等宽英文 kicker + 中文标签 + 值）。
- 栏目头：等宽编号 + 英文 kicker（`01 / RESEARCH`）+ 中文标题，细线收边。
- 几何品牌元素：导航品牌方点、Hero  eyebrow 方点与蓝色句号、`section-header` 短横。
- 禁止：渐变背景、玻璃拟态、大圆角、阴影、胶囊标签、点阵装饰（原 `AsciiBackground` 已删除）。

## 5. 校验

- `node scripts/visual-audit.mjs [baseUrl]`：1920/1440/768/390 × 深浅色，
  溢出、对比度、字号、axe WCAG AA、200% 缩放，并输出截图到 `variant-shots/redesign/`。
- `npm run check` / `npm run build` / `npm run test:content` / `test:pages` / `test:reading` / `test:release`。
- 本机 Playwright 浏览器缓存位于 `.pw-browsers/`（已加入 `.git/info/exclude`）；
  在 DSH 沙箱内跑 Firefox 需 `MOZ_DISABLE_CONTENT_SANDBOX=1`（嵌套 seatbelt 限制）。
