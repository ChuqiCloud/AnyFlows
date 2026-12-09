# 第一次调用模型

准备一个已登录的 AnyFlows 账号。下面用一条简短消息验证三件事：Key 可以使用、分组选得到模型、请求能收到回复。这次请求会按所选模型的价卡计费。

## 创建模型 Key

1. 在业务站点进入控制台，打开凭据管理，选择「模型 Key」。
2. 创建一个名为「首次调用」的 Key。先选「跟随默认分组」，确认额度、到期时间和允许的模型范围。使用付费模型前，在钱包里查看可用余额。
3. 创建后保存完整 Key。列表里只显示识别片段。若关闭了弹窗又没有保存，重新创建一个并停用旧 Key。

## 查出可以使用的模型

在自己的电脑上打开终端。下面的地址适用于 AnyFlows 官方业务站。自建站点换成自己的 HTTPS 域名。输入 Key 时屏幕不会显示字符。

::: code-group

```bash [Bash]
BASE='https://www.anyflows.cn'
read -rsp '模型 Key: ' MODEL_KEY; echo
curl -sS "$BASE/v1/models" -H "Authorization: Bearer $MODEL_KEY"
```

```powershell [PowerShell]
$base = 'https://www.anyflows.cn'
$secret = Read-Host '模型 Key' -AsSecureString
$modelKey = [Net.NetworkCredential]::new('', $secret).Password
$headers = @{ Authorization = "Bearer $modelKey" }
(Invoke-RestMethod "$base/v1/models" -Headers $headers).data | Select-Object id
```

:::

从结果里选一个支持**文本对话**的模型，记下完整的 `id`。只看到空列表时，先确认 Key 的分组和模型范围，再请管理员检查渠道。模型广场里的展示名称可能和请求用的 ID 不同。

## 发一条消息

在刚才的终端继续，把 `YOUR_MODEL_ID` 换成查到的模型 ID。示例显式关闭流式响应，整段回复会一次返回。

::: code-group

```bash [Bash]
curl -sS "$BASE/v1/chat/completions" \
  -H "Authorization: Bearer $MODEL_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model":"YOUR_MODEL_ID","messages":[{"role":"user","content":"请只回复：你好"}],"stream":false}'
```

```powershell [PowerShell]
$body = @{
    model = 'YOUR_MODEL_ID'
    messages = @(@{ role = 'user'; content = '请只回复：你好' })
    stream = $false
} | ConvertTo-Json -Depth 4
$reply = Invoke-RestMethod "$base/v1/chat/completions" -Method Post -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
$reply.choices[0].message.content
```

:::

在 Bash 返回的 JSON 中，`choices[0].message.content` 是模型回复。打开控制台的调用日志，按刚创建的 Key 和时间找到这笔请求。[核对用量和扣费](./usage) · [连接日常使用的客户端](./clients)
