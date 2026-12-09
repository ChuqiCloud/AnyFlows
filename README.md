# AnyFlows

[English](README.en.md) · [中文手册](https://docs.anyflows.cn) · [技术文档](docs/README.md) · [版本下载](https://github.com/ChuqiCloud/AnyFlows/releases)

AnyFlows 是一个可自行部署的 AI API 网关。将不同厂商的模型接入同一服务，为应用统一提供 API Key、模型路由、额度管理和调用记录。

## 主要功能

- 支持 OpenAI Chat、OpenAI Responses、Anthropic Messages 和 Gemini GenerateContent，以及四类协议之间的请求与响应转换。
- 支持流式响应、工具调用和连续对话，保留可转换的历史内容与用量信息。
- 管理渠道、密钥池和账号池，按模型能力与渠道状态分配请求。
- 管理用户、分组、API Key、模型权限、价格和额度。
- 查看调用日志、用量、费用及模型和渠道的运行情况。
- 内置 Next 管理前端，支持切换到外部静态模板。
- 支持 SQLite、PostgreSQL、MySQL，可接入 Redis 共享限流等状态。

本仓库提供可独立部署的社区版。

## 致谢与社区赞助

感谢以下伙伴对 AnyFlows 的支持。

<!-- Brand logos belong to their respective owners. Source: https://acmecloud.cn/partners -->
<table>
  <tr>
    <td align="center" width="50%">
      <a href="https://chuqiyun.com/">
        <img src="docs/assets/sponsors/chuqicloud.png" alt="初七云" height="48">
      </a>
      <p><strong><a href="https://chuqiyun.com/">初七云</a> · 云计算支持</strong></p>
      <p>专注云计算服务，为 AnyFlows 提供云计算资源支持。</p>
    </td>
    <td align="center" width="50%">
      <a href="https://www.mefrp.com/">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/assets/sponsors/mefrp-dark.svg">
          <source media="(prefers-color-scheme: light)" srcset="docs/assets/sponsors/mefrp-light.svg">
          <img src="docs/assets/sponsors/mefrp-light.svg" alt="幻缘映射（ME Frp）" height="48">
        </picture>
      </a>
      <p><strong><a href="https://www.mefrp.com/">幻缘映射（ME Frp）</a> · 社区赞助</strong></p>
      <p>免费、公益的内网穿透服务，支持远程访问、游戏联机与开发调试。</p>
    </td>
  </tr>
</table>

## 二进制部署

可从发布页下载 Linux amd64/arm64、Windows amd64/arm64、macOS amd64/arm64 构建包。包内包含主程序、启动器和 Next 前端，运行时不需要 Rust 或 Node.js。默认通过启动器运行并开启在线更新，也支持直接运行主程序。

从 [Releases](https://github.com/ChuqiCloud/AnyFlows/releases) 下载与操作系统、CPU 架构匹配的归档及对应 `.sha256` 文件。Linux 和 macOS 使用 tar.gz，Windows 使用 ZIP；Beta 为测试版。

在下载目录校验并解压。将 `版本号` 替换为实际版本，保留预发布后缀：

```bash
PACKAGE='anyflows-v版本号-linux-amd64'
sha256sum --check "$PACKAGE.tar.gz.sha256"
tar -xzf "$PACKAGE.tar.gz"
cd "$PACKAGE"
```

上例使用 Linux amd64 包；ARM64 Linux 将文件名中的 `amd64` 换为 `arm64`。

按 [二进制部署](docs/deployment-and-configuration.md) 创建服务用户、配置数据库和密钥，再通过 systemd 启动。单机可使用 SQLite，默认监听 `127.0.0.1:8080`。首次访问通过 SSH 隧道创建管理员，然后配置域名和 HTTPS。

其他部署方式见 [Docker Compose](docs/docker-compose.md) 和 [多节点部署](docs/multi-node-deployment.md)。

## 开始使用

1. 在控制台完成初始化并创建管理员。
2. 添加渠道和凭据，配置可用模型、路由与价格。
3. 创建用户 API Key，在客户端填写服务地址、密钥和模型名。
4. 发起请求，在调用日志中查看结果和用量。站点 `/api` 页面提供接口目录和在线调试。

OpenAI 兼容客户端通常使用 `https://api.example.com/v1` 作为 Base URL；会自动追加 `/v1` 的客户端填写站点根地址。协议与参数说明见 [对话协议兼容](docs/conversation-compatibility.md)。

## 文档

系统请求处理、路由、计费与部署架构见 [系统能力与架构说明](docs/project-strengths.md)。该文档标明当前能力依据及未发布功能的状态。

配置和升级见 [配置参考](docs/configuration.md)、[升级与备份](docs/migrations-and-release.md)、[版本检测与手动在线升级](docs/online-updates.md)。账号、渠道及开发参考见 [文档目录](docs/README.md)。

## 参与开发

后端使用 Rust、Axum 和 SeaORM；前端使用 React 和 TypeScript。从 `main` 创建分支并提交 Pull Request。开发环境和检查命令见 [贡献指南](CONTRIBUTING.md)。

## 许可证

本项目采用 [GNU AGPL v3](LICENSE)。
