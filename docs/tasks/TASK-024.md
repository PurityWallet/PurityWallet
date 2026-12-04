# TASK-024: Run GitHub workflows on Buildkite

Status: Complete (source and local validation; no Buildkite build run)

Requirement: REQ-020

## Scope

- Run the existing `.github/workflows/*.yml` files through Buildkite's native GitHub Actions setup; add no Buildkite pipeline file.
- Keep all triggers, including `workflow_dispatch`.
- Trigger Mac Catalyst on PR `opened`/`reopened`/`synchronize`, keep the label check, and remove the PR comment step that needs a write token.

## Verification

- `tests/unit/buildkite-gha-workflows.test.js` failed before the workflow change and passed afterwards: it checks the Catalyst triggers and the absence of `labeled`/PR comment dependencies.
- `tests/unit/unsigned-release-workflows.test.js` still passes.

## Not done

- `buildkite-gha validate` was not run (CLI not installed in this environment).
- Buildkite pipeline, secrets, queues and disabling GitHub Actions are UI/settings work outside the repository.
