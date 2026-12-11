# 在自己的电脑上启动

选一个长期保留的文件夹。首次启动会在这个目录里创建数据库和运行数据，之后每次都从同一目录启动。

## Windows

解压 ZIP 包，进入有 `start.cmd` 的那层目录。ARM64 机器下载 `windows-arm64.zip`。

生成两个 32 字节随机值，一个用于签发登录会话，一个用于加密上游凭据。运行两次，每次得到一个不同的值：

```powershell
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
```

在同目录新建 `.env`，写入以下内容并替换两处占位符。已有 `.env` 时保留原文件，覆盖会让已保存的上游凭据无法解密。

```dotenv
AF_SERVER__BIND=127.0.0.1:8080
AF_DATABASE__URL=sqlite://anyflows.db?mode=rwc
AF_AUTH__SESSION_SIGNING_KEY=第一个随机值
AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary
AF_CREDENTIAL_ENCRYPTION__KEY=第二个随机值
```

启动：

```powershell
.\start.cmd
```

## macOS

Apple 芯片用 `macos-arm64.tar.gz`，Intel 机器用 `macos-amd64.tar.gz`。校验并解压后进入目录：

```bash
shasum -a 256 -c anyflows-v0.3.0-rc.2-macos-arm64.tar.gz.sha256
tar -xzf anyflows-v0.3.0-rc.2-macos-arm64.tar.gz
cd anyflows-v0.3.0-rc.2-macos-arm64
```

用 `openssl rand -base64 32 | tr '+/' '-_' | tr -d '='` 生成两个随机值，在含 `start.sh` 的目录新建 `.env`，写入与 Windows 相同的五项配置，然后启动：

```bash
./start.sh
```

## 启动器

`start.cmd` 和 `start.sh` 都是启动器 `anyflows-launcher` 的入口，推荐用它托管主程序。

- **在线更新**：控制台「系统设置 → 关于 AnyFlows → 系统版本与更新」里的「下载并安装」由启动器完成。它等主程序退出后装入已校验的新版本，再自动拉起主程序，不需要手动重启。
- **崩溃自愈**：主程序异常退出后自动重启。连续失败 5 次会停止重试，避免无限重启循环。
- **优雅停止**：停止启动器会先通知主程序优雅退出。在启动它的窗口按 Ctrl+C 即停止服务。

启动器自己不会被自动替换或升级，需要升级时用新版发行包手动替换。状态目录是启动目录下的 `.anyflows-launcher`，重装时保留它。

可以直接运行 `anyflows` 裸启动，但网页端「下载并安装」不会自动重启进程，需要手动重启。启动器的完整参数见 `anyflows-launcher --help`。

## 确认已启动

保持终端窗口打开，浏览器访问 `http://127.0.0.1:8080/readyz`。收到成功响应后打开 `http://127.0.0.1:8080`，进入控制台创建管理员。

再次运行时直接执行启动脚本，保留 `.env`、数据库和数据目录。

[下一步：接入第一个渠道](../admin/channel)
