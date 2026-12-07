const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const podfile = path.resolve(__dirname, '../../ios/Podfile');

const runPostInstall = ({ projectSettings = {}, targets = [], xcconfig = 'OTHER_LDFLAGS = $(inherited) -ObjC\n' }) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'puritywallet-podfile-'));
  const script = path.join(directory, 'run.rb');
  const xcconfigPath = path.join(directory, 'Pods-BlueWallet.release.xcconfig');
  fs.writeFileSync(path.join(directory, 'empty.rb'), '');
  fs.writeFileSync(xcconfigPath, xcconfig);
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
Dependency = Struct.new(:name, :platform_filter)
Target = Struct.new(:build_configurations, :dependencies)
Project = Struct.new(:targets, :build_configurations)
AggregateTarget = Struct.new(:xcconfigs) do
  def xcconfig_path(*) = ${JSON.stringify(xcconfigPath)}
end
Installer = Struct.new(:pods_project, :generated_aggregate_targets)
instance_eval(File.read(${JSON.stringify(podfile)}), ${JSON.stringify(podfile)})
input = JSON.parse(ARGV[0])
project = Config.new(input['projectSettings'])
targets = input['targets'].map do |target|
  Target.new(
    target.fetch('configs', []).map { |settings| Config.new(settings) },
    target.fetch('dependencies', []).map { |name| Dependency.new(name) },
  )
end
@post_install.call(Installer.new(Project.new(targets, [project]), [AggregateTarget.new({ 'Release' => nil })]))
puts JSON.generate(
  projectSettings: project.build_settings,
  targets: targets.map do |target|
    { configs: target.build_configurations.map(&:build_settings), dependencies: target.dependencies.map(&:to_h) }
  end,
)
`,
  );
  const result = spawnSync('ruby', [script, JSON.stringify({ projectSettings, targets })], { encoding: 'utf8' });
  const output = { ...JSON.parse(result.stdout || 'null'), xcconfig: fs.readFileSync(xcconfigPath, 'utf8') };
  fs.rmSync(directory, { recursive: true, force: true });
  expect(result.stderr).toBe('');
  return output;
};

// Xcode derives the Mac Catalyst target from the iOS one through the SDK's version map, which has no 15.1 entry
// and falls back to macOS 10.15; Xcode 27 rejects that, so Pods use the app's iOS 15.6 (macOS 12.5).
it('raises Pods project and target iOS deployment targets to the app target', () => {
  const { projectSettings, targets } = runPostInstall({
    projectSettings: { IPHONEOS_DEPLOYMENT_TARGET: '15.1' },
    targets: [
      {
        configs: [
          { IPHONEOS_DEPLOYMENT_TARGET: '9.0' },
          { IPHONEOS_DEPLOYMENT_TARGET: '15.1' },
          { IPHONEOS_DEPLOYMENT_TARGET: '16.0' },
          {},
        ],
      },
    ],
  });
  expect(projectSettings).toEqual({ IPHONEOS_DEPLOYMENT_TARGET: '15.6' });
  expect(targets[0].configs).toEqual([
    { IPHONEOS_DEPLOYMENT_TARGET: '15.6' },
    { IPHONEOS_DEPLOYMENT_TARGET: '15.6' },
    { IPHONEOS_DEPLOYMENT_TARGET: '16.0' },
    {},
  ]);
});

// The TSBackgroundFetch xcframework has no Mac Catalyst slice, so Mac Catalyst builds leave background fetch out.
it('builds and links the background fetch pods for iOS only', () => {
  const { targets, xcconfig } = runPostInstall({
    targets: [{ dependencies: ['RNBackgroundFetch', 'RNCAsyncStorage', 'TSBackgroundFetch'] }, { dependencies: ['TSBackgroundFetch'] }],
    xcconfig:
      'GCC_PREPROCESSOR_DEFINITIONS = $(inherited) COCOAPODS=1\n' +
      'OTHER_LDFLAGS = $(inherited) -ObjC -l"BVLinearGradient" -l"RNBackgroundFetch" -l"RNCAsyncStorage" -framework "Foundation" -framework "TSBackgroundFetch" -framework "UIKit"\n' +
      'USE_HERMES = true\n',
  });
  expect(targets.map(target => target.dependencies)).toEqual([
    [
      { name: 'RNBackgroundFetch', platform_filter: 'ios' },
      { name: 'RNCAsyncStorage', platform_filter: null },
      { name: 'TSBackgroundFetch', platform_filter: 'ios' },
    ],
    [{ name: 'TSBackgroundFetch', platform_filter: 'ios' }],
  ]);
  expect(xcconfig).toBe(
    'GCC_PREPROCESSOR_DEFINITIONS = $(inherited) COCOAPODS=1\n' +
      'OTHER_LDFLAGS = $(inherited) -ObjC -l"BVLinearGradient" -l"RNBackgroundFetch" -l"RNCAsyncStorage" -framework "Foundation" -framework "TSBackgroundFetch" -framework "UIKit"\n' +
      'USE_HERMES = true\n' +
      'OTHER_LDFLAGS[sdk=macosx*] = $(inherited) -ObjC -l"BVLinearGradient" -l"RNCAsyncStorage" -framework "Foundation" -framework "UIKit"\n',
  );
});
