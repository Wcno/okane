#!/usr/bin/env bash
# Runs on the production VM, fed through SSH by .github/workflows/deploy.yml.
# Expects OKANE_TAG (commit sha), GHCR_USER and GHCR_TOKEN in the environment.
# The token is the workflow's short-lived GITHUB_TOKEN with packages:read.
set -euo pipefail

cd "${OKANE_DIR:-$HOME/okane}"
compose() { docker compose -f compose.yaml -f compose.prod.yaml "$@"; }

# Check out the deployed commit so compose.yaml matches the images.
git fetch --quiet origin main
git checkout --quiet --detach "$OKANE_TAG"

printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin >/dev/null
trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT

export OKANE_TAG
compose pull --quiet webapp api-service price-refresher
compose up --detach --no-build --wait --wait-timeout 300

bash scripts/smoke-test.sh
docker image prune --force --filter "until=168h" >/dev/null
echo "Deployed $OKANE_TAG"
