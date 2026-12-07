# TASK-025: Build Mac Catalyst without background fetch

Status: Complete for the archive: Buildkite build #33 archived the Mac Catalyst app on `purity-macos` (builds #30 and #32 failed with earlier versions, see Scope). Its later ad-hoc signing failure is TASK-026. iOS device and simulator builds are not yet verified on macOS.

Requirement: REQ-021

## Scope

- `ios/Podfile` `post_install`: set `EXCLUDED_SOURCE_FILE_NAMES[sdk=macosx*] = RNBackgroundFetch.mm` on the `RNBackgroundFetch` target, so Mac Catalyst compiles only its dummy source and never includes `TSBackgroundFetch/TSBackgroundFetch.h`, and move `-l"RNBackgroundFetch"` and `-framework "TSBackgroundFetch"` in the app's aggregate xcconfigs from `OTHER_LDFLAGS` to `OTHER_LDFLAGS[sdk=iphone*] = $(inherited) …`, so the iOS device and simulator SDKs still link both and Mac Catalyst links neither. The existing Pods deployment-target raise to 15.6 is kept. The first version set `platformFilter = ios` on the Pods target dependencies instead; Buildkite build #30 (Xcode 27.2) still compiled `RNBackgroundFetch.mm` for Mac Catalyst, so it was replaced. Build #32 compiled but failed linking with `ld: framework 'TSBackgroundFetch' not found`: it appended `OTHER_LDFLAGS[sdk=macosx*] = $(inherited)` followed by the flags without the two pods, but `$(inherited)` in a conditional setting inherits the unconditional value at the same level, which still contained them.
- `blue_modules/background-fetch.ts` exports `react-native-background-fetch`, or `null` on Mac Catalyst (`Platform.OS === 'ios' && Platform.isMacCatalyst`) without loading it: the library calls `TurboModuleRegistry.getEnforcing('RNBackgroundFetch')` on load, which throws without the native module.
- `blue_modules/arkade-background.ts` and `index.js` use it: registration returns early, and `finish`, `stop` and the headless task registration are skipped when it is `null`. iOS and Android call the library as before.

## Verification

- `tests/unit/podfile-deployment-target.test.js`: a new case runs the Podfile's `post_install` with Ruby against stubbed Pods target dependencies and an aggregate xcconfig; it failed before the Podfile change and passes afterwards. The existing deployment-target case still passes.
- `tests/unit/background-fetch.test.ts` (new) and a new Mac Catalyst case in `tests/unit/arkade-background.test.ts` failed before the JavaScript change and pass afterwards; the Mac Catalyst case also fails when the `null` guards are removed.
- On Linux, CocoaPods 1.17.0 `pod install` of this Podfile (with a stub `xcodebuild`) generated the `EXCLUDED_SOURCE_FILE_NAMES[sdk=macosx*]` setting in the Debug and Release configurations of the `RNBackgroundFetch` target (sources `RNBackgroundFetch.mm` and `RNBackgroundFetch-dummy.m`), and Debug and Release `Pods-BlueWallet` xcconfigs whose `OTHER_LDFLAGS` no longer contains the two flags, followed by `OTHER_LDFLAGS[sdk=iphone*] = $(inherited) -l"RNBackgroundFetch" -framework "TSBackgroundFetch"`. The app target's `OTHER_LDFLAGS` inherits the xcconfig value.
- `npm run lint` passes with three existing formatting warnings in unrelated files; `npm run unit` passes.

## Not done

- The iOS device and simulator builds that must still link background fetch were not built; they need Xcode on macOS, and CI runs only the Mac Catalyst build.
- `ios/Podfile.lock`'s `PODFILE CHECKSUM` is not updated; the next `pod install` rewrites it.
