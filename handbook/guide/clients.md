# 连接客户端

在聊天客户端添加服务商，选它支持的协议。例如选择「OpenAI 兼容」后，通常只需填三项。

| 客户端字段 | 填什么 |
| --- | --- |
| Base URL / 接口地址 | `https://www.anyflows.cn/v1`。自建站换成自己的业务域名 |
| API Key | 凭据管理里创建的模型 Key |
| Model / 模型 | `/v1/models` 返回且支持当前用途的完整 ID |

有些客户端的字段叫「完整请求地址」，这种情况填 `https://www.anyflows.cn/v1/chat/completions`。测试时若报 404，打开客户端请求详情，检查实际地址里是否出现两次 `/v1`。

## Python 程序

在已有 OpenAI Python SDK 的项目中设置 `ANYFLOWS_MODEL_KEY` 和 `ANYFLOWS_MODEL` 环境变量，分别填写模型 Key 和模型 ID。

```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="https://www.anyflows.cn/v1",
    api_key=os.environ["ANYFLOWS_MODEL_KEY"],
)
reply = client.chat.completions.create(
    model=os.environ["ANYFLOWS_MODEL"],
    messages=[{"role": "user", "content": "你好"}],
)
print(reply.choices[0].message.content)
```

## 流式、工具和多轮对话

想让文字逐段出现，在客户端打开流式输出。命令行调试 Chat 时，在请求正文设置 `"stream": true`，用 `curl -N` 查看事件。工具调用、图片输入和推理强度需要所选模型及上游渠道支持。遇到兼容问题，先用纯文本验证，再逐项加回工具或图片。

使用 Anthropic 或 Gemini 客户端时，按客户端对应的协议填写地址。不同 SDK 添加版本前缀的方式不同，可对照[协议入口表](../reference/)检查最终路径。
