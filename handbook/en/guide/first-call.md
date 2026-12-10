# First call

Prepare a logged-in AnyFlows account. The short message below verifies three things: the key works, the group can reach a model, and the request returns a reply. The call is billed at the price card of the selected model.

## Create a model key

1. Open the console on your site, go to credentials and choose "Model keys".
2. Create a key named "first-call". Start with "follow default group", then confirm the quota, expiry and allowed model range. Check the wallet balance before using a paid model.
3. Save the full key after creation. The list only shows an identifying fragment. If you closed the dialog without saving, create a new key and disable the old one.

## List the models you can use

Open a terminal on your own machine. The address below is the AnyFlows official site; replace it with your own HTTPS domain for a self-hosted site. The key is not echoed while you type.

::: code-group

```bash [Bash]
BASE='https://www.anyflows.cn'
read -rsp 'Model key: ' MODEL_KEY; echo
curl -sS "$BASE/v1/models" -H "Authorization: Bearer $MODEL_KEY"
```

```powershell [PowerShell]
$base = 'https://www.anyflows.cn'
$secret = Read-Host 'Model key' -AsSecureString
$modelKey = [Net.NetworkCredential]::new('', $secret).Password
$headers = @{ Authorization = "Bearer $modelKey" }
(Invoke-RestMethod "$base/v1/models" -Headers $headers).data | Select-Object id
```

:::

Pick a model that supports **text chat** and note its full `id`. If the list is empty, check the key's group and model range first, then ask an administrator to check the channels. The display name in the model catalog may differ from the ID used in requests.

## Send a message

Continue in the same terminal and replace `YOUR_MODEL_ID` with the ID you found. The example turns streaming off so the whole reply arrives at once.

::: code-group

```bash [Bash]
curl -sS "$BASE/v1/chat/completions" \
  -H "Authorization: Bearer $MODEL_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model":"YOUR_MODEL_ID","messages":[{"role":"user","content":"Reply with only: hello"}],"stream":false}'
```

```powershell [PowerShell]
$body = @{
    model = 'YOUR_MODEL_ID'
    messages = @(@{ role = 'user'; content = 'Reply with only: hello' })
    stream = $false
} | ConvertTo-Json -Depth 4
$reply = Invoke-RestMethod "$base/v1/chat/completions" -Method Post -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
$reply.choices[0].message.content
```

:::

In the returned JSON, `choices[0].message.content` is the model reply. Open the call log in the console and find this request by the key you created and the time.

[Check usage and charges](./usage) · [Connect your everyday client](./clients)
