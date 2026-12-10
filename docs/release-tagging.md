# 版本与发布

公开版本遵循 [Semantic Versioning 2.0.0](https://semver.org/)，标签以 `v` 开头：

| 阶段 | 示例 | 用途 |
| --- | --- | --- |
| Alpha | `v0.3.0-alpha.1` | 早期预览，接口和配置可能调整 |
| Beta | `v0.3.0-beta.1` | 功能测试与部署验证 |
| RC | `v0.3.0-rc.1` | 发布候选版本，处理阻塞问题 |
| 正式版 | `v0.3.0` | 稳定发行 |

预发布序号从 `1` 开始，同阶段递增；进入下一阶段重新从 `1` 开始。正式版之后递增版本号，不复用原版本的预发布序列。

兼容功能递增次版本号，缺陷修复递增修订号，不兼容变更递增主版本号。项目处于 `0.y.z` 阶段时，不兼容变更递增次版本号，并在说明中列出兼容范围。

## 社区发布

1. 更新 workspace、工作区依赖和 OpenAPI 版本，填写 `CHANGELOG.md`，说明迁移、配置及兼容性变化。版本字段不带 `v`。
2. 确认发布变更已合入 GitHub `main`，相关检查通过，版本字段与变更记录一致。
3. 在 `main` 对应提交创建附注标签，核对仓库地址、版本号和标签指向后，仅推送该标签。
4. 确认 `Publish public release` 和 `Publish Docker image` 工作流成功；发布说明与变更记录一致，归档、SHA-256 附件和 Docker Hub 版本镜像齐全。

原生包工作流构建 Linux、Windows、macOS 的 amd64 与 arm64 版本，包含主程序、启动器和内置 Next 前端，并发布 SHA-256 校验文件。Docker 工作流为每个版本标签构建 Linux amd64 和 arm64 镜像，并发布多架构版本标签；仅正式版更新 `latest`。Linux 原生包固定使用 Debian Bookworm，要求 glibc 2.36 或更新版本及 OpenSSL 3。Alpha、Beta 和 RC 标记为 Pre-release，正式版设为 Latest。合并 PR 不会自动创建标签或 Release。

## 更新说明与索引

`CHANGELOG.md` 按新增、改进、修复、安全更新和升级兼容说明组织。每条更新末尾附对应的公开 GitHub PR 链接，格式为 `([#编号](https://github.com/ChuqiCloud/AnyFlows/pull/编号))`；涉及多个 PR 时逐一列出，没有 PR 的直接提交则使用对应公开 commit 链接。索引必须指向实现该项更新的公开变更，并在发布前逐项确认链接和内容对应。

附注标签使用 `AnyFlows v版本号` 作为首行，正文与该版本的 `CHANGELOG.md` 条目保持一致，保留逐条索引和完整变更比较链接。GitHub Release 正文由发布工作流提取该版本的变更记录，逐条索引必须在打标签前写入源码。说明聚焦用户可见行为、影响范围和升级兼容性，不加入检查结果、流水线状态或操作过程。

## 已发布版本

标签和已发布产物不可覆盖；修复使用新的版本号。

首次构建因工具链或构建环境问题失败，且该版本尚未发布时，可在 GitHub `main` 修复对应工作流，再手动运行 `Publish public release` 或 `Publish Docker image`，填写原标签。工作流校验并固定该标签的源码提交，再构建发行包或镜像。已推送但早于 Docker 工作流创建的标签，且 Docker Hub 尚无该镜像标签时，可通过 `Publish Docker image` 手动发布。已发布版本不能通过发行入口覆盖；程序源码变更仍需使用新版本号。

标签检查由 [`verify-release-tag.sh`](../tools/ci/verify-release-tag.sh) 执行；仅允许 `alpha`、`beta`、`rc` 预发布阶段，不接受零序号、日期后缀或构建元数据。
