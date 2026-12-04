# 项目维护指南

## 工作流

先读 [项目约定](../AGENTS.md)、[网站规格](website-spec.md)和[开发计划](development-plan.md)。保留 Node 版本和 npm 锁文件。升级依赖时先在隔离环境运行 `npm ci`，确认 Astro、MDX、Unified、KaTeX、Expressive Code、Pagefind 的组合，再提交锁文件。

```sh
npm run check
npm run test:content
npm run test:reading
npm run test:pages
npm run build
```

`test:content` 使用临时内容检查 Schema、路由、链接和详情类型。`test:reading` 与 `test:pages` 需要系统 Google Chrome，或通过 `READING_CHROME_PATH` 指定可执行文件。测试样本均位于 `tests/fixtures/`，由测试复制到临时工作区。生产站点只从 `src/content/` 加载内容。

发布候选使用锁定 Playwright 版本的三套浏览器。下面的命令会刷新文档目录中的验收截图。省略 `RC_SCREENSHOTS=1` 时只执行测试。

```sh
npx playwright-core install chromium firefox webkit
RC_SCREENSHOTS=1 npm run test:release
```

可用 `PLAYWRIGHT_BROWSERS_PATH` 指定独立浏览器缓存。没有安装任一引擎时，完整矩阵会报告失败而不会跳过该引擎。使用 `RC_BROWSER=chromium` 等值可以单独排查一个引擎。

## 内容与发布审计

- 核对准备公开的源文件和 Git 历史。密钥、身份资料、原始实验数据和私有链接均须排除。若发现曾提交有效凭据，应立即吊销或轮换，再安排授权后的历史修复。
- 以 [内容维护指南](content-guide.md) 添加内容。真实作者资料集中在 `src/data/profile.ts`，未确认的信息使用占位或省略。先核实真实外链是否公开、可访问，再填写。
- 图片与字体需有明确来源和发布许可。新增或升级会将第三方代码、字体或资源打进前端产物的依赖时，更新随站点发布的 [第三方许可说明](../public/third-party-notices.txt)。
- 保持 `node_modules/`、`.astro/`、`dist/`、IDE 文件和本地调试记录在 Git 外。验收截图可存放在文档目录，避免使用含真实隐私数据的测试页面。

发布门控和可回退操作见 [部署指南](deployment-guide.md)。
