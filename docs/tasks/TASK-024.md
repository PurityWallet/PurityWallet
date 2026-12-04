# TASK-024: Run GitHub workflows on self-hosted Buildkite agents

Status: Complete (source and local validation; no Buildkite build run)

Requirement: REQ-020

## Scope

- Add `.buildkite/pipeline.yml`, which imports every `.github/workflows/*.yml` file with `buildkite-gha upload` on the self-hosted `linux` queue and maps `ubuntu-*` jobs to `linux` and `macos-*` jobs to `macos`.
- Keep all triggers, including `workflow_dispatch`.
- Remove GitHub-runner disk cleanup and KVM udev steps that would modify persistent agents.
- Trigger Mac Catalyst on PR `opened`/`reopened`/`synchronize`, read labels without a GitHub token, and remove the PR comment step.

## Verification

- `tests/unit/buildkite-gha-workflows.test.js` failed before the change and passed afterwards. It checks that every workflow file and `runs-on` label is imported and mapped to the right queue, that no workflow modifies the agent host or needs a GitHub token, the Catalyst triggers, and that the Catalyst label step parses labels from a stubbed API and fails if the lookup fails.
- `tests/unit/unsigned-release-workflows.test.js` still passes; ESLint passes on the new test.

## Not done

- `buildkite-gha validate`/`upload` were not run (CLI not installed in this environment), and no build ran on Buildkite.
- Agent installation, Buildkite secrets, fork-PR policy and disabling GitHub Actions are settings outside the repository; see the migration report.
