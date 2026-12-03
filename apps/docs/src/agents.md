---
description: 'Use ws-cloud-api with coding agents: the skill, llms.txt and the pages in Markdown'
---

# Use with AI agents

## The skill

The package includes a [skill](https://skills.sh) that teaches coding agents to use the library and to avoid common mistakes, such as sending a message twice or missing webhook events. With `ws-cloud-api` installed, link it to your project:

```sh
npx skills sync
```

It stays linked to the installed package, so it always matches your version. It is included since `1.0.0-beta.0`.

To install it without the package, for example for all your projects:

```sh
npx skills add Lexuil/ws-cloud-api --skill ws-cloud-api --global
```

Both commands work with Claude Code, Cursor, Codex and [other agents](https://github.com/vercel-labs/skills/blob/main/docs/agents.md).

## The docs in Markdown

| URL                                                               | Content                                        |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| [`/llms.txt`](https://ws-cloud-api.lexuil.com/llms.txt)           | The list of pages, with what each one explains |
| [`/llms-full.txt`](https://ws-cloud-api.lexuil.com/llms-full.txt) | All the pages in one file                      |
| [`/errors.md`](https://ws-cloud-api.lexuil.com/errors.md)         | Any page: its path, with `.md`                 |

Every page also has a button to copy it as Markdown, to paste it in a chat.

Without the skill, add this to the `AGENTS.md` or `CLAUDE.md` of your project:

```md
Before writing code with `ws-cloud-api`, read https://ws-cloud-api.lexuil.com/llms.txt and the pages that you need.
```

## Before you let an agent run code

The messages reach real people. Give the agent the credentials of a test account, or none: the [`fetch` option](./config#options) replaces the network in tests, and the simulator of the [playground](https://ws-cloud-api-playgorund.lexuil.com) shows the exact request of each method.
