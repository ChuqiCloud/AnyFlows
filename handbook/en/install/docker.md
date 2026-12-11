# Deploy with Docker

Docker Compose runs AnyFlows, PostgreSQL and Redis on one Linux host. The AnyFlows image supports amd64 and arm64.

## Prepare a Linux server

Install Docker Engine, the Docker Compose plugin, OpenSSL and curl. Compose uses host networking. AnyFlows, PostgreSQL and Redis listen on loopback ports 8080, 5432 and 6379. Keep those ports free.

## Configure and start

Create a deployment directory and download `docker-compose.yml`.

```bash
mkdir -p anyflows
cd anyflows
curl -fLO https://raw.githubusercontent.com/ChuqiCloud/AnyFlows/main/docker-compose.yml
```

Generate a database password. Run the second command twice to create one key for signing sessions and another for encrypting credentials.

```bash
openssl rand -hex 24
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

Run `umask 077` in the same directory, then create `.env` in your editor and fill in the password and keys. The example pins `v0.3.0-rc.2`. Once a stable image is available, you can omit `ANYFLOWS_IMAGE` to use the default `latest` tag. [Docker Hub tags](https://hub.docker.com/r/mryunqi/anyflows/tags)

```dotenv
ANYFLOWS_IMAGE=mryunqi/anyflows:v0.3.0-rc.2
POSTGRES_PASSWORD=replace-with-database-password
AF_AUTH__SESSION_SIGNING_KEY=replace-with-session-signing-key
AF_CREDENTIAL_ENCRYPTION__KEY=replace-with-credential-encryption-key
```

Start the services and check readiness on the server.

```bash
docker compose up -d
docker compose ps
curl --fail http://127.0.0.1:8080/readyz
```

The first start creates the database tables. If the app stays unready, check `docker compose logs --tail 100 app`. Once it is ready, use an SSH tunnel to create the administrator account, then set up an HTTPS reverse proxy on the same host. [Admin and domain](./site)

## Upgrade

Back up `.env`, the database and the data volumes, and record the current image tag. Set `ANYFLOWS_IMAGE` to the target version, then pull the image and update the app container.

```bash
docker compose pull app
docker compose up -d app
curl --fail http://127.0.0.1:8080/readyz
```

Before rolling back, check that the previous version supports the current database schema and configuration. If it does, set `ANYFLOWS_IMAGE` to the previous version and run the commands above. If the schema is incompatible, restore the previous release, configuration and data from your pre-upgrade backup. [Backups and upgrades](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/migrations-and-release.md)

## Data and shutdown

PostgreSQL and Redis use the `postgres-data` and `redis-data` named volumes. The `billing-wal` volume mounts at `/app/data` and holds the billing WAL and app files. `docker compose down` stops the services and keeps the volumes. `docker compose down -v` deletes them.

To build your own image, use the repository's build configuration. [Build with Docker Compose](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/docker-compose.md)
