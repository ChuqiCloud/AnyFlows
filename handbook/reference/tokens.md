# 使用系统 API Token

例如每天查询账户余额，只需给脚本一枚带 `billing:read` 的个人访问令牌（PAT）。模型推理继续使用模型 Key。

## 创建与核对权限

在控制台的凭据管理中选择「系统 API Token」，填写用途、有效期和权限。可选填允许的 IP 或 CIDR。签发时需要最近五分钟内的交互登录。保存仅显示一次的完整令牌，在运行脚本的环境中将它设置为 `ANYFLOWS_ACCESS_TOKEN`。

```bash
BASE='https://www.anyflows.cn'
curl -sS "$BASE/api/access-token/self" \
  -H "Authorization: Bearer $ANYFLOWS_ACCESS_TOKEN"
curl -sS "$BASE/api/account/wallet" \
  -H "Authorization: Bearer $ANYFLOWS_ACCESS_TOKEN"
```

第一个请求读取当前令牌的权限、标识和到期时间，第二个请求查询本人钱包。

| 想做的事 | 所需权限举例 |
| --- | --- |
| 读本人资料、用量、钱包 | `account:read`、`usage:read`、`billing:read`，按实际用途勾选 |
| 管理本人模型 Key | `api_keys:read`、`api_keys:write` |
| 管理商户服务 | `merchant:write`，写入上游凭据还要 `merchant_secrets:write` |
| 调后台业务接口 | 当前账号为管理员，并持有该操作列出的管理员权限 |

## 更换或撤销令牌

先签发新令牌，在脚本换好并验证后，撤销旧令牌。PAT 签发、改权、撤销等操作要登录控制台完成。某枚 PAT 创建过的模型 Key 有自己的有效期；要停止模型调用，请单独停用对应的 Key。

遇到 `insufficient_scope` 时，到[接口目录](./generated/)核对该操作要求的权限。`interactive_session_required` 表示需要回到浏览器完成操作。
