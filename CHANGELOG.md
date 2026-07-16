# Changelog

All notable changes to this microservice are documented here.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/), versions
follow [SemVer](https://semver.org/).

## [2.0.0] - Enhanced search

### Added
- `/products/search` now accepts `category`, `minPrice`, `maxPrice` in addition
  to `q`, combinable in any mix.
- Input validation: at least one filter must be supplied; `minPrice`/`maxPrice`
  must be numeric; `minPrice` cannot exceed `maxPrice`. All violations return
  `400` with a descriptive `error` message.

### Changed
- `/products/search` with **no** query params now returns `400` instead of the
  full catalogue (breaking change from v1.1 — hence the major version bump).

## [1.1.0] - Search endpoint

### Added
- `GET /products/search?q=<keyword>` — case-insensitive substring match on
  product name. Empty/omitted `q` returns the full catalogue.

## [1.0.0] - Base release

### Added
- `GET /health` — liveness/readiness endpoint, returns `{status, version}`.
- `GET /products` — returns the full product catalogue.
- Dockerfile (multi-stage, non-root runtime user, `HEALTHCHECK`).
