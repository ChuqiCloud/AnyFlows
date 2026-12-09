# 在自己的电脑上启动

选一个长期保留的文件夹。首次启动将在工作目录创建数据库和运行数据，之后从同一目录启动。下面以 `v0.3.0-rc.1` 为例，下载其他版本时把文件名换成实际名称。

## Windows

在下载目录的地址栏输入 `powershell`，回车。以下示例使用 x64 的 ZIP 包。

```powershell
$package = 'anyflows-v0.3.0-rc.1-windows-amd64'
$expected = ((Get-Content "$package.zip.sha256" -Raw).Trim() -split '\s+')[0]
if ((Get-FileHash "$package.zip" -Algorithm SHA256).Hash -ne $expected) {
    throw '校验失败，请重新下载归档和校验文件'
}
Expand-Archive "$package.zip" -DestinationPath .
```

打开解压出的文件夹，在 **有 `start.cmd` 的那层目录** 打开 PowerShell。以下命令只在首次配置时运行，已有 `.env` 时会停止。两次生成的随机值分别用于登录会话和保存上游凭据。

```powershell
if (Test-Path .env) { throw '已有 .env，请保留原配置' }
function New-AnyFlowsSecret {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
}
@(
    'AF_DATABASE__URL=sqlite://anyflows.db?mode=rwc'
    'AF_SERVER__BIND=127.0.0.1:8080'
    "AF_AUTH__SESSION_SIGNING_KEY=$(New-AnyFlowsSecret)"
    'AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary'
    "AF_CREDENTIAL_ENCRYPTION__KEY=$(New-AnyFlowsSecret)"
) | Set-Content .env -Encoding ascii
.\start.cmd
```

## macOS

在终端进入下载目录。Apple 芯片的命令如下，Intel 机器将 `arm64` 改为 `amd64`。

```bash
PACKAGE='anyflows-v0.3.0-rc.1-macos-arm64'
shasum -a 256 -c "$PACKAGE.tar.gz.sha256" &&
  tar -xzf "$PACKAGE.tar.gz" &&
  cd "$PACKAGE"
```

看到 `OK` 后，在含 `start.sh` 的目录执行下面的命令。`noclobber` 会保护已有的配置文件。

```bash
(
  set -eC
  umask 077
  session_key=$(openssl rand -base64 32)
  encryption_key=$(openssl rand -base64 32)
  {
    printf '%s\n' 'AF_SERVER__BIND=127.0.0.1:8080' 'AF_DATABASE__URL=sqlite://anyflows.db?mode=rwc' 'AF_CREDENTIAL_ENCRYPTION__KEY_ID=primary'
    printf 'AF_AUTH__SESSION_SIGNING_KEY=%s\n' "$(printf %s "$session_key" | tr '+/' '-_' | tr -d '=')"
    printf 'AF_CREDENTIAL_ENCRYPTION__KEY=%s\n' "$(printf %s "$encryption_key" | tr '+/' '-_' | tr -d '=')"
  } > .env
)
```

```bash
./start.sh
```

## 确认已启动

保持终端打开，在浏览器访问 `http://127.0.0.1:8080/readyz`。收到成功响应后打开 `http://127.0.0.1:8080`，进入控制台创建管理员。要停止服务，在启动它的窗口按 Ctrl+C。再次运行时直接执行启动脚本，保留 `.env`、数据库和数据目录。

[下一步：接入第一个渠道](../admin/channel)
