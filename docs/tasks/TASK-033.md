# TASK-033: Serve PWC on the BitcoinPurity relay by default

Status: Implemented; the relay test is pending (see Not done)

Requirement: REQ-025

## Scope

- `blue_modules/pwc-provider.ts`: the REMOTE server uses `wss://relay.bitcoinpurity.org` instead of `wss://relay.damus.io`.
- Requirements, product specification, architecture and compatibility documents name the new relay.

## Verification

- Unit test first: `tests/unit/pwc-provider.test.ts` expects `relays: ['wss://relay.bitcoinpurity.org']`; it failed before the change and passes after it.
- The relay answers a NIP-11 request as a public relay without authentication or payment.

## Not done

- No end-to-end run against a PWC Client over the relay.
