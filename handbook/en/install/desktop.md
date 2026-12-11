# Start on your own computer

Pick a folder you will keep. The first start creates the database and runtime data there, and you start from the same folder every time afterwards.

## Windows

Unzip the archive and enter the folder that contains `start.cmd`. ARM64 machines download `windows-arm64.zip`.

Generate two 32-byte random values: one signs login sessions, the other encrypts upstream credentials. Run this twice, once for each value:

```powershell
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
```

Create `.env` in the same folder with the following content and replace the two placeholders. If `.env` already exists, keep it: overwriting makes saved upstream credentials undecryptable.

```dotenv
AF_SERVER__BIND=127.0.0.1:8080
AF_DATABASE__URL=sqlite://anyflows.db?mode=rwc
AF_AUTH__SESSION_SIGNING_KEY=first random value
AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary
AF_CREDENTIAL_ENCRYPTION__KEY=second random value
```

Start the service:

```powershell
.\start.cmd
```

## macOS

Apple silicon uses `macos-arm64.tar.gz`, Intel machines use `macos-amd64.tar.gz`. Verify, extract and enter the folder:

```bash
shasum -a 256 -c anyflows-v0.3.0-rc.2-macos-arm64.tar.gz.sha256
tar -xzf anyflows-v0.3.0-rc.2-macos-arm64.tar.gz
cd anyflows-v0.3.0-rc.2-macos-arm64
```

Generate two random values with `openssl rand -base64 32 | tr '+/' '-_' | tr -d '='`, create `.env` next to `start.sh` with the same five settings as on Windows, then start:

```bash
./start.sh
```

## The launcher

`start.cmd` and `start.sh` are both entry points for `anyflows-launcher`. Running the program through the launcher is the recommended way.

- **Online updates**: "Download and install" under "System settings → About AnyFlows → Version and updates" is performed by the launcher. It waits for the program to exit, installs the verified new version and starts it again, with no manual restart.
- **Crash recovery**: the program is restarted after an abnormal exit. After five consecutive failures the launcher stops retrying, so it never loops forever.
- **Graceful stop**: stopping the launcher notifies the program to exit cleanly first. Press Ctrl+C in the window that started it.

The launcher never replaces or upgrades itself; replace it manually with a newer release when needed. Its state directory is `.anyflows-launcher` in the start folder, and you keep it when reinstalling.

Running `anyflows` directly is supported, but the web "Download and install" will not restart the process, so you restart it yourself. Run `anyflows-launcher --help` for the full options.

## Confirm it started

Keep the terminal open and visit `http://127.0.0.1:8080/readyz`. Once it responds successfully, open `http://127.0.0.1:8080` and create the administrator in the console.

On later runs, execute the start script directly and keep `.env`, the database and the data directory.

[Next: add your first channel](../admin/channel)
