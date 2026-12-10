# Docker Compose 源码构建

`docker-compose.yml` 默认从 Docker Hub 拉取 AnyFlows 镜像。需要构建本地源码时，叠加 `docker-compose.build.yml`。 [Docker 镜像部署](https://docs.anyflows.cn/install/docker.html)

## 安装

准备 Linux、Git、OpenSSL、curl、Docker Engine 和 Docker Compose 插件。Compose 使用 host 网络，应用、PostgreSQL 和 Redis 分别监听本机回环端口 8080、5432、6379。启动前确认这些端口空闲。

克隆仓库并检出要构建的版本。

```bash
git clone https://github.com/ChuqiCloud/AnyFlows.git
cd AnyFlows
```

第一条命令生成数据库密码。第二条运行两次，分别生成会话签名密钥和凭据加密密钥。

```bash
openssl rand -hex 24
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

创建 `.env`，并将示例中的占位值替换为刚生成的密码和密钥。

```bash
umask 077
touch .env
chmod 600 .env
vi .env
```

```dotenv
POSTGRES_PASSWORD=replace-with-database-password
AF_AUTH__SESSION_SIGNING_KEY=replace-with-session-signing-key
AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary
AF_CREDENTIAL_ENCRYPTION__KEY=replace-with-credential-encryption-key
AF_TELEMETRY__LEVEL=info
```

构建并启动服务。

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
docker compose ps
curl --fail http://127.0.0.1:8080/readyz
```

构建产物标记为 `anyflows:local`。检出只含源码构建配置的旧版本时，直接运行 `docker compose up -d --build`。服务就绪后，经 SSH 隧道创建管理员，再配置同机反向代理和 HTTPS。 [创建管理员与绑定域名](https://docs.anyflows.cn/install/site.html)

## 配置与数据

保存 `.env` 的备份，保持文件权限为 `0600`。改动环境变量后，用构建时相同的 Compose 文件重建容器。

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d
```

Compose 的 `environment` 字段优先于 `env_file`。更改数据库地址等在 Compose 文件里指定的字段时，修改对应的 Compose 配置。 [配置参考](configuration.md)

PostgreSQL、Redis 和应用的 `/app/data` 分别挂载命名卷。查看配置中的卷名。

```bash
docker compose config --volumes
```

修改已有数据库的密码时，同时更新 PostgreSQL 中的账号密码和 `.env`。

## 停止和升级

`docker compose down` 停止服务并保留数据卷。加上 `-v` 会删除这些卷。

升级前备份 `.env`、数据库和数据卷。检出目标发布标签，按该版本的 Compose 文件重新构建，并检查 `/readyz`。

数据库迁移和版本回退见 [升级与备份](migrations-and-release.md)。
