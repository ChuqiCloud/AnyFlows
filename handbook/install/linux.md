# 在 Linux 服务器上安装

适用于有 sudo 权限的 Debian 12 或更新的兼容系统，使用 SQLite 和归档自带的 systemd 服务。命令在服务器的 SSH 终端执行。

`uname -m` 显示 `x86_64` 选 amd64 包，`aarch64` 选 arm64 包。

## 下载并核对

从 [Releases](https://github.com/ChuqiCloud/AnyFlows/releases) 下载归档和同名 `.sha256` 文件到同一目录。以下以 `v0.3.0-rc.1` 的 amd64 包为例：

```bash
sha256sum --check anyflows-v0.3.0-rc.1-linux-amd64.tar.gz.sha256
tar -xzf anyflows-v0.3.0-rc.1-linux-amd64.tar.gz
cd anyflows-v0.3.0-rc.1-linux-amd64
```

校验结果应为 `OK`，不通过时重新下载。

## 安装

创建服务账号和目录，把两个可执行文件装到 `/usr/local/libexec/anyflows/`（该目录由 root 拥有、0755）。`/etc/anyflows` 和 `/var/lib/anyflows` 归 `anyflows` 用户、0750，两个数据子目录 0700：

```bash
sudo useradd --system --user-group --home-dir /var/lib/anyflows --no-create-home --shell /usr/sbin/nologin anyflows
sudo install -d -o anyflows -m 0750 /etc/anyflows /var/lib/anyflows
sudo install -d -o anyflows -m 0700 /var/lib/anyflows/billing-wal /var/lib/anyflows/images
sudo install -m 0755 anyflows anyflows-launcher /usr/local/libexec/anyflows/
```

## 配置

生成两个 32 字节随机值，一个用于签发登录会话，一个用于加密上游凭据：

```bash
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

写入 `/etc/anyflows/anyflows.env`（root:anyflows，0640）：

```dotenv
AF_SERVER__BIND=127.0.0.1:8080
AF_DATABASE__URL=sqlite:///var/lib/anyflows/anyflows.db?mode=rwc
AF_AUTH__SESSION_SIGNING_KEY=第一个随机值
AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary
AF_CREDENTIAL_ENCRYPTION__KEY=第二个随机值
AF_BILLING__WAL_DIRECTORY=/var/lib/anyflows/billing-wal
AF_IMAGE_STORAGE__DIRECTORY=/var/lib/anyflows/images
```

备份时把密钥和数据库一起保存。

## 启动

推荐用归档自带的启动器 `anyflows-launcher` 托管主程序。归档里的 systemd 单元已经这样配置，直接安装即可：

```bash
sudo install -m 0644 anyflows.service /etc/systemd/system/anyflows.service
sudo systemctl daemon-reload
sudo systemctl enable --now anyflows
curl --fail http://127.0.0.1:8080/readyz
```

首次启动会建表。`/readyz` 返回成功后继续[创建管理员](./site)。启动失败时用 `sudo journalctl -u anyflows -n 100 --no-pager` 查看错误。

## 启动器

发行包里有 `anyflows` 和 `anyflows-launcher` 两个可执行文件，官方部署方式都由启动器托管主程序。

- **在线更新**：控制台「系统设置 → 关于 AnyFlows → 系统版本与更新」里的「下载并安装」由启动器完成。它等主程序退出后装入已校验的新版本，再自动拉起主程序，不需要手动重启。
- **崩溃自愈**：主程序异常退出后自动重启。连续失败 5 次会停止重试并把状态置为 `failed`，避免无限重启循环。
- **优雅停止**：停止启动器会先通知主程序优雅退出，再结束进程。
- **就绪检查**：主程序在超时时间内没有报告就绪，状态标记为 `unhealthy`。

启动器自己不会被自动替换或升级，需要升级时用新版发行包手动替换。启动器的状态目录默认是启动目录下的 `.anyflows-launcher`，重装时保留它。

可以直接运行 `anyflows` 裸启动，但网页端「下载并安装」不会自动重启进程，需要手动重启服务。启动器的完整参数见 `anyflows-launcher --help`。
