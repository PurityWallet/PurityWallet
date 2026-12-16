/* eslint-disable no-template-curly-in-string */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const yaml = require('js-yaml');

const root = path.resolve(__dirname, '../..');
const workflowDirectory = path.join(root, '.github/workflows');
const workflowFiles = fs
  .readdirSync(workflowDirectory)
  .filter(name => name.endsWith('.yml'))
  .map(name => `.github/workflows/${name}`)
  .sort();
const workflows = workflowFiles.map(file => yaml.load(fs.readFileSync(path.join(root, file), 'utf8')));
const catalyst = yaml.load(fs.readFileSync(path.join(workflowDirectory, 'build-mac-catalyst.yml'), 'utf8'));

it('does not run live-network integration tests in CI', () => {
  const ci = workflows[workflowFiles.indexOf('.github/workflows/ci.yml')];
  expect(Object.keys(ci.jobs)).toEqual(['lint', 'unit']);
});

// Buildkite labels new commits on a PR branch as push events, so a pull_request trigger would only run on PR open/reopen.
it('runs CI on pushes to every branch except master', () => {
  const ci = workflows[workflowFiles.indexOf('.github/workflows/ci.yml')];
  expect(ci.on).toEqual({ push: { 'branches-ignore': ['master'] } });
});

// buildkite-gha resolves every referenced secret before a job starts and fails if one is missing. The only one is
// the GitHub Packages read token that installs @bitcoinpurity/pwc-provider-rn (REQ-025).
it('references only the GitHub Packages read token secret', () => {
  for (const workflow of workflows) {
    for (const [secret] of JSON.stringify(workflow).matchAll(/secrets\.\w+/g)) {
      expect(secret).toBe('secrets.PWC_PACKAGES_READ_TOKEN');
    }
  }
});

it('authenticates every npm ci to GitHub Packages without writing the token to disk', () => {
  const installs = workflows.flatMap(workflow =>
    Object.values(workflow.jobs).flatMap(job => job.steps.filter(step => /\bnpm ci\b/.test(step.run ?? ''))),
  );
  expect(installs).toHaveLength(9);
  for (const step of installs) {
    expect(step.env).toEqual({ NODE_AUTH_TOKEN: '${{ secrets.PWC_PACKAGES_READ_TOKEN }}' });
    expect(step.run.split('\n')[0]).toBe("echo '//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}' >> .npmrc");
  }
});

