# TASK-036: Public version 1.2.0

Status: Implemented; the tag, the draft GitHub release and the signed APK follow the merge (see Not done)

Requirement: REQ-026

## Scope

- `package.json`, `package-lock.json` (root entries), `android/app/build.gradle` (`versionName`) and the 12 `MARKETING_VERSION` entries of the iOS/macOS app and extension targets in `ios/BlueWallet.xcodeproj/project.pbxproj` change from `1.1.0` to `1.2.0`. `ShareExtensionTests` keeps `1.0`; Apple `CURRENT_PROJECT_VERSION` is unchanged.
- `android/app/build.gradle`: local `versionCode` `2` to `3`.
- `tests/unit/release-version.test.ts`: the lockfile, Android and every Apple app and extension target report the `package.json` version.

## Verification

- The new test passed with every location at `1.1.0`, failed after only `package.json` and `package-lock.json` moved to `1.2.0` (Android still reported `1.1.0`), and passed once Android and Apple were updated.
- The published 1.1.0 APK (`PurityWallet-1.1.0.apk` on the GitHub release) was read: package `org.bitcoinpurity.puritywallet`, `versionName` `1.1.0`, `versionCode` `1793357554`.
- `tests/unit/branding.test.ts` and `tests/unit/unsigned-release-workflows.test.js` still pass.

## Not done

- Tag `1.2.0` and the draft GitHub release are created after the merge.
- Signing the release automation's 1.2.0 APK with the original release key, attaching it to the release and publishing it need the key's owner.
- No native build or device install in this environment.
