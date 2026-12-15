#!/usr/bin/env bash
# Detects breaking changes between the contract on a base ref and the working copy, using
# oasdiff through Docker (no local install). Generic: works for any OpenAPI file.
#
# Usage: scripts/check_breaking.sh <base-ref> [contract-path]
#   base-ref       git ref holding the previous contract (e.g. origin/main, sprint/01)
#   contract-path  default: contracts/openapi.json
# Exit codes: 0 no breaking changes, 1 breaking changes found, 2 usage/tooling error.
set -euo pipefail

BASE_REF="${1:-}"
CONTRACT="${2:-contracts/openapi.json}"
# Pinned on purpose: a moving tag would let the breaking-change rules change under a PR. Bump deliberately.
OASDIFF_IMAGE="${OASDIFF_IMAGE:-tufin/oasdiff:v1.42.0}"

if [ -z "$BASE_REF" ]; then
  echo "usage: $0 <base-ref> [contract-path]" >&2
  exit 2
fi
command -v docker >/dev/null 2>&1 || { echo "docker is required (oasdiff runs in a container)" >&2; exit 2; }
git rev-parse --verify --quiet "$BASE_REF" >/dev/null || { echo "unknown git ref: $BASE_REF" >&2; exit 2; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
if ! git show "$BASE_REF:$CONTRACT" >"$TMP/base.json" 2>/dev/null; then
  echo "No contract at $BASE_REF:$CONTRACT (first version): nothing to compare."
  exit 0
fi
cp "$CONTRACT" "$TMP/new.json"

docker run --rm -v "$TMP:/specs:ro" "$OASDIFF_IMAGE" breaking /specs/base.json /specs/new.json --fail-on ERR
