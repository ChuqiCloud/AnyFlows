# Backup, upgrade and recover

## What to keep before an upgrade

Note the current version and keep the archive and checksum file of that version. The database holds accounts, wallets and channel configuration; the matching credential encryption key lives in the configuration file. Also keep the billing recovery log, image files and the launcher's managed version directory.

For a single Linux machine with SQLite installed as in this handbook, stop the service during a maintenance window and back up:

```bash
sudo install -d -m 0700 /var/backups/anyflows
sudo systemctl stop anyflows
sudo sh -c 'umask 077; tar -czf "/var/backups/anyflows/backup-$(date +%Y%m%d-%H%M%S).tar.gz" -C / etc/anyflows var/lib/anyflows'
sudo systemctl start anyflows
```

Confirm the archive and move it to a controlled backup location. On Windows and macOS started as in this handbook, stop the program and back up **the whole working directory**, including the hidden `.env`. With an external database, also take a consistent backup with the database's own tool.

## Install a new version

Open "System settings → About AnyFlows → Version and updates", check the target version and platform, read the release notes, confirm the backup and run "Download and install". When the launcher from the release package runs the program, it takes over the update after verification and restarts the program. An install that runs the program directly needs a manual restart.

After the upgrade, check `/readyz` and `/api/version`, sign in and make one small model call, then check the log and the wallet. Sites that changed `.env` must restart the launcher before the process picks up the new configuration.

## When an upgrade fails

First note the current version, the target version and the error in the log. If verification failed, download the matching archive again; for permission errors, check whether the service account can write to the data directory. If a database migration already ran at startup, restoring the old version requires checking database compatibility. A full restore returns to the backup point, so keep the failure state and the transactions created since then before deciding how far to roll back.
