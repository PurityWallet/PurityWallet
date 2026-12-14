# TASK-030: Stop the Android release workflow failing on `yes | sdkmanager --licenses`

Status: Complete for source and unit validation; the Android release workflow has not yet run with it (it runs only on pushes to `master` or manual dispatch).

Requirement: REQ-020

## Scope

- Buildkite builds #38 and #47 on `master` failed the `buildReleaseApk` job in "Install Android SDK components" with exit status 141, before `npm ci` and Gradle: `sdkmanager --licenses` exits once every license is accepted, `yes` is killed by SIGPIPE, and `buildkite-gha` runs scripts with `pipefail`.
- `.github/workflows/build-release-apk.yml` no longer runs `yes | sdkmanager --licenses`. The preceding `android-actions/setup-android` step already accepts the licenses ("All SDK package licenses accepted" in both builds). The package installation line is unchanged.

## Verification

- A new case in `tests/unit/buildkite-gha-workflows.test.js` (no workflow pipes `yes` into a command) failed before the change and passes afterwards.
- `tests/unit/unsigned-release-workflows.test.js` still passes; `npm run lint` passes with three existing unrelated formatting warnings.

## Not done

- The steps after this one (`npm ci`, Gradle release build, artifact upload) have never run on the `purity-linux` agent and may need further changes.
