# 个人网站

使用 Astro 和 TypeScript 构建的中文静态网站，包含 Home、Blog、Research、Project 和 About。内容使用 Markdown / MDX 管理。正式托管目标为 GitHub Pages。

## 本地使用

使用 `.nvmrc` 指定的 Node.js 版本。采用 nvm 时可执行 `nvm install` 与 `nvm use`。

```sh
npm ci
npm run dev
```

打开终端打印的本地地址。完整搜索使用生产构建生成的 Pagefind 索引，可在生产预览中检查。

```sh
npm run check
npm run test:content
npm run build
npm run preview
```

静态产物位于 `dist/`。配置 Pages 站点地址后，构建会生成 RSS、Sitemap 和绝对站点元数据。

## 内容与维护

- [内容维护指南](docs/content-guide.md)包含 Blog、Research 和 Project 的完整 Markdown 模板。
- [项目维护指南](docs/maintenance-guide.md)记录测试、依赖、隐私与许可证检查。
- [部署与回滚指南](docs/deployment-guide.md)说明 Pages 根路径、项目子路径、发布开关和正式验收。
- [最终验收报告](docs/final-acceptance-report.md)记录实测范围、截图和发布条件。
- [变更记录](CHANGELOG.md)汇总发布候选版本的变更。
