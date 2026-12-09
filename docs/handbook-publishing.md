# 发布中文文档站

站点正文在 `handbook/`。修改页面后提 PR，流水线会生成接口目录、构建静态网站，并用桌面和手机尺寸验证首页、搜索和阅读链接。预览截图位于检查附件 `handbook-preview`。

## 首次发布

1. 在 GitHub 仓库 Settings → Pages → Build and deployment 选择 **GitHub Actions**。
2. 文档进入 `main` 后，在 Actions 中打开「中文文档站」，需要时点击 **Run workflow**，选择 `main`。
3. 发布成功后，打开任务给出的 Pages 地址。未绑定自有域名时，地址为 `https://chuqicloud.github.io/AnyFlows/`。

## 绑定文档域名

先按 GitHub 的提示在账号或组织 Pages 设置中验证域名所有权。在仓库 Settings → Pages 的 **Custom domain** 填 `docs.anyflows.cn`。在 DNS 控制台为 `docs` 添加 CNAME，目标填 `chuqicloud.github.io`，记录值只填主机名。证书签发完毕后启用 **Enforce HTTPS**。

再次运行「中文文档站」。工作流读取 Pages 当前地址，为项目路径或自定义域名生成正确的资源链接。打开首页、站内搜索和一篇内页检查结果。业务域名 `www.anyflows.cn` 继续指向 AnyFlows 服务。

[GitHub Pages 自定义域名说明](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
