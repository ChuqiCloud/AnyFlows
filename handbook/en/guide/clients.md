# Connect a client

Add a provider in your chat client and pick a protocol it supports. With "OpenAI compatible", three fields are usually enough.

| Client field | What to enter |
| --- | --- |
| Base URL | `https://www.anyflows.cn/v1`. Use your own domain for a self-hosted site |
| API key | The model key created in credentials |
| Model | The full ID returned by `/v1/models` that supports your use |

Some clients call the field "full request URL"; in that case enter `https://www.anyflows.cn/v1/chat/completions`. If a test returns 404, open the request details and check whether the final URL contains `/v1` twice.

## Python

In a project that already uses the OpenAI Python SDK, set the `ANYFLOWS_MODEL_KEY` and `ANYFLOWS_MODEL` environment variables to the model key and the model ID.

```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="https://www.anyflows.cn/v1",
    api_key=os.environ["ANYFLOWS_MODEL_KEY"],
)
reply = client.chat.completions.create(
    model=os.environ["ANYFLOWS_MODEL"],
    messages=[{"role": "user", "content": "Hello"}],
)
print(reply.choices[0].message.content)
```

## Streaming, tools and multi-turn

Turn on streaming in the client to see text arrive in pieces. When debugging chat from the command line, set `"stream": true` in the request body and watch the events with `curl -N`. Tool calls, image input and reasoning effort need support from the selected model and its upstream channel. When something is incompatible, verify with plain text first, then add tools or images back one at a time.

For Anthropic or Gemini clients, enter the address that matches the client's protocol. SDKs differ in how they add version prefixes; compare against the [protocol table](../reference/) to check the final path.
