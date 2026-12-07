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

// Xcode 27 rejects Pods whose macOS deployment target is below 12.0, and falls back to 10.15 when none is set.
it('sets Pods project and target macOS deployment targets to at least 12.0', () => {
  expect(
    runPostInstall({}, [
      { MACOSX_DEPLOYMENT_TARGET: '10.15', IPHONEOS_DEPLOYMENT_TARGET: '15.1' },
      { MACOSX_DEPLOYMENT_TARGET: '13.0' },
      { IPHONEOS_DEPLOYMENT_TARGET: '15.1' },
    ]),
  ).toEqual([
    { MACOSX_DEPLOYMENT_TARGET: '12.0' },
    { MACOSX_DEPLOYMENT_TARGET: '12.0', IPHONEOS_DEPLOYMENT_TARGET: '15.1' },
    { MACOSX_DEPLOYMENT_TARGET: '13.0' },
    { IPHONEOS_DEPLOYMENT_TARGET: '15.1', MACOSX_DEPLOYMENT_TARGET: '12.0' },
  ]);
});
