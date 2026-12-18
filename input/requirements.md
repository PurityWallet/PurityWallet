# Requirements

## REQ-001: PurityWallet visible-brand rebrand

- Replace user-visible `BlueWallet` branding with `PurityWallet` across the app and store metadata.
- Use a PurityWallet-specific blue colorway of the Bitcoin Purity logo so the wallet is visually distinct from Purity Node.
- The canonical GitHub repository is `https://github.com/PurityWallet/PurityWallet`; use it for the app's repository link, npm repository metadata, and local origin remote.
- Preserve URL schemes, native project/target/module names, wallet serialization, service endpoints, and dependency coordinates. Cross-platform application identities and shared preference groups are defined by REQ-016.

## REQ-002: Purity network defaults

- The only bundled default Electrum server is `electrum.bitcoinpurity.org:50002:s`.
- The only bundled predefined block explorer is `https://mempool.bitcoinpurity.org`.
- User-configured Electrum servers and custom block-explorer URLs remain supported.

## REQ-003: In-wallet PurityWallet donations

- Tapping Donate opens the wallet's on-chain send flow instead of an external BlueWallet website.
- The user selects a send-capable on-chain wallet before entering the send screen.
- The recipient is supplied through one replaceable PurityWallet donation-address parameter; no amount is preset and no payment is sent without normal user review and confirmation.
- Until the official address is configured, use an intentionally invalid placeholder so funds cannot be sent to an unrelated address.

## REQ-004: Temporarily hide Lightning features

- PurityWallet does not currently offer Lightning wallet creation or Lightning network settings in the user interface.
- Hide the Lightning and Ark wallet-type choices, including advanced wallet-type menus.
- Preserve the underlying Lightning implementation and persisted wallet data for future re-enablement and compatibility.

## REQ-005: Independent Android application identity

- Retain `org.bitcoinpurity.puritywallet` as the Android `applicationId` and code namespace to preserve the existing Android upgrade path (REQ-017).
- Keep URL schemes and wallet formats compatible; iOS identifiers and shared preference groups follow REQ-016.
- Update Android native package references, React Native codegen configuration, Firebase package metadata, and Android install/test scripts to the new identity.
- Allow the Android PurityWallet build to coexist with BlueWallet as a separate application. Existing BlueWallet app data is not migrated automatically; users must use the wallet backup/import flow.

## REQ-006: Create one standard Bitcoin wallet type

- Hide wallet-type selection in the new-wallet interface so the unchanged default creates a native SegWit Bitcoin wallet.
- Keep the existing multisig, legacy, Taproot, Lightning, and Ark creation implementations and navigation contracts in place for upstream compatibility.
- Keep wallet import and compatibility with existing wallets unchanged.

## REQ-007: Enforce Coinbase spendability

- Classify creating transactions using bitcoinjs-lib and cached raw Electrum transactions; missing status remains unknown and is retried on normal UTXO synchronization.
- Only spend Coinbase outputs when the actual connected Electrum tip satisfies `tipHeight - coinbaseHeight + 1 >= 100`.
- Enforce one shared rule for automatic/manual selection, Send Max, fees, RBF, CPFP and PSBT construction across on-chain wallet types; preserve ordinary unconfirmed spending and frozen-output policy.
- Retain immature/unknown outputs and total balance. Invalidate Coinbase height verification on tip changes, reconnects or stale tip data; refresh heights from listunspent/history, never estimated confirmations.
- Preserve storage, seed/derivation and Electrum protocol compatibility without new dependencies or UI redesign.

## REQ-008: Label immature Coinbase outputs in Coin Control

- Show a localized Immature badge beside Coinbase UTXOs that have fewer than 100 confirmations, using the existing verified chain-tip/height data and shared spendability rule.
- Do not label mature or ordinary outputs as immature. Missing classification or unavailable/stale height verification must not be presented as confirmed immaturity.
- Preserve output visibility, selection, frozen/change badges and existing transaction-construction safeguards.
- Wallet Details must count all owned UTXOs for the Coin Control entry, including wallets containing only immature, unknown or frozen outputs.

