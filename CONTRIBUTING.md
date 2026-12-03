# Contributing

Thanks for helping. For anything bigger than a small fix, open an issue first so we can agree on the approach.

## Setup

You need Node.js 22.18 or later (24 recommended) and the [Bun](https://bun.sh) version set in `packageManager`.

```sh
git clone https://github.com/Lexuil/ws-cloud-api.git
cd ws-cloud-api
bun install
bun run ready
```

`bun run ready` runs the same checks as CI. The individual commands and the project rules are in [AGENTS.md](AGENTS.md), and they apply to people and coding agents alike.

## Pull requests

- Keep each pull request to one topic.
- Add tests for behavior changes.
- Link the Meta documentation for any endpoint or field you add.
- Update the docs, and add user-facing changes to `CHANGELOG.md` under `Unreleased`.

## Testing against the real API

The `smoke:*` scripts in `packages/ws-cloud-api` send real messages. Copy `.env.example` to `.env`, fill in your own test credentials, and never commit that file.

The [playground](apps/playground/README.md) runs any operation from the browser. Its simulator needs no account, and its **Live** mode calls the real API. [ROADMAP.md](ROADMAP.md) lists what has not been tested against the real API yet.

`bun run smoke:webhook` starts a local server on port 3100 that prints the webhooks it receives. Expose it with a tunnel and set its URL in the Meta App Dashboard.

## Releasing (maintainers)

1. Move the `Unreleased` entries in `CHANGELOG.md` to the new version and commit.
2. Run `bun run release` in `packages/ws-cloud-api`. It bumps the version, commits, tags and pushes.
3. The `Release` workflow publishes the tag to npm. Versions with a hyphen, such as `1.0.0-beta.0`, go to the `beta` dist-tag.

Publishing uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers), configured on npmjs.com for the `release.yml` workflow and the `npm` environment.
