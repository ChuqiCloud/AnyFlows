# Install on a Linux server

These steps target Debian 12 or a newer compatible system with sudo access, using SQLite and the systemd service shipped in the archive. Run the commands in an SSH terminal on the server.

`uname -m` printing `x86_64` means the amd64 package, `aarch64` means arm64.

## Download and verify

Download the archive and the `.sha256` file with the same name from [Releases](https://github.com/ChuqiCloud/AnyFlows/releases) into one directory. The example uses the amd64 package of `v0.3.0-rc.2`:

```bash
sha256sum --check anyflows-v0.3.0-rc.2-linux-amd64.tar.gz.sha256
tar -xzf anyflows-v0.3.0-rc.2-linux-amd64.tar.gz
cd anyflows-v0.3.0-rc.2-linux-amd64
```

The check must print `OK`. Download again if it fails.

## Install

Create the service account and directories, and install both executables into `/usr/local/libexec/anyflows/` (owned by root, 0755). `/etc/anyflows` and `/var/lib/anyflows` belong to the `anyflows` user with 0750, and the two data subdirectories use 0700:

```bash
sudo useradd --system --user-group --home-dir /var/lib/anyflows --no-create-home --shell /usr/sbin/nologin anyflows
sudo install -d -o anyflows -m 0750 /etc/anyflows /var/lib/anyflows
sudo install -d -o anyflows -m 0700 /var/lib/anyflows/billing-wal /var/lib/anyflows/images
sudo install -m 0755 anyflows anyflows-launcher /usr/local/libexec/anyflows/
```

## Configure

Generate two 32-byte random values: one signs login sessions, the other encrypts upstream credentials.

```bash
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

Write `/etc/anyflows/anyflows.env` (root:anyflows, 0640):

```dotenv
AF_SERVER__BIND=127.0.0.1:8080
AF_DATABASE__URL=sqlite:///var/lib/anyflows/anyflows.db?mode=rwc
AF_AUTH__SESSION_SIGNING_KEY=first random value
AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary
AF_CREDENTIAL_ENCRYPTION__KEY=second random value
AF_BILLING__WAL_DIRECTORY=/var/lib/anyflows/billing-wal
AF_IMAGE_STORAGE__DIRECTORY=/var/lib/anyflows/images
```

Back up the keys together with the database.

## Start

Run the program through the bundled launcher `anyflows-launcher`. The systemd unit in the archive is already configured that way:

```bash
sudo install -m 0644 anyflows.service /etc/systemd/system/anyflows.service
sudo systemctl daemon-reload
sudo systemctl enable --now anyflows
curl --fail http://127.0.0.1:8080/readyz
```

The first start creates the tables. Once `/readyz` succeeds, continue with [Admin and domain](./site). If it fails to start, run `sudo journalctl -u anyflows -n 100 --no-pager` to read the error.

## The launcher

The release contains two executables, `anyflows` and `anyflows-launcher`, and the supported deployment runs the program through the launcher.

- **Online updates**: "Download and install" under "System settings → About AnyFlows → Version and updates" is performed by the launcher. It waits for the program to exit, installs the verified new version and starts it again, with no manual restart.
- **Crash recovery**: the program is restarted after an abnormal exit. After five consecutive failures the launcher stops retrying and marks the state `failed`, so it never loops forever.
- **Graceful stop**: stopping the launcher notifies the program to exit cleanly first.
- **Readiness check**: if the program does not report ready within the timeout, the state is marked `unhealthy`.

The launcher never replaces or upgrades itself; replace it manually with a newer release. Its state directory is `.anyflows-launcher` in the start directory, and you keep it when reinstalling.

Running `anyflows` directly is supported, but the web "Download and install" will not restart the process, so you restart the service yourself. Run `anyflows-launcher --help` for the full options.
