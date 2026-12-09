# 接口目录

<script setup>
import { withBase } from 'vitepress'
</script>

[按功能查接口、权限和字段](./generated/) · <a :href="withBase('/openapi.json')" download>下载 OpenAPI 定义</a>

接口地址使用运行业务的域名。文档对应当前发布代码；自建站点可以在业务域名的 `/api` 页面查看本机版本提供的接口。

## 模型调用

以下入口使用模型 Key。先查可用 ID，再按客户端协议发请求。能否使用工具、图片、音频或流式输出，取决于所选模型和渠道的能力。

| 用途 | 方法与路径 | 正文从哪里开始 |
| --- | --- | --- |
| 列出模型 | `GET /v1/models` | 成功时读取 `data[].id` |
| OpenAI Chat | `POST /v1/chat/completions` | `model`、`messages` |
| OpenAI Responses | `POST /v1/responses` | `model`、`input` |
| Anthropic Messages | `POST /v1/messages` | `model`、`messages`、`max_tokens` |
| Gemini GenerateContent | `POST /v1beta/models/{model}:generateContent` | 路径里的模型 ID、正文的 `contents` |
| Gemini 流式生成 | `POST /v1beta/models/{model}:streamGenerateContent` | 同上，按流读取事件 |

第一次接入可用[完整的 Chat 请求](../guide/first-call)。开发跨协议客户端时，工具调用 ID 和多轮历史需按协议保留。[协议兼容说明](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/conversation-compatibility.md)

## 账号和后台接口

想读取本人钱包，查「我的钱包」。需要管理渠道，查「渠道管理」。每个操作列出 HTTP 方法、路径、允许的认证方式和契约声明的权限码。请求体的 `required` 列出必填字段；`$ref` 指向下载文件中 `components.schemas` 下的同名结构。

已登录的浏览器可按账号角色使用控制台。脚本访问这些接口时，为具体用途签发[系统 API Token](./tokens)。文档站只展示请求格式，实际请求发到业务站点。
