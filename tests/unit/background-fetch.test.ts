import assert from 'assert';

const loadBackgroundFetch = (isMacCatalyst: boolean) => {
  const library = { configure: jest.fn() };
  const factory = jest.fn(() => ({ __esModule: true, default: library }));
  let BackgroundFetch: unknown;
  jest.isolateModules(() => {
    jest.spyOn(require('react-native').Platform, 'isMacCatalyst', 'get').mockReturnValue(isMacCatalyst);
    jest.doMock('react-native-background-fetch', factory);
    BackgroundFetch = require('../../blue_modules/background-fetch').default;
  });
  return { BackgroundFetch, factory, library };
};

afterEach(() => {
  jest.restoreAllMocks();
});

it('exposes react-native-background-fetch on iOS', () => {
  const { BackgroundFetch, library } = loadBackgroundFetch(false);
  assert.strictEqual(BackgroundFetch, library);
});

// TSBackgroundFetch has no Mac Catalyst slice, so the native module is absent there and the library throws on load.
it('is null on Mac Catalyst without loading react-native-background-fetch', () => {
  const { BackgroundFetch, factory } = loadBackgroundFetch(true);
  assert.strictEqual(BackgroundFetch, null);
  assert.strictEqual(factory.mock.calls.length, 0);
});
