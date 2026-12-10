# Obscura

A dark, minimal, Apple-style web client for a self-hosted [Immich](https://immich.app) server.
Obscura talks to Immich only through its API: the server is never forked or modified.

> Status: early development (milestone 1 of 7: foundations). See [docs/PLAN.md](docs/PLAN.md).

## Compatibility

| Obscura | Immich |
| ------- | ------ |
| 0.x     | v3.4.2 |

## Install with Docker

Obscura runs next to Immich, on the same Docker network. Add the service from
[docker/docker-compose.example.yml](docker/docker-compose.example.yml) to Immich's compose file, set
the variables described in [.env.example](.env.example), then `docker compose up -d`.
Full guide coming with milestone 7.

## Development

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## License

[AGPL-3.0](LICENSE): `@immich/sdk` is itself AGPL-3.0.
