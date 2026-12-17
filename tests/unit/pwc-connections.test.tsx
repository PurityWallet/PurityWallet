import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import {
  onPwcChange,
  pairPwc,
  pwcClients,
  pwcGrants,
  pwcWebsites,
  revokePwcGrant,
  revokePwcWebsite,
  unpairPwcClient,
} from '../../blue_modules/pwc-provider';
import presentAlert from '../../components/Alert';
import { scanQrHelper } from '../../helpers/scan-qr';
import PwcConnections from '../../screen/settings/PwcConnections';

const CLIENT = { clientId: 'c1', claimedName: 'Shop', pairedAt: new Date(0), lastConnectedAt: new Date(0), isDelegator: false };
const GRANT = {
  grantId: 'g1',
  clientId: 'c1',
  network: 'mainnet',
  scopes: ['balances:read', 'psbt:sign'],
  walletIds: ['w1'],
  accountIds: [],
  createdAt: new Date(0),
  status: 'active',
};

jest.mock('../../blue_modules/pwc-provider', () => ({
  pairPwc: jest.fn(async () => ({})),
  pwcClients: jest.fn(() => []),
  pwcGrants: jest.fn(() => []),
  pwcWallets: jest.fn(async () => [
    { walletId: 'w1', displayName: 'Savings', network: 'mainnet', kind: 'software', state: 'ready', accountIds: ['w1:0'] },
  ]),
  pwcWebsites: jest.fn(() => []),
  revokePwcGrant: jest.fn(async () => {}),
  revokePwcWebsite: jest.fn(async () => {}),
  unpairPwcClient: jest.fn(async () => {}),
  onPwcChange: jest.fn(() => () => {}),
}));
jest.mock('../../helpers/scan-qr', () => ({ scanQrHelper: jest.fn() }));
jest.mock('../../components/Alert', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@react-navigation/native', () => ({ useLocale: () => ({ direction: 'ltr' }) }));
jest.mock('../../components/themes', () => {
  const colors = {};
  return { useTheme: () => ({ colors }) };
});
jest.mock('../../components/Icon', () => () => null);
jest.mock('../../components/SafeAreaScrollView', () => ({ __esModule: true, default: require('react-native').ScrollView }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(pwcClients).mockReturnValue([]);
  jest.mocked(pwcGrants).mockReturnValue([]);
  jest.mocked(pwcWebsites).mockReturnValue([]);
});

it('pairs a pasted pairing link', async () => {
  const { getByTestId } = render(<PwcConnections />);
  fireEvent.changeText(getByTestId('PwcPairInput'), ' pwc-remote://pair ');
  await act(async () => fireEvent.press(getByTestId('PwcPair')));
  expect(pairPwc).toHaveBeenCalledWith('pwc-remote://pair');
  expect(getByTestId('PwcPairInput').props.value).toBe('');
});

it('pairs a scanned pairing link', async () => {
  jest.mocked(scanQrHelper).mockResolvedValue('pwc-remote://scanned');
  const { getByTestId } = render(<PwcConnections />);
  await act(async () => fireEvent.press(getByTestId('PwcScan')));
  expect(pairPwc).toHaveBeenCalledWith('pwc-remote://scanned');
});

it('reports a failed pairing', async () => {
  jest.mocked(pairPwc).mockRejectedValue(Object.assign(new Error('no answer'), { kind: 'EXPIRED' }));
  const { getByTestId } = render(<PwcConnections />);
  fireEvent.changeText(getByTestId('PwcPairInput'), 'pwc-remote://pair');
  await act(async () => fireEvent.press(getByTestId('PwcPair')));
  expect(presentAlert).toHaveBeenCalledWith({ message: 'Pairing failed: EXPIRED' });
});

it('lists paired Clients with their grants and revokes or unpairs them', async () => {
  jest.mocked(pwcClients).mockReturnValue([CLIENT]);
  jest.mocked(pwcGrants).mockReturnValue([GRANT as never]);
  const { getByText, getByTestId } = render(<PwcConnections />);
  getByText('Shop');
  getByText('balances:read, psbt:sign');
  await waitFor(() => getByText('Savings · active'));

  await act(async () => fireEvent.press(getByTestId('PwcRevoke-g1')));
  expect(revokePwcGrant).toHaveBeenCalledWith('g1');

  fireEvent.press(getByTestId('PwcUnpair-c1'));
  const { buttons } = jest.mocked(presentAlert).mock.calls[0][0];
  expect(unpairPwcClient).not.toHaveBeenCalled();
  await act(async () => buttons!.find(b => b.style === 'destructive')!.onPress!());
  expect(unpairPwcClient).toHaveBeenCalledWith('c1');
});

it('lists the websites of a delegator with their grants and revokes a website', async () => {
  jest.mocked(pwcClients).mockReturnValue([{ ...CLIENT, isDelegator: true }]);
  jest.mocked(pwcWebsites).mockReturnValue([
    { clientId: 'd1', origin: 'https://app.example', isPrivate: false },
    { clientId: 'd2', origin: 'https://private.example', isPrivate: true },
  ]);
  jest.mocked(pwcGrants).mockReturnValue([{ ...GRANT, clientId: 'd1' } as never]);
  const { getByText, getByTestId } = render(<PwcConnections />);
  expect(pwcWebsites).toHaveBeenCalledWith('c1');
  getByText('https://app.example');
  getByText('https://private.example · Private browsing');
  getByTestId('PwcRevoke-g1');

  await act(async () => fireEvent.press(getByTestId('PwcRevokeWebsite-d2')));
  expect(revokePwcWebsite).toHaveBeenCalledWith('d2');
});

it('picks up websites a delegator opens or closes without a prompt', async () => {
  jest.useFakeTimers();
  try {
    jest.mocked(pwcClients).mockReturnValue([{ ...CLIENT, isDelegator: true }]);
    const { queryByText, getByText } = render(<PwcConnections />);
    expect(queryByText('https://app.example')).toBeNull();

    jest.mocked(pwcWebsites).mockReturnValue([{ clientId: 'd1', origin: 'https://app.example', isPrivate: false }]);
    await act(async () => jest.advanceTimersByTime(2000));
    getByText('https://app.example');

    jest.mocked(pwcWebsites).mockReturnValue([]);
    await act(async () => jest.advanceTimersByTime(2000));
    expect(queryByText('https://app.example')).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

it('does not ask for the websites of an ordinary Client', () => {
  jest.mocked(pwcClients).mockReturnValue([CLIENT]);
  render(<PwcConnections />);
  expect(pwcWebsites).not.toHaveBeenCalled();
});

it('follows changes of the Provider', async () => {
  const { queryByText, getByText } = render(<PwcConnections />);
  expect(queryByText('Shop')).toBeNull();
  jest.mocked(pwcClients).mockReturnValue([CLIENT]);
  const listener = jest.mocked(onPwcChange).mock.calls[0][0];
  await act(async () => listener());
  getByText('Shop');
});
