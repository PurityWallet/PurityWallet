# TASK-037: Distribute iOS through a new App Store Connect record

Status: In progress; the owner creates the new record, removes the previous one and uploads the first build (see Not done)

Requirement: REQ-027

## Scope

- Documentation only: REQ-027, the Apple app record section of the product specification, the Apple identity notes of `docs/api/compatibility.md` and `docs/architecture/branding.md`.
- No source, project or workflow change: the Apple targets already use `au.com.bitcoininstitute.puritywallet` (REQ-016).

## Verification

- The previous App Store Connect record shows Bundle ID and SKU `org.bitcoinpurity.puritywallet` and Apple ID `6826754569`, so it cannot receive builds of the current Bundle ID.
- On the owner's Mac, a Release archive of `master` (`cdc026d`) with automatic signing for team `C6GG2LAC96` succeeded once a device was registered; Xcode registered the App IDs and profiles. An Ad Hoc export installed on the owner's iPhone, whose provisioning profile has `get-task-allow` `false`; the phone still asked for Developer Mode, so testers use TestFlight instead.

## Not done

- Creating the new record, removing the previous one and uploading the archive to TestFlight are done by the owner in App Store Connect and Xcode. The first upload attempt stopped with `exportArchive Copy failed`.
- Actual-device push delivery under the new APNs topic is still unverified.
