# Write your first plugin

Start from the model catalog example that runs out of the box. It searches the bundled `models.json`, which makes it good practice for receiving parameters, returning results and packaging. You need Python 3.10 or newer, the project sources, and a terminal opened in the project root that contains `tools`. [Example catalog](https://github.com/ChuqiCloud/AnyFlows/tree/main/tools/plugins/examples/catalog)

## Look at one input and output pair

Open `tools/plugins/examples/catalog/manifest.json`. Find `catalog.models.search`: its `inputSchema` defines the fields it receives and its `outputSchema` defines what it must return. `fixtures/input.json` holds the first test payload:

```json
{"query":"vision","cursor":null,"limit":20}
```

That means: search for `vision`, start from the first page, return at most 20 entries. The plugin reads the input in `plugin.py`, searches `models.json` and puts the results in the `models` array. When more pages remain it returns `nextCursor`; when it is done it returns `null`. The host exchanges one JSON object per line over standard input and output; with the SDK, the handshake and correlation fields are handled for you.

## Test once, then change the data

Run this from the project root. The example manifest points at `/usr/bin/python3` on Linux, so test and install on an environment that satisfies it.

```bash
python3 tools/plugins/test-plugin.py --root tools/plugins/examples/catalog --manifest tools/plugins/examples/catalog/manifest.json --capability catalog.models.search --input tools/plugins/examples/catalog/fixtures/input.json
```

Run it once with the original sample to confirm it works, then change one record in `models.json` so it contains your search term and set the fixture's `query` to match. Run the same command again and check that the ID you changed appears. On a schema error, check the types, required fields and ranges by field name.

## Package it and verify on the site

```bash
mkdir -p dist
python3 tools/plugins/package-example.py dist/catalog-example.afplugin --example catalog
```

The output file needs a name that does not exist yet. Give the package to an administrator to [upload and install](./install), open the models page and search for the term to confirm the results match your test. When publishing your own plugin, give it a unique `pluginId`, name and version.

## Where to go next

For a new upstream provider, look at the provider example and channel binding. For long-running tasks, look at the submit, poll, result file and report examples. Custom pages, user routes and model key routes each have their own manifest fields and authorization requirements. Start from the example closest to your goal, then check the capability version, the input and output and the authorization. [All examples and the SDK](https://github.com/ChuqiCloud/AnyFlows/tree/main/tools/plugins) · [Capability and development guide](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/plugin-development.md) · [Protocol reference](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/plugin-protocol-reference.md)
