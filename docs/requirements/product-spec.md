# Product specification

## PurityWallet brand identity

The canonical repository belongs to the GitHub organization `PurityWallet`: `https://github.com/PurityWallet/PurityWallet`. App repository links, root npm repository metadata, checkout instructions, and the local origin remote use this location.

The product is presented to users as **PurityWallet** on iOS, Android, macOS Catalyst, launch surfaces, in-app localized copy, and app-store metadata. Its app, splash, and in-app brand artwork uses a PurityWallet-specific blue colorway of the Bitcoin Purity mark so it is visually distinct from the gold Purity Node identity.

Android retains application identity `org.bitcoinpurity.puritywallet` and preference namespace `group.io.bluewallet.bluewallet` for upgrades of already distributed APKs. iOS/macOS use `au.com.bitcoininstitute.puritywallet`; Apple extensions retain `.Stickers` and `.MarketWidget`, and Apple App Group/preference clients use `group.au.com.bitcoininstitute.puritywallet`. Shared JavaScript selects the preference namespace per platform. Native target/module names, URL schemes, wallet formats, service endpoints, and upstream dependency references retain their current values.

### Acceptance criteria

- Installed application labels display `PurityWallet`.
- User-facing localized strings no longer display `BlueWallet` or `Blue Wallet`.
- iOS, macOS Catalyst, Android, splash, in-app, and store icon assets derive from one 1024 px PurityWallet blue master icon.
- The mark geometry and silver/white faceted center remain recognizable while gold accents are replaced by a saturated cobalt/electric-blue palette.
- Android retains `org.bitcoinpurity.puritywallet` for application ID/code namespace; iOS/macOS main app Bundle IDs use `au.com.bitcoininstitute.puritywallet`.
- Apple extensions use `au.com.bitcoininstitute.puritywallet.Stickers` and `au.com.bitcoininstitute.puritywallet.MarketWidget`; Apple entitlements and preference clients use `group.au.com.bitcoininstitute.puritywallet`, while Android preference clients retain `group.io.bluewallet.bluewallet`. URL schemes, native module names, wallet formats, and network settings remain compatible.
- Android APK updates retain the original package, compatible app-signing identity, and data directory; build 1.2.1 uses local `versionCode` 4, with release automation required to exceed the highest previously distributed code (`1797446994` in the published 1.2.0 APK). Apple builds with changed Bundle IDs/App Groups remain separate apps and require backup/import. The experimental Android app under `au.com.bitcoininstitute.puritywallet` remains separate and is not automatically migrated.

### Android application identity

PurityWallet retains the existing Android application ID `org.bitcoinpurity.puritywallet`. Package-dependent Android metadata and service configuration must use this identity. The checked-in Firebase package selector is aligned for local builds, but the complete Firebase Android client configuration must be generated for this package before production distribution. Apple distribution requires registered app/extension IDs, the matching App Group, and provisioning profiles for these new identifiers.

## Purity network defaults

Fresh installations and default/reset behavior use only the Bitcoin Purity services below:

- Electrum: TLS at `electrum.bitcoinpurity.org:50002`
- Block explorer: `https://mempool.bitcoinpurity.org`

No other bundled fallback Electrum peers or predefined block explorers are offered. Explicit user configuration remains supported and is not overwritten.

## BitcoinPurity payment notifications (REQ-018)

Optional payment notifications use `https://notifications.bitcoinpurity.org`, deployed on node1. APNs tokens and payment subscriptions must not be registered with BlueWallet services. The backend observes the Purity chain and uses APNs topic `au.com.bitcoininstitute.puritywallet`.

The existing registration, preferences, unsubscribe, and test-push contracts remain compatible. The separate Ark payment-push endpoint stays disabled until BitcoinPurity operates that service. Backend deployment and verification are release prerequisites; the privacy policy must describe the deployed operator and actual retention rules.

This release enables production remote notifications on iOS only. Android remote registration, saved remote tokens, and the notification settings entry remain disabled until a BitcoinPurity Firebase service account is configured.

