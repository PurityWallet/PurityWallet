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
const pipeline = yaml.load(fs.readFileSync(path.join(root, '.buildkite/pipeline.yml'), 'utf8'));

it('imports every workflow onto self-hosted linux and macos queues', () => {
  expect(pipeline.steps).toHaveLength(1);
  const [step] = pipeline.steps;
  expect(step.key).toBe('gha-import');
  expect(step.agents).toEqual({ queue: 'linux' });

  const args = step.command.trim().split(/\s+/);
  expect(args.slice(0, 2)).toEqual(['buildkite-gha', 'upload']);
  const separator = args.indexOf('--');
  expect(args.slice(separator + 1).sort()).toEqual(workflowFiles);

  const mappings = {};
  args.forEach((arg, index) => {
    if (arg === '--runner-queue') {
      const [label, queue] = args[index + 1].split('=');
      mappings[label] = queue;
    }
  });
  const labels = new Set(workflows.flatMap(workflow => Object.values(workflow.jobs).map(job => job['runs-on'])));
  expect(Object.keys(mappings).sort()).toEqual([...labels].sort());
  for (const label of labels) {
    expect(mappings[label]).toBe(label.startsWith('macos-') ? 'macos' : 'linux');
  }
  expect(args).toContain('--runtime-distribution');
  expect(args[args.indexOf('--runtime-distribution') + 1]).toMatch(/^darwin\/arm64=\//);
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

it('triggers the Catalyst build on PR events Buildkite delivers', () => {
  expect(catalyst.on).toEqual({
    workflow_dispatch: null,
    pull_request: {
      branches: ['master'],
      types: ['opened', 'reopened', 'synchronize'],
    },
  });
  expect(JSON.stringify(catalyst)).not.toMatch(/'labeled'|github\.event\.label/);
});

describe('Catalyst label check', () => {
  let directory;
  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'puritywallet-labels-'));
    fs.mkdirSync(path.join(directory, 'bin'));
  });
  afterEach(() => fs.rmSync(directory, { recursive: true, force: true }));

  it.each([
    [['bug'], 'false', 'false'],
    [['mac-dmg'], 'true', 'false'],
    [['testflight'], 'false', 'false'],
    [['testflight', 'mac-dmg'], 'true', 'true'],
  ])('reads public PR labels %j', (labels, macDmg, testflight) => {
    const step = catalyst.jobs.build.steps.find(item => item.id === 'labels');
    expect(step.env).toEqual({
      REPOSITORY: '${{ github.repository }}',
      PR_NUMBER: '${{ github.event.pull_request.number }}',
    });
    fs.writeFileSync(
      path.join(directory, 'bin/curl'),
      `#!/bin/bash\nprintf '%s\\n' "$@" > "${directory}/curl-arguments"\necho '${JSON.stringify(labels.map(name => ({ name })))}'\n`,
      { mode: 0o755 },
    );
    const outputs = path.join(directory, 'outputs');
    const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', step.run], {
      env: {
        PATH: `${path.join(directory, 'bin')}:${process.env.PATH}`,
        GITHUB_OUTPUT: outputs,
        REPOSITORY: 'PurityWallet/PurityWallet',
        PR_NUMBER: '42',
      },
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(fs.readFileSync(path.join(directory, 'curl-arguments'), 'utf8')).toContain(
      'https://api.github.com/repos/PurityWallet/PurityWallet/issues/42/labels',
    );
    const values = Object.fromEntries(
      fs
        .readFileSync(outputs, 'utf8')
        .trim()
        .split('\n')
        .map(line => line.split('=')),
    );
    expect(values.has_mac_dmg).toBe(macDmg);
    expect(values.upload_testflight).toBe(testflight);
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
