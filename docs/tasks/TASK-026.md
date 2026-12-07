# TASK-026: Embed valid React Native frameworks in Mac Catalyst builds

Status: Source and local validation complete; the Mac Catalyst DMG is not yet verified on macOS.

Requirement: REQ-022

## Scope

- Buildkite build #33 archived the Mac Catalyst app (TASK-025), then the Fastfile's ad-hoc `codesign --deep` failed: `ReactNativeDependencies.framework: bundle format is ambiguous (could be app or framework)`.
- Cause: React Native 0.85.3's prebuilt `reactnative-core` and `reactnative-dependencies` tarballs from Maven ship `React.framework` and `ReactNativeDependencies.framework` Mac Catalyst slices whose `Versions/Current`, root binary and root `Resources` are copies rather than symlinks; `ReactNativeDependencies.framework` also keeps its `*_boost`/`*_folly`/`*_glog` resource bundles at the framework root. The build-time `[RNDeps]`/`[RNCore]` script phases re-extract these tarballs, so the Pods copies cannot be fixed at `pod install` time.
- `ios/Podfile` `post_install` adds `normalize_catalyst_framework` to the generated `Pods-BlueWallet-frameworks.sh` and calls it after `install_framework` copies each framework into the app, before stripping and signing. For Mac Catalyst (`EFFECTIVE_PLATFORM_NAME` `-maccatalyst`), a framework with a `Versions/A` directory and a non-symlink `Versions/Current` gets its root bundles moved into `Versions/A/Resources`, its other root copies removed, and the `Versions/Current` → `A`, binary and `Resources` symlinks created. Frameworks already in that layout (`hermesvm.framework`) and iOS builds are untouched.

## Verification

- A new case in `tests/unit/podfile-deployment-target.test.js` runs `post_install` on a reduced embed script, then runs the patched `install_framework` with Bash against a fixture framework in the broken layout (with `rsync` replaced by `cp`). The Mac Catalyst run failed before the Podfile change and passes afterwards; the iOS run leaves the framework unchanged.
- On Linux, CocoaPods 1.17.0 `pod install` generated the patched script, which passes `bash -n`. Running it with Xcode-like environment variables and real `rsync` against the React Native 0.85.3 Mac Catalyst slices gave `React.framework` and `ReactNativeDependencies.framework` the same versioned layout as `hermesvm.framework`, identical after a second (incremental) run; an `-iphoneos` run left them unchanged.
- `npm run lint` passes with three existing formatting warnings in unrelated files; `npm run unit` passes.

## Not done

- `codesign` and the app launch were not run: they need macOS (Buildkite Mac Catalyst job with the `mac-dmg` label).
- The fix depends on React Native's prebuilt layout and CocoaPods' embed script text; remove it once React Native ships valid Mac Catalyst frameworks.
