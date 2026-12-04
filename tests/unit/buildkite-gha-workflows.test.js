const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const catalyst = yaml.load(fs.readFileSync(path.resolve(__dirname, '../../.github/workflows/build-mac-catalyst.yml'), 'utf8'));

it('triggers the Catalyst build on PR events Buildkite GitHub Actions setup delivers', () => {
  expect(catalyst.on).toEqual({
    workflow_dispatch: null,
    pull_request: { branches: ['master'], types: ['opened', 'reopened', 'synchronize'] },
  });
  expect(JSON.stringify(catalyst)).not.toMatch(/'labeled'|github\.event\.label/);
});

it('does not write PR comments, which a read-only PR build token cannot do', () => {
  expect(JSON.stringify(catalyst)).not.toMatch(/gh pr comment|issues\/comments|-X DELETE/);
});
