# Migration report

## iOS release workflow without sudo

REQ-020 / TASK-035: in Buildkite build #64 on `master` (commit `d24be5c`) the unsigned iOS release job passed "Get Latest Commit Details" (TASK-034) and stopped in "Setup Xcode Path" at `sudo xcode-select -s /Applications/Xcode.app`: `sudo` printed `Password:` and waited until the job's 180-minute timeout (`context deadline exceeded`). The agent's `sudo` needs a password for this command, although the `buildkite-gha` bootstrap's `sudo -n mkdir/chown/chmod` of `/Users/runner/hostedtoolcache` succeeds. The agent already selects `/Applications/Xcode.app` (Xcode 27.3), as the migration requirements below ask, so the line is removed and no workflow runs `sudo`. No application, identity or artifact change. The steps after "Setup Xcode Path" have not yet run on the Mac agent.

## iOS release workflow scripts under pipefail

REQ-020 / TASK-034: with the `macos-15` label (TASK-032) the unsigned iOS release job started on the Mac agent in Buildkite build #61 on `master` and failed in "Get Latest Commit Details" without output, so every later step was skipped. `buildkite-gha` checks out a detached HEAD with only remote-tracking branches and runs scripts with `pipefail`; the step's `git branch --contains | grep -v detached` then selects nothing and exits 1, which GitHub's default `bash -e` ignores. The six default-shell scripts of this workflow that contain a pipeline now start with `set +o pipefail`; the archive step, which sets `shell: bash`, keeps it. The branch name printed by "Print Commit Details" is empty in such a checkout; nothing else reads it. No application, identity or artifact change. The steps after the commit details have still not run on the Mac agent. In that job `xcrun simctl list runtimes` in "Debug Build Failure" first reported `CoreSimulator detected version change` (framework 1215.3, running service 1174.21) and ran an install that finished about 2 h 40 min after the job started; it then listed the iOS 17.5 and iOS 26.5 runtimes. Build #64 (TASK-035) passed "Get Latest Commit Details".

## iOS release workflow runner label

REQ-020 / TASK-032: the unsigned iOS release job failed in Buildkite builds #38, #47 and #52 on `master` with exit status 126 (`buildkite-gha: cannot execute binary file`) before any workflow step. Its job received the same `buildkite-gha` runtime distribution as the Linux APK job, while the Mac Catalyst job on the same agent (`runs-on: macos-15`) received a different one and ran. The workflow now uses `macos-15`; both labels map to the `purity-macos` queue, so the agent and its selected Xcode are unchanged. That the label is the cause is inferred from this comparison and is confirmed only once the workflow runs on `master`.

## Android release workflow license step

REQ-020 / TASK-030: the `master` release build failed in Buildkite builds #38 and #47 at `yes | sdkmanager --licenses` with exit status 141, because `buildkite-gha` runs scripts with `pipefail` and `yes` ends with SIGPIPE. The line is removed; `android-actions/setup-android` already accepts the licenses. No application, identity or artifact change. The later build steps have not yet run on the `purity-linux` agent.

## Hidden legacy-chain entries and iOS rate link

REQ-024 / TASK-029 disables upstream v8.0.4's MoonPay "Buy Bitcoin" button and mempool.space accelerator entry through two flags in `blue_modules/features.ts`; the upstream components, strings and tests stay in place for re-enabling. The About rate button is limited to Android with Google services, and the iOS branch that opened BlueWallet's App Store listing is removed. No wallet data, storage, network endpoint or identity changes; nothing to migrate.

## Upstream BlueWallet v8.0.4 integration

REQ-023 / TASK-028 merges upstream tag `v8.0.4` (167 commits; merge base `0de188c`, about 8.0.2) into the 12 local commits. 99 files conflicted: 70 localization files (upstream removed the quick-action privacy keys; new upstream strings carry the PurityWallet name), package/CI/Fastlane metadata, Android and Apple native projects, `BlueElectrum`, Settings, Send, Coin Control, wallet creation, and tests.

