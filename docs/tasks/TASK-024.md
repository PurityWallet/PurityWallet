# TASK-024: Run GitHub workflows on self-hosted Buildkite agents

Status: Complete (source and local validation; CI lint and unit pass on `purity-linux`, Mac Catalyst reaches the Xcode archive on `purity-macos`, which fails because the `TSBackgroundFetch` pod has no Mac Catalyst slice; out of scope)

Requirement: REQ-020

## Scope

- Define the Buildkite pipeline Steps in the Buildkite UI (recorded in the migration report): import every `.github/workflows/*.yml` file with the `github-actions` Buildkite plugin on the self-hosted `linux-small` queue and map `ubuntu-*` jobs to `purity-linux` and `macos-*` jobs to `purity-macos`. The repository has no `.buildkite` file.
- Keep all triggers, including `workflow_dispatch`.
- Trigger `ci.yml` on pushes to every branch except `master`, because Buildkite labels new PR commits as `push` events.
- Run CI unit tests with a 30 s test timeout for slow self-hosted agents.
- Run only lint and unit tests in CI: remove the `ci.yml` integration job and leave the `e2e-android.yml`/`e2e-ios.yml` workflows, kept for future use, out of the Buildkite import step; both reach the live Purity network.
- Declare `permissions: {}` in every workflow and pass `token: ''` to setup actions whose `token` input defaults to `github.token`, so no workflow token is needed.
- Remove the ten test-wallet secret references; the tests that need them skip themselves.
- Remove GitHub-runner disk cleanup and KVM udev steps that would modify persistent agents.
- Trigger Mac Catalyst on pushes to every branch except `master`, read the labels of the branch's open PR without a GitHub token, and remove the PR comment step.
- Remove the Mac Catalyst signing, TestFlight and App Store Connect steps and the iOS Bugsnag upload, so no workflow references a secret.
- Remove `setup-xcode` from the Mac Catalyst and iOS release workflows, because it needs sudo on the Mac agent.
- Set a UTF-8 locale in the Mac Catalyst and iOS release workflows, because CocoaPods fails without one on the Mac agent.
- Raise Pods' iOS deployment targets below the app's 15.6 to 15.6 in `ios/Podfile`: Xcode's Mac Catalyst version map has no iOS 15.1 entry and falls back to macOS 10.15, which Xcode 27 rejects.

## Verification

- `tests/unit/buildkite-gha-workflows.test.js` failed before the change and passed afterwards. It checks that `ci.yml` runs on pushes to non-`master` branches and contains only the lint and unit jobs, that unit tests run with a 30 s timeout, that no workflow modifies the agent host, calls the GitHub API with `github.token`, requests workflow permissions or leaves a setup action's `token` input at its `github.token` default, references secrets, `setup-xcode` or Catalyst signing/TestFlight steps, that the CocoaPods workflows set a UTF-8 locale, the Catalyst triggers, and that the Catalyst label step parses labels from a stubbed API and fails if the lookup fails.
- `tests/unit/podfile-deployment-target.test.js` runs the Podfile's `post_install` against stubbed Pods targets with Ruby; it failed before the Podfile change and passes afterwards.
- `tests/unit/unsigned-release-workflows.test.js` still passes; ESLint passes on the new test.

## Not done

- Build #19 passed lint and unit on `purity-linux`. Build #28 ran Mac Catalyst on `purity-macos` into the Xcode archive, which fails at `TSBackgroundFetch/TSBackgroundFetch.h` because the `TSBackgroundFetch` 4.1.1 xcframework has no Mac Catalyst slice; this predates the migration and is out of scope.
- The UI Steps are not checked by tests; workflow or `runs-on` changes must be mirrored there manually.
- Agent installation, fork-PR policy and disabling GitHub Actions are settings outside the repository; see the migration report.
