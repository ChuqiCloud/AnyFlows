# Wallet, quota and call logs

Open "Wallet" for the account balance and "Model keys" for the quota of a single key. A key that is exhausted, expired or disabled still fails even when the wallet has funds.

## Where the money comes from

When the site enables online top-up, choose an amount, complete the payment and return to the wallet to see whether the order arrived. You can also redeem quota the way the site allows. Administrator adjustments create wallet entries. If an order is paid but the balance has not changed, note the order number and refresh the order status instead of paying again.

## Read one record

After a request, open the call log and filter by time, model or key. To check a charge, find the same request and read it in this order.

| Where to look | What it answers |
| --- | --- |
| Model, time, request ID | Is this the request I just sent? |
| Input, output and cache usage | How many tokens were billed? Is cache usage priced separately? |
| Group, source, ratios | Did it go through a platform channel or a merchant service? Which ratios applied? |
| Cost and billing mode | Per token, per call, free, or by expression? |
| Request details | What status did the upstream return? Did the request declare a reasoning effort? |

For example, a model priced at 1 USD per million input tokens and 4 USD per million output tokens: with 1,000 input and 500 output tokens, no cache and all ratios at 1, the model cost is `0.001 + 0.002 = 0.003` USD. Reconcile with the full amount in the log, the model's price card and the site's conversion rules.

## When quota is insufficient

Check the available wallet balance, the key in use and the owning account first, then the key limit and the price of the selected service. A request may reserve quota, and a longer context or a larger maximum output changes the estimate. When reporting to an administrator, include the time, the model ID and the request ID, and keep the full key to yourself.