Resolution keeps Purity behavior and takes upstream structure. `BlueElectrum` keeps Coinbase classification and spendability snapshots alongside upstream's single-request batch-limit fallback and `forgetCachedTransactions`. Settings adopts upstream's shared `SettingsContent`; the Donate action is passed in by its host so it works from both the Settings screen and the drawer. Upstream's `SceneDelegate.swift` replaces the local in-file scene delegate and duplicate scene manifest. New Android classes use the `org.bitcoinpurity.puritywallet` package. New Apple targets use `au.com.bitcoininstitute.puritywallet.{ShareExtension,QuickLookPreview,QuickLookThumbnail}`, App Group `group.au.com.bitcoininstitute.puritywallet`, team `C6GG2LAC96`, and version `1.1.0 (2)`; document UTIs, shortcut types/URLs, and URL schemes stay as inherited compatibility identifiers.

CI keeps the REQ-019 unsigned release workflows and the REQ-020 Buildkite-compatible workflows (no secrets, tokens, `setup-xcode` or npm cache on the Mac agent), adding only upstream's npm 12.2.2 step, Ruby 3.4.11 and action pins; upstream's signed "Apple Release" orchestration and TestFlight Catalyst workflow are not adopted. `ios/Podfile` keeps the REQ-020/REQ-021 deployment-target raise and iOS-only background fetch; the REQ-022 inline framework repair, written for React Native 0.85.3, is replaced by upstream's `scripts/normalize-catalyst-framework.sh`, which also relocates the headers, modules and privacy manifest React Native 0.88 leaves at the framework root. The Mac Catalyst build has not run on Buildkite since this change. Android E2E keeps the REQ-012 boot-dialog handling instead of upstream's persistent error-dialog suppression.

