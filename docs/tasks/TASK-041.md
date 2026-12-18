# TASK-041: Remove the iMessage sticker extension

Status: Implemented

Requirement: REQ-030

## Scope

- `ios/BlueWallet.xcodeproj/project.pbxproj`: the `Stickers` target, its build configurations, its asset catalog and its embedding in `BlueWallet` are removed; `ios/Stickers/` and the `Stickers` scheme are deleted.
- `.github/workflows/build-ios-release-pullrequest.yml` no longer signs `Stickers.appex`; `.github/workflows/e2e-ios.yml` no longer removes the target or its scheme.
- `fastlane/Fastfile`, `fastlane/Matchfile` and `ios/export_options.plist` drop `au.com.bitcoininstitute.puritywallet.Stickers`.
- Tests: the branding test no longer expects the `.Stickers` identifier, the release version test counts 10 Apple targets, and the CI signing test no longer expects `Stickers.appex`.
- Documentation: REQ-030, the product specification, `docs/api/compatibility.md` and `docs/architecture/branding.md`.

## Verification

- A Release archive of the app has no `Stickers.appex` under `PlugIns`.
- The unit tests above pass.