The in-app disclosure identifies the BitcoinPurity operator and explains collected identifiers, preferences, connection information, and retention. Switching delivery off or uninstalling does not delete server records. Unsubscribe removes the requested payment subscriptions without erasing existing logs. Delivery records are normally purged after about three days and operational logs are normally retained for about seven days. Transaction-ID subscriptions older than about 90 days are purged on service startup; address subscriptions and device preferences may remain until removed. The public policy provides details and a deletion-request contact. English and both Chinese variants are maintained; other locales use the existing English fallback for this notice.

The source configuration targets APNs topic `au.com.bitcoininstitute.puritywallet`. Prior TestFlight and delivery verification used `org.bitcoinpurity.puritywallet`; the new Apple record, matching profiles/credentials, and actual-device delivery still require verification. No deployed backend or Apple account configuration is changed by this integration.

## PurityWallet donations

The Settings Donate action remains inside PurityWallet. It asks the user to choose a send-capable on-chain wallet, then opens the standard Send screen with the configured donation recipient prefilled. The amount remains empty and the normal transaction review and confirmation flow is unchanged.

The recipient is defined by one replaceable configuration parameter. While the official developer address is pending, that parameter must contain an intentionally invalid placeholder rather than a valid third-party Bitcoin address.

### Acceptance criteria

- Donate does not open `donate.bluewallet.io` or another external donation page.
- Only send-capable on-chain wallets are offered for selection.
- The selected wallet ID and configured recipient are passed to the standard Send screen.
- No amount is preset and no transaction is automatically created, signed, or broadcast.

## Lightning feature visibility

Lightning support is temporarily unavailable as a user-selectable feature. The Add Wallet interface does not show Lightning, LNDHub, or Ark wallet choices, and Network settings does not show Lightning settings.

This is a reversible presentation gate. The underlying implementation, navigation contracts, and persisted wallet formats remain intact. Existing persisted Lightning wallets are not deleted or rewritten.

### Acceptance criteria

- Add Wallet does not expose Lightning wallet creation.
- Advanced wallet-type menus do not expose Lightning wallet creation.
- Network settings does not expose Lightning settings.
- Network settings and wallet-type selection remain controlled by disabled presentation flags.

## Standard Bitcoin wallet creation

The Add Wallet flow asks only for the wallet name and optional entropy. Its wallet-type controls are hidden, so the existing default state produces a native SegWit (`p2wpkh/HD`) Bitcoin wallet and proceeds to the standard backup screen.

The existing type-selection state, route parameters, wallet constructors, multisig screens, and import formats remain in the source for upstream compatibility. This is a presentation-only change.

### Acceptance criteria

- The Add Wallet screen does not show Bitcoin, multisig Vault, Lightning, or Ark type buttons.
- The Add Wallet header menu does not offer alternative wallet types.
- Without an explicit internal route override, Create follows the existing index `0` / on-chain default and instantiates `HDSegwitBech32Wallet`.
- Existing alternative wallet constructors, route parameters, and multisig screens are retained.
- Import Wallet remains available.

## Legacy Bitcoin chain replay warnings

Coin Control checks all outputs against Bitcoin mainnet using the read-only mempool.space API. Each output that has the same `txid:vout`, value, and locking script and remains unspent carries a prominent replay-risk label. Pending and failed checks have distinct labels; a failed request does not imply an output is absent.

Send checks manually selected inputs as soon as they are selected and warns when all of them match. Before creating/signing a transaction, it checks the actual inputs selected for the recipient amount and fee, including automatic selection. If all actual inputs match, a non-dismissible confirmation explains that this transaction may be replayed on Bitcoin Core's chain and spend the corresponding BTC. If any input cannot be checked, the confirmation instead explains that replay risk cannot be determined and that the corresponding BTC may still be spent. In both cases, only explicit risk acknowledgement permits signing and the existing broadcast-review flow. Cancel returns to editing. The acknowledgement applies only to that transaction creation attempt; subsequent attempts check again. Failed checks remain visible and do not permanently prohibit sending.

