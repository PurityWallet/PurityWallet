# TASK-038: Carry the Release entitlements in the CI iOS archive

Status: Implemented; the first master build with the change is not yet exported (see Not done)

Requirement: REQ-028

## Scope

- `.github/workflows/build-ios-release-pullrequest.yml`, step `Build Unsigned iOS Archive`: after `xcodebuild archive`, ad hoc `codesign` of the embedded frameworks, the four iOS extensions (with the Release entitlements for `QuickLookPreview` and `WidgetsExtension`) and the app (with `BlueWalletRelease.entitlements`), before the archive is compressed. An extension without an entitlements decision fails the step. `ShareExtension` is embedded only for Mac Catalyst and is absent from the iOS archive.
- `tests/unit/unsigned-release-workflows.test.js`: runs the step with stub `xcodebuild` and `codesign`.

## Verification

- On the owner's Mac, the build #70 archive exported with the `app-store-connect` method gave the app and its extensions only `application-identifier`, `beta-reports-active`, `com.apple.developer.team-identifier` and `get-task-allow`: no App Group and no `aps-environment`.
- Archiving with `CODE_SIGN_IDENTITY=-` instead failed: Xcode requires a provisioning profile for every iOS target, even for ad hoc signing.
- The same build #70 archive signed ad hoc with the commands of this step, then exported with the owner's distribution certificate, gave the app and all four extensions the same entitlements as an export of a locally signed archive of the same commit.
- The updated workflow test failed before the step changed (no `codesign` calls; an unknown extension did not fail the step) and passes after it; `tests/unit/buildkite-gha-workflows.test.js` still passes.

## Not done

- No run of the changed workflow yet: the first master build after the merge, exported and uploaded by the owner, confirms it.
