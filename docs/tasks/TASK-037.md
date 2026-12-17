# TASK-037: Enable PWC delegation

Status: Implemented; not tested against a delegator on a device (see Not done)

Requirement: REQ-025

## Scope

- `blue_modules/pwc-provider.ts`: Provider `config.delegation` `true`; `pwcWebsites(clientId)` and `revokePwcWebsite(clientId)` over the SDK's `delegatedPrincipals` and `revokeDelegated`.
- `components/PwcPromptHost.tsx`: a delegator pairing prompt states the three points of REMOTE §4.6; a prompt for a website shows the delegator's unverified name as the path and marks private browsing (§6.2).
- `screen/settings/PwcConnections.tsx`: each delegator's websites with their grants and a revoke action per website; the screen re-reads the Provider every 2 seconds, as websites are opened and closed without a prompt.
- Product spec: leaving the foreground ends website sessions, and private-browsing websites lose their grants.
- `loc/en.json`: `pwc.pairing_delegator`, `pwc.delegated_via`, `pwc.delegated_private`, `pwc.revoke_website`.

## Verification

- Unit tests first, in `tests/unit/pwc-provider.test.ts`, `pwc-prompt-host.test.tsx` and `pwc-connections.test.tsx`; they failed before the implementation.
- `npm run lint` and `npm run unit`.

## Not done

- No pairing with a real delegator (PWC Bridge or a browser extension) and no native build in this environment.
