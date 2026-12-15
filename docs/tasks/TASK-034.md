# TASK-034: Run the unsigned iOS release workflow's default-shell scripts without `pipefail`

Status: Complete for source and unit validation; the iOS release workflow has not yet run with it (it runs only on pushes to `master` or manual dispatch).

Requirement: REQ-020

## Scope

- Buildkite build #61 on `master` (commit `4cc871e`) was the first to start the iOS release job on the Mac agent. It failed in "Get Latest Commit Details" without output; all later steps were skipped and only "Debug Build Failure" ran.
- `buildkite-gha` checks out a detached HEAD with only remote-tracking branches and runs scripts with `pipefail`. The step's `git branch --contains | grep -v "detached"` selects nothing there, `grep` exits 1 and the assignment fails the script. GitHub's default shell is `bash -e`, which ignores it.
- `.github/workflows/build-ios-release-pullrequest.yml`: the six scripts that run in the default shell and contain a pipeline ("Get Latest Commit Details", "Setup Xcode Path", "Install Simulator Runtime (iOS)", "System Debug Information", "Determine Marketing Version", "Debug Build Failure") start with `set +o pipefail`. "Build Unsigned iOS Archive" (`shell: bash`, `set -euo pipefail`) is unchanged.
- The job's log ends at the "Available runtimes:" line of "Debug Build Failure" (`xcrun simctl list runtimes`), and GitHub reports the job as started at 21:01 UTC on December 15 and finished at 23:42 UTC although the failing step ended within the first minute. That `xcrun simctl list runtimes` did not return on the agent is inferred from these two facts, not observed. "Install Simulator Runtime (iOS)" starts with the same command.

## Verification

- Two new cases in `tests/unit/buildkite-gha-workflows.test.js` failed before the change and pass afterwards: the commit-details script run with `bash -e -o pipefail` in a detached checkout without local branches, and the `set +o pipefail` rule for the six scripts.
- Run by hand with stubs for the macOS tools that list no iOS runtime, under `bash -e -o pipefail`: "Install Simulator Runtime (iOS)" and "Debug Build Failure" exited 1 at their `grep` for iOS runtimes before the change and 0 after it.
- `tests/unit/unsigned-release-workflows.test.js` still passes.

## Not done

- The steps after the commit details (Xcode selection, simulator runtime, `npm ci`, CocoaPods, the unsigned archive, artifact upload) have never run on the Mac agent and may need further changes.
- "Setup Xcode Path" runs `sudo xcode-select -s /Applications/Xcode.app`; it needs the agent's noninteractive sudo and Xcode at that path.
- Whether `xcrun simctl list runtimes` returns on the Mac agent is not known (see Scope). If it blocks, the next run blocks in "Install Simulator Runtime (iOS)" until the job's 180-minute timeout; this is host configuration outside the repository.
- If the agent has no iOS 17+ simulator runtime, "Install Simulator Runtime (iOS)" runs `xcodebuild -downloadPlatform iOS` on it.
