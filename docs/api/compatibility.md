# API compatibility

## Legacy-chain read-only API

Replay checks use Bitcoin mainnet `https://mempool.space/api/tx/:txid` and `/tx/:txid/outspends`. The transaction response must contain the requested `txid` and a `vout` array of `value` (integer satoshis) and `scriptpubkey` (hex). The outspends response is indexed by output number and must provide a boolean `spent`. An explicit 404 on the transaction endpoint means absent; other unsuccessful or malformed responses mean unknown. Requests time out after 10 seconds and at most four transaction groups are checked concurrently.

Only transaction IDs are disclosed to this third-party service; no keys or signed transactions are sent. Purity Electrum preferences, transaction/broadcast protocols, wallet storage, and navigation parameters remain unchanged.

An unknown result requires a distinct replay-risk acknowledgement before signing, while still allowing an informed user to continue. It does not permanently block sending or imply that the output is absent.

All supported app locales provide the same seven replay-check localization keys. This changes translated presentation only; API responses and transaction/navigation contracts are unchanged.

Android retains public identity `org.bitcoinpurity.puritywallet` and shared preference namespace `group.io.bluewallet.bluewallet`. Apple uses `au.com.bitcoininstitute.puritywallet`, extension suffixes `.Stickers`, `.MarketWidget`, `.ShareExtension`, `.QuickLookPreview` and `.QuickLookThumbnail`, and App Group/preferences `group.au.com.bitcoininstitute.puritywallet`. Shared JavaScript selects the group per platform. Background task and user-activity identifiers follow the new app identity. Public URL schemes, native bridge module names, Electrum endpoints, and wallet serialization remain compatible. Mac Catalyst builds omit the `RNBackgroundFetch` native module (REQ-021); iOS and Android keep it.

## Application identity and service compatibility

Android updates retain the original package and preference namespace to preserve application data and settings, and must use the existing compatible app-signing identity and a higher distributed build code. Android Firebase package metadata must match `org.bitcoinpurity.puritywallet`. Apple App Group entitlements and Apple native/JavaScript preference clients use `group.au.com.bitcoininstitute.puritywallet`; changed Apple IDs/groups remain separate data namespaces. The experimental renamed Android package is also separate and is not automatically migrated. No existing applications/data are deleted.

The universal Android APK retains all four public 1.0.0 ABIs (`armeabi-v7a`, `arm64-v8a`, `x86`, `x86_64`). This packaging change does not change service APIs, wallet serialization, or preference keys.

## Configurable service compatibility

The bundled defaults are `electrum.bitcoinpurity.org:50002:s` and `https://mempool.bitcoinpurity.org`. Existing Electrum preference keys and block-explorer storage formats are unchanged, so explicit saved custom values remain compatible.

## Notification API migration

The notification base URL moves to `https://notifications.bitcoinpurity.org`, with no BlueWallet fallback. Existing JSON request bodies for `POST /majorTomToGroundControl`, `POST /getTokenConfiguration`, `POST /setTokenConfiguration`, `POST /unsubscribe`, and `POST /enqueue` remain compatible. Tokens identify the intended iOS/Android delivery provider; the deployed provider configuration must belong to PurityWallet. The backend observes Purity mainnet rather than a legacy-chain node. Ark's separate `/register` integration remains disabled until a BitcoinPurity implementation is deployed.

The current notification deployment accepts iOS identities only and returns HTTP 403 for Android remote push requests. The Android client does not reuse saved remote tokens or offer remote push settings until its own FCM provider is available. Registration and unsubscribe return HTTP 201; preference and test-push requests return HTTP 200.

`setTokenConfiguration` with `level_all=false` disables delivery without deleting subscriptions/preferences. `unsubscribe` removes the supplied payment identifiers; it does not purge existing delivery records or logs. The corrected in-app disclosure documents these existing semantics without changing the API contract.

The source configuration targets APNs topic `au.com.bitcoininstitute.puritywallet`. Prior TestFlight and delivery verification used `org.bitcoinpurity.puritywallet`; the new Apple record, matching profiles/credentials, and actual-device delivery still require verification. No deployed backend or Apple account configuration is changed by this integration.

## Donation navigation contract

Donate uses the existing internal `SelectWallet` and `SendDetailsRoot` routes. It passes the selected on-chain `walletID` and the configured `PURITY_WALLET_DONATION_ADDRESS` as the Send recipient. It does not change public deep links, serialized formats, or external APIs.

## Lightning compatibility

Disabling `isLightningUiEnabled` changes only visible feature entry points. Existing Lightning classes, route names, backup formats, and persisted wallet records remain compatible and are not migrated or deleted.

## Wallet creation compatibility

The `AddWallet` route retains its wallet-type and type-index parameters. Only the visible selector is disabled, leaving navigation contracts, wallet constructors, persisted serialization, import formats, and existing-wallet behavior unchanged. With no internal override, the upstream default remains native SegWit.

## Version 1.1.0

The public version update changes release metadata only; API, protocol, navigation, application identity, and wallet storage contracts remain compatible.

## Version 1.2.0

The public version update (REQ-026) changes release metadata only; API, protocol, navigation, application identity, and wallet storage contracts remain compatible. Android updates from 1.1.0 keep the package and signing identity and need a `versionCode` above `1793357554`.

## Version 1.2.1

