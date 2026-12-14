# TASK-032: Run the unsigned iOS release workflow on `macos-15`

Status: Complete for source and unit validation; the iOS release workflow has not yet run with it (it runs only on pushes to `master` or manual dispatch).

Requirement: REQ-020

## Scope

- Buildkite builds #38, #47 and #52 on `master` failed the iOS release `build` job within seconds with exit status 126 (`buildkite-gha: cannot execute binary file`), before any workflow step. The job received the same `buildkite-gha` runtime distribution as the Linux APK job; the Mac Catalyst job on the same Mac agent, whose `runs-on` is `macos-15`, received a different one and ran.
- `.github/workflows/build-ios-release-pullrequest.yml` now uses `runs-on: macos-15`. Both labels map to the `purity-macos` queue, so the agent and its selected Xcode are unchanged.
- `e2e-ios.yml` keeps `macos-26`; it is not imported into Buildkite.

## Verification

- A new case in `tests/unit/buildkite-gha-workflows.test.js` (the iOS release job runs on `macos-15`) failed before the change and passes afterwards.

## Not done

- The cause is inferred from comparing the runtime distributions of the jobs; it is confirmed only when the workflow runs on `master`.
- The workflow's steps (`npm ci`, CocoaPods, the unsigned archive, artifact upload) have never run on the Mac agent and may need further changes.
