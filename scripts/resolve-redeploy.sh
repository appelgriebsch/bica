#!/usr/bin/env bash
# Redeploy resolution for Deploy. Env: ARTIFACT_RUN_ID, REPOSITORY, GITHUB_OUTPUT, GH_TOKEN.
# Optional: BICA_CONFIG_MIGRATION=<reviewed-migration-sha> applies a verified config migration.
set -euo pipefail

# ADR 0055 / #394/#395: production Worker rename barrier. Artifacts built from
# commits before PRODUCTION_RENAME_SHA carry the old Worker names in their
# wrangler.toml (top-level name "bica", implicit "bica-production"). Refuse to
# redeploy them unless a reviewed config migration is supplied via
# BICA_CONFIG_MIGRATION. The SHA was recorded at the production cutover
# (#395, 2026-12-29): the PR #399 merge that introduced the explicit names.
# The zero SHA skips the barrier entirely (the compare API call against an
# unknown SHA would fail and set -e would exit). Only this one constant
# changes at cutover — do not add a second placeholder variable.
PRODUCTION_RENAME_SHA="d501b8d44009228fdb4247495816e0d36859f238"

if ! [[ "${ARTIFACT_RUN_ID:-}" =~ ^[0-9]{1,20}$ ]]; then
  echo "::error::artifact_run_id must match ^[0-9]{1,20}$"
  exit 1
fi

meta=$(gh api "repos/$REPOSITORY/actions/runs/$ARTIFACT_RUN_ID")
path=$(jq -r .path <<<"$meta")
branch=$(jq -r .head_branch <<<"$meta")
full=$(jq -r .repository.full_name <<<"$meta")
if [ "$path" != ".github/workflows/deploy.yml" ] || [ "$branch" != "main" ] || [ "$full" != "$REPOSITORY" ]; then
  echo "::error::run $ARTIFACT_RUN_ID is not a Deploy run on main of $REPOSITORY (path=$path branch=$branch repo=$full)"
  exit 1
fi

arts=$(gh api "repos/$REPOSITORY/actions/runs/$ARTIFACT_RUN_ID/artifacts")
count=$(jq -r '[.artifacts[] | select(.expired == false) | .name | select(test("^bica-worker-[0-9a-f]{40}$"))] | length' <<<"$arts")
if [ "$count" != 1 ]; then
  echo "::error::expected exactly one non-expired bica-worker-<sha> artifact on run $ARTIFACT_RUN_ID (retention is 30 days); found $count"
  exit 1
fi
artifact=$(jq -r '.artifacts[] | select(.expired == false) | .name | select(test("^bica-worker-[0-9a-f]{40}$"))' <<<"$arts")
sha=${artifact#bica-worker-}
if ! [[ "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo "::error::sha must match ^[0-9a-f]{40}$, got $sha"
  exit 1
fi

status=$(gh api "repos/$REPOSITORY/compare/${sha}...main" | jq -r .status)
if [ "$status" != "identical" ] && [ "$status" != "ahead" ]; then
  echo "::error::$sha is not on main's history (compare status=$status)"
  exit 1
fi

config_migration=""
if [ "$PRODUCTION_RENAME_SHA" != "0000000000000000000000000000000000000000" ]; then
  rename_status=$(gh api "repos/$REPOSITORY/compare/${PRODUCTION_RENAME_SHA}...${sha}" | jq -r .status)
  if [ "$rename_status" = "behind" ] || [ "$rename_status" = "diverged" ]; then
    if [ -z "${BICA_CONFIG_MIGRATION:-}" ]; then
      echo "::error::$sha predates the production Worker rename ($PRODUCTION_RENAME_SHA) and carries the old Worker names. Refusing to redeploy. Supply BICA_CONFIG_MIGRATION=<reviewed-migration-sha> to override."
      exit 1
    fi
    if ! [[ "$BICA_CONFIG_MIGRATION" =~ ^[0-9a-f]{40}$ ]]; then
      echo "::error::BICA_CONFIG_MIGRATION must match ^[0-9a-f]{40}$, got $BICA_CONFIG_MIGRATION"
      exit 1
    fi
    migration_status=$(gh api "repos/$REPOSITORY/compare/${BICA_CONFIG_MIGRATION}...main" | jq -r .status)
    if [ "$migration_status" != "identical" ] && [ "$migration_status" != "ahead" ]; then
      echo "::error::BICA_CONFIG_MIGRATION $BICA_CONFIG_MIGRATION is not on main's history (compare status=$migration_status)"
      exit 1
    fi
    migration_config=$(gh api "repos/$REPOSITORY/contents/wrangler.toml?ref=$BICA_CONFIG_MIGRATION" | jq -r .content | base64 --decode)
    if ! grep -q '^name = "bica-inert"$' <<<"$migration_config" || ! grep -q '^name = "bica"$' <<<"$migration_config"; then
      echo "::error::BICA_CONFIG_MIGRATION must contain explicit Worker names (bica-inert and bica)"
      exit 1
    fi
    for required in \
      '[[env.production.previews.d1_databases]]' \
      'database_name = "bica-push-staging"' \
      '[[env.production.previews.ratelimits]]' \
      '[[env.production.previews.durable_objects.bindings]]' \
      '[env.production.previews.version_metadata]'; do
      if ! grep -qF "$required" <<<"$migration_config"; then
        echo "::error::BICA_CONFIG_MIGRATION must preserve the dedicated Preview topology (missing $required)"
        exit 1
      fi
    done
    config_migration=$BICA_CONFIG_MIGRATION
    echo "config migration verified: $BICA_CONFIG_MIGRATION"
  fi
fi

{
  echo "mode=redeploy"
  echo "sha=$sha"
  echo "artifact=$artifact"
  echo "run_id=$ARTIFACT_RUN_ID"
  echo "config_migration=$config_migration"
} >> "$GITHUB_OUTPUT"
echo "redeploy $artifact from run $ARTIFACT_RUN_ID"