The public version update (REQ-029) changes release metadata only; API, protocol, navigation, application identity, and wallet storage contracts remain compatible. Android updates from 1.2.0 keep the package and signing identity and need a `versionCode` above `1797446994`.

## GitHub repository location

The canonical repository is `PurityWallet/PurityWallet`. Updating repository links and the local origin URL does not change application identities, wallet storage, or network/API contracts.

The new Apple Bundle ID is published through its own App Store Connect record and TestFlight (REQ-027), with matching APNs topic/signing/capability configuration. The previous record for `org.bitcoinpurity.puritywallet` is removed; its builds' data is not migrated, so its testers restore wallets from backup. This source change does not migrate the existing notification backend configuration.

## Coinbase metadata and spending compatibility

UTXOs may contain optional `isCoinbase: boolean`. Absence means unknown; older wallets are lazily classified on their next normal UTXO refresh. Verified classification is backward compatible with JSON wallet storage; live height verification is memory-only and is never restored as trusted from storage. Seeds and derivation paths are unchanged.

The Electrum contract remains standard `blockchain.scripthash.listunspent`, `blockchain.scripthash.get_history`, `blockchain.transaction.get` and `blockchain.headers.subscribe`; no server-provided Coinbase flag or verbose support is required. Transaction construction remains synchronous. Callers supplying new UTXOs must resolve unknown status asynchronously with `BlueElectrum.prepareUtxos()` before construction. The shared selector excludes ineligible inputs even when manually supplied; an entirely ineligible set produces a diagnostic error.

`getUtxoSpendabilityReason()` exposes the synchronous policy result (`spendable`, `frozen`, `unknown_coinbase_status`, `unknown_chain_height`, or `immature_coinbase`) for Coin Control labels. The existing boolean helper delegates to it with unchanged spending behavior. The badge requires no navigation, storage or RPC changes.

The Send Coin Control button retains `navigate('CoinControl', { walletID })`. Moving this entry out of the Send ellipsis menu changes presentation only; existing routes, selected-coin parameters and frozen-balance shortcuts remain compatible.

Wallet Details reads the existing `getUtxo(true)` complete-set contract for its Coins count; the Coin Control route and transaction-selection contracts are unchanged.

Multisig CI validation reconciles the existing wallet balance with transaction history using the same Electrum methods. This test-only repair does not change balance policy, RPC requirements, derivation, signing or stored wallet formats. See [wallet balance validation](../architecture/testing.md).

Release-build workflows remain limited to `master` pushes/manual dispatch. Under REQ-019 CI produces unsigned Android APK and iOS archive artifacts without signing credentials or TestFlight upload; under REQ-028 the iOS archive carries ad hoc signatures with the Release entitlements, so exporting it with the distribution certificate keeps the App Group and push entitlements. This changes build/distribution behavior only; local/manual signing, application identities, wallet APIs/storage, and native PR E2E checks remain unchanged. Unsigned artifacts are not production-signed updates.

REQ-020 moves workflow execution to self-hosted Buildkite agents through Buildkite's GitHub Actions compatibility. It changes CI hosting and scope only: CI no longer runs integration or native E2E tests, which reach the live Purity network. Application APIs, storage, identities and release artifacts are unchanged.

Android E2E boot preparation uses standard API 36 `am` shell commands before Detox starts. It changes no application APIs, permissions, wallet state, runtime dialog policy or test selection.

E2E feature gating and offline historical hardware fixtures change tests only. No production feature, Electrum RPC/endpoint, wallet storage, seed, signing or Coinbase spendability contract changes. See REQ-013 and the E2E feature/fixture boundaries in the testing architecture.

## Purity Wallet Connect (REQ-025)

PurityWallet implements PWC-CORE-001 v0.2.1 and the Provider side of PWC-TRANSPORT-REMOTE-001 v0.2.0 through `@bitcoinpurity/pwc-provider-rn` 0.1.0. Messages are NIP-44 encrypted ephemeral Nostr events of kind `27180` on `wss://relay.bitcoinpurity.org`; the wallet answers only paired Clients. Delegator pairings (§4.6) and delegated principals (§6.2) are offered: `remote.paired` carries `delegator: true` for a pairing that asked for it. LOCAL, BROWSER and MOBILE (`wake_url`, `return`) are not offered.

| Item | Value |
|---|---|
| Network | `mainnet` |
| Script types | `p2wpkh`, `p2pkh` |
| Account methods | `account.getBalance`, `address.getReceiveAddress`, `address.list`, `utxo.list`, `transaction.list`, `transaction.get`, `psbt.create` (P2WPKH only), `psbt.sign` (P2WPKH only), `message.sign`, `transaction.broadcast` |
| Message formats | `bip322-simple` for P2WPKH accounts, `legacy` for P2PKH accounts |
| Identifiers | `wallet_id` `w` + 32 hex characters; `account_id` `<wallet_id>:0`; stable for a wallet on a device, not across devices |
| Events | Not sent (`Provider.notify` is not called) |
| Capabilities platform | `desktop`, as reported by the SDK (its open question RN-1) |

Wallet storage, seeds, derivation, Electrum RPCs and the existing Send, Coin Control and replay-check contracts are unchanged. The Provider state (pairing transport keys, grants, Operations) is a new Keychain item, `pwc_provider_state`, and is not part of wallet backups: a restored or reinstalled wallet must pair again.
