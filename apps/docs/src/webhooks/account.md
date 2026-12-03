---
description: Events about templates, Flows, phone numbers and the account
---

# Account events

These events are about your account, not about a conversation. Subscribe the app to their fields in the [Meta App Dashboard](https://developers.facebook.com/apps). All of them have `timestamp`, `businessAccountId` and `raw`.

| Field                             | `event.type`         | What it tells                                                              |
| --------------------------------- | -------------------- | -------------------------------------------------------------------------- |
| `message_template_status_update`  | `templateStatus`     | A template was approved, rejected, paused or disabled, and why             |
| `message_template_quality_update` | `templateQuality`    | The quality of a template changed. Meta pauses the ones with low quality   |
| `template_category_update`        | `templateCategory`   | The category of a template changed or is going to, which affects its price |
| `flows`                           | `flow`               | The status of a Flow changed, or its endpoint has problems                 |
| `phone_number_name_update`        | `phoneNumberName`    | Meta reviewed a display name                                               |
| `phone_number_quality_update`     | `phoneNumberQuality` | The messaging limit or the throughput of a number changed                  |
| `security`                        | `security`           | Someone changed or asked to remove the PIN of a number                     |
| `account_update`                  | `accountUpdate`      | Restrictions, violations, bans and other changes                           |
| `account_review_update`           | `accountReview`      | Meta reviewed the account                                                  |
| `account_alerts`                  | `accountAlert`       | Notices about the limits and the profile                                   |
| `business_capability_update`      | `businessCapability` | The limits of the business changed                                         |

```ts
for (const event of parseWebhook(payload)) {
  if (event.type === 'templateStatus' && event.status === 'REJECTED') {
    console.warn(event.name, event.reason, event.rejection?.recommendation)
  }
  if (event.type === 'accountUpdate' && event.restrictions.length > 0) {
    console.warn(event.event, event.restrictions)
  }
}
```

Every other field arrives as `unknown`, with its content in `raw`.
