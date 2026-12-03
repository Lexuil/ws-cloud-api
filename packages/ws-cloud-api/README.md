# ws-cloud-api

Typed client for the [WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp). Send messages and templates, manage media and handle webhooks from Node.js.

> [!WARNING]
> The API is being redesigned for 1.0 and will have breaking changes. Pin an exact version.

## Install

```sh
npm install ws-cloud-api
```

Requires Node.js 22 or later.

## Usage

```ts
import { WsApi } from 'ws-cloud-api'

const ws = new WsApi({ phoneNumberId: process.env.WS_PHONE_NUMBER_ID, token: process.env.WS_TOKEN })

const result = await ws.sendText({ to: '573001234567', message: 'Hello!' })

if (result.isErr()) {
  console.error(result.error.code)
} else {
  console.log(result.value)
}
```

Methods return a [`neverthrow`](https://github.com/supermacro/neverthrow) `Result` instead of throwing.

## Links

- [Documentation](https://ws-cloud-api.lexuil.com/)
- [Playground](https://ws-cloud-api-playgorund.lexuil.com/)
- [Changelog](https://github.com/Lexuil/ws-cloud-api/blob/main/CHANGELOG.md)

## License

[MIT](./LICENSE)

This project is not affiliated with or endorsed by Meta or WhatsApp.
