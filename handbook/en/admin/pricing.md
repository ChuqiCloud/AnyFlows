# Set model prices and groups

Confirm the platform model ID under "Models", then set capabilities, publication status and price. Importing the LobeHub catalog creates model records that still need configuration; before opening them to users, link a channel and verify the price.

| Billing mode | What to enter | When it fits |
| --- | --- | --- |
| Per token | The USD price per million tokens, separately for input, output and applicable cache items | Text models billed by usage |
| Per call | The USD base price per successful request | A fixed fee per call |
| Free | Choose the free mode | Usage is only recorded |
| Expression | Rules using the variables the page supports, with the sample result checked | Price varies with actual usage |

## Update models with public reference prices

Click "Fetch reference prices" on the model price page. The system reads the models.dev catalog and matches local models by ID. Open a match, check the provider, the pricing unit and missing fields, choose the fields to replace and add them to the pending list, then apply. Models with the same name can carry different prices from different sources.

## Open a group

Link models and available channels to a group. Set the base ratio for the group and decide who may choose it under "Key group selection policy". When a user creates a key with "follow default group", it follows the account's default group; an explicitly chosen group stays fixed on that key.

Platform requests may also be affected by model and time-of-day ratios, while merchant requests use the merchant's price. Before publishing, try one per-call or per-token request in a test group and check the actual charge in the [call log](../guide/usage).
