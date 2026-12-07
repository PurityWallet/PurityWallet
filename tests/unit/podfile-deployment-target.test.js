const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const podfile = path.resolve(__dirname, '../../ios/Podfile');

const runPostInstall = (projectSettings, targetSettings) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'puritywallet-podfile-'));
  const script = path.join(directory, 'run.rb');
  fs.writeFileSync(path.join(directory, 'empty.rb'), '');
  fs.writeFileSync(
    script,
    `require 'json'
module Pod
  module Executable
    def self.execute_command(*) = ${JSON.stringify(path.join(directory, 'empty.rb'))}
  end
end
def workspace(*) = nil
def platform(*) = nil
def prepare_react_native_project! = nil
def setup_permissions(*) = nil
def target(*) = nil
def min_ios_version_supported = '15.1'
def react_native_post_install(*) = nil
def post_install(&block) = (@post_install = block)
Config = Struct.new(:build_settings)
Target = Struct.new(:build_configurations)
Project = Struct.new(:targets, :build_configurations)
Installer = Struct.new(:pods_project, :generated_aggregate_targets)
instance_eval(File.read(${JSON.stringify(podfile)}), ${JSON.stringify(podfile)})
project = Config.new(JSON.parse(ARGV[0]))
configs = JSON.parse(ARGV[1]).map { |settings| Config.new(settings) }
@post_install.call(Installer.new(Project.new([Target.new(configs)], [project]), []))
puts JSON.generate([project, *configs].map(&:build_settings))
`,
  );
  const result = spawnSync('ruby', [script, JSON.stringify(projectSettings), JSON.stringify(targetSettings)], { encoding: 'utf8' });
  fs.rmSync(directory, { recursive: true, force: true });
  expect(result.stderr).toBe('');
  return JSON.parse(result.stdout);
};

// Xcode derives the Mac Catalyst target from the iOS one through the SDK's version map, which has no 15.1 entry
// and falls back to macOS 10.15; Xcode 27 rejects that, so Pods use the app's iOS 15.6 (macOS 12.5).
it('raises Pods project and target iOS deployment targets to the app target', () => {
  expect(
    runPostInstall({ IPHONEOS_DEPLOYMENT_TARGET: '15.1' }, [
      { IPHONEOS_DEPLOYMENT_TARGET: '9.0' },
      { IPHONEOS_DEPLOYMENT_TARGET: '15.1' },
      { IPHONEOS_DEPLOYMENT_TARGET: '16.0' },
      {},
    ]),
  ).toEqual([
    { IPHONEOS_DEPLOYMENT_TARGET: '15.6' },
    { IPHONEOS_DEPLOYMENT_TARGET: '15.6' },
    { IPHONEOS_DEPLOYMENT_TARGET: '15.6' },
    { IPHONEOS_DEPLOYMENT_TARGET: '16.0' },
    {},
  ]);
});