## REQ-009: Expose Coin Control directly on Send

- Move the Coin Control entry out of the Send screen's ellipsis menu into a visible secondary button above Next.
- Reuse the existing localized Coin Control title, selected-wallet navigation and loading-state protection.
- Keep the selected-coins summary, frozen-balance shortcut and coin-selection/spendability behavior unchanged.

## REQ-010: Keep multisig CI balance checks accurate

- Validate the public multisig wallet's current balance against its transaction history instead of assuming its funds remain unspent forever.
- Retain fixed historical funding assertions and deterministic coverage of funded-to-empty balance refreshes.
- Run the lint, unit and integration jobs in a clean Node 24 Linux container before committing and pushing the repair; retain existing secrets-related coverage limitations.

## REQ-011: Separate native PR validation from release builds

- Run iOS and Android release-build workflows only on pushes to `master` or manual dispatch; PRs retain the existing native E2E build checks and lint/unit/integration checks.
- Explicitly request `platform-tools` from the Android SDK setup action rather than its removed default `tools` package.
- CI builds unsigned artifacts under REQ-019. Actual distribution still requires the correct production signing identity outside these CI workflows.

## REQ-012: Prepare Android emulator UI before E2E launch

- After emulator boot and before Detox starts, wait for pending boot broadcasts with a bounded timeout and close stale system startup dialogs.
- Retain Android API 36, all E2E cases, retries, synchronization and failure artifacts. Do not persistently suppress ANR/crash dialogs or dismiss dialogs after wallet tests start.

## REQ-013: Align E2E coverage with Purity feature availability

- Default wallet creation and dice entropy must use the already-selected on-chain type, without waiting for hidden type buttons.
- As explicitly requested, register the three vault-creation UI cases as skipped while wallet-type selection is disabled; restore them automatically when enabled. Gate Lightning-only scan checks by the existing Lightning flag and retain on-chain BIP21 coverage.
- Keep multisig UR import and Send/Coin Control navigation in E2E. Verify the historical Bitcoin hardware-signature fixture offline rather than requiring its UTXOs on the Purity chain. Do not enable hidden production features, change Electrum endpoints or relax spendability guards.

## REQ-014: Legacy Bitcoin chain replay warnings

- Use the read-only `https://mempool.space/api` Bitcoin mainnet API to check whether Purity UTXOs also remain unspent on the legacy Bitcoin Core chain.
- Coin Control checks every UTXO, including frozen outputs, and prominently marks matching outputs with a replay-risk warning.
- Send checks selected inputs and displays a warning when all of them exist on the legacy chain. Before signing, repeat the check against the actual inputs chosen by coin selection, including automatic selection.
- When every actual input matches, require explicit acknowledgement that the transaction may also spend BTC on the legacy chain before signing or continuing to broadcast review. Cancelling stops transaction creation.
- Compare transaction ID, output index, value, and output script, and require an unspent output. A transaction's historical existence alone is insufficient.
- Show pending/failed checks explicitly. A failed check must not be treated as absence. Explain that replay risk cannot be determined and allow the user to proceed to signing and broadcast review only after explicit risk acknowledgement; cancellation stops the attempt.
- Checks send only transaction IDs to mempool.space, never private keys or signed transaction data. Purity Electrum and broadcast settings remain unchanged.
- Provide all seven replay-check messages in every supported app language, including failed-check uncertainty and explicit risk acknowledgement, without relying on English fallback for these messages.

## REQ-015: PurityWallet 1.1.0 version

- Set the app's public version to `1.1.0` consistently in Android, iOS/macOS app and extension targets, and root npm package metadata.
- Preserve wallet data and service contracts; platform application identities and Android build-number progression follow REQ-016 and REQ-017.

## REQ-016: Apple application identity and platform compatibility

