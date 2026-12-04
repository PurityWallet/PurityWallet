# TASK-024: Integrate upstream BlueWallet v8.0.4

Status: Complete (source merge and local validation; native builds, E2E and integration tests not run)

Requirement: REQ-020

## Scope

- Merge upstream tag `v8.0.4` and resolve all conflicts so REQ-001 to REQ-019 continue to hold.
- Map upstream's new Android classes and Apple targets to PurityWallet identities; keep inherited compatibility identifiers.
- Keep REQ-019 release workflows and REQ-012 E2E boot handling; take only upstream tool/action version maintenance.
- Adapt tests where upstream fixtures conflict with Purity rules, without skipping or disabling any.

## Verification

- Run the full unit suite and inspect each failure for its root cause before adapting code or fixtures.
- Run TypeScript, localization, Fastlane-metadata and ESLint checks (`npm run lint`).
- Check JSON validity of localization files and brace balance of the Xcode project after manual resolution.

## Results

- 99 conflicted files resolved; see `docs/migration-report.md` for the decisions.
- After the merge 13 unit suites failed. Causes: upstream fixtures without explicit Coinbase status, a zero prevout hash read as a Coinbase input, a fake cached raw transaction rejected by cache validation, mocks missing the spendability API or a promise-returning AsyncStorage, partial navigation mocks, and the gated E2E case count (now four). Fixtures/mocks were adapted; production Purity rules were not relaxed.
- Final state: 124 unit suites / 1393 tests pass (1 pre-existing upstream skip). `npm run lint` passes with three existing unrelated formatting warnings.
- Not run: native Android/iOS/Catalyst builds, Detox E2E, live-Electrum integration tests, hosted workflows.
- Follow-ups outside this task: register Apple App IDs/profiles for `.ShareExtension`, `.QuickLookPreview`, `.QuickLookThumbnail`; decide whether to hide the MoonPay "Buy Bitcoin" button and mempool.space accelerator link; `build-mac-catalyst.yml` has no caller.
