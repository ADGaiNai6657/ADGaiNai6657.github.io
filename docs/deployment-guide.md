# 部署与回滚指南

本项目生成纯静态 `dist/`。正式发布前核对目标仓库、默认分支、站点地址、真实资料公开许可和发布授权。

## 构建路径

GitHub Actions 在未启用发布时根据 `github.repository` 推导预览地址。账号或组织站点使用 `/`，普通项目站点使用 `/<仓库名>/`。获准发布后，工作流使用 `actions/configure-pages` 返回的 origin 和 base，适用于 GitHub Pages 已设置的域名。

```sh
# 本地模拟账号站点，示例账号只用于验证路径。
PAGES_REPOSITORY=preview-owner/preview-owner.github.io npm run build
PAGES_REPOSITORY=preview-owner/preview-owner.github.io npm run preview

# 本地模拟项目站点。
PAGES_REPOSITORY=preview-owner/site-example npm run build
PAGES_REPOSITORY=preview-owner/site-example npm run preview
```

也可用 `PAGES_SITE` 配置完整 HTTP(S) origin，用 `PAGES_BASE` 配置路径。构建和预览使用相同设置。空的 `PAGES_BASE` 与显式 origin 配合时表示 origin 根路径。没有配置 origin 的默认本地构建省略需要绝对生产地址的 RSS、Sitemap 和元数据。

## 获得授权后的发布

1. 确认 GitHub 仓库与可见范围，并按授权推送或合并候选提交。
2. 在仓库的 Pages 设置中选择 **GitHub Actions**，验证默认分支与 `github-pages` 环境权限。需要审批时，在部署环境中配置审阅规则。
3. 在明确授权首次发布后，将 Actions 仓库变量 `ENABLE_PAGES_DEPLOY` 设为 `true`，然后在默认分支运行工作流。构建先执行依赖安装、类型检查和内容测试，再生成并上传 `dist/`。
4. 记录发布提交 SHA、工作流地址、最终 URL 和制品。按 [验收清单](acceptance-checklist.md) 的 P5.3 复验线上五栏、详情直达和刷新、资源、搜索、XML、主题和 404。

发布未获授权时保持变量关闭。

## 回滚

发现线上阻塞问题时，可先关闭 `ENABLE_PAGES_DEPLOY`，暂停后续自动发布，已上线版本仍需单独处理。记录故障提交和影响范围。获得回滚授权后，在发布分支用还原提交恢复到已验收的源树，再走同一工作流重新构建和发布。核对目标版本及所有 P5.3 项。首次发布之前没有线上旧版本可供回退。
