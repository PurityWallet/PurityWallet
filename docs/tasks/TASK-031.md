# TASK-031: PWC Provider through the React Native SDK

Status: Implemented; native builds and the relay test are pending (see Not done)

Requirement: REQ-025

## Scope

- Add `@bitcoinpurity/pwc-provider-rn` 0.1.0 and `@ubjs/react-native` 0.31.0-8 as exact dependencies; map the `@bitcoinpurity` scope to GitHub Packages in `.npmrc`.
- `class/pwc-backend.ts`: the SDK `WalletBackend` over eligible P2WPKH/P2PKH single-signature HD wallets; `class/bip322.ts`: BIP-322 simple signatures.
- `blue_modules/pwc-provider.ts`: availability gate, Provider and REMOTE server on `wss://relay.damus.io`, Keychain state, pairing, prompt queue, Client and grant management.
- `components/PwcPromptHost.tsx` mounted in `MasterView`; `screen/settings/PwcConnections.tsx` with a Settings entry and route.
- `ios/Podfile`: link the SDK and player frameworks for iOS SDKs only and skip embedding them on Mac Catalyst.
- Workflows: authenticate `npm ci` to GitHub Packages with `PWC_PACKAGES_READ_TOKEN`; the workflow test allows exactly this secret.

## Verification

- Unit tests first for the backend mapping, BIP-322 test vectors, the availability gate and prompt queue, the prompt modals, the Podfile and the workflows.
- `npm run lint` and `npm run unit`.
- Result after merging master (React Native 0.88): `npm run lint` passes (three existing Prettier warnings in unrelated files); `npm run unit` passes, 133 suites, 1481 tests, 1 skipped.

## Not done

- No native Android, iOS or Mac Catalyst build and no device test in this environment (Linux container without the Android SDK or Xcode).
- No end-to-end run against a PWC Client over the relay.
