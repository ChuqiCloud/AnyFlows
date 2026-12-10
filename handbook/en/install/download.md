# Choose a release

If you already have a site account, go straight to [First call](../guide/first-call). You only need to download and install when you intend to run AnyFlows yourself.

## Which file do I need?

Open [GitHub Releases](https://github.com/ChuqiCloud/AnyFlows/releases), pick a version and expand **Assets**. Download the archive and **the `.sha256` file with the same name**. For a Linux server that is `…linux-amd64.tar.gz`, and its checksum file is `…linux-amd64.tar.gz.sha256`.

| Device | How to check the architecture | Archive suffix |
| --- | --- | --- |
| Linux server | `uname -m` prints `x86_64` or `aarch64` | `linux-amd64.tar.gz` or `linux-arm64.tar.gz` |
| Mac | Apple menu → About This Mac, check the chip or processor | Apple silicon uses `macos-arm64.tar.gz`, Intel uses `macos-amd64.tar.gz` |
| Windows | Settings → System → About, read "System type" | x64 uses `windows-amd64.zip`, ARM64 uses `windows-arm64.zip` |

Linux packages need glibc 2.36 or newer and OpenSSL 3, for example Debian 12. macOS packages require macOS 15 or newer. Versions marked `alpha`, `beta` or `rc` are pre-releases. For a first install, pick an archive that includes the launcher; the **Source code** entries GitHub lists automatically are source code.

## After downloading

- [Run on Windows or Mac](./desktop): the program and data stay on your machine.
- [Install on a Linux server](./linux): the service starts with the system and can serve API traffic on your own domain.
- [Deploy with Docker](./docker): pull the Linux image from Docker Hub.

The release already contains the web console. That one archive is all you need to open the console and run the program.
