# TASK-025: Hide legacy-chain purchase/accelerator entries and the iOS rate link

Status: Complete (source and unit validation; not checked on a device)

Requirement: REQ-021

## Scope

- Disable the MoonPay "Buy Bitcoin" button and the mempool.space accelerator entry with flags in `blue_modules/features.ts`.
- Show the About rate button only on Android with Google services; remove the BlueWallet App Store link.
- Leave RBF/CPFP actions, upstream components and localization untouched.

## Verification

- Write failing unit tests first: flags declared disabled, no buy-button placement while disabled, no accelerator button for an unconfirmed transaction that cannot be bumped in-app, and no iOS rate link in the About screen.
- Keep upstream's buy-button and accelerator tests running with the flag enabled.
- Run the full unit suite and `npm run lint`.

## Results

- Four new cases failed before implementation and pass afterwards; upstream's cases still pass with the flags mocked on.
- Full unit suite: 124 suites / 1397 tests pass (1 pre-existing upstream skip). `npm run lint` passes with three existing unrelated formatting warnings.
- Not checked on a device or simulator.
