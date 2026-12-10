# 选择发行包

如果你已有站点账号，直接看[第一次调用模型](../guide/first-call)。只有准备自己运行 AnyFlows 时才需要下载安装。

## 我该下载哪个文件？

打开 [GitHub Releases](https://github.com/ChuqiCloud/AnyFlows/releases)，选定版本，展开 **Assets**。下载归档和**与归档同名的 `.sha256` 文件**。例如 Linux 服务器用 `…linux-amd64.tar.gz`，校验文件就是 `…linux-amd64.tar.gz.sha256`。

| 设备 | 怎么看架构 | 归档结尾 |
| --- | --- | --- |
| Linux 服务器 | `uname -m` 显示 `x86_64` 或 `aarch64` | `linux-amd64.tar.gz` 或 `linux-arm64.tar.gz` |
| Mac | 苹果菜单 → 关于本机，查看芯片或处理器 | Apple 芯片选 `macos-arm64.tar.gz`，Intel 选 `macos-amd64.tar.gz` |
| Windows | 设置 → 系统 → 系统信息，查看「系统类型」 | x64 选 `windows-amd64.zip`，ARM64 选 `windows-arm64.zip` |

Linux 包需要 glibc 2.36 或更新版本及 OpenSSL 3，例如 Debian 12。macOS 包要求 macOS 15 或更新版本。版本号带 `alpha`、`beta` 或 `rc` 的是预发布版本。首次安装选带启动器的归档；GitHub 自动列出的 **Source code** 是源码。

## 下载以后

- [Windows 或 Mac 上运行](./desktop)，程序和数据都放在本机。
- [Linux 服务器安装](./linux)，服务随系统启动，可用域名对外提供 API。
- [使用 Docker 部署](./docker)，从 Docker Hub 拉取 Linux 容器镜像。

发行包已包含网页控制台。打开控制台和运行程序只需要这一个包。
