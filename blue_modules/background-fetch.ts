import { Platform } from 'react-native';
import type BackgroundFetchModule from 'react-native-background-fetch';

// The TSBackgroundFetch pod has no Mac Catalyst slice, so ios/Podfile leaves background fetch out of Mac Catalyst
// builds. Its JS module throws on load without the native module, so it is only required elsewhere.
const BackgroundFetch: typeof BackgroundFetchModule | null =
  Platform.OS === 'ios' && Platform.isMacCatalyst ? null : require('react-native-background-fetch').default;

export default BackgroundFetch;