- Use `au.com.bitcoininstitute.puritywallet` for the iOS/macOS main app Bundle ID. Android retains its original application identity under REQ-017.
- Use `.Stickers` and `.MarketWidget` suffixes for the existing Apple extension targets.
- Use `group.au.com.bitcoininstitute.puritywallet` for the Apple App Group and Apple shared preference clients. Android shared preference clients retain `group.io.bluewallet.bluewallet` under REQ-017.
- Align native source packages, codegen metadata, Android package selectors, Apple signing/export configuration, background task and user-activity identifiers, install/deep-link scripts, and app-store links with the new application identity.
- Preserve native project/target/module names, URL schemes, wallet serialization, Purity service endpoints, and the GitHub organization `PurityWallet`.
- Apple builds with a changed identity remain separate from prior Apple installations and require explicit wallet backup/import. Do not delete existing apps or data; Android follows the in-place upgrade requirements in REQ-017.

## REQ-017: Preserve the Android upgrade path

- Retain Android application ID/namespace `org.bitcoinpurity.puritywallet`, including native/codegen references, the Firebase package selector, store links, and install scripts.
- Retain Android shared preferences under `group.io.bluewallet.bluewallet`, including currency, privacy, native settings, and widget clients. Select the preference namespace per platform in shared JavaScript.
- Keep the public version at `1.1.0` and increase the local Android `versionCode` from `1` to `2`. Release automation must accept the updated base code and use a value higher than every previously distributed build.
- Use the same existing app-signing key (or a valid supported signing lineage) for APK and Google Play updates. App-signing identity is distinct from an upload key and the developer organization's domain.
- Build a single universal APK covering all four architectures present in public 1.0.0: `armeabi-v7a`, `arm64-v8a`, `x86`, and `x86_64`. Sign with the recovered original release key and verify package/version/signature continuity and in-place upgrade behavior.
- Verify an in-place emulator upgrade of the original Android package without uninstalling it or clearing its data. Keep the separate experimental `au.com.bitcoininstitute.puritywallet` Android app/data untouched.
- Keep Apple Bundle IDs/App Groups under `au.com.bitcoininstitute.puritywallet`, and preserve the GitHub organization `PurityWallet`.

## REQ-018: Operate a BitcoinPurity notification service

- Deploy the wallet notification backend on `ubuntu@node1` and expose it at `https://notifications.bitcoinpurity.org`.
- Send push tokens and payment subscriptions only to the BitcoinPurity service, with no fallback to BlueWallet-operated notification endpoints.
- Preserve the existing Ground Control registration, configuration, unsubscribe, and test-notification API contracts.
- Observe the Purity chain and use the PurityWallet APNs topic `au.com.bitcoininstitute.puritywallet`.
- Enable production iOS delivery only for this release; temporarily disable Android remote push registration and its settings entry until BitcoinPurity FCM credentials are available.
- Keep the optional Ark payment-push endpoint disabled while Ark creation is unavailable and no BitcoinPurity equivalent is deployed.
- Validate the deployed backend before rebuilding and submitting the iOS release; update the public privacy policy to match the actual service and retention behavior.
- Align the in-app notification disclosure with the deployed retention rules: disabling delivery or uninstalling does not erase server records; unsubscribe removes the specified payment subscriptions, not existing logs. Describe delivery records (about 3 days), operational logs (about 7 days), startup cleanup of transaction-ID subscriptions older than about 90 days, and address/preferences retention until removal.
- Maintain complete English, Simplified Chinese, and Traditional Chinese notification disclosures; other locales use the existing English fallback until their corrected translations are available. Preserve this disclosure when rebuilding the current release.
- Align the backend APNs topic with REQ-016. Prior device-delivery evidence belongs to the old Apple identity; verify new Apple app records, profiles, credentials, and actual-device delivery before distributing the new identity. This source integration does not modify deployed services.

## REQ-019: Build Android and iOS CI artifacts without release signing

