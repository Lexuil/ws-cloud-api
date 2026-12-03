# ws-cloud-api

Open source TypeScript client for the WhatsApp Cloud API, published to npm as `ws-cloud-api`.

| Path                           | Content                                                |
| ------------------------------ | ------------------------------------------------------ |
| `packages/ws-cloud-api`        | The published library. Everything else supports it.    |
| `apps/docs`                    | VitePress documentation site                           |
| `apps/playground`              | Vue app that uses the library **in the browser**       |
| `packages/ws-cloud-api/skills` | Skill for the users of the library, published with it  |
| `.agents/skills`               | Third-party agent skills, pinned in `skills-lock.json` |

## Commands

Use Bun as the package manager. Run these from the repository root:

| Command             | What it does                                                |
| ------------------- | ----------------------------------------------------------- |
| `bun install`       | Install dependencies                                        |
| `bun run check`     | Formatting, linting and type-aware rules (`--fix` to apply) |
| `bun run typecheck` | `tsc` for the library and `vue-tsc` for the playground      |
| `bun run test`      | Unit tests of the library and the playground                |
| `bun run build`     | Build the library and validate it with `publint` and `attw` |
| `bun run ready`     | Everything above plus the docs and playground builds        |

The smoke scripts and the playground resolve `ws-cloud-api` from `dist`, so build the library before running `check`, `typecheck` or `test` on a fresh clone.

`bun run ready` must pass before a change is considered done.

**Never run the `smoke:*` scripts without explicit permission.** They send real messages with real credentials.

## Rules

### Language

Code, comments, docs, commit messages, issues and PRs are written in English, even when the conversation is in Spanish.

### WhatsApp Cloud API

- Check every endpoint, field and limit against [Meta's documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp) before implementing it. Do not rely on memory or on blog posts: the API changes often.
- Link the Meta page in the TSDoc of the public method that uses it.
- Do not assume a phone number is present in webhooks. Meta can omit it and send only a business-scoped user ID (BSUID).
- Webhook payloads can contain several entries, changes and messages. Process all of them, and never throw on an unknown field or type.

### Library code

- Expected failures are returned as a `neverthrow` `Result`. Do not throw them, and never end the process.
- Keep Meta's error details (code, message, `fbtrace_id`) in the returned error.
- Never log or expose tokens, phone numbers, message contents or one-time codes.
- Never retry a message send after a timeout or a 5xx response: it could deliver the message twice.
- The root entry point must work in the browser, so it cannot import `node:*` modules.
- Every new runtime dependency needs a strong reason.

### Tests

- Every behavior change needs a test, and every bug fix needs a test that fails without the fix.
- Unit tests never reach the network. Mock the HTTP layer and assert the exact request.
- Fixtures contain placeholder data only, never real phone numbers or tokens.

### Dependencies and releases

- Pin exact versions, and share repeated ones through the `catalog` in the root `package.json`.
- `vite-plus` and the `vite` alias move together. Follow `node_modules/vite-plus/docs/guide/upgrade-project.md`.
- TypeScript stays on 6.x until `vue-tsc` and the Vue compiler support 7.x.
- Add every new library method to `apps/playground/src/operations`. A test fails if one is missing.
- Update the docs and `packages/ws-cloud-api/skills` when the public API changes. Every page of the docs needs a `description` and a place in the sidebar, because `llms.txt` is made from them.
- Record user-facing changes in `CHANGELOG.md` under `Unreleased`, and mark breaking ones.
- Read a skill completely before adding or updating it.

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
