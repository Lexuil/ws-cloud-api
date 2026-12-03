---
description: Products, product lists, product carousels and the catalog
---

# Products

These messages need a [catalog connected to your account](https://developers.facebook.com/documentation/business-messaging/whatsapp/catalogs/catalogs-overview). A `productRetailerId` is your own identifier of the product in the catalog.

```ts
// One product
await whatsapp.messages.sendProduct({
  to: '573001234567',
  catalogId: 'CATALOG_ID',
  productRetailerId: 'SKU-1'
})

// Up to 30 products in sections
await whatsapp.messages.sendProductList({
  to: '573001234567',
  catalogId: 'CATALOG_ID',
  header: 'Our menu',
  text: 'Choose what you like',
  sections: [
    { title: 'Coffee', productRetailerIds: ['SKU-1', 'SKU-2'] },
    { title: 'Bakery', productRetailerIds: ['SKU-3'] }
  ]
})

// Between 2 and 10 products in a carousel
await whatsapp.messages.sendProductCarousel({
  to: '573001234567',
  catalogId: 'CATALOG_ID',
  text: 'New this week',
  productRetailerIds: ['SKU-1', 'SKU-2']
})

// A button that opens the whole catalog
await whatsapp.messages.sendCatalog({ to: '573001234567', text: 'See all our products' })
```

When the user sends their cart, the webhook has `order` content. Check the prices against your own before charging.