This is an online warning based on the API's current view, not a consensus-level replay protection mechanism or a guarantee of safety. Checks disclose queried transaction IDs to mempool.space. They do not send secrets or transactions to that service and do not change Purity networking or broadcast behavior.

All seven replay-check strings must be translated in each of the app's 71 supported locales. Each translation preserves the distinction between shared outputs and unknown checks, the possible spending of corresponding BTC on Bitcoin Core's chain, and explicit acceptance before continuing. Product names and `BTC` remain recognizable. These messages must not depend on English fallback.

## Release version

PurityWallet reports public version `1.2.1` in Android and all iOS/macOS app and extension configurations (REQ-029). Root npm package and lockfile versions match; a unit test keeps them equal. Build-number configuration and application identities are retained. The published 1.2.0 APK carries the release automation's time-based `versionCode` `1797446994`, so the public 1.2.1 APK is the release automation's build of the 1.2.1 commit signed with the original release key, published under Git tag `1.2.1`.

### Android distribution compatibility

The public GitHub 1.0.0 APK uses `org.bitcoinpurity.puritywallet` with `versionCode` 1. Its signing certificate differs from the local temporary test key. Public upgrade artifacts must be signed with the original release key or an applicable supported signing lineage; temporary test signatures verify local behavior only. The recovered original key has signed the ARM64 1.1.0/code-2 upgrade, which passed an in-place update from the public 1.0.0 APK. The universal release must contain all four original ABIs (`armeabi-v7a`, `arm64-v8a`, `x86`, `x86_64`) and pass original-signature and upgrade verification. Google Play distribution must retain an app-signing identity compatible with installed APKs. Developer organization verification is independent of the historical package-name prefix.

The four-ABI universal 1.1.0/code-2 APK has been built with the original release signature. All original native-library paths and expected ELF architectures were verified. A public 1.0.0 in-place upgrade and launch passed on Android 36 ARM64 without uninstalling or clearing data; UID/data directory/first-install time were retained. Other ABIs were verified statically, not runtime-tested.

### Apple app record boundary

iOS builds for `au.com.bitcoininstitute.puritywallet` are distributed through TestFlight under a new App Store Connect record for that Bundle ID (REQ-027), and from 1.2.1 through the App Store as well (REQ-029), with matching signing/App Group capabilities and APNs configuration. The previous record for `org.bitcoinpurity.puritywallet` (Apple ID `6826754569`), which only held the owner's internal TestFlight builds `1.0.0 (1)` and `1.0.0 (2)`, is removed; that Bundle ID is not used for a new Apple record. The apps share no data, so testers of the previous app restore wallets from backup. An Individual-to-Organization membership conversion alone does not require a Bundle ID change.

## Coinbase spendability

Coinbase rewards remain in the wallet's total balance and complete Coin Control UTXO list. The spendable UTXO set and transaction selector exclude unknown, frozen and immature outputs. The consensus boundary is exactly `actualTip - coinbaseHeight + 1 >= 100`; ordinary unconfirmed spending retains its existing policy.

Coinbase classification comes from txid-verified raw transactions using bitcoinjs-lib. Raw transaction caching and deduplicated batches avoid repeated downloads. Unknown outputs remain owned and are retried on normal UTXO refresh. Actual Electrum headers and freshly retrieved UTXO/history heights establish maturity; wall-clock estimates and cached verbose confirmations cannot establish it. Any changed tip, disconnect or expired tip verification requires fresh Coinbase height verification.

All on-chain wallet constructors share the guarded selector, including Send Max, fees, manual selection, hardware/watch-only and multisig PSBT creation, RBF/CPFP and BIP47 notifications. No seed, derivation, signing or serialization format changes are required. A separate immature/spendable balance label is outside this focused repair; the existing headline balance continues to show total ownership.

## Coin Control immature-output badge

Coin Control shows an Immature badge (`未成熟` in Simplified and Traditional Chinese) on verified Coinbase outputs below 100 confirmations. It uses the same spendability rule as transaction construction and verified Electrum heights, without extra network requests during rendering. Mature and ordinary outputs have no Immature badge; unknown classification or unavailable/stale height verification is not displayed as confirmed immaturity.

