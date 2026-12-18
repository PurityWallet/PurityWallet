# TASK-040: Public version 1.2.1 and App Store submission

Status: Implemented; the tag, the GitHub release, the signed APK and the App Store submission follow the merge (see Not done)

Requirement: REQ-029

## Scope

- `package.json`, `package-lock.json` (root entries), `android/app/build.gradle` (`versionName`) and the 12 `MARKETING_VERSION` entries of the iOS/macOS app and extension targets in `ios/BlueWallet.xcodeproj/project.pbxproj` change from `1.2.0` to `1.2.1`. `ShareExtensionTests` keeps `1.0`; Apple `CURRENT_PROJECT_VERSION` is unchanged.
- `android/app/build.gradle`: local `versionCode` `3` to `4`.
- Documentation: REQ-029, the release version and Apple app record sections of the product specification, `docs/api/compatibility.md` and `docs/architecture/branding.md`.

## Verification

- `tests/unit/release-version.test.ts` passes with every location at `1.2.1`.
- The published 1.2.0 APK (`PurityWallet-1.2.0.apk`) was read: package `org.bitcoinpurity.puritywallet`, `versionName` `1.2.0`, `versionCode` `1797446994`.

## Not done

- Tag `1.2.1` and the GitHub release are created after the merge.
- Signing the release automation's 1.2.1 APK with the original release key and attaching it to the release need the key's owner.
- Exporting and uploading the CI iOS archive and submitting it for App Store review are done by the owner.
