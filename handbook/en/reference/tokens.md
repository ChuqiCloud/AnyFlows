# Use a system API token

To query the account balance from a daily script, give it a personal access token (PAT) with `billing:read`. Model inference keeps using a model key.

## Create a token and check its scopes

Open "System API tokens" under credentials in the console and fill in the purpose, the validity period and the scopes. Allowed IPs or CIDR ranges are optional. Issuing requires an interactive sign-in within the last five minutes. Save the full token, which is shown only once, and set it as `ANYFLOWS_ACCESS_TOKEN` in the environment that runs the script.

```bash
BASE='https://www.anyflows.cn'
curl -sS "$BASE/api/access-token/self" \
  -H "Authorization: Bearer $ANYFLOWS_ACCESS_TOKEN"
curl -sS "$BASE/api/account/wallet" \
  -H "Authorization: Bearer $ANYFLOWS_ACCESS_TOKEN"
```

The first request reads the token's scopes, ID and expiry; the second queries your own wallet.

| What you want to do | Example scopes |
| --- | --- |
| Read your profile, usage and wallet | `account:read`, `usage:read`, `billing:read`, chosen for the actual purpose |
| Manage your model keys | `api_keys:read`, `api_keys:write` |
| Manage merchant services | `merchant:write`, plus `merchant_secrets:write` to write upstream credentials |
| Call backend APIs | The account must be an administrator and hold the admin scope the operation lists |

## Replace or revoke a token

Issue the new token first, update the script and verify it, then revoke the old one. Issuing, re-scoping and revoking a PAT all require a console sign-in. Model keys created by a PAT have their own validity; to stop model calls, disable the key itself.

When you see `insufficient_scope`, check the scope the operation requires in the [operation list](../../reference/generated/). That list is written in Chinese. `interactive_session_required` means you must return to the browser.
