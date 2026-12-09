# 在 Linux 服务器上安装

以下步骤适用于有 sudo 权限的 Debian 12 或更新的兼容系统，使用 SQLite 和归档自带的 systemd 服务。命令在服务器的 SSH 终端执行。

## 下载并核对安装包

```bash
sudo apt update
sudo apt install -y ca-certificates curl openssl tar
uname -m
```

`x86_64` 选 `amd64`，`aarch64` 选 `arm64`。在 [Releases](https://github.com/ChuqiCloud/AnyFlows/releases) 选定版本。以下以已经发布的 `v0.3.0-rc.1` 和 amd64 为例，在一个空的下载目录运行。

```bash
VERSION=v0.3.0-rc.1
PACKAGE="anyflows-$VERSION-linux-amd64"
RELEASE="https://github.com/ChuqiCloud/AnyFlows/releases/download/$VERSION"
curl -fLO "$RELEASE/$PACKAGE.tar.gz" &&
  curl -fLO "$RELEASE/$PACKAGE.tar.gz.sha256" &&
  sha256sum --check "$PACKAGE.tar.gz.sha256" &&
  tar -xzf "$PACKAGE.tar.gz" &&
  cd "$PACKAGE"
```

看到 `OK` 后，输入 `ls` 应能看到 `anyflows`、`anyflows-launcher` 和 `anyflows.service`。

## 安装程序并准备数据目录

```bash
id anyflows >/dev/null 2>&1 || sudo useradd --system --user-group --home-dir /var/lib/anyflows --no-create-home --shell /usr/sbin/nologin anyflows
sudo install -d -o root -g root -m 0755 /usr/local/libexec/anyflows
sudo install -d -o root -g anyflows -m 0750 /etc/anyflows
sudo install -d -o anyflows -g anyflows -m 0750 /var/lib/anyflows
sudo install -d -o anyflows -g anyflows -m 0700 /var/lib/anyflows/billing-wal /var/lib/anyflows/images
sudo install -m 0755 anyflows anyflows-launcher /usr/local/libexec/anyflows/
```

## 填写配置

运行下面的命令**两次**，得到两个不同的值。第一个用于签发登录会话，第二个用于加密上游凭据。备份时把密钥和数据库一起保存。

```bash
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

```bash
sudo touch /etc/anyflows/anyflows.env
sudo chown root:anyflows /etc/anyflows/anyflows.env
sudo chmod 0640 /etc/anyflows/anyflows.env
sudoedit /etc/anyflows/anyflows.env
```

首次安装时写入以下内容，把两处中文占位符替换为刚生成的值后保存。

```dotenv
AF_SERVER__BIND=127.0.0.1:8080
AF_DATABASE__URL=sqlite:///var/lib/anyflows/anyflows.db?mode=rwc
AF_AUTH__SESSION_SIGNING_KEY=第一个随机值
AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary
AF_CREDENTIAL_ENCRYPTION__KEY=第二个随机值
AF_BILLING__WAL_DIRECTORY=/var/lib/anyflows/billing-wal
AF_IMAGE_STORAGE__DIRECTORY=/var/lib/anyflows/images
```

## 启动并检查

```bash
sudo install -m 0644 anyflows.service /etc/systemd/system/anyflows.service
sudo systemctl daemon-reload
sudo systemctl enable --now anyflows
sudo systemctl --no-pager status anyflows
curl --fail http://127.0.0.1:8080/readyz
```

首次启动会建表。服务状态为 `active (running)` 且 `/readyz` 返回成功后，继续[创建管理员](./site)。启动失败时，运行 `sudo journalctl -u anyflows -n 100 --no-pager` 查看具体错误。
