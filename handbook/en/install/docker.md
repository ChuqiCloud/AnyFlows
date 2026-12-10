# Deploy with Docker

Docker Hub provides amd64 and arm64 images. Docker selects the image for the server's architecture. Stable releases also have the `latest` tag. Use the full version tag for a pre-release, such as `v0.3.0-rc.1`. See the [Docker Hub tags](https://hub.docker.com/r/mryunqi/anyflows/tags).

## Prepare a Linux server

Install Docker Engine, the Docker Compose plugin, Git, OpenSSL and curl on a Linux host. This Compose file uses host networking and binds AnyFlows, PostgreSQL and Redis to loopback ports 8080, 5432 and 6379. Keep those ports free.

## Configure and start

Get the deployment files and generate a database password and service keys:

```bash
git clone --depth 1 https://github.com/ChuqiCloud/AnyFlows.git
cd AnyFlows
sh scripts/deploy/init-env.sh
```

Edit the generated `.env` file and set the Docker Hub image tag to run. Replace the example with a version available on Docker Hub:

```dotenv
ANYFLOWS_IMAGE=mryunqi/anyflows:v0.3.0-rc.1
```

Check the Compose configuration, pull the image and start the services:

```bash
docker compose --env-file .env -f docker-compose.hub.yml config --quiet
docker compose --env-file .env -f docker-compose.hub.yml pull
docker compose --env-file .env -f docker-compose.hub.yml up -d
docker compose --env-file .env -f docker-compose.hub.yml ps
docker compose --env-file .env -f docker-compose.hub.yml logs --tail 100 app
curl --fail http://127.0.0.1:8080/readyz
```

Once the container is ready, [create the administrator account and configure the domain](./site), then set up a reverse proxy and HTTPS on the same Linux host. The app listens on `127.0.0.1:8080`. Compose does not publish the database or Redis ports externally.

## Upgrade

Back up the database and billing WAL. Change `ANYFLOWS_IMAGE` in `.env` to the target version, then pull the image and recreate the app container:

```bash
docker compose --env-file .env -f docker-compose.hub.yml pull app
docker compose --env-file .env -f docker-compose.hub.yml up -d --no-build app
docker compose --env-file .env -f docker-compose.hub.yml ps
curl --fail http://127.0.0.1:8080/readyz
```

Before rolling back, check that the previous version supports the current database schema and configuration. If it does, set `ANYFLOWS_IMAGE` to the previous version and run the commands above. If a migration made the schema incompatible, deploy a fixed release or restore a compatible version, configuration and data from your pre-upgrade backups. See [Backup, upgrade and recovery](./upgrade).

Containers report available versions but do not replace their own binaries. Change the image tag to upgrade. For a source build, see the [repository's Docker Compose guide](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/docker-compose.md).

## Data and shutdown

PostgreSQL, Redis and billing WAL use the `postgres-data`, `redis-data` and `billing-wal` named volumes. Back up these volumes and the `.env` file. Stop the services and keep their data:

```bash
docker compose --env-file .env -f docker-compose.hub.yml down
```

Running `down -v` deletes the database, Redis and WAL volumes. This Compose file runs on one host. Multi-host deployments need shared database and Redis services and load balancing.
