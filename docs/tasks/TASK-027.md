# TASK-027: Stop caching npm in the Mac Catalyst workflow

Status: Source and local validation complete; the next Buildkite Mac Catalyst run has not yet verified it.

Requirement: REQ-020

## Scope

- Buildkite build #34 built, signed and uploaded the Mac Catalyst DMG, then failed in the `actions/setup-node` post step: saving the ~2 GB npm cache to Buildkite's cache ran at about 1 MB/s and ended with `context deadline exceeded`.
- `.github/workflows/build-mac-catalyst.yml` no longer passes `cache: 'npm'` to `actions/setup-node`. The cache was never saved, so no build restored it (build #34: `npm cache is not found`), and `npm ci` runs on the persistent Mac agent without it.
- The CocoaPods `actions/cache` step is kept: its save also failed in build #34 but only logged a warning. The other workflows' npm caches are unchanged.

## Verification

- A new case in `tests/unit/buildkite-gha-workflows.test.js` failed before the workflow change and passes afterwards.
- `npm run lint` passes with three existing formatting warnings in unrelated files; `npm run unit` passes.

## Not done

- The Mac Catalyst job has not yet run with this change.
