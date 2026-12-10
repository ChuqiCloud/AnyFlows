# Troubleshoot calls and runtime failures

First note the request time, the final request URL, the model ID and the error message. Save the request ID when you have it; an administrator can use it to find the same call log.

| Symptom | Where to look |
| --- | --- |
| 401, authentication failed | Model APIs use a model key; system APIs use a system API token or a login session as required. Check that it was copied in full and has not expired |
| 403, permission denied | Model range, IP allowlist and group. For system APIs, also check the PAT scopes and the current account role |
| 404, endpoint or model not found | Check the business domain, the protocol path and the model ID. The client may have appended `/v1` already |
| Quota insufficient | Check the account wallet, the key limit, the request reservation and the model price |
| 429, too many requests | Read the error source and `Retry-After`, then lower the concurrency and retry |
| Model is listed but no channel serves it | Check the group, model mapping, upstream credentials and channel health. For shared pools, check whether the service is listed |
| Reply arrives but not word by word | Check the client's streaming switch, the model capability and reverse-proxy buffering |

## The server exits right after starting

On Linux run `sudo journalctl -u anyflows -n 100 --no-pager` and start from the first error. Common causes are missing environment variables, a port already in use and an unwritable database directory. Compare the working directory and user with the [server install steps](../install/linux). Keep the encryption key that belongs to the existing database.

## Works locally, unreachable from outside

First request `http://127.0.0.1:8080/readyz` on the server, then request `/readyz` through the business domain. If only the second step fails, check the DNS record, the certificate, the reverse proxy and the firewall in that order. When both succeed, check `/v1/models` with a model key.

When reporting a problem, keep the error code and the request ID, and mask the key, cookies, email addresses and payment details in the request headers.
