# Choose a service from a shared pool

In a shared pool, the same model may be offered by several merchants. Pick the model first, then compare services, so price and response time are read together.

## Pick a service and create a key

1. Open "Shared pools", choose a pool and filter by model or provider. If your client streams text, also filter for services that support streaming.
2. Select several services for the same model and compare them. Watch the price unit and the statistics window; with few requests, success rate and time to first token are only indicative.
3. Sign in, open "Create route", choose the pool and the merchants to allow, and save. Issue the model key from the create-key entry of that route.
4. Send a message as in [First call](./first-call). Check the model, the service source and the actual charge in the call log.

When the selected service is delisted, paused or has no matching model, return to the route page to see which candidates remain. Private pools depend on account authorization.

## How a merchant publishes a service

Create the service in the merchant workspace and fill in the name, upstream address, protocol and credentials. When adding models, check the upstream ID, the platform model and the capabilities, and preview the current price. A model the platform has not catalogued can be submitted first; an administrator reviews it and configures the price card before it is offered.

Maintain the billing mode and the sales ratio in the model's service settings. Test once with a protocol you actually support before listing. To pause orders temporarily, delist the service so the public pool stops showing its models. Before removing it permanently, check historical orders and settlement records.

## Income and withdrawal

View earnings, settlements and withdrawals in the merchant workspace. The amount a user is charged, the merchant's pending income and the actual payout each have their own records. To trace one payment, start from the request time and the service, then check the settlement status, the platform fee and the withdrawal order.
