#!/usr/bin/env sh
set -eu

docker compose -f infra/docker/compose.local.yml config >/dev/null
printf '%s\n' 'Compose config OK'
