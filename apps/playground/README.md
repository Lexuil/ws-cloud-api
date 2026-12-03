# Playground

Vue app that calls the WhatsApp Cloud API from the browser with `ws-cloud-api`. Build the library first, because the playground uses its `dist`:

```sh
bun run build
bun run dev:playground
```

- **Chat** writes messages and sends them to a phone number.
- **API tester** runs one operation and shows its result. The operations that are hard to undo ask for confirmation.

Both call the real API, so use a test account. The credentials stay in memory and are lost when the page reloads. The app never asks for the app secret, because it must not be used in a browser.

To add an operation to the tester, edit [`src/utils/operations.ts`](src/utils/operations.ts). Uploads for template examples are not there because Meta rejects them from a browser, and neither are tokens because they need the app secret. Use the `smoke:*` scripts of the library for those.
