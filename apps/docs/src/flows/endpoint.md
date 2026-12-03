---
description: Decrypt the requests of a Flow and encrypt the responses
outline: deep
---

# Flow endpoint

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/implementingyourflowendpoint)

A Flow can ask your server for data while it is open. WhatsApp encrypts those requests, and `ws-cloud-api/flows-endpoint` decrypts them and encrypts your responses. It needs Node.js.

## Set the key

Create a pair of keys, and keep the private one and its passphrase as secrets:

```sh
openssl genrsa -aes256 -out private.pem 2048
openssl rsa -in private.pem -pubout -out public.pem
```

Set the public one in each phone number that sends the Flow:

```ts
await whatsapp.flows.setPublicKey(publicKey)
```

`flows.getPublicKey()` returns the current key of the phone number and its `signatureStatus`. It fails with `INVALID_RESPONSE` when the number has no key.

Then set the URL of the endpoint in the Flow, with `endpointUri` in `flows.create` or `flows.update`.

## Answer the requests

This example uses the standard `Request` and `Response`. Adapt it to your framework:

```ts
import { decryptFlowRequest } from 'ws-cloud-api/flows-endpoint'
import { verifySignature } from 'ws-cloud-api/webhooks'

async function handleFlow(httpRequest: Request): Promise<Response> {
  const rawBody = await httpRequest.text()
  const signature = httpRequest.headers.get('x-hub-signature-256')

  if (!verifySignature({ rawBody, signature, appSecret })) {
    return new Response(undefined, { status: 432 })
  }

  const decrypted = decryptFlowRequest({ body: JSON.parse(rawBody), privateKey, passphrase })
  if (decrypted.isErr()) {
    // With a 421, WhatsApp downloads the public key again and retries.
    return new Response(undefined, {
      status: decrypted.error.code === 'DECRYPTION_ERROR' ? 421 : 500
    })
  }

  const { request, encryptResponse } = decrypted.value
  switch (request.type) {
    case 'ping':
      return new Response(encryptResponse({ data: { status: 'active' } }))
    case 'error':
      return new Response(encryptResponse({ data: { acknowledged: true } }))
    case 'dataExchange':
      return new Response(encryptResponse({ screen: 'NEXT_SCREEN', data: {} }))
    default:
      return new Response(undefined, { status: 500 })
  }
}
```

- Send the encrypted response as plain text, in less than 10 seconds.
- `ping` checks that the endpoint works, and `error` tells that WhatsApp rejected your previous response.
- `dataExchange` has the `action`, the `screen`, the `flowToken` and the `data` that the user entered. Validate the data before using it.
- To show an error in the same screen, add `error_message` to `data`.

## Finish the Flow

Respond with the `SUCCESS` screen. The `params` arrive in the webhook as `flowReply` content:

```ts
encryptResponse({
  screen: 'SUCCESS',
  data: { extension_message_response: { params: { flow_token: flowToken, date: '2026-12-24' } } }
})
```

The [`flow` webhook](../webhooks/account) warns when the endpoint is slow, fails or is not available.
