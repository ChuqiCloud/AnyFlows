# AnyFlows 文档

初次使用请阅读[中文手册](https://docs.anyflows.cn)。首次部署也可直接查看[二进制安装步骤](deployment-and-configuration.md)。维护文档站请参阅[发布与域名设置](handbook-publishing.md)。

| 文档 | 内容 |
| --- | --- |
| [系统能力与架构说明](project-strengths.md) | 请求处理、路由、计费、部署架构与功能状态 |
| [二进制部署](deployment-and-configuration.md) | 下载、校验、手动配置、systemd 和初始化 |
| [Docker Hub 镜像部署](https://docs.anyflows.cn/install/docker.html) | Docker Hub 多架构镜像与 Compose 启停、升级 |
| [Docker Compose 源码构建](docker-compose.md) | 从源码构建容器、配置和数据卷 |
| [多节点部署](multi-node-deployment.md) | 共享依赖、负载均衡和升级顺序 |
| [配置参考](configuration.md) | 环境变量、密钥和代理 |
| [升级与备份](migrations-and-release.md) | 数据备份、迁移、升级和回退 |
| [账号与 API](authentication-and-access.md) | 登录、API Key、主体认证和接口调试 |
| [系统 API Token](personal-access-tokens.md) | 脚本认证、权限、有效期和应急撤销 |
| [插件开发](plugin-development.md) | 支持范围、完整示例、自定义模块接入和打包 |
| [插件安装与运维](plugin-sidecars.md) | 上传安装、升级回滚、多节点状态、卸载和故障排查 |
| [插件协议参考](plugin-protocol-reference.md) | Manifest、JSON Lines 请求响应、包格式和签名规则 |
| [插件动作确认](plugin-actions.md) | 渠道监控目标启停提案、管理员确认和接口权限 |
| [渠道配置](channels.md) | 客户端档案、代理池和 NVIDIA 上游 |
| [模型价格](model-pricing.md) | 按次收费、倍率和公开参考价 |
| [渠道质量评分](channel-routing.md) | 成功率与延迟、模型隔离、软避让和可选上游价值配置 |
| [对话协议](conversation-compatibility.md) | 四类协议转换、历史回放和兼容范围 |
| [运行状态](runtime-status.md) | 节点、依赖健康和用量统计 |
| [前端开发](frontend-template-development.md) | 静态模板、构建扩展和接口约定 |
| [版本规范](release-tagging.md) | 版本阶段、标签与社区发布 |

开发环境、渠道适配和检查命令见 [贡献指南](../CONTRIBUTING.md)。

- [版本检测与手动在线升级](online-updates.md)：部署识别、发行包匹配、二进制更新与容器更新边界。
