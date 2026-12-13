# TASK-028: Integrate upstream BlueWallet v8.0.4

Status: Complete (source merge and local validation; native builds, E2E and integration tests not run)

Requirement: REQ-023

## Scope

- Merge upstream tag `v8.0.4` and resolve all conflicts so REQ-001 to REQ-019 continue to hold.
- Map upstream's new Android classes and Apple targets to PurityWallet identities; keep inherited compatibility identifiers.
- Keep REQ-019 release workflows, REQ-020 Buildkite-compatible workflows and REQ-012 E2E boot handling; take only upstream tool/action version maintenance.
- Keep the REQ-020/REQ-021 Podfile changes; use upstream's `scripts/normalize-catalyst-framework.sh` for the REQ-022 framework layout, with `tests/unit/podfile-deployment-target.test.js` running that script.
- Adapt tests where upstream fixtures conflict with Purity rules, without skipping or disabling any.

## Verification

- Run the full unit suite and inspect each failure for its root cause before adapting code or fixtures.
- Run TypeScript, localization, Fastlane-metadata and ESLint checks (`npm run lint`).
- Check JSON validity of localization files and brace balance of the Xcode project after manual resolution.

## Results

- 99 conflicted files resolved; see `docs/migration-report.md` for the decisions.
- After the merge 13 unit suites failed. Causes: upstream fixtures without explicit Coinbase status, a zero prevout hash read as a Coinbase input, a fake cached raw transaction rejected by cache validation, mocks missing the spendability API or a promise-returning AsyncStorage, partial navigation mocks, and the gated E2E case count (now four). Fixtures/mocks were adapted; production Purity rules were not relaxed.
- Final state: 124 unit suites / 1393 tests pass (1 pre-existing upstream skip). `npm run lint` passes with three existing unrelated formatting warnings.
- After merging `master` (REQ-020 to REQ-022): 127 unit suites / 1427 tests pass, including the Buildkite workflow and Podfile cases; lint unchanged.
- Not run: native Android/iOS/Catalyst builds, Detox E2E, live-Electrum integration tests, hosted workflows.
- Follow-ups outside this task: register Apple App IDs/profiles for `.ShareExtension`, `.QuickLookPreview`, `.QuickLookThumbnail`; the MoonPay "Buy Bitcoin" button and mempool.space accelerator link are hidden by TASK-029; the Mac Catalyst workflow (REQ-020 to REQ-022) has not been rebuilt on the Mac agent with React Native 0.88 and upstream's framework repair script.
- Buildkite build #40 failed in the Mac Catalyst job before installing dependencies: `buildkite-gha` rejects a step whose `working-directory` is outside the job workspace, and upstream's "Set npm version" step used `runner.temp`. The step now changes to `$RUNNER_TEMP` inside its script (npm 11 must not read the repository `.npmrc` while installing npm 12); a new case in `tests/unit/buildkite-gha-workflows.test.js` failed before and passes after.
- Buildkite build #42 archived the Mac Catalyst app with React Native 0.88 and upstream's framework repair script, created the DMG and uploaded it (38 MiB), then failed in the `actions/cache` post step: saving the ~2.7 GB CocoaPods cache from the Mac agent ended with `context deadline exceeded` (TASK-027 recorded only a warning for it with React Native 0.85). The cache was never saved or restored, so the Mac Catalyst and iOS release workflows no longer use it; a new case in `tests/unit/buildkite-gha-workflows.test.js` failed for both before and passes after. Launching the app is not verified.
