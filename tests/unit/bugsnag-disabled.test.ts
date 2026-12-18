import fs from 'fs';
import path from 'path';

const projectRoot = path.resolve(__dirname, '../..');
const read = (relativePath: string) => fs.readFileSync(path.join(projectRoot, relativePath), 'utf8');

// The upstream Bugsnag API key belongs to BlueWallet's Bugsnag project (REQ-031).
describe('Bugsnag error reporting', () => {
  it('carries no Bugsnag API key in the app configuration', () => {
    for (const file of ['ios/BlueWallet/Info.plist', 'ios/Widgets/Info.plist', 'android/app/src/main/AndroidManifest.xml']) {
      expect(read(file)).not.toMatch(/bugsnag/i);
    }
  });

  it('is not started on iOS, Android or in JavaScript', () => {
    expect(read('ios/BlueWallet/AppDelegate.swift')).not.toContain('Bugsnag');
    expect(read('android/app/src/main/java/io/bluewallet/bluewallet/MainApplication.kt')).not.toContain('Bugsnag');
    expect(read('index.js')).not.toContain('bugsnag');
    expect(read('blue_modules/analytics.ts')).not.toContain('bugsnag');
  });

  it('does not upload Android build symbols to Bugsnag', () => {
    expect(read('android/app/build.gradle')).not.toContain('com.bugsnag');
    expect(read('android/build.gradle')).not.toContain('com.bugsnag');
  });
});
