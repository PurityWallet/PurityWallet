# TASK-035: Run the unsigned iOS release workflow without `sudo`

Status: Complete for source and unit validation; the iOS release workflow has not yet run with it (it runs only on pushes to `master` or manual dispatch).

Requirement: REQ-020

## Scope

- Buildkite build #64 on `master` (commit `d24be5c`) passed "Get Latest Commit Details" (TASK-034) and stopped in "Setup Xcode Path" at `sudo xcode-select -s /Applications/Xcode.app`. `sudo` printed `Password:` and waited until the job's 180-minute timeout (`context deadline exceeded`, 04:43–07:43 UTC on December 16).
- The agent's `sudo` needs a password for this command, although the `buildkite-gha` bootstrap's `sudo -n mkdir/chown/chmod` of `/Users/runner/hostedtoolcache` succeeds. The log shows `/Applications/Xcode.app/Contents/Developer` (Xcode 27.3) already selected, as REQ-020 asks of the agent.
- `.github/workflows/build-ios-release-pullrequest.yml`: the `sudo xcode-select -s` line and its comment are removed from "Setup Xcode Path"; the step still prints the selected Xcode and its SDKs.

## Verification

- `tests/unit/buildkite-gha-workflows.test.js`: the case for the agent-selected Xcode now also rejects `sudo` in any workflow; it failed before the change and passes afterwards.
- `tests/unit/unsigned-release-workflows.test.js` still passes.

## Not done

- The steps after "Setup Xcode Path" (simulator runtime, Ruby, `npm ci`, CocoaPods, the unsigned archive, artifact upload) have never run on the Mac agent and may need further changes.
- Whether `xcrun simctl list runtimes` now returns promptly is not known: its last run, in build #61, first completed a CoreSimulator install (TASK-034). The iOS 17.5 runtime and iPhone simulators it listed mean "Install Simulator Runtime (iOS)" should neither download a platform nor create a simulator.
