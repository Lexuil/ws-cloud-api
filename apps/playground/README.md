# Playground

Vue app to try every method of `ws-cloud-api` in the browser and see what it does underneath. Build the library first, because the playground uses its `dist`:

```sh
bun run build
bun run dev:playground
```

## Modes

| Mode          | What answers                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------- |
| **Simulator** | A small copy of the Graph API in memory. It is the default, needs no account and sends nothing |
| **Live**      | Meta. Messages reach real people and changes are real, so use a test account                   |

Both run the real library. Only its `fetch` option changes.

The simulator follows Meta's documentation, but it is not Meta. Something that works there can still fail in live mode.

In live mode, the credentials go straight from the browser to Meta. They stay in memory, or in `sessionStorage` until the tab closes if you ask for it. The operations that are hard to undo ask for confirmation. Some operations need the app secret or are rejected by Meta from a browser: they only run in the simulator, and their code can be copied to a server.

The links of the sample files point to the deployed playground, so Meta can only download them once it is online.

## What it shows

- **Form**: the arguments of the method, with examples, limits and a JSON view.
- **Phone**: the chat of the customer. Tap buttons, open lists, answer Flows or write to create the webhooks that Meta would send.
- **Under the hood**: your code, the HTTP request, the response of Meta, the `Result` of the library and the webhooks with what `parseWebhook` returns.
- **Simulate**: errors such as a closed 24-hour window, a rate limit or a timeout.
- **Inspect a webhook**: paste a payload to see its events.

`Ctrl+Enter` runs the operation and `Ctrl+K` searches.

## Add an operation

1. Describe it in [`src/operations`](src/operations), with at least one example. The examples are checked against the types of the library.
2. Answer its request in [`src/lib/simulator.ts`](src/lib/simulator.ts).
3. Run `bun run test`. The tests run every example and fail if a method of the library has no operation.
