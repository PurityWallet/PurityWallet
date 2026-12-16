import fs from 'fs';
import path from 'path';

const read = (relativePath: string) => fs.readFileSync(path.join(__dirname, '../..', relativePath), 'utf8');

it('reports the npm package version in the lockfile, Android and every Apple app and extension target', () => {
  const { version } = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  expect([lock.version, lock.packages[''].version]).toEqual([version, version]);
  expect(read('android/app/build.gradle')).toContain(`versionName "${version}"`);
  const appleTargets = read('ios/BlueWallet.xcodeproj/project.pbxproj')
    .split('buildSettings = {')
    .slice(1)
    .map(settings => settings.slice(0, settings.indexOf('\n\t\t\t};')))
    .filter(settings => settings.includes('MARKETING_VERSION') && !/PRODUCT_BUNDLE_IDENTIFIER = [\w.]+Tests;/.test(settings));
  expect(appleTargets).toHaveLength(12);
  for (const settings of appleTargets) {
    expect(settings).toContain(`MARKETING_VERSION = ${version};`);
  }
});