// buildkite-gha rejects a step whose working directory is outside the job workspace (build #40).
it('runs every step inside the workspace', () => {
  for (const workflow of workflows) {
    expect(JSON.stringify(workflow)).not.toMatch(/"working-directory":"\$\{\{ runner\./);
  }
});

// buildkite-gha runs scripts with pipefail, so `yes` killed by SIGPIPE fails the step with exit 141 (builds #38 and #47).
it('does not pipe yes into a command', () => {
  for (const workflow of workflows) {
    expect(JSON.stringify(workflow)).not.toMatch(/\byes \|/);
  }
});

// The plugin gave the macos-26 job the Linux buildkite-gha binary, which the Mac agent cannot execute (builds #38, #47 and #52).
it('runs the unsigned iOS release build on macos-15', () => {
  const release = workflows[workflowFiles.indexOf('.github/workflows/build-ios-release-pullrequest.yml')];
  expect(Object.values(release.jobs).map(job => job['runs-on'])).toEqual(['macos-15']);
});

// buildkite-gha runs default-shell scripts with pipefail and checks out a detached HEAD without local branches, so the
// branch lookup's `grep -v detached` selected nothing and failed the step without output (build #61).
it('reads the commit details of a detached checkout in the unsigned iOS release build', () => {
  const release = workflows[workflowFiles.indexOf('.github/workflows/build-ios-release-pullrequest.yml')];
  const step = release.jobs.build.steps.find(item => item.id === 'get_latest_commit_details');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'puritywallet-commit-'));
  const env = {
    PATH: process.env.PATH,
    HOME: directory,
    GITHUB_ENV: path.join(directory, 'env'),
    GITHUB_OUTPUT: path.join(directory, 'output'),
  };
  try {
    const checkout =
      'git init -q && git -c user.name=ci -c user.email=ci@example.com commit -q --allow-empty -m "FIX: subject" && ' +
      'git checkout -q --detach && git for-each-ref --format="%(refname)" refs/heads | xargs -n 1 git update-ref -d';
    expect(spawnSync('bash', ['-e', '-c', checkout], { cwd: directory, env }).status).toBe(0);
    const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', step.run], { cwd: directory, env, encoding: 'utf8' });
    expect(result.status).toBe(0);
    expect(fs.readFileSync(env.GITHUB_ENV, 'utf8')).toContain('LATEST_COMMIT_MESSAGE=FIX: subject\n');
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

// These scripts were written for GitHub's default `bash -e`: under buildkite-gha's pipefail a `grep` that finds nothing
// (no iOS simulator runtime) or a producer cut short by `head` fails the step.
it('turns pipefail off in the default-shell pipelines of the unsigned iOS release build', () => {
  const release = workflows[workflowFiles.indexOf('.github/workflows/build-ios-release-pullrequest.yml')];
  const piped = release.jobs.build.steps.filter(step => !step.shell && / \| /.test(step.run ?? ''));
  expect(piped).toHaveLength(6);
  for (const step of piped) {
    expect(step.run.split('\n')[0]).toBe('set +o pipefail');
  }
});

// sudo prompts for a password on the self-hosted Mac agent and waits until the job times out: setup-xcode (build #21) and
// `sudo xcode-select -s` in the iOS release build (build #64).
it('uses the agent-selected Xcode without sudo', () => {
  for (const workflow of workflows) {
    expect(JSON.stringify(workflow)).not.toMatch(/setup-xcode|sudo /);
  }
});

// CocoaPods and fastlane fail without a UTF-8 locale, which the self-hosted Mac agent does not set.
it.each(['build-mac-catalyst.yml', 'build-ios-release-pullrequest.yml'])('sets a UTF-8 locale in %s', file => {
  const workflow = workflows[workflowFiles.indexOf(`.github/workflows/${file}`)];
  expect(workflow.env).toEqual({ LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' });
});

// Saving the ~2.7 GB CocoaPods cache from the Mac agent timed out and failed the job after the DMG was uploaded (build #42).
it.each(['build-mac-catalyst.yml', 'build-ios-release-pullrequest.yml'])('does not cache CocoaPods in %s', file => {
  const workflow = workflows[workflowFiles.indexOf(`.github/workflows/${file}`)];
  expect(JSON.stringify(workflow)).not.toMatch(/actions\/cache@/);
});

// Saving the ~2 GB npm cache to Buildkite's cache from the Mac agent timed out after the DMG was built (build #34).
it.each(['build-mac-catalyst.yml', 'build-ios-release-pullrequest.yml'])('does not cache npm in %s', file => {
  const workflow = workflows[workflowFiles.indexOf(`.github/workflows/${file}`)];
  const setupNode = workflow.jobs.build.steps.find(step => step.uses?.startsWith('actions/setup-node@'));
  expect(setupNode.with).not.toHaveProperty('cache');
});

it('builds Catalyst unsigned without TestFlight upload', () => {
  expect(JSON.stringify(catalyst)).not.toMatch(/testflight|keychain/i);
});

// The slowest purity-linux agents take over 5 s for a first component render.
it('runs unit tests with a longer timeout in CI', () => {
  const ci = workflows[workflowFiles.indexOf('.github/workflows/ci.yml')];
  expect(ci.jobs.unit.steps.map(step => step.run).filter(Boolean)).toContain('npm run unit -- --testTimeout=30000');
});

it('does not modify or wipe the persistent agent host', () => {
  for (const workflow of workflows) {
    expect(JSON.stringify(workflow)).not.toMatch(/sudo rm|docker system prune|apt-get clean|udevadm|\/home\/runner\/work/);
  }
});

it('does not depend on a GitHub token, which self-hosted jobs do not receive', () => {
  for (const workflow of workflows) {
    expect(JSON.stringify(workflow)).not.toMatch(/github\.token|GITHUB_TOKEN|gh api|gh pr/);
  }
});

// buildkite-gha rejects a job with no permissions if an action input still defaults to github.token.
it.each(workflowFiles)('requests no workflow token in %s', file => {
  const workflow = workflows[workflowFiles.indexOf(file)];
  expect(workflow.permissions).toEqual({});
  for (const job of Object.values(workflow.jobs)) {
    expect(job.permissions).toBeUndefined();
    for (const step of job.steps) {
      if (/^(actions\/setup-node|actions\/setup-java|ruby\/setup-ruby)@/.test(step.uses)) {
        expect(step.with.token).toBe('');
      }
    }
  }
});

it('triggers the Catalyst build on pushes to every branch except master', () => {
  expect(catalyst.on).toEqual({
    workflow_dispatch: null,
    push: { 'branches-ignore': ['master'] },
  });
  expect(JSON.stringify(catalyst)).not.toMatch(/pull_request/);
});

describe('Catalyst label check', () => {
  let directory;
  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'puritywallet-labels-'));
    fs.mkdirSync(path.join(directory, 'bin'));
  });
  afterEach(() => fs.rmSync(directory, { recursive: true, force: true }));

  it.each([
    [['bug'], 'false'],
    [['mac-dmg'], 'true'],
    [['bug', 'mac-dmg'], 'true'],
    [null, 'false'],
  ])("reads labels of the branch's open PR %j", (labels, macDmg) => {
    const step = catalyst.jobs.build.steps.find(item => item.id === 'labels');
    expect(step.if).toBe("github.event_name == 'push'");
    expect(step.env).toEqual({
      REPOSITORY: '${{ github.repository }}',
      OWNER: '${{ github.repository_owner }}',
      BRANCH: '${{ github.ref_name }}',
    });
    const pulls = labels ? [{ labels: labels.map(name => ({ name })) }] : [];
    fs.writeFileSync(
      path.join(directory, 'bin/curl'),
      `#!/bin/bash\nprintf '%s\\n' "$@" > "${directory}/curl-arguments"\necho '${JSON.stringify(pulls)}'\n`,
      { mode: 0o755 },
    );
    const outputs = path.join(directory, 'outputs');
    const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', step.run], {
      env: {
        PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
        GITHUB_OUTPUT: outputs,
        REPOSITORY: 'PurityWallet/PurityWallet',
        OWNER: 'PurityWallet',
        BRANCH: 'feature/dmg',
      },
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(fs.readFileSync(path.join(directory, 'curl-arguments'), 'utf8')).toContain(
      'https://api.github.com/repos/PurityWallet/PurityWallet/pulls?state=open&base=master&head=PurityWallet:feature/dmg',
    );
    const values = Object.fromEntries(
      fs
        .readFileSync(outputs, 'utf8')
        .trim()
        .split('\n')
        .map(line => line.split('=')),
    );
    expect(values.has_mac_dmg).toBe(macDmg);
  });

  it('fails when the label lookup fails', () => {
    const step = catalyst.jobs.build.steps.find(item => item.id === 'labels');
    // Only an explicit `shell: bash` runs with pipefail; the default bash shell would ignore a failed curl.
    expect(step.shell).toBe('bash');
    fs.writeFileSync(path.join(directory, 'bin/curl'), '#!/bin/bash\nexit 22\n', { mode: 0o755 });
    const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', step.run], {
      env: {
        PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
        GITHUB_OUTPUT: path.join(directory, 'outputs'),
      },
      encoding: 'utf8',
    });
    expect(result.status).not.toBe(0);
  });
});
