# TASK-042: Disable Bugsnag error reporting

Status: Implemented

Requirement: REQ-031

## Scope

- `index.js` no longer imports `bugsnag.js`, which is deleted; `blue_modules/analytics.ts` no longer reports errors to Bugsnag, and the General settings screen no longer passes the opt-out to it.
- `ios/BlueWallet/AppDelegate.swift` and `MainApplication.kt` no longer start Bugsnag.
- The `bugsnag` API key is removed from `ios/BlueWallet/Info.plist`, `ios/Widgets/Info.plist` and `AndroidManifest.xml`; the Bugsnag Gradle plugin and its property are removed from the Android build.
- `tests/unit/bugsnag-disabled.test.ts` fails if the key, a native start or the Gradle plugin comes back, for example in an upstream merge.
- Documentation: REQ-031, the privacy policy and the README.

## Verification

- The unit tests pass.
- A Release archive of the app has no `bugsnag` key in its `Info.plist`.
