import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { isPwcAvailable } from '../../blue_modules/pwc-provider';
import Settings from '../../screen/settings/Settings';

const mockNavigation = { navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn() };

jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockNavigation, useLocale: () => ({ direction: 'ltr' }) }));
jest.mock('../../blue_modules/pwc-provider', () => ({ isPwcAvailable: jest.fn() }));
jest.mock('../../hooks/context/useSettings', () => ({ useSettings: () => ({ language: 'en' }) }));
jest.mock('../../components/themes', () => {
  const colors = {};
  return { useTheme: () => ({ colors }) };
});
jest.mock('../../components/SafeAreaScrollView', () => ({ __esModule: true, default: require('react-native').ScrollView }));

it('opens Purity Wallet Connect from Settings where PWC is available', () => {
  jest.mocked(isPwcAvailable).mockReturnValue(true);
  const { getByTestId } = render(<Settings />);
  fireEvent.press(getByTestId('PwcConnections'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('PwcConnections');
});

it('hides Purity Wallet Connect where PWC is unavailable', () => {
  jest.mocked(isPwcAvailable).mockReturnValue(false);
  const { queryByTestId } = render(<Settings />);
  expect(queryByTestId('PwcConnections')).toBeNull();
});
