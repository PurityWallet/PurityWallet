const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const podfile = path.resolve(__dirname, '../../ios/Podfile');

const runPostInstall = ({
  projectSettings = {},
  targets = [],
  xcconfig = 'OTHER_LDFLAGS = $(inherited) -ObjC\n',
  frameworksScript = embedFrameworksScript,
}) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'puritywallet-podfile-'));
  const script = path.join(directory, 'run.rb');
  const xcconfigPath = path.join(directory, 'Pods-BlueWallet.release.xcconfig');
  const frameworksScriptPath = path.join(directory, 'Pods-BlueWallet-frameworks.sh');
  fs.writeFileSync(path.join(directory, 'empty.rb'), '');
  fs.writeFileSync(xcconfigPath, xcconfig);
  fs.writeFileSync(frameworksScriptPath, frameworksScript);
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
Target = Struct.new(:name, :build_configurations)
Project = Struct.new(:targets, :build_configurations)
AggregateTarget = Struct.new(:xcconfigs) do
  def xcconfig_path(*) = ${JSON.stringify(xcconfigPath)}
  def embed_frameworks_script_path = ${JSON.stringify(frameworksScriptPath)}
end
Installer = Struct.new(:pods_project, :generated_aggregate_targets)
instance_eval(File.read(${JSON.stringify(podfile)}), ${JSON.stringify(podfile)})
input = JSON.parse(ARGV[0])
project = Config.new(input['projectSettings'])
targets = input['targets'].map do |target|
  Target.new(target['name'], target['configs'].map { |settings| Config.new(settings) })
end
@post_install.call(Installer.new(Project.new(targets, [project]), [AggregateTarget.new({ 'Release' => nil })]))
puts JSON.generate(
  projectSettings: project.build_settings,
  targets: targets.map { |target| target.build_configurations.map(&:build_settings) },
)
`,
  );
  const result = spawnSync('ruby', [script, JSON.stringify({ projectSettings, targets })], { encoding: 'utf8' });
  const output = {
    ...JSON.parse(result.stdout || 'null'),
    xcconfig: fs.readFileSync(xcconfigPath, 'utf8'),
    frameworksScript: fs.readFileSync(frameworksScriptPath, 'utf8'),
  };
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
        name: 'RNCAsyncStorage',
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
  expect(targets[0]).toEqual([
    { IPHONEOS_DEPLOYMENT_TARGET: '15.6' },
    { IPHONEOS_DEPLOYMENT_TARGET: '15.6' },
    { IPHONEOS_DEPLOYMENT_TARGET: '16.0' },
    {},
  ]);
});

// The TSBackgroundFetch xcframework has no Mac Catalyst slice, so Mac Catalyst builds leave background fetch out.
it('compiles and links background fetch for iOS only', () => {
  const { targets, xcconfig } = runPostInstall({
    targets: [
      { name: 'RNBackgroundFetch', configs: [{}, {}] },
      { name: 'RNCAsyncStorage', configs: [{}] },
    ],
    xcconfig:
      'GCC_PREPROCESSOR_DEFINITIONS = $(inherited) COCOAPODS=1\n' +
      'OTHER_LDFLAGS = $(inherited) -ObjC -l"BVLinearGradient" -l"RNBackgroundFetch" -l"RNCAsyncStorage" -framework "Foundation" -framework "TSBackgroundFetch" -framework "UIKit"\n' +
      'USE_HERMES = true\n',
  });
  expect(targets).toEqual([
    [
      { 'EXCLUDED_SOURCE_FILE_NAMES[sdk=macosx*]': 'RNBackgroundFetch.mm' },
      { 'EXCLUDED_SOURCE_FILE_NAMES[sdk=macosx*]': 'RNBackgroundFetch.mm' },
    ],
    [{}],
  ]);
  // $(inherited) in a conditional setting inherits the unconditional value at the same level.
  expect(xcconfig).toBe(
    'GCC_PREPROCESSOR_DEFINITIONS = $(inherited) COCOAPODS=1\n' +
      'OTHER_LDFLAGS = $(inherited) -ObjC -l"BVLinearGradient" -l"RNCAsyncStorage" -framework "Foundation" -framework "UIKit"\n' +
      'USE_HERMES = true\n' +
      'OTHER_LDFLAGS[sdk=iphone*] = $(inherited) -l"RNBackgroundFetch" -framework "TSBackgroundFetch" -l"UbjsReactNative" -framework "UniffiRuntimeJsi" -framework "pwc_provider_rn"\n',
  );
});

/* eslint-disable no-template-curly-in-string -- the shell variables of CocoaPods' embed script */
// Neither xcframework of the PWC SDK and its player (REQ-025) has a Mac Catalyst slice: the app links them, and
// embeds them, for the iOS SDKs only.
it('links and embeds the PWC frameworks for iOS only', () => {
  const { xcconfig, frameworksScript } = runPostInstall({
    xcconfig:
      'OTHER_LDFLAGS = $(inherited) -ObjC -l"RNCAsyncStorage" -l"UbjsReactNative" -framework "UIKit" -framework "UniffiRuntimeJsi" -framework "hermes" -framework "pwc_provider_rn"\n',
    frameworksScript:
      embedFrameworksScript +
      'if [[ "$CONFIGURATION" == "Release" ]]; then\n' +
      '  install_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/PwcProviderRn/pwc_provider_rn.framework"\n' +
      '  install_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/UbjsReactNative/UniffiRuntimeJsi.framework"\n' +
      '  install_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/hermes-engine/Pre-built/hermes.framework"\n' +
      'fi\n',
  });
  expect(xcconfig).toBe(
    'OTHER_LDFLAGS = $(inherited) -ObjC -l"RNCAsyncStorage" -framework "UIKit" -framework "hermes"\n' +
      'OTHER_LDFLAGS[sdk=iphone*] = $(inherited) -l"RNBackgroundFetch" -framework "TSBackgroundFetch" -l"UbjsReactNative" -framework "UniffiRuntimeJsi" -framework "pwc_provider_rn"\n',
  );
  expect(frameworksScript.slice(frameworksScript.indexOf('if [['))).toBe(
    'if [[ "$CONFIGURATION" == "Release" ]]; then\n' +
      '  [ "${EFFECTIVE_PLATFORM_NAME}" = "-maccatalyst" ] || install_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/PwcProviderRn/pwc_provider_rn.framework"\n' +
      '  [ "${EFFECTIVE_PLATFORM_NAME}" = "-maccatalyst" ] || install_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/UbjsReactNative/UniffiRuntimeJsi.framework"\n' +
      '  install_framework "${PODS_XCFRAMEWORKS_BUILD_DIR}/hermes-engine/Pre-built/hermes.framework"\n' +
      'fi\n',
  );
});
/* eslint-enable no-template-curly-in-string */

// CocoaPods' generated embed script, reduced to the lines post_install edits.
const embedFrameworksScript = `#!/bin/sh
set -e
set -u
set -o pipefail