The badge can coexist with Frozen and Change. Outputs remain visible and retain the existing selection behavior; the transaction-construction guard continues to prevent spending immature inputs. Normal refresh/re-render uses current verified maturity, including the 99/100-confirmation boundary and rollback.

## Send Coin Control button

The Send screen exposes Coin Control as a secondary button below the fee row and above Next. It uses the existing localized Coin Control title and navigates with the currently selected wallet ID. It remains available for an empty wallet and is disabled during transaction processing, matching the previous menu behavior.

The Send ellipsis menu no longer contains Coin Control. The selected-coins summary and frozen-balance shortcut still open the same Coin Control route. Existing selection, maturity filtering, signing and wallet switching behavior is retained.

The Wallet Details Coins statistic counts all owned UTXOs, including immature, unknown and frozen outputs, so Coin Control stays accessible when none are currently spendable. The spendable set and transaction-construction guard retain their separate policy.

## Multisig CI balance validation

The public multisig integration fixture validates its current balance against transaction-history accounting and retains its immutable historical funding assertion. A deterministic funded-to-empty refresh test preserves positive-balance coverage without requiring public funds to remain unspent. Lint, unit and integration jobs must pass in a clean Node 24 Linux container before this repair is committed and pushed; tests requiring unavailable secrets remain explicitly unverified.

## Native CI and release-build scope

Pushes to every branch except `master` run lint and unit checks; integration and native E2E tests are not run in CI (REQ-020). Android and iOS release-build workflows run only for pushes to `master` or manual dispatch. Under REQ-019 they produce unsigned artifacts without release-signing credentials. Android SDK setup explicitly installs `platform-tools`, avoiding the removed legacy `tools` default.

Android E2E preparation waits for boot broadcasts (at most 120 seconds) and closes stale system dialogs before starting Detox. API 36 and the complete test suite remain enabled. ANR/crash reporting and application dialogs during test execution remain unchanged.

## E2E feature compatibility (REQ-013)

Default creation and entropy tests follow the preselected on-chain wallet type. Three vault-creation cases and, since REQ-023, upstream's multisig co-sign case follow the production wallet-type flag; Lightning scan branches follow the Lightning flag. Multisig UR import and Send/Coin Control remain native UI checks. Historical Bitcoin hardware signatures are decoded, combined and cryptographically validated offline, without assuming Bitcoin funds exist on Purity. Production feature flags, endpoints and transaction rules remain unchanged.

## Self-hosted Buildkite CI (REQ-020)

