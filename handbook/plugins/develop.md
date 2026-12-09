# 编写第一个插件

从一个能运行的模型目录示例开始。它从包内的 `models.json` 搜索资料，适合用来练习接收参数、返回结果和打包。准备 Python 3.10 或更新版本，下载项目源文件，在含有 `tools` 的项目根目录打开终端。[示例目录](https://github.com/ChuqiCloud/AnyFlows/tree/main/tools/plugins/examples/catalog)

## 先看一组输入和输出

打开 `tools/plugins/examples/catalog/manifest.json`。找到 `catalog.models.search`，其中 `inputSchema` 规定接收哪些字段，`outputSchema` 规定必须返回什么。`fixtures/input.json` 给出第一次测试的数据：

```json
{"query":"vision","cursor":null,"limit":20}
```

这表示搜索 `vision`，从第一页开始，最多返回 20 条。插件在 `plugin.py` 里读输入、搜索 `models.json`，把结果放入 `models` 数组。还有下一页时返回 `nextCursor`，已经读完则返回 `null`。宿主通过标准输入输出交换一行一条的 JSON；使用 SDK 时，由 SDK 处理握手和关联字段。

## 测一次，再改自己的数据

在项目根目录执行以下命令。示例 Manifest 指定 Linux 的 `/usr/bin/python3`，测试和安装时选用满足该条件的环境。

```bash
python3 tools/plugins/test-plugin.py --root tools/plugins/examples/catalog --manifest tools/plugins/examples/catalog/manifest.json --capability catalog.models.search --input tools/plugins/examples/catalog/fixtures/input.json
```

第一次用原样例确认可以执行，再改 `models.json` 里的一条记录，让它包含自己的搜索词，并修改 fixture 的 `query`。重跑同一命令，检查结果里是否出现刚改的 ID。若报 Schema 错误，按字段名检查类型、必填项和范围。

## 打包，在站点验证

```bash
mkdir -p dist
python3 tools/plugins/package-example.py dist/catalog-example.afplugin --example catalog
```

输出文件需要使用尚不存在的名字。将包交给管理员[上传安装](./install)，进入模型页搜索刚才的词，确认显示结果和测试一致。发布自己的插件时，为它设置独有的 `pluginId`、名称和版本。

## 其他功能从哪里开始

需要接入新上游时，查看 Provider 示例和渠道绑定。要处理长任务时，查看提交、轮询、结果文件及报告示例。自定义页面、用户路由和模型 Key 路由各有独立的清单字段和授权要求。优先找与目标相同的示例，再核对能力版本、输入输出和授权。[全部示例与 SDK](https://github.com/ChuqiCloud/AnyFlows/tree/main/tools/plugins) · [能力与开发指南](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/plugin-development.md) · [协议字段](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/plugin-protocol-reference.md)
