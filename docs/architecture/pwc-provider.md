# PWC Provider (REQ-025)

PurityWallet embeds the Purity Wallet Connect Provider of `@bitcoinpurity/pwc-provider-rn` 0.1.0. The package is a UniFFI binding of the Rust Provider: its TypeScript layer (`Provider`, `RemoteServer`, prompts, `WalletBackend`) runs on Hermes, and its protocol logic is in prebuilt native libraries (`libpwc_provider_rn.so` per Android ABI, `pwc_provider_rn.xcframework` for iOS). The player `@ubjs/react-native` 0.31.0-8, a TurboModule with a small C++ shim and a prebuilt runtime, loads those libraries. The repository builds no Rust.

```text
Settings > Purity Wallet Connect ──┐
PwcPromptHost (approval modals) ───┼── blue_modules/pwc-provider.ts ── Provider + RemoteServer (SDK, native)
                                   │                                         │ wss://relay.bitcoinpurity.org
StorageProvider wallets ───────────┴── class/pwc-backend.ts (WalletBackend) ◄┘ Core requests
```

## Modules

| Module | Role |
|---|---|
| `class/pwc-backend.ts` | `PwcWalletBackend`, the SDK's `WalletBackend` over the wallets of `StorageProvider`. Selects eligible wallets, derives identifiers and maps balances, addresses, UTXOs, transactions, PSBTs, signatures and broadcasts |
| `class/bip322.ts` | BIP-322 simple signature of a message by a P2WPKH key, which the SDK expects from a TypeScript backend |
| `blue_modules/pwc-provider.ts` | Availability gate, the single Provider and its REMOTE server, state persistence, pairing, prompt queue, grant and Client management |
| `components/PwcPromptHost.tsx` | Mounted in `MasterView`: starts the Provider when wallets are loaded, follows `AppState`, and shows each prompt in a modal |
| `screen/settings/PwcConnections.tsx` | Pairing by scan or paste; paired Clients with their grants; a delegator's websites (`delegatedPrincipals`) with their grants; unpair, revoke grant and revoke website (`revokeDelegated`). It re-reads the Provider every 2 seconds, because websites are opened and closed without a prompt |

## Availability

`isPwcAvailable()` is true on iOS except Mac Catalyst, and on Android when the first ABI of `supportedAbisSync()` is `arm64-v8a` or `x86_64`: the player's prebuilt runtime has only those two Android ABIs, so `System.loadLibrary` would fail elsewhere. Only then does the module `require()` the SDK, whose entry imports the player and installs `globalThis.uniffi`. The Settings entry and the prompt host render nothing when PWC is unavailable.

Mac Catalyst: neither xcframework has a Mac Catalyst slice. `ios/Podfile` moves `-l"UbjsReactNative"`, `-framework "UniffiRuntimeJsi"` and `-framework "pwc_provider_rn"` from the app's link flags to `OTHER_LDFLAGS[sdk=iphone*]`, the same mechanism as REQ-021. Both frameworks are dynamic: CocoaPods does not copy an xcframework without a matching slice, so the Podfile also makes the embed script skip `install_framework` for them when `EFFECTIVE_PLATFORM_NAME` is `-maccatalyst` (the script runs with `set -u` and would fail on the missing path). The player's sources still compile for Mac Catalyst, as they include no framework header; its TurboModule class is absent there, which JavaScript never asks for.

## Provider lifecycle

