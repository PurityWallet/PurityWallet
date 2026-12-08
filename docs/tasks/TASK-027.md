# TASK-027: Stop caching npm in the Mac agent workflows

Status: Complete for the Mac Catalyst workflow (Buildkite build #36); the iOS release workflow has not yet run with it.

Requirement: REQ-020

## Scope

- Buildkite build #34 built, signed and uploaded the Mac Catalyst DMG, then failed in the `actions/setup-node` post step: saving the ~2 GB npm cache to Buildkite's cache ran at about 1 MB/s and ended with `context deadline exceeded`.
- `.github/workflows/build-mac-catalyst.yml` and `.github/workflows/build-ios-release-pullrequest.yml`, both on the `purity-macos` agent, no longer pass `cache: 'npm'` to `actions/setup-node`. The cache was never saved, so no build restored it (build #34: `npm cache is not found`), and `npm ci` runs on the persistent Mac agent without it.
- The CocoaPods `actions/cache` step is kept: its save also failed in build #34 but only logged a warning. The Linux workflows' npm caches are unchanged.

## Verification

- A new case in `tests/unit/buildkite-gha-workflows.test.js` failed for each workflow before its change and passes afterwards.
- `npm run lint` passes with three existing formatting warnings in unrelated files; `npm run unit` passes.
- Buildkite build #36 (`8c0d630`) ran the Mac Catalyst job without the npm cache: it archived, ad-hoc signed and packaged the DMG, uploaded it as an artifact and passed.

## Not done

- The iOS release workflow has not yet run with this change on Buildkite; it runs only on pushes to `master` or manual dispatch.
