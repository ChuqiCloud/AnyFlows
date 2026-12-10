# Docker 部署

Docker Hub 提供 AnyFlows 的 amd64 和 arm64 镜像，Docker 会按服务器架构拉取对应版本。稳定版可使用 `latest`，预发布版使用完整版本标签，例如 `v0.3.0-rc.1`。查看 [Docker Hub 上的版本标签](https://hub.docker.com/r/mryunqi/anyflows/tags)。

## 准备 Linux 服务器

在 Linux 主机上安装 Docker Engine、Docker Compose 插件、Git、OpenSSL 和 curl。这个 Compose 文件使用 host 网络，AnyFlows、PostgreSQL 和 Redis 会在本机回环地址上分别使用 8080、5432 和 6379 端口。启动前确认这些端口空闲。

## 配置并启动

获取部署文件并生成数据库密码和服务密钥：

```bash
git clone --depth 1 https://github.com/ChuqiCloud/AnyFlows.git
cd AnyFlows
sh scripts/deploy/init-env.sh
```

编辑生成的 `.env`，加入要运行的 Docker Hub 镜像标签。将示例标签替换成 Docker Hub 上实际可用的版本：

```dotenv
ANYFLOWS_IMAGE=mryunqi/anyflows:v0.3.0-rc.1
```

检查 Compose 配置、拉取镜像并启动服务：

```bash
docker compose --env-file .env -f docker-compose.hub.yml config --quiet
docker compose --env-file .env -f docker-compose.hub.yml pull
docker compose --env-file .env -f docker-compose.hub.yml up -d
docker compose --env-file .env -f docker-compose.hub.yml ps
docker compose --env-file .env -f docker-compose.hub.yml logs --tail 100 app
curl --fail http://127.0.0.1:8080/readyz
```

容器就绪后，按[管理员与域名配置](./site)创建管理员，并在同一台 Linux 主机上配置反向代理和 HTTPS。应用只监听 `127.0.0.1:8080`，Compose 不向外网发布数据库和 Redis 端口。

## 更新版本

备份数据库和计费 WAL，编辑 `.env` 中的 `ANYFLOWS_IMAGE`，填入目标版本后拉取并重建应用容器：

```bash
docker compose --env-file .env -f docker-compose.hub.yml pull app
docker compose --env-file .env -f docker-compose.hub.yml up -d --no-build app
docker compose --env-file .env -f docker-compose.hub.yml ps
curl --fail http://127.0.0.1:8080/readyz
```

回退前先确认旧版能使用当前的数据库结构和配置。兼容时，把 `ANYFLOWS_IMAGE` 改回上一版本，再执行上面的命令。如果数据库迁移后与旧版不兼容，部署修复版本，或用升级前的备份恢复兼容的版本、配置和数据。详见[备份、更新与恢复](./upgrade)。

容器部署只提供版本检查。升级时通过更改镜像标签重新部署。源码构建方式见[仓库的 Docker Compose 说明](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/docker-compose.md)。

## 数据与停止

PostgreSQL、Redis 和计费 WAL 分别写入 `postgres-data`、`redis-data` 和 `billing-wal` 命名卷。备份这些卷中的数据及 `.env` 文件。停止服务并保留数据：

```bash
docker compose --env-file .env -f docker-compose.hub.yml down
```

执行 `down -v` 会删除命名卷中的数据库、Redis 和 WAL 数据。本配置用于单机部署；跨主机运行时需为各节点配置共享数据库、Redis 和负载均衡。
