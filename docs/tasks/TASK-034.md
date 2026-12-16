# TASK-034: Run the unsigned iOS release workflow's default-shell scripts without `pipefail`

Status: Complete: in Buildkite build #64 on `master` "Get Latest Commit Details" passed; the job then stopped in "Setup Xcode Path" (TASK-035).

Requirement: REQ-020

## Scope

- Buildkite build #61 on `master` (commit `4cc871e`) was the first to start the iOS release job on the Mac agent. It failed in "Get Latest Commit Details" without output; all later steps were skipped and only "Debug Build Failure" ran.
- `buildkite-gha` checks out a detached HEAD with only remote-tracking branches and runs scripts with `pipefail`. The step's `git branch --contains | grep -v "detached"` selects nothing there, `grep` exits 1 and the assignment fails the script. GitHub's default shell is `bash -e`, which ignores it.
- `.github/workflows/build-ios-release-pullrequest.yml`: the six scripts that run in the default shell and contain a pipeline ("Get Latest Commit Details", "Setup Xcode Path", "Install Simulator Runtime (iOS)", "System Debug Information", "Determine Marketing Version", "Debug Build Failure") start with `set +o pipefail`. "Build Unsigned iOS Archive" (`shell: bash`, `set -euo pipefail`) is unchanged.
- The job lasted 2 h 41 min although the failing step ended within the first minute. The complete log shows why: `xcrun simctl list runtimes` in "Debug Build Failure" reported `CoreSimulator detected version change` (framework 1215.3, running service 1174.21), ran an install that succeeded about 2 h 40 min after the job started, and then listed the iOS 17.5 and iOS 26.5 runtimes.

## Verification

- Two new cases in `tests/unit/buildkite-gha-workflows.test.js` failed before the change and pass afterwards: the commit-details script run with `bash -e -o pipefail` in a detached checkout without local branches, and the `set +o pipefail` rule for the six scripts.
- Run by hand with stubs for the macOS tools that list no iOS runtime, under `bash -e -o pipefail`: "Install Simulator Runtime (iOS)" and "Debug Build Failure" exited 1 at their `grep` for iOS runtimes before the change and 0 after it.
- `tests/unit/unsigned-release-workflows.test.js` still passes.

## Not done

- "Setup Xcode Path" ran `sudo xcode-select -s /Applications/Xcode.app`, which waited for a password in build #64; TASK-035 removes it.