# Copies and strips a vendored framework
install_framework()
{
  local source="$1"
  local destination="\${TARGET_BUILD_DIR}/\${FRAMEWORKS_FOLDER_PATH}"

  # Use filter instead of exclude so missing patterns don't throw errors.
  echo "rsync --delete -av --links \\"\${source}\\" \\"\${destination}\\""
  rsync --delete -av --links --filter "- Headers" "\${source}" "\${destination}"

  local basename
}
`;

const listTree = root => {
  const entries = [];
  const walk = relative => {
    for (const name of fs.readdirSync(path.join(root, relative)).sort()) {
      const entry = path.join(relative, name);
      const stat = fs.lstatSync(path.join(root, entry));
      if (stat.isSymbolicLink()) {
        entries.push(`${entry} -> ${fs.readlinkSync(path.join(root, entry))}`);
      } else if (stat.isDirectory()) {
        walk(entry);
      } else {
        entries.push(entry);
      }
    }
  };
  walk('');
  return entries;
};

const embedFramework = (script, platform) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'puritywallet-embed-'));
  const framework = path.join(directory, 'source', 'React.framework');
  for (const file of [
    'React',
    'Resources/Info.plist',
    'Versions/A/React',
    'Versions/A/Resources/Info.plist',
    'Versions/Current/React',
    'Versions/Current/Resources/Info.plist',
    'React_privacy.bundle/Contents/Info.plist',
  ]) {
    fs.mkdirSync(path.dirname(path.join(framework, file)), { recursive: true });
    fs.writeFileSync(path.join(framework, file), file);
  }
  fs.writeFileSync(path.join(directory, 'embed.sh'), script);
  // The embed script reaches the repair script through ${PODS_ROOT}/../.. ; macOS ditto is replaced by a merging copy.
  const repairScript = fs.readFileSync(path.resolve(__dirname, '../../scripts/normalize-catalyst-framework.sh'), 'utf8');
  expect(repairScript).toContain('/usr/bin/ditto "$framework/$directory" ');
  fs.mkdirSync(path.join(directory, 'ios/Pods'), { recursive: true });
  fs.mkdirSync(path.join(directory, 'scripts'));
  fs.writeFileSync(
    path.join(directory, 'scripts/normalize-catalyst-framework.sh'),
    repairScript.replace('/usr/bin/ditto "$framework/$directory" ', 'cp -R "$framework/$directory/." '),
  );
  fs.mkdirSync(path.join(directory, 'App.app/Frameworks'), { recursive: true });
  const result = spawnSync(
    'bash',
    // Shell syntax: rsync is replaced by a copy of its last two arguments, so the test needs no rsync.
    // eslint-disable-next-line no-template-curly-in-string
    ['-c', 'rsync() { cp -R "${@: -2:1}" "${@: -1}"; }; source embed.sh; install_framework source/React.framework'],
    {
      cwd: directory,
      encoding: 'utf8',
      env: {
        ...process.env,
        EFFECTIVE_PLATFORM_NAME: platform,
        TARGET_BUILD_DIR: directory,
        FRAMEWORKS_FOLDER_PATH: 'App.app/Frameworks',
        PODS_ROOT: path.join(directory, 'ios/Pods'),
      },
    },
  );
  const tree = listTree(path.join(directory, 'App.app/Frameworks/React.framework'));
  fs.rmSync(directory, { recursive: true, force: true });
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
  return tree;
};

// React Native's prebuilt Mac Catalyst frameworks hold copies instead of symlinks and keep resource bundles at the
// framework root, so codesign rejects them ("bundle format is ambiguous").
it('restores the versioned layout of frameworks embedded in Mac Catalyst builds only', () => {
  const { frameworksScript } = runPostInstall({ frameworksScript: embedFrameworksScript });

  expect(embedFramework(frameworksScript, '-maccatalyst')).toEqual([
    'React -> Versions/Current/React',
    'Resources -> Versions/Current/Resources',
    'Versions/A/React',
    'Versions/A/Resources/Info.plist',
    'Versions/A/Resources/React_privacy.bundle/Contents/Info.plist',
    'Versions/Current -> A',
  ]);
  expect(embedFramework(frameworksScript, '-iphoneos')).toEqual([
    'React',
    'React_privacy.bundle/Contents/Info.plist',
    'Resources/Info.plist',
    'Versions/A/React',
    'Versions/A/Resources/Info.plist',
    'Versions/Current/React',
    'Versions/Current/Resources/Info.plist',
  ]);
});