No wallet-data or storage migration is involved; identities, preference namespaces, and serialization are unchanged. Test adaptations: upstream UTXO fixtures state `isCoinbase: false`, the cache-recovery case uses a real raw transaction, mocks expose the spendability API, AsyncStorage mocks return promises, and the gated E2E count is four (three vault-creation cases plus upstream's multisig co-sign case).

Verification: all 124 unit suites pass (1393 tests, 1 pre-existing upstream skip); TypeScript, localization, Fastlane-metadata and ESLint checks pass with the three existing unrelated formatting warnings. Not verified: native Android/iOS/Catalyst builds, Detox E2E, live-Electrum integration tests, and hosted workflows. The three new Apple App IDs and provisioning profiles must exist before signed distribution. MoonPay "Buy Bitcoin" and the mempool.space accelerator link target the legacy Bitcoin chain; the merge brought them in unchanged and REQ-024 hides them.
## GitHub Actions to self-hosted Buildkite agents

REQ-020 / TASK-024 runs the existing `.github/workflows/*.yml` files on self-hosted Buildkite agents. Buildkite's native GitHub Actions pipeline only resolves Buildkite-hosted queues, so the pipeline imports them with the `github-actions` Buildkite plugin on the `linux-small` queue, listing every workflow path and mapping each `runs-on` label in `runners` (`ubuntu-*` to `purity-linux`, `macos-*` to `purity-macos`). The plugin provides the `buildkite-gha` runtime. An unmapped label falls back to a Buildkite-hosted queue (`ubuntu-24.04` landed on `linux-medium` while it was missing), and a misspelled workflow path is skipped with only a warning. The self-hosted agents run jobs as `buildkite-agent`, as other pipelines on these hosts do, so `experimental-runner-user: false` keeps generated Linux jobs on that user instead of the runtime's root-to-`runner` bootstrap, which fails with "runner user bootstrap must start as root or runner". The Buildkite pipeline must be a regular pipeline triggered by the GitHub webhook, not a GitHub Actions pipeline. Its Steps are entered directly in the Buildkite UI, and the repository has no `.buildkite` file. Adding, renaming or removing a workflow file, or changing a `runs-on` label, requires updating these Steps:

```yaml
steps:
  - label: ":github: Import GitHub Actions workflows"
    key: purity-gha-importer
    agents:
      queue: linux-small
    plugins:
      - github-actions:
          workflows:
            - .github/workflows/ci.yml
            - .github/workflows/build-ios-release-pullrequest.yml
            - .github/workflows/build-mac-catalyst.yml
            - .github/workflows/build-release-apk.yml
          experimental-runner-user: false
          runners:
            - runs-on: ubuntu-latest
              queue: purity-linux
            - runs-on: ubuntu-24.04
              queue: purity-linux
            - runs-on: macos-15
              queue: purity-macos
            - runs-on: macos-26
              queue: purity-macos
```

Workflow changes: CI runs only lint and unit tests; `ci.yml` triggers on pushes to every branch except `master` instead of `pull_request`, because Buildkite labels new commits on a PR branch as `push` events and would otherwise run CI only when a PR is opened or reopened. Builds #16 and #17 showed this: pushes to the PR branch were `push` builds and skipped every PR workflow, while only reopening the PR produced a `pull_request` build; the `ci.yml` integration job is removed and the `e2e-android.yml`/`e2e-ios.yml` workflows are left out of the Buildkite import step because they reach the live Purity network. The E2E workflow files stay in the repository for future use; GitHub Actions would still run them on PRs while it remains enabled. GitHub-runner disk cleanup (host file deletion, `docker system prune`, Gradle/npm cache removal) and the KVM udev step are removed because they would damage persistent agents. Every workflow declares `permissions: {}`, so no GitHub token is requested and the pipeline setting "Allow workflow-authorized GitHub access tokens" stays off for this public repository; Buildkite also documents issuing these tokens only to hosted agents. Build #15 showed that `buildkite-gha` rejects a job without permissions while an action input still defaults to `github.token` (`actions/setup-node`), so the workflows pass `token: ''` to `actions/setup-node`, `actions/setup-java` and `ruby/setup-ruby`. `actions/checkout` runs as Buildkite's native adapter and checks out the public repository anonymously. Mac Catalyst triggers on pushes to every branch except `master` for the same reason as CI, finds the branch's open PR into `master` and reads its labels through the unauthenticated public GitHub API because self-hosted jobs receive no GitHub token, and no longer posts a PR comment with the DMG link. `workflow_dispatch` is retained in all workflows; its behaviour in Buildkite manual builds is not documented for the custom importer.

Required outside the repository:

- Run Buildkite agent v3.129 or newer.
- No imported workflow uses `pull_request` events: CI and Mac Catalyst run from branch push builds, so pull request builds can stay at their defaults.
- In the pipeline's repository settings, leave "Allow workflow-authorized GitHub access tokens" off.
- On `purity-linux` (amd64) agents, which run as `buildkite-agent`, provide Docker and `/opt/hostedtoolcache` writable by `buildkite-agent`. Concurrent agents on one host share `/var/lib/buildkite-agent/.gitconfig`; simultaneous checkouts can fail with `could not lock config file`, so run one agent per host or give each agent its own `HOME`.
- On `purity-macos` (Apple silicon) agents, install Xcode with the iOS simulator runtimes and select it with `sudo xcode-select -s` (the workflows no longer switch Xcode: `setup-xcode` hung on a sudo password prompt for two hours in build #21), Homebrew with `libyaml` (the prebuilt Ruby from `ruby/setup-ruby` links `/opt/homebrew/opt/libyaml`; build #22 failed without it), `curl`/`jq`, and noninteractive sudo. Run `sudo xcodebuild -runFirstLaunch` after installing or updating Xcode: without it Xcode 27.2 could not load CoreDevice and reported an out-of-date CoreSimulator (builds #23 and #24). `ios/Podfile` raises `IPHONEOS_DEPLOYMENT_TARGET` below 15.6 to the app target's 15.6 in the Pods project and its targets: Xcode derives the Mac Catalyst deployment target from it through the SDK's version map, which has no iOS 15.1 entry, so Pods fell back to macOS 10.15, which Xcode 27 on the self-hosted Mac agent rejects (builds #24–#27). The workflows set a UTF-8 locale themselves, because the agent sets none and CocoaPods fails without one. Also provide writable `/Users/runner` paths used by the workflows (`/Users/runner/hostedtoolcache`). Keep the agent's `build-path` on an APFS volume: if it is on an external volume, the agent needs macOS's "Removable Volumes" permission, and an unanswered permission prompt leaves every job hanging with no log output (this held the `purity-macos` agent from December 4); exFAT also lacks the symlinks that `npm ci` and CocoaPods create.
- The workflows no longer reference the ten test-wallet secrets (`HD_MNEMONIC`, `HD_MNEMONIC_BIP84`, `BIP47_HD_MNEMONIC`, `HD_MNEMONIC_BIP49`, `HD_MNEMONIC_OLD`, `HD_MNEMONIC_BIP49_MANY_TX`, `HD_MNEMONIC_BREAD`, `FAULTY_ZPUB`, `MNEMONICS_COBO` and `MNEMONICS_COLDCARD`): Buildkite fails a job whose referenced secret is missing, and the tests using them skip themselves when unset, so that coverage no longer runs in CI. No imported workflow references a secret, because `buildkite-gha` resolves every referenced secret before a job starts and fails the job if one is missing: the Mac Catalyst workflow builds an unsigned DMG without the keychain, signing, App Store Connect or TestFlight steps (the `testflight` label no longer has an effect), and the unsigned iOS release workflow no longer uploads Bugsnag sourcemaps. Build #19 failed this way on `APPLE_API_ISSUER_ID`. Disable fork-PR builds (persistent agents expose host state to PR code), and disable GitHub Actions to avoid duplicate runs.

Verified on Buildkite PR builds: the importer compiles and uploads every workflow, and generated jobs reach `purity-linux` and `purity-macos`. Build #19 ran CI's lint and unit jobs to completion on `purity-linux`. Build #28 ran the Mac Catalyst workflow on `purity-macos` through CocoaPods into the Xcode archive, which then failed outside this migration: `react-native-background-fetch` 4.4.2 depends on the `TSBackgroundFetch` 4.1.1 pod, whose xcframework has no Mac Catalyst slice, so `TSBackgroundFetch/TSBackgroundFetch.h` is not found. No DMG could be built until background fetch was excluded from Catalyst or the dependency changed; REQ-021 / TASK-025 excludes it (see below). Buildkite documents that persistent self-hosted agents let workflow code read host resources and leave state for later jobs.

## Mac Catalyst without background fetch

REQ-021 / TASK-025 removes the Mac Catalyst archive blocker recorded above. `react-native-background-fetch` 4.4.2 needs the `TSBackgroundFetch` 4.1.1 pod, whose released `TSBackgroundFetch.xcframework` contains only the `ios-arm64` and `ios-arm64_x86_64-simulator` slices (static libraries). `ios/Podfile` now excludes `RNBackgroundFetch.mm` from `macosx` SDK compilation (a `platformFilter = ios` on the Pods dependencies was ignored by Xcode 27.2 in Buildkite build #30) and moves `-l"RNBackgroundFetch"` and `-framework "TSBackgroundFetch"` in the app's aggregate xcconfigs into `OTHER_LDFLAGS[sdk=iphone*] = $(inherited) …` (an `OTHER_LDFLAGS[sdk=macosx*] = $(inherited) …` line without them failed in build #32, because `$(inherited)` there inherits the unconditional value), so a Mac Catalyst build neither compiles the native module nor links either pod while iOS builds are unchanged. The library's JavaScript throws on load without its native module, so `blue_modules/background-fetch.ts` does not load it on Mac Catalyst, and Ark background monitoring is not registered there. Android and iOS behavior is unchanged. A Linux `pod install` with CocoaPods 1.17.0 produced the expected project and xcconfig settings, but no Xcode build has run: the Mac Catalyst archive and the iOS device and simulator builds still need verification on macOS.

## Mac Catalyst React Native framework layout

REQ-022 / TASK-026: with background fetch excluded, Buildkite build #33 archived the Mac Catalyst app, but the Fastfile's ad-hoc `codesign --deep` rejected `ReactNativeDependencies.framework` ("bundle format is ambiguous"). React Native 0.85.3's prebuilt Maven tarballs contain `React.framework` and `ReactNativeDependencies.framework` Mac Catalyst slices with copies instead of the `Versions/Current`, binary and `Resources` symlinks, and `ReactNativeDependencies.framework` keeps resource bundles at its root. The build-time `[RNDeps]`/`[RNCore]` phases re-extract the tarballs, so `ios/Podfile` instead patches the generated `Pods-BlueWallet-frameworks.sh` to restore the versioned layout of such frameworks after embedding them in Mac Catalyst builds. iOS builds and `hermesvm.framework`, which is already valid, are unchanged. Building React Native from source (`RCT_USE_RN_DEP=0`, `RCT_USE_PREBUILT_RNCORE=0`) was not chosen because it would also change iOS builds and `Podfile.lock`. Verified on Linux against the real frameworks and the generated script. Buildkite build #34 then archived, ad-hoc signed and packaged the Mac Catalyst DMG on `purity-macos` and uploaded it as an artifact; launching the app is not yet verified. The job still failed afterwards because the `actions/setup-node` post step timed out saving the ~2 GB npm cache to Buildkite's cache at about 1 MB/s, so TASK-027 removes `cache: 'npm'` from the Mac Catalyst workflow and from the unsigned iOS release workflow, which runs on the same agent. Saving the CocoaPods cache (~2 GB) also failed in that build, with a warning only; it is kept. Build #36 then passed the Mac Catalyst job without the npm cache, including the DMG upload.

## Unsigned Android and iOS CI builds

REQ-019 / TASK-023 supersedes CI release-signing behavior in REQ-011 / TASK-013. Remove Android keystore/signing steps and Apple keychain/provisioning/export/TestFlight steps from the release workflows. Retain build-number progression and upload explicitly unsigned APK and compressed iOS archive artifacts. Existing identities, wallet data, local/manual signed-release tools, PR validation, and production signing/upgrade requirements remain unchanged. No service deployment or app-store change is performed.

Six workflow regression cases failed before implementation and passed afterward, exercising the actual YAML scripts with stubbed native builders and no signing credentials. Both workflows passed actionlint, all 20 embedded shell scripts passed syntax checks, and full lint passed with three existing unrelated formatting warnings. Actual hosted native builds and installation/distribution remain unverified by these local checks.

## October 30 local and remote integration

Fast-forward master to origin/master and retain the local notification service, iOS-only client registration, privacy disclosures, privacy manifest, SceneDelegate startup, and build preparation. Keep the remote Apple Bundle IDs/App Group, public version 1.1.0, replay checks, and Coinbase spendability changes. Keep the Android package and preference namespace unchanged.

Remote TASK-008/TASK-009 and REQ-007/REQ-008 retain their Coinbase meanings. The previous local iOS release record is archived as TASK-021, superseded for current identity by TASK-019/REQ-016. Local notification work becomes TASK-022/REQ-018. Existing deployment and TestFlight evidence remains historical; this merge performs no external deployment or Apple configuration changes. Integration verification passed 289 focused Jest tests, 12 backend tests (including the pinned-upstream cache regression), and 4 host-configuration tests. Full lint/TypeScript and Apple/Ruby syntax checks passed; lint retains three unrelated formatting warnings. See TASK-022 for coverage and release limits.

## Preserve the established Android upgrade path

Supersede the Android portion of the identity unification: retain `org.bitcoinpurity.puritywallet` and `group.io.bluewallet.bluewallet`, restoring native/codegen/store/install configuration and existing preferences. Shared currency/privacy JavaScript selects the original Android preference group and the new Apple group per platform. Apple identifiers remain under `au.com.bitcoininstitute.puritywallet`. Increase the Android local version code to 2 and allow the release script to replace any numeric base code.

The published GitHub 1.0.0 APK was downloaded and checked against its SHA256SUMS: package `org.bitcoinpurity.puritywallet`, version code 1. Its signing certificate differs from the local temporary test key. The recovered original release key signed both the initial ARM64 artifact and the final four-ABI universal 1.1.0/code-2 APK. The universal APK retains all 100 original native-library paths, passes ELF architecture, signature, checksum, and 16 KiB APK alignment checks, and preserves minimum/target SDK, required features, and permissions. An independent Android 36 ARM64 emulator accepted an in-place upgrade from public 1.0.0 while retaining app UID/data directory/first-install time; launch succeeded without observed runtime errors. The other three ABIs were checked statically, not runtime-tested. Local test signing remains separate from the public signature. No data migration, uninstall, or data clear was used, and the user's existing emulator was untouched. Historical sections below describe earlier stages.

## Unified application identity

Supersede the initial Android `org.bitcoinpurity.puritywallet` and inherited Apple `io.bluewallet.bluewallet` IDs with `au.com.bitcoininstitute.puritywallet`. Apple extension IDs retain `.Stickers` and `.MarketWidget`. App Group entitlements and JavaScript/Swift/Kotlin preference clients move together to `group.au.com.bitcoininstitute.puritywallet`; activity/task IDs, codegen/native packages, store links, and build/export/install configuration are aligned. Native target/module names, URL schemes, wallet formats, and GitHub ownership are retained.

This installs a separate application; prior apps and data are retained, with explicit backup/import required for wallet recovery. No data or credential migration is implemented. Firebase client configuration and Apple registered IDs/App Group/provisioning profiles must be generated for the new identity before production distribution. Earlier migration entries below describe the prior stages.

## GitHub organization migration

Use `PurityWallet/PurityWallet` for the canonical repository, app About link, npm repository metadata, README repository badges/checkout instructions, and the local origin remote. Preserve historical upstream issue/PR references and native application identities.

## Version 1.1.0

Align Android version `1.0.0` and inherited Apple/npm version `8.0.2` to the PurityWallet public version `1.1.0`. Preserve build-number configuration, application identities, and wallet storage; no data migration is required.

## Replay-warning localization coverage

Extend the seven replay-check messages from English and simplified/traditional Chinese to all 71 supported app locales. Retain the existing keys and language loaders, and add coverage checks that read each loaded dictionary before fallback. Locale vocabularies record replay-risk terminology; the signing and failed-check acknowledgement behavior is unchanged.

## Legacy Bitcoin chain replay warnings

Add a read-only mempool.space mainnet check without migrating wallet data or changing Purity Electrum/broadcast configuration. Coin Control labels shared UTXOs, including frozen outputs. Send warns for shared selected inputs and repeats the check for actual coin-selected inputs before signing. Both all-shared transactions and unknown checks require explicit risk acknowledgement; cancellation stops signing. Failed checks explain the uncertainty and allow an informed user to proceed. English and simplified/traditional Chinese copy cover checking, failure, replay risk, and acknowledgement. Existing signing and transaction review continue after the gate succeeds. API availability and accuracy bound this online warning; it is not protocol-level replay protection.

## BlueWallet to PurityWallet visible brand

This migration updates presentation, distribution metadata, and artwork. iOS/macOS internal projects, targets, modules, identifiers, schemes, storage namespaces, endpoints, and dependency references remain compatible. Android is intentionally published as the separate application `org.bitcoinpurity.puritywallet` so it can coexist with BlueWallet.

The Android package split creates a new application data directory and does not automatically migrate an existing BlueWallet installation. Users must restore through the wallet backup/import flow. Android native code packages, codegen metadata, package-dependent scripts, and the Firebase package selector are aligned with the new identity; the complete Firebase client file still needs to be regenerated for this package before production. Shared preference key strings remain unchanged for JavaScript/native interoperability.

The wallet artwork now uses a blue colorway of the Bitcoin Purity mark. The geometry and silver faceted center are retained, while the gold accents are replaced with cobalt/electric blue to distinguish PurityWallet from the gold Purity Node identity.

The About screen now links to the PurityWallet repository and the official Bitcoin Purity X account. The obsolete BlueWallet Telegram entry was removed because no corresponding Bitcoin Purity Telegram channel is published.

## Purity service defaults

Bundled Electrum peer lists are consolidated to the Bitcoin Purity TLS endpoint across JavaScript and native widget clients. The predefined block-explorer catalog is consolidated to the Bitcoin Purity mempool explorer. Persisted custom-service keys and parsing behavior are retained.

## In-wallet donation handoff

The Settings Donate action is migrated from the legacy `https://donate.bluewallet.io/` browser link to the existing on-chain Send flow. The recipient is centralized in one replaceable parameter. The initial value is deliberately invalid until the official PurityWallet developer address is supplied, preventing accidental payment to an arbitrary valid address.

## Temporary Lightning UI gate

Lightning and Ark creation choices and the Lightning Network settings row are hidden behind a disabled feature flag. No Lightning implementation or persisted data is removed, allowing the feature to be restored later without a wallet-data migration.

## Standard Bitcoin wallet creation

New-wallet creation no longer exposes a wallet-type choice. A disabled presentation flag leaves the upstream selection state, constructors, route parameters, and multisig screens intact; the unchanged default creates a native SegWit (`p2wpkh/HD`) Bitcoin wallet. Existing persisted wallets and import formats are not migrated or removed.

## Existing Apple release artifact verification

Inspection of the prior `PurityWallet-1.0.0-2.ipa` confirms Bundle ID `org.bitcoinpurity.puritywallet`. The selected new Apple Bundle ID cannot update that previously uploaded TestFlight record. Continuing under the new ID requires a new App Store Connect app record and matching signing/App Group/APNs setup, independently of Individual-to-Organization membership conversion. No external Apple records or notification-service configuration were changed.

## Coinbase spendability repair

Previously UTXOs from listunspent (and locally reconstructed replacement inputs) reached coinselect without Coinbase checks. The fix adds optional classification metadata, a shared spendability policy and asynchronous cached classification. No wallet reimport, seed conversion, server changes or consensus changes are needed. Old unknown UTXOs remain visible and become spendable after successful normal synchronization.

Fresh actual headers and listunspent/history heights replace estimated confirmations only for Coinbase eligibility. Height verification is invalidated on header identity changes and reconnects, preventing persisted or reorganized heights from remaining trusted. The total-balance display is retained; a dedicated immature-balance UI is deferred. See [UTXO spendability architecture](architecture/utxo-spendability.md).

## Coin Control immature-output label

Coin Control now distinguishes confirmed immature Coinbase outputs with a localized badge. The shared spendability calculation exposes diagnostic reasons so unknown verification is not confused with immaturity. This is a presentation change with no wallet-data migration, new network calls, balance-category changes or changes to selection/signing policy.

## Send Coin Control entry

The Send ellipsis action is replaced with a visible secondary Coin Control button above Next. The existing localized title, navigation callback and loading protection are reused. No persisted-state, route or transaction-policy migration is required.

## Immature-only Coin Control access

Live emulator inspection found that the Wallet Details Coins entry counted spendable outputs and became inaccessible for immature-only wallets. Its count now uses all owned UTXOs, restoring entry access without changing spending eligibility or stored data.

## Multisig CI balance fixture

The public multisig fixture spent its remaining 108880 sats, so its old fixed current-balance expectation is stale. The integration test now retains immutable funding assertions and reconciles live balance with transaction history; an offline funded-to-empty refresh test preserves positive-balance coverage. No runtime behavior, dependency or data migration is required. See [wallet balance validation](architecture/testing.md).

## Native release workflow repair

PR #2 exposed the pinned Android SDK action's removed `tools` default and an iOS signed build requiring absent publishing secrets. Both signed-release workflows now run only on `master` pushes or manual dispatch, as requested; existing PR native E2E builds remain enabled. Android setup explicitly requests `platform-tools`. Production releases still require their real configured secrets and have not been validated by this scheduling change. No application or wallet-data migration is required.

## Android E2E boot focus

Run `40625679228` built successfully but failed UI tests because a SystemUI startup ANR, recorded before the wallet launch, held window focus. Its first failure screenshot shows the wallet home screen behind the system error dialog. The workflow now drains boot broadcasts and closes stale system dialogs once before Detox starts. API level, tests, retries, reporting and application behavior remain unchanged; there is no wallet-data migration.

## E2E compatibility with Purity features

The UI tests now use the existing default wallet type and obey the disabled wallet-type/Lightning flags. Per the user's explicit choice, three vault-creation cases are skipped until that UI is enabled. Historical Bitcoin multisig signatures move to offline cryptographic validation; native UR import and Send/Coin Control remain exercised on Purity. No application or wallet-data migration is needed. Funded Purity multisig cosign-screen E2E coverage remains a limitation.

## BitcoinPurity notification ownership (historical deployment)

The iOS release depends on a compatible notification backend on node1 at `notifications.bitcoinpurity.org`. Client registration moves from Ground Control's BlueWallet host to this BitcoinPurity endpoint. The optional Ark push endpoint stays empty while no BitcoinPurity equivalent is deployed. Existing subscription payload formats remain compatible; backend source is consumed without modifying the upstream dependency. APNs credentials, chain selection, HTTPS, provider responses, and the public privacy policy must be verified before rebuilding the release archive. Actual-device delivery is verified with that signed build before App Review submission.

The backend now runs on node1 with verified HTTPS, renewal, API contracts, Purity RPC observation, and a topic-specific production APNs key. A synthetic push received Apple's expected `BadDeviceToken` response; the subsequent genuine-device test received Apple HTTP 200 and the user confirmed iPhone receipt. Android remote push is temporarily disabled by user decision while BitcoinPurity FCM credentials are unavailable. The public privacy policy has been updated to reflect the service and retention configuration.

The notification privacy notice no longer promises automatic deletion when delivery is disabled or the wallet is uninstalled. It follows the verified retention policy, with complete English and Chinese copy and existing English fallback for other locales. This disclosure correction is available in TestFlight as iOS `1.0.0 (2)`; it does not alter the notification protocol or wallet data.

The deployment and TestFlight results above concern APNs topic `org.bitcoinpurity.puritywallet`. During the October 30 source integration, Apple identifiers remain those selected by origin/master (`au.com.bitcoininstitute.puritywallet`), and the notification startup validation/example now require that matching topic. New topic credentials, provisioning profiles, app records, and actual-device delivery have not been deployed or verified by this integration.

## Purity Wallet Connect Provider

REQ-025 adds `@bitcoinpurity/pwc-provider-rn` 0.1.0 and `@ubjs/react-native` 0.31.0-8. The SDK is published only on GitHub Packages, so every `npm ci` needs a GitHub token with `read:packages`: developers add `//npm.pkg.github.com/:_authToken=<token>` to their user `~/.npmrc`, and the Buildkite pipeline must provide the `PWC_PACKAGES_READ_TOKEN` secret before CI can install dependencies. That secret is the one exception to REQ-020's rule that workflows reference no secrets.

Native: an iOS `pod install` and an Android Gradle sync pick up the two autolinked modules. Their libraries cover iOS devices and simulators and Android `arm64-v8a`/`x86_64`; the universal APK's `armeabi-v7a` and `x86` slices carry the SDK library for `armeabi-v7a` only and no player, so PWC is hidden there. Mac Catalyst links neither. No wallet data migrates; existing wallets become eligible automatically.
