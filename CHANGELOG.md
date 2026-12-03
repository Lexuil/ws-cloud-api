# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/).

## Unreleased

### Added

- MIT license.

### Changed

- **Breaking:** Node.js 22 or later is required.
- Updated `arktype` to 3.0.1.

### Removed

- The optional `pino` peer dependency. The library never imported it, and you can still pass a `pino` logger.

### Fixed

- Requests that need `phoneNumberId` or `businessId` now fail with a clear error when it is not configured. They used to call Meta with `undefined` in the URL.

## Earlier versions

Versions up to `0.19.0-beta` were published without a changelog.