All `.github/workflows/*.yml` files run on self-hosted Buildkite agents through Buildkite's GitHub Actions compatibility. The Buildkite pipeline's Steps, configured in the Buildkite UI, run the `github-actions` Buildkite plugin on the `linux-small` queue; it maps `ubuntu-*` jobs to `purity-linux` and `macos-*` jobs to `purity-macos`, and the build's GitHub event selects the applicable workflows. Triggers, steps, artifacts and REQ-019 unsigned release behavior are retained, including `workflow_dispatch`. Steps that cleaned disposable GitHub runners or changed host KVM rules are removed, and every workflow requests no GitHub token (`permissions: {}`, with `token: ''` on setup actions whose input defaults to it). CI runs only lint and unit tests: integration and Detox E2E tests reach the live Purity network and run locally only. CI supplies no test-wallet mnemonics or extended public keys, so the unit, integration and E2E cases that need them skip themselves. The Mac Catalyst workflow runs on pushes to every branch except `master`, looks up the branch's open PR into `master` through the unauthenticated public GitHub API, and builds only when that PR has the `mac-dmg` label; it builds an unsigned DMG and performs no signing, TestFlight upload or Bugsnag upload, because the only Buildkite secret a workflow references is the GitHub Packages read token of REQ-025; Pods' iOS deployment targets below the app's 15.6 are raised to 15.6, so their derived Mac Catalyst target is macOS 12.5 and Xcode 27 can archive it; adding a label alone no longer starts a build, and no PR comment is posted. The Mac Catalyst and unsigned iOS release workflows do not cache npm, because saving that cache from the Mac agent timed out and failed the job. The unsigned iOS release workflow runs on `macos-15`, like the Mac Catalyst workflow, because its `macos-26` job received the Linux `buildkite-gha` runtime and failed before any step (builds #38, #47 and #52). Its default-shell scripts that contain a pipeline turn `pipefail` off, as GitHub's default shell does, because under `buildkite-gha`'s `pipefail` the branch lookup of the detached checkout failed the job before any build step (build #61). No workflow runs `sudo`, which asks for a password on the Mac agent: the iOS release job's `sudo xcode-select -s` waited at the prompt until the job timed out (build #64), so it uses the Xcode the agent has selected.

## Mac Catalyst without background fetch (REQ-021)

The `TSBackgroundFetch` xcframework has no Mac Catalyst slice, so Mac Catalyst builds do not include background fetch. `ios/Podfile` compiles the `RNBackgroundFetch` native module only for iOS and drops `RNBackgroundFetch` and `TSBackgroundFetch` from the app's Mac Catalyst link flags. On Mac Catalyst the app does not load `react-native-background-fetch`, and Ark background swap monitoring is not registered; Ark swaps are still handled in the foreground. iOS and Android keep background fetch unchanged.

## Mac Catalyst framework layout (REQ-022)

React Native 0.85.3's prebuilt `React.framework` and `ReactNativeDependencies.framework` Mac Catalyst slices are not valid macOS framework bundles, so `codesign` rejects them. Mac Catalyst builds restore the versioned layout (`Versions/Current` and root symlinks, resource bundles in `Resources`) when the frameworks are embedded in the app. Frameworks already in that layout and iOS builds are unchanged.

## Unsigned CI release artifacts (REQ-019)

Android CI builds a Release APK without a keystore or post-build signing and uploads it as `unsigned-apk`. iOS CI archives the Release app for a generic physical iOS device with code signing disabled, signs the archive ad hoc from the inside out with the Release entitlements of the app and of the widget and Quick Look preview extensions (REQ-028), then uploads the `.xcarchive` as a compressed `unsigned-ios-archive` artifact. Both preserve the app version and timestamp-based build number.

CI performs no Apple keychain/provisioning setup, App Store IPA export, or TestFlight upload. Unsigned artifacts require appropriate signing for installation/distribution; local/manual signed-release tools remain available. The owner uploads the iOS archive to TestFlight by exporting it with `xcodebuild -exportArchive` and the `app-store-connect` method, which re-signs it with the distribution certificate and keeps the archived entitlements. Native PR E2E checks, wallet behavior, identities, and production upgrade-signature requirements remain unchanged.

## Upstream v8.0.4 baseline (REQ-023)

The app is based on upstream BlueWallet `v8.0.4`. All PurityWallet behavior specified above is unchanged: brand, Purity Electrum/explorer defaults, donation flow, hidden Lightning and wallet-type selection, Coinbase spendability, replay warnings, version `1.1.0`, identities, notifications, and unsigned CI artifacts.

Upstream additions are included as shipped: iOS Share Extension and Quick Look preview/thumbnail extensions (under PurityWallet identifiers and the existing App Group), static home-screen shortcuts replacing quick actions, the Settings list in the large-screen drawer (Donate works there too), Electrum batch-limit recovery, RBF/CPFP verification against forged server data, and device-language autodetection.

Upstream's MoonPay "Buy Bitcoin" button and mempool.space accelerator link are hidden (REQ-024). Distribution of the three new Apple extensions requires registered App IDs and provisioning profiles for the new identifiers.

## Legacy-chain entries and rate link (REQ-024)

Wallet transaction screens show no "Buy Bitcoin" button, in either the empty-wallet or transaction-list placement. The transaction status screen offers only the in-app RBF/CPFP actions; when neither applies, no accelerator button or menu action appears. Both are controlled by disabled flags `isBuyBitcoinEnabled` and `isMempoolAcceleratorEnabled`.

The About screen shows the rate button only on Android devices with Google services, linking to the PurityWallet Play Store listing. iOS and Mac Catalyst show no rate button, and the app contains no link to BlueWallet's App Store listing.

## Purity Wallet Connect Provider (REQ-025)

PurityWallet is a PWC Provider over REMOTE: an application on another device pairs with the wallet through the public Nostr relay `wss://relay.bitcoinpurity.org` and then asks for balances, addresses, UTXOs, history, PSBTs, signatures and broadcasts, each subject to grants and approvals the User gives in the wallet. The protocol comes from the prebuilt `@bitcoinpurity/pwc-provider-rn` 0.1.0 package and its player `@ubjs/react-native` 0.31.0-8; the repository contains no Rust code. Both packages are installed from npm, the SDK from GitHub Packages with a `read:packages` token.

PWC is offered on iOS and on Android devices whose primary ABI is `arm64-v8a` or `x86_64`. It is hidden, and the SDK is not loaded, on Mac Catalyst and on other Android ABIs, where the packages have no native library.

### Wallets

Single-signature HD wallets with private keys and P2WPKH or P2PKH scripts are offered, one account each, on network `mainnet`. Watch-only, multisig, Taproot, nested SegWit, single-address and Lightning wallets are not. Wallet and account identifiers are opaque hashes of the wallet ID. Each account supports `account.getBalance`, `address.getReceiveAddress`, `address.list`, `utxo.list`, `transaction.list`, `transaction.get`, `message.sign` and `transaction.broadcast`; P2WPKH accounts also support `psbt.create` and `psbt.sign`, which the SDK cannot sign for P2PKH. Message signatures use BIP-322 simple for P2WPKH and the legacy format for P2PKH. PSBTs are built with the wallet's coin selection, change address and Coinbase spendability rule.

### Pairing and review

Settings > Purity Wallet Connect pairs a Client from a scanned or pasted `pwc-remote:` URI and lists paired Clients with their grants. The User can unpair a Client or revoke a grant.

A Client may pair as a delegator, an application such as a browser extension or bridge that acts on behalf of websites. The pairing prompt then states that the application acts on behalf of websites, that the wallet trusts the website identities it reports, and that each website still needs its own permission. Each website gets its own grants, separate from the delegator's and from other websites'. The screen lists each delegator's websites with their grants; the User can revoke a website on its own, and unpairing the delegator removes all of them. While the screen is open, the list follows the websites the delegator opens or closes.

### Approvals

Pairing shows the Client's claimed name and the 6-digit code to compare. Permission requests show the Client, the requested scopes and network, and let the User choose the accounts to grant. PSBT signing shows the account, each output's address and amount, whether it returns to the account, the fee and the fee rate; approval first runs the legacy-chain replay check on the account's inputs being signed and asks for acknowledgement when they are shared or unknown. Message signing shows the address, format and exact message. Dismissing a prompt refuses it. A request made for a website shows the website's origin as the requester, the delegator's unverified name as the path it came through, and whether the website is in private browsing.

### Connection and state

The wallet connects to the relay only in the foreground, and only when it has a paired Client or a pairing is in progress. When the wallet leaves the foreground, every website session of a delegator ends: a website in private browsing is removed together with its grants and must ask for permission again, while other websites keep their grants and open a new session when the wallet is back. The Provider state is kept in the Keychain or Keystore. Wallet-change events are not sent, and `pwc.getCapabilities` reports the platform `desktop` (SDK limitation RN-1).

### Acceptance criteria

- Pairing, permission, PSBT-signing and message-signing prompts can be approved or refused; nothing is signed without approval.
- A paired Client can read an account's balance, addresses, UTXOs and history, and create, sign and broadcast a transaction after approval.
- Unpairing a Client or revoking a grant takes effect immediately.
- A `pwc-remote:` URI with `delegator=1` pairs as a delegator after the User approves the stated warning; revoking one of its websites leaves the others unaffected.
- Mac Catalyst and Android `armeabi-v7a`/`x86` builds start without loading the SDK and show no PWC entry.