- Keep the existing master-push/manual release-build triggers, app identities, public version, build-number progression, and PR E2E/test workflows.
- Build and upload an explicitly unsigned Android Release APK without release keystores, signing passwords, or substitute signing keys.
- Build and upload an unsigned iOS device archive with code signing disabled; do not create/import signing keychains, fetch provisioning profiles, export an App Store IPA, or upload to TestFlight in CI.
- Remove CI dependencies on Android and Apple release-signing credentials. Retain local/manual signed-release tooling and production signing requirements outside these workflows.
- Label CI artifacts as unsigned. They require appropriate signing before installation or distribution and do not verify a production release or upgrade.

## REQ-020: Run GitHub workflows on self-hosted Buildkite agents through GitHub Actions compatibility

- Run every `.github/workflows/*.yml` file on self-hosted Buildkite agents. The Buildkite pipeline's Steps, configured in the Buildkite UI rather than in the repository, import them with the `github-actions` Buildkite plugin on the `linux-small` queue, which selects workflows by the build's GitHub event; the Buildkite pipeline is a regular pipeline triggered by the GitHub webhook.
- Map `ubuntu-latest` and `ubuntu-24.04` to the `purity-linux` queue and `macos-15` and `macos-26` to the `purity-macos` queue.
- Every `runs-on` label used by the workflows is mapped in the plugin's `runners`; an unmapped label falls back to a Buildkite-hosted queue. Generated Linux jobs run as the agents' existing `buildkite-agent` user (`experimental-runner-user: false`).
- Keep existing triggers, including `workflow_dispatch`, job steps, artifacts, and the REQ-019 unsigned release behavior.
- Remove steps written for disposable GitHub-hosted runners that delete host files, prune Docker, clear shared caches, or change host udev/KVM rules. Agent hosts provide disk space.
- Every workflow declares `permissions: {}` and requests no GitHub token, so the pipeline's "Allow workflow-authorized GitHub access tokens" setting stays off for this public repository. `actions/setup-node`, `actions/setup-java` and `ruby/setup-ruby` default their `token` input to `github.token`, and `buildkite-gha` rejects such a job without permissions, so the workflows pass `token: ''`; `actions/checkout` runs as Buildkite's native adapter and checks out the public repository anonymously. The Mac Catalyst workflow runs on pushes to every branch except `master`, looks up the branch's open PR into `master` through the unauthenticated public GitHub API, and builds only when that PR has the `mac-dmg` label, builds it unsigned, and does not post PR comments; the DMG remains a build artifact.
- CI runs only the lint and unit jobs. `ci.yml` triggers on pushes to every branch except `master` instead of `pull_request`, because Buildkite labels new commits on a PR branch as `push` events and would otherwise run CI only when a PR is opened or reopened. Integration tests and Detox E2E tests reach the live Purity network (`electrum.bitcoinpurity.org`), so CI does not run them: the `ci.yml` integration job is removed, and the `e2e-android.yml`/`e2e-ios.yml` workflows stay in the repository for future use but are not listed in the Buildkite import step. This supersedes the PR integration/E2E checks of REQ-011 and REQ-019; the tests remain available for local runs.
- CI provides no test-wallet secrets: the workflows no longer reference `HD_MNEMONIC`, `HD_MNEMONIC_BIP84`, `BIP47_HD_MNEMONIC`, `HD_MNEMONIC_BIP49`, `HD_MNEMONIC_OLD`, `HD_MNEMONIC_BIP49_MANY_TX`, `HD_MNEMONIC_BREAD`, `FAULTY_ZPUB`, `MNEMONICS_COBO` and `MNEMONICS_COLDCARD`. Buildkite fails a job whose referenced secret is missing, whereas the tests that use these values skip themselves when they are unset; that coverage is not run in CI.
- No imported workflow references a secret other than the GitHub Packages read token of REQ-025, because `buildkite-gha` resolves every referenced secret before a job starts and fails the job if one is missing: the Mac Catalyst workflow builds an unsigned DMG without the keychain, signing, App Store Connect or TestFlight steps (the `testflight` label no longer has an effect), and the unsigned iOS release workflow no longer uploads Bugsnag sourcemaps.
- The Mac Catalyst and unsigned iOS release workflows no longer run `maxim-lobanov/setup-xcode`, which switches Xcode with `sudo` and hung on a password prompt on the self-hosted Mac agent (build #21); they use the Xcode the agent has selected with `xcode-select`.
- The Mac Catalyst and unsigned iOS release workflows set `LANG` and `LC_ALL` to `en_US.UTF-8`, because CocoaPods and fastlane fail without a UTF-8 locale and the self-hosted Mac agent sets none (build #22).
- CI runs unit tests with `--testTimeout=30000`, because first component renders took over Jest's 5 s default on the slowest `purity-linux` agent (builds #18 and #23).
- `ios/Podfile` raises `IPHONEOS_DEPLOYMENT_TARGET` below 15.6 to the app target's 15.6 in the Pods project and its targets: Xcode derives the Mac Catalyst deployment target from it through the SDK's version map, which has no iOS 15.1 entry, so Pods fell back to macOS 10.15, which Xcode 27 on the self-hosted Mac agent rejects (builds #24–#27).
- The Mac Catalyst and unsigned iOS release workflows, which run on the self-hosted Mac agent, do not cache npm (`actions/setup-node` without `cache`): saving the ~2 GB npm cache from that agent to Buildkite's cache timed out after the Mac Catalyst DMG was built and failed the job (build #34).
- The Android release workflow does not pipe `yes` into `sdkmanager --licenses`: `buildkite-gha` runs scripts with `pipefail`, so `yes` ending with SIGPIPE (exit 141) failed the step before the build (builds #38 and #47). `android-actions/setup-android` has already accepted the licenses.
- The unsigned iOS release workflow runs on `macos-15`, like the Mac Catalyst workflow: on `macos-26` its job failed with exit status 126 before any step (`buildkite-gha: cannot execute binary file`), having received the same `buildkite-gha` runtime as the Linux jobs (builds #38, #47 and #52). On the self-hosted agent the label only selects the `purity-macos` queue.
- The unsigned iOS release workflow's scripts that run in the default shell and contain a pipeline start with `set +o pipefail`. They were written for GitHub's default `bash -e`, while `buildkite-gha` runs scripts with `pipefail` and checks out a detached HEAD without local branches: the branch lookup in "Get Latest Commit Details" then selected nothing with `grep -v detached` and failed the job without output before any build step (build #61). Steps with an explicit `shell: bash` keep `pipefail`.
- No workflow runs `sudo`. The unsigned iOS release workflow's "Setup Xcode Path" no longer runs `sudo xcode-select -s /Applications/Xcode.app`: `sudo` asks for a password on the self-hosted Mac agent, and the step waited at the prompt until the job's 180-minute timeout (build #64). The agent already selects that Xcode.
- Agent installation, fork-PR policy, and disabling GitHub Actions are configured outside the repository.

## REQ-021: Build Mac Catalyst without background fetch

- The `TSBackgroundFetch` 4.1.1 pod required by `react-native-background-fetch` 4.4.2 ships an xcframework with only `ios-arm64` and `ios-arm64_x86_64-simulator` slices, so the Mac Catalyst archive fails at `TSBackgroundFetch/TSBackgroundFetch.h` (REQ-020, build #28).
- Mac Catalyst builds leave background fetch out: `ios/Podfile` excludes `RNBackgroundFetch.mm` from `macosx` SDK (Mac Catalyst) compilation and removes `RNBackgroundFetch` and `TSBackgroundFetch` from the app's Mac Catalyst link flags.
- On Mac Catalyst the app does not load `react-native-background-fetch`; Ark background swap monitoring registration, run completion, timeout and stop calls become no-ops. Ark swaps are still handled in the foreground. Background fetch on macOS is not required.
- iOS device and simulator builds, and Android, keep background fetch unchanged.

## REQ-022: Embed valid React Native frameworks in Mac Catalyst builds

- React Native 0.85.3's prebuilt `React.framework` and `ReactNativeDependencies.framework` Mac Catalyst slices hold copies where the macOS versioned layout has symlinks (`Versions/Current`, the root binary and `Resources`) and keep resource bundles at the framework root. `codesign` rejects the embedded frameworks ("bundle format is ambiguous"), so the Mac Catalyst DMG workflow fails after a successful archive (REQ-020, Buildkite build #33).
- When Mac Catalyst builds embed such a framework, restore the versioned layout: `Versions/Current` → `A`, the root binary and `Resources` as symlinks into `Versions/Current`, and root resource bundles moved into `Versions/A/Resources`.
- Frameworks that already have the versioned layout, and iOS device and simulator builds, are unchanged.

## REQ-023: Integrate upstream BlueWallet v8.0.4

- Merge upstream `BlueWallet/BlueWallet` tag `v8.0.4` (167 commits after merge base `0de188c`) into PurityWallet, taking upstream fixes, dependency/toolchain updates (React Native 0.88, npm 12.2.2) and new features.
- Preserve every PurityWallet requirement above (REQ-001 to REQ-019): brand, Purity network defaults, donation flow, hidden Lightning/wallet-type UI, Coinbase spendability, replay warnings, version `1.1.0` / Android code 2, Android and Apple identities, BitcoinPurity notifications, and unsigned master/manual-only CI release builds.
- Give upstream's new Apple targets (Share Extension, Quick Look Preview, Quick Look Thumbnail) PurityWallet identifiers `au.com.bitcoininstitute.puritywallet.{ShareExtension,QuickLookPreview,QuickLookThumbnail}`, the existing App Group, team, and version. Keep inherited compatibility identifiers (URL schemes, document UTIs, shortcut types/URLs) unchanged.
- Do not adopt upstream's signed "Apple Release" orchestration; keep the REQ-019/REQ-020 workflows and apply only upstream tool/action version maintenance to them (npm 12.2.2, Ruby 3.4.11, action pins). The Mac agent workflows do not cache CocoaPods either: saving that cache timed out and failed the job after the DMG was uploaded (build #42).
- Keep REQ-020 to REQ-022 (Buildkite CI, Mac Catalyst without background fetch, valid Catalyst frameworks). For the framework layout use upstream's `scripts/normalize-catalyst-framework.sh`, which also handles React Native 0.88's root headers/modules/privacy manifest, in place of the inline repair written for 0.85.3.
- Keep the donation entry working wherever upstream reuses the Settings list (including the large-screen drawer).
- Adapt tests only where upstream fixtures conflict with Purity rules (explicit Coinbase status, valid cached raw transactions, gated wallet-type E2E cases); never skip or disable tests to pass.
- Upstream features that address the legacy Bitcoin chain (MoonPay "Buy Bitcoin" button, mempool.space accelerator link) arrive unchanged in this merge; REQ-024 hides them.

## REQ-024: Hide legacy-chain purchase/accelerator entries and the iOS rate link

- Hide the MoonPay "Buy Bitcoin" button on wallet transaction screens (empty and list placements); it sells legacy-chain Bitcoin, not Purity coins.
- Hide the mempool.space accelerator entry on the transaction status screen and its menu action; it cannot accelerate Purity transactions. In-app RBF/CPFP actions remain.
- Hide the About screen rate button on iOS/Mac Catalyst and remove its link to BlueWallet's App Store listing. Keep the Android Play Store rate button.
- Control the first two with disabled flags in `blue_modules/features.ts`, like the Lightning gate; keep the upstream components and tests.

## REQ-025: PWC Provider through the React Native SDK

- PurityWallet acts as a Purity Wallet Connect (PWC) Provider over the REMOTE transport with `@bitcoinpurity/pwc-provider-rn` 0.1.0. The protocol is implemented by the package's prebuilt native libraries; this repository adds no Rust sources, crates or Rust toolchain steps.
- Install the SDK and its player `@ubjs/react-native` 0.31.0-8 as exact direct dependencies. The `@bitcoinpurity` npm scope resolves to GitHub Packages, which needs a GitHub token with `read:packages` to install. Workflows that run `npm ci` take it from the `PWC_PACKAGES_READ_TOKEN` secret, the only secret a workflow references (amends REQ-020).
- The SDK and its player ship native libraries only for iOS devices and simulators and for Android `arm64-v8a` and `x86_64`. On Mac Catalyst, and on Android devices whose primary ABI is another, the app does not load the SDK and hides PWC. Mac Catalyst builds leave the SDK's frameworks and the player's library out of the link, as REQ-021 does for background fetch.
- Serve on the public relay `wss://relay.bitcoinpurity.org`. Connect only while the app is in the foreground and a Client is paired or a pairing is in progress.
- Expose single-signature HD wallets that hold private keys and use P2WPKH or P2PKH scripts, one account per wallet, on network `mainnet`, with opaque identifiers derived from the wallet ID. Each account offers balance, receive address, address list, UTXO list, transaction list and lookup, PSBT creation, PSBT signing, message signing (BIP-322 simple for P2WPKH, legacy for P2PKH) and transaction broadcast. `address.create` is not offered. PSBT creation uses the wallet's coin selection and the REQ-007 spendability rule; outputs held by Provider reservations count as locked.
- Settings has a Purity Wallet Connect screen: the User pairs a Client by scanning or pasting its `pwc-remote:` URI, and reviews paired Clients and their grants, with unpair and revoke actions.
- Delegation is enabled (PWC-TRANSPORT-REMOTE-001 §4.6, §6.2): a Client may pair as a delegator, which acts on behalf of websites. The pairing prompt states that the application acts on behalf of websites, that the wallet trusts the website identities it reports, and that each website still needs its own permission. Each prompt for a website shows its origin as the requester and the delegator's unverified name as the path, and marks private browsing. The Purity Wallet Connect screen lists each delegator's websites with their grants and revokes a website on its own; while the screen is open the list follows websites the delegator opens or closes. Leaving the foreground ends every website's session: a private-browsing website is then removed with its grants and must ask for permission again, and other websites keep their grants and open a new session.
- Each approval prompt (pairing with its 6-digit code, permissions with account selection, PSBT signing, message signing) shows the request as computed by the Provider and needs explicit approval; rejecting or dismissing refuses. Before a PSBT signature is approved, the REQ-014 legacy-chain replay check runs on the account's inputs being signed, with the same acknowledgement rules.
- Keep the Provider state, which holds the pairing keys and grants, only in the platform Keychain or Keystore.
- Out of scope: wallet-change events (`Provider.notify`), the `desktop` platform the SDK reports in `pwc.getCapabilities` (its open question RN-1), and translations; new strings are English, and other locales use the English fallback.

## REQ-026: PurityWallet 1.2.0 version

- Set the app's public version to `1.2.0` consistently in Android, the iOS/macOS app and extension targets, and root npm package metadata (supersedes the version in REQ-015). The `ShareExtensionTests` test target keeps its own version.
- Increase the local Android `versionCode` from `2` to `3`. The published 1.1.0 APK carries `versionCode` `1793357554`, set by the release automation from the build time (REQ-019), so the public 1.2.0 APK is the release automation's build of the 1.2.0 commit, signed with the original release key (REQ-017); a build with the local code cannot update 1.1.0 installations.
- Apple build numbers are unchanged; the release automation sets them from the build time.
- Publish the release as Git tag `1.2.0` with a GitHub release whose notes list the pull requests merged since `1.1.0`, as for 1.1.0. The signed APK is attached by the owner of the release key.

## REQ-027: iOS distribution through a new App Store Connect record

- Distribute iOS builds with Bundle ID `au.com.bitcoininstitute.puritywallet` (REQ-016) through TestFlight, under a new App Store Connect app record for that Bundle ID. Testers install through TestFlight; Ad Hoc builds are not distributed.
- Remove the previous record for `org.bitcoinpurity.puritywallet` (Apple ID `6826754569`). Only its owner used it, through the internal TestFlight builds `1.0.0 (1)` and `1.0.0 (2)`. The removal is irreversible, and `org.bitcoinpurity.puritywallet` is not used for a new Apple record. The Android package of the same name is unaffected.
- The two apps do not share data: a tester of the previous app installs the new one and restores wallets from their backup.
- The owner signs and uploads iOS builds locally; CI keeps producing unsigned artifacts (REQ-019).

## REQ-028: Carry the Release entitlements in the CI iOS archive

- After archiving without code signing (REQ-019), the iOS release workflow signs the archive ad hoc (identity `-`, no certificate or provisioning profile), from the inside out: the embedded frameworks, then the extensions, then the app. The app is signed with `ios/BlueWallet/BlueWalletRelease.entitlements`, `WidgetsExtension.appex` with `ios/WidgetsExtension.entitlements` and `QuickLookPreview.appex` with `ios/QuickLookPreview/QuickLookPreview.entitlements`; `QuickLookThumbnail.appex` and `Stickers.appex` have no entitlements. An embedded extension without such a decision fails the job.
- Purpose: exporting the archive with the owner's distribution certificate keeps the App Group and push entitlements, so the owner uploads the CI archive to TestFlight (REQ-027) without rebuilding it. An archive without signatures exports without them.
- CI still uses no signing credentials, provisioning profiles, keychains or secrets, and does not export or upload (amends REQ-019). The artifact keeps the name `unsigned-ios-archive`: it carries no distribution signature.

## REQ-029: PurityWallet 1.2.1 version and App Store submission

- Set the app's public version to `1.2.1` consistently in Android, the iOS/macOS app and extension targets, and root npm package metadata (supersedes the version in REQ-026). The `ShareExtensionTests` test target keeps its own version.
- Increase the local Android `versionCode` from `3` to `4`. The published 1.2.0 APK carries the release automation's `versionCode` `1797446994`, so the public 1.2.1 APK is the release automation's build of the 1.2.1 commit, signed with the original release key (REQ-017).
- Apple build numbers are unchanged; the release automation sets them from the build time.
- Publish the release as Git tag `1.2.1` with a GitHub release whose notes list the pull requests merged since `1.2.0`. The signed APK is attached by the owner of the release key.
- Submit the iOS 1.2.1 build for App Store review under the App Store Connect record of REQ-027, so iOS is distributed through the App Store as well as TestFlight (amends REQ-027). The owner exports and uploads the CI archive (REQ-028) and submits it.

## REQ-030: Remove the iMessage sticker extension

- Remove the `Stickers` iMessage sticker pack extension from the iOS app, together with its `.Stickers` identifier (supersedes the `.Stickers` suffix in REQ-016). Its pack carried a BlueWallet-branded sticker, and an App Store submission of an app with an iMessage extension needs iMessage screenshots.
- The ad hoc signing of the CI iOS archive (REQ-028), fastlane match, the export options and the iOS end-to-end workflow no longer list the extension.
- The 1.2.1 release (REQ-029) includes this removal.

## REQ-031: Disable Bugsnag error reporting

- The app sends no crash reports, error details or diagnostic data to Bugsnag. The Bugsnag API key inherited from upstream belongs to BlueWallet's Bugsnag project, so reports from PurityWallet would reach BlueWallet.
- Bugsnag is not started on iOS, Mac Catalyst or Android, and the API key is removed from the iOS app, the iOS widget and the Android manifest. Android builds no longer apply the Bugsnag Gradle plugin, which uploads build symbols.
- The privacy policy states that the app sends no error diagnostics. The Disable Analytics setting keeps its other effects.
- The 1.2.1 release (REQ-029) includes this change.
