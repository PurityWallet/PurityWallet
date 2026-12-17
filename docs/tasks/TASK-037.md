# TASK-037: Distribute iOS through a new App Store Connect record

Status: In progress; build `1.2.0 (2)` is on TestFlight under the new record, the previous record's removal and internal testing remain (see Not done)

Requirement: REQ-027

## Scope

- Documentation only: REQ-027, the Apple app record section of the product specification, the Apple identity notes of `docs/api/compatibility.md` and `docs/architecture/branding.md`.
- No source, project or workflow change: the Apple targets already use `au.com.bitcoininstitute.puritywallet` (REQ-016).

## Verification

- The previous App Store Connect record shows Bundle ID and SKU `org.bitcoinpurity.puritywallet` and Apple ID `6826754569`, so it cannot receive builds of the current Bundle ID.
- On the owner's Mac, a Release archive of `master` (`cdc026d`) with automatic signing for team `C6GG2LAC96` succeeded once a device was registered; Xcode registered the App IDs and profiles. An Ad Hoc export installed on the owner's iPhone, whose provisioning profile has `get-task-allow` `false`; the phone still asked for Developer Mode, so testers use TestFlight instead.

- The owner created the record for `au.com.bitcoininstitute.puritywallet` and uploaded the locally signed archive with `xcodebuild -exportArchive` (`app-store-connect`, destination `upload`). App Store Connect processed it as `1.2.0 (2)`, Ready to Submit.
- The first upload attempts stopped with `exportArchive Copy failed`. The distribution log shows `/usr/bin/rsync` copying the symbols into the IPA and the Homebrew `rsync` 3.5.1 found on `PATH` refusing its `--extended-attributes` option. An export without symbols succeeded, and so did a later export run with `PATH=/usr/bin:/bin:/usr/sbin:/sbin`. Build `1.2.0 (2)` was uploaded without symbols.

## Not done

- Removing the previous record and adding testers to an internal TestFlight group are done by the owner in App Store Connect.
- Actual-device push delivery under the new APNs topic is still unverified.
