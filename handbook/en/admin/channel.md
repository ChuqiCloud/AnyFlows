# Add your first channel

Prepare the upstream endpoint, a working credential and the ID of a model that supports text chat. A channel ties the three together, then exposes them to users through a group.

1. Sign in as an administrator, open "Channels", create a channel, choose the adapter and native protocol for the upstream service, and enter the base address.
2. Add the upstream credential. Use model discovery to read the upstream catalog, or enter the upstream model IDs by hand. When the public name differs, map the platform ID to the upstream ID.
3. Open the channel and its models to a test group and check the price card. Test liveness first, then create a model key in that group for a test account.
4. Send a short message with the test key. Check the channel, model and cost in the call log, and only then open the group to other users.

## Several upstream keys in one channel

Add each key under the channel's credentials and choose round-robin at equal priority, priority with weights, or fixed order with fallback. When the upstream returns an authentication error, find the credential and check whether it expired, was revoked or lacks model permission.

## Recovering after a cooldown

Fix the upstream credential or quota first, then check the scope of the failure under channel health, restore the channel or credential with the action the page provides, and verify with a real request. Runtime health statistics depend on Redis. A channel can adjust its health score and circuit-breaking policy separately; with only one key, disabling it leaves the channel with no candidate credential.

[Set model prices and groups](./pricing) · [Channel scoring and recovery rules](https://github.com/ChuqiCloud/AnyFlows/blob/main/docs/channel-routing.md)
