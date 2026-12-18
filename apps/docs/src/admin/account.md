---
description: Details, health and message costs of the WhatsApp Business Account
outline: deep
---

# Account

These methods act on the `businessAccountId` of the client.

## Details and health

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-account/whatsapp-business-account-api)

```ts
const account = await whatsapp.account.get({
  fields: ['name', 'currency', 'timezone_id', 'account_review_status', 'health_status']
})
```

With `fields`, the type of the result only has those fields and the ID. Without them, Meta returns the name, the currency, the time zone and the template namespace.

`health_status` tells whether the account can send messages:

```ts
if (account.isOk() && account.value.health_status?.can_send_message !== 'AVAILABLE') {
  for (const entity of account.value.health_status?.entities ?? []) {
    console.log(entity.entity_type, entity.can_send_message, entity.errors, entity.additional_info)
  }
}
```

It is `BLOCKED` when any entity is blocked, and `LIMITED` when any is limited. The entities are the account, the business and the app. Request `health_status` with `phoneNumbers.get` or `templates.get` to include the phone number or the template too. [More about the health status](https://developers.facebook.com/documentation/business-messaging/whatsapp/support/health-status).

## Costs

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/analytics#pricing-analytics)

`getPricingAnalytics` returns the number and the cost of the delivered messages in each period:

```ts
const costs = await whatsapp.account.getPricingAnalytics({
  start: new Date('2026-11-01'),
  end: new Date('2026-12-01'),
  granularity: 'DAILY', // Or HALF_HOUR and MONTHLY
  dimensions: ['PRICING_CATEGORY', 'COUNTRY']
})

if (costs.isOk()) {
  for (const point of costs.value) {
    console.log(point.start, point.pricingCategory, point.country, point.volume, point.cost)
  }
}
```

- Without `dimensions`, each period has a single total. The fields of the dimensions that were not requested are missing.
- Filter with `phoneNumbers`, `countryCodes`, `pricingTypes` and `pricingCategories`, and choose `COST` or `VOLUME` with `metrics`.
- `cost` is in the currency of the account. Meta leaves it out when the account uses the credit line of a partner.
- `tier` needs the `TIER`, `PRICING_CATEGORY` and `COUNTRY` dimensions. Free messages have none.
- Meta keeps one year of data, and it is not real time.

`conversation_analytics` is not included: Meta removed it on November 1, 2026.
