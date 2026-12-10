#!/bin/sh
# Manage the local, throwaway Immich instance used for development.
set -eu
cd "$(dirname "$0")/../dev/immich"

if ! docker info >/dev/null 2>&1; then
  echo "No Docker engine is running. Start OrbStack (or Docker Desktop) first." >&2
  exit 1
fi

[ -f .env ] || cp .env.example .env

case "${1:-up}" in
  up)
    docker compose up -d
    echo "Immich is starting on http://localhost:2283"
    ;;
  down)
    docker compose down
    ;;
  reset)
    docker compose down -v
    rm -rf data
    echo "Immich data wiped. Run 'pnpm dev:immich' for a blank instance."
    ;;
  logs)
    docker compose logs -f immich-server
    ;;
  *)
    echo "usage: dev-immich.sh [up|down|reset|logs]" >&2
    exit 2
    ;;
esac
