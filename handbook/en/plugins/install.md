# Install and configure plugins

An administrator opens "Plugins" and reads the description, the supported versions, the operating system and the required permissions first. Plugins run on the service node, so choose packages from publishers you trust.

| What you have | Where to install |
| --- | --- |
| A marketplace entry | Check the version and source, then choose the version to install |
| A GitHub repository URL | Choose "Git repository" and enter the public repository URL. The repository's official release must carry a prebuilt plugin package; with several candidates, enter the exact asset name |
| A local file | Upload the `.afplugin` or plugin `.zip` and click install |

## After installing

Find the plugin card. When it shows "Needs configuration", click "Configure", fill in the form and save. Plugins without configurable items can be checked for status directly. Ordinary settings in the form are passed to the plugin, while credentials are bound through that plugin's host authorization flow.

When extra permissions are needed, open deployment authorization under advanced management and check the purpose before granting them. Your own plugins can be unsigned; the official signature identifies the publisher. On a multi-node site, check "Node runtime status": every node needs the runtime environment the manifest declares, and the package is fetched and verified by the node automatically.

## How to confirm it works

After installing a model catalog plugin, for example, open the models page with an ordinary account and look up a sample model from the plugin's data source. That entry provides data; to actually call the model, an administrator still needs to add a working channel.

Note the current version and configuration before updating. After the update, check that every node is ready and repeat the same query. If something breaks, disable the plugin, check the version, the interpreter and the authorization, then roll back using the deployment record. [Plugin install and operations](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/plugin-sidecars.md)