- `startPwc(getWallets)` creates the Provider once, with `PwcWalletBackend`, the prompt queue, `config` `{ providerName: 'PurityWallet', delegation: true }`, and the state read from the Keychain service `pwc_provider_state`. A state that cannot be restored is discarded with a console error and a new Provider starts.
- The REMOTE server runs while the app is in the foreground and the Provider has paired Clients or a pairing is in progress, with `relays: ['wss://relay.bitcoinpurity.org']` and `providerId: 'puritywallet'`. It is closed when the app goes to the background (the SDK's host guidance; pairings stay in the state). Closing it ends the delegated sessions, and the SDK deletes a private website's principal and grants with its session; `inactive` (system dialogs, Face ID) is not leaving the foreground.
- The state is saved to the Keychain after a pairing, an unpair, a revocation of a grant or website and every answered prompt, and when the app goes to the background.

## Backend mapping

- **Eligible wallets:** P2WPKH HD wallets (`HDSegwitBech32Wallet` and its Electrum-seed and SLIP39 subclasses, `HDAezeedWallet`) and P2PKH HD wallets (`HDLegacyP2PKHWallet` and its Electrum-seed and SLIP39 subclasses), excluding `HDLegacyBreadwalletWallet` (mixed P2PKH/P2WPKH). Watch-only, multisig, nested SegWit and Taproot wallets are not offered. Each has one account.
- **Identifiers:** `walletId` = `w` + first 32 hex characters of SHA-256 of `pwc-wallet:` + `getID()`; `accountId` = `walletId` + `:0`. Network `mainnet`.
- **Balance (Core §4.3):** effective unspent outputs are `getUtxo(true)`. `D` is the value of owned inputs of unconfirmed wallet transactions whose parent is confirmed; `confirmed = Σ confirmed effective + D`. An unconfirmed output is self-funded when its transaction spends only owned inputs and its unconfirmed parents are self-funded. Each effective output is immature (Coinbase not mature under REQ-007), locked (frozen or reserved, otherwise mature), spendable (REQ-007 `spendable`) or in no category (unknown status or height). A wallet never synchronized gives `SYNC_INCOMPLETE`; an owned unconfirmed input without a value gives `STATE_UNAVAILABLE`. `sync` is `synced` while Electrum is connected, else `offline`, with the verified tip when known.
- **Addresses:** external indexes `0..next_free_address_index` (receive) and internal `0..next_free_change_address_index` (change); below the next free index is `used`. `receiveAddress` is `getAddressAsync()`.
- **UTXOs:** the same classification as the balance gives `spendable` and `restrictions`; `blockHeight` is present when confirmed.
- **Transactions:** `getTransactions()`; `confirmed` with a block height when confirmations ≥ 1, else `unconfirmed`; the fee only when every input value is known.
- **PSBT creation:** `fetchUtxo()`, then `createTransaction(utxos, targets, ceil(feeRate / 1000) sat/vB, change address, sequence, skipSigning)` with spendable UTXOs minus the reserved ones, restricted to `selected` when given. `vsize` is coinselect's estimate; change indexes are the outputs paid to the change address.
- **PSBT signing:** each requested input's previous output script gives the address and its private key; the input is signed with `SIGHASH_ALL`. The SDK signs P2WPKH inputs only (otherwise `UNSUPPORTED_SCRIPT`), so P2PKH accounts leave `psbt.create` and `psbt.sign` out of their methods and the SDK refuses both with `UNSUPPORTED_OPERATION`.
- **Messages:** BIP-322 simple (`class/bip322.ts`) for P2WPKH, `bitcoinjs-message` without the SegWit header for P2PKH.
- **Broadcast:** `BlueElectrum.broadcastV2`; a rejection becomes `TRANSACTION_REJECTED`.

## Prompts

The SDK calls the handler for one prompt at a time; the handler resolves when the User has answered, so the next prompt waits. `PwcPromptHost` shows the prompt in a modal. Dismissing refuses (`reject()`), and a prompt the Provider withdrew (`isWithdrawn()`, checked every second) closes without an answer. Each prompt shows the Client's claimed name with a note that it is not verified.

- **Pairing:** the 6-digit code to compare and the Client's relays. A delegator pairing (`isDelegator`) adds the three statements of REMOTE §4.6.
- **Delegated requests:** when `requester.delegation` is present, `claimedName` is the website's origin; the prompt shows the delegator's name (`viaName`) as the unverified path instead of the claimed-name note, and marks private browsing (REMOTE §6.2).
- **Permission:** the requested scopes, network, expiry and maximum amount, and the note required for `psbt:create` that created PSBTs disclose the coins and their key-origin data. The User picks at least one account among the requested ones (all eligible accounts when the request names none); the grant carries the requested scopes, expiry and constraints and the picked wallets and accounts.
- **PSBT signing:** the account, each output (address or script, amount, whether it returns to the account), fee, fee rate and the number of inputs signed. Approval decodes the PSBT, builds the previous outputs of `inputsToSign` and calls `confirmLegacyReplayRisk` (REQ-014) before `approve()`; declining the warning leaves the prompt open.
- **Message signing:** the account, address, format and exact message.

## Native build

- Android: the player's library module builds its C++ shim for `arm64-v8a` and `x86_64` (its `abiFilters`); the SDK's library module packages its `.so` files. Both are autolinked.
- iOS: `PwcProviderRn` and `UbjsReactNative` pods are autolinked; their dynamic frameworks are embedded by the Pods embed script.
- Install: `.npmrc` maps `@bitcoinpurity` to `https://npm.pkg.github.com`. Developers provide a `read:packages` token for that host in their user npm configuration. CI workflows append `//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}` to the checkout's `.npmrc` and run `npm ci` with `NODE_AUTH_TOKEN` from the `PWC_PACKAGES_READ_TOKEN` secret.
