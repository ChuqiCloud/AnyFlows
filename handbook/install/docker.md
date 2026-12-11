# Docker 部署

Docker Compose 在同一台 Linux 主机上运行 AnyFlows、PostgreSQL 和 Redis。AnyFlows 镜像支持 amd64 和 arm64。

## 准备 Linux 服务器

安装 Docker Engine、Docker Compose 插件、OpenSSL 和 curl。Compose 使用 host 网络，三个服务分别监听本机回环地址的 8080、5432 和 6379 端口。启动前确认这些端口空闲。

## 配置并启动

新建部署目录并下载 `docker-compose.yml`。

```bash
mkdir -p anyflows
cd anyflows
curl -fLO https://raw.githubusercontent.com/ChuqiCloud/AnyFlows/main/docker-compose.yml
```

第一条命令生成数据库密码。第二条运行两次，分别生成会话签名密钥和凭据加密密钥。

```bash
openssl rand -hex 24
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

在同一目录运行 `umask 077`，用编辑器新建 `.env`，填入刚生成的密码和密钥。示例使用 `v0.3.0-rc.2`。发布稳定版后，也可以省略 `ANYFLOWS_IMAGE`，使用默认的 `latest`。 [Docker Hub 镜像标签](https://hub.docker.com/r/mryunqi/anyflows/tags)

```dotenv
ANYFLOWS_IMAGE=mryunqi/anyflows:v0.3.0-rc.2
POSTGRES_PASSWORD=替换为数据库密码
AF_AUTH__SESSION_SIGNING_KEY=替换为会话签名密钥
AF_CREDENTIAL_ENCRYPTION__KEY=替换为凭据加密密钥
```

启动服务并在服务器上检查就绪状态。

```bash
docker compose up -d
docker compose ps
curl --fail http://127.0.0.1:8080/readyz
```

首次启动需要建表。一直无法就绪时，运行 `docker compose logs --tail 100 app` 查看错误。服务就绪后，通过 SSH 隧道创建管理员，再在同一台主机上配置反向代理和 HTTPS。 [管理员与域名](./site)

## 更新版本

备份 `.env`、数据库及数据卷，记录当前镜像标签。把 `.env` 中的 `ANYFLOWS_IMAGE` 改成目标版本，再拉取镜像并更新应用容器。

```bash
docker compose pull app
docker compose up -d app
curl --fail http://127.0.0.1:8080/readyz
```

回退前先确认旧版能使用当前的数据库结构和配置。兼容时，把 `ANYFLOWS_IMAGE` 改回上一版本，再执行上面的命令。数据库结构不兼容时，用升级前的备份恢复旧版配置和数据。 [升级与备份](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/migrations-and-release.md)

## 数据与停止

PostgreSQL 和 Redis 分别使用 `postgres-data` 和 `redis-data` 命名卷。`billing-wal` 卷挂载到应用的 `/app/data`，保存计费 WAL 和应用文件。`docker compose down` 停止服务并保留数据卷，`docker compose down -v` 会删除这些卷。

从源码构建镜像时使用仓库中的构建配置。 [Docker Compose 源码构建](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/docker-compose.md)
