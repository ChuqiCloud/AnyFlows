# API reference

<script setup>
import { withBase } from 'vitepress'
</script>

[Browse operations, scopes and fields by feature](../../reference/generated/) · <a :href="withBase('/openapi.json')" download>Download the OpenAPI definition</a>

API calls use the domain where the service runs. These pages match the current release; a self-hosted site can see the operations its own build provides under `/api`.

## Model calls

The entries below use a model key. List the available IDs first, then send requests with your client's protocol. Whether tools, images, audio or streaming work depends on the selected model and its channel.

| Purpose | Method and path | Where the body starts |
| --- | --- | --- |
| List models | `GET /v1/models` | Read `data[].id` on success |
| OpenAI Chat | `POST /v1/chat/completions` | `model`, `messages` |
| OpenAI Responses | `POST /v1/responses` | `model`, `input` |
| Anthropic Messages | `POST /v1/messages` | `model`, `messages`, `max_tokens` |
| Gemini GenerateContent | `POST /v1beta/models/{model}:generateContent` | The model ID in the path, `contents` in the body |
| Gemini streaming | `POST /v1beta/models/{model}:streamGenerateContent` | Same as above, read events as a stream |

For a first integration, use the [complete Chat request](../guide/first-call). When you build a cross-protocol client, tool call IDs and multi-turn history must be preserved per protocol. [Protocol compatibility notes](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/conversation-compatibility.md)

## Account and admin APIs

To read your own wallet, look under "My wallet". To manage channels, look under "Channels". Every operation lists its HTTP method, path, the accepted authentication methods and the scopes the contract declares. `required` in the request body lists the mandatory fields; `$ref` points to the schema of the same name under `components.schemas` in the downloaded file.

A signed-in browser can use the console according to the account role. For scripted access, issue a [system API token](./tokens) for the specific purpose. This site only shows request formats; the actual requests go to your business site.

::: tip Operation list language
The generated operation list is built from the API contract, whose summaries and field descriptions are written in Chinese. It opens in the Chinese section of this site; use it for the authoritative parameter and response details.
:::
