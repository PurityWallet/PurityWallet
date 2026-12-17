import type * as Sdk from '@bitcoinpurity/pwc-provider-rn';
import { AppState, Platform } from 'react-native';
import { supportedAbisSync } from 'react-native-device-info';
import * as Keychain from 'react-native-keychain';

import type { TWallet } from '../class/wallets/types';

const STATE_SERVICE = 'pwc_provider_state';
const RELAYS = ['wss://relay.bitcoinpurity.org'];
const PROVIDER_ID = 'puritywallet';

let starting: Promise<void> | undefined;
let provider: Sdk.Provider | undefined;
let backend: Sdk.WalletBackend | undefined;
let server: Sdk.RemoteServer | undefined;
let pairings = 0;
let foreground = false;
const listeners = new Set<() => void>();

/** The native player has no Mac Catalyst slice and, on Android, only the arm64-v8a and x86_64 ABIs. */
export function isPwcAvailable(): boolean {
  if (Platform.OS === 'ios') return !Platform.isMacCatalyst;
  return Platform.OS === 'android' && ['arm64-v8a', 'x86_64'].includes(supportedAbisSync()[0]);
}

// The SDK installs its native player on import, so it is only loaded where `isPwcAvailable()`.
const sdk = (): typeof Sdk => require('@bitcoinpurity/pwc-provider-rn');

const saveState = () => Keychain.setGenericPassword(STATE_SERVICE, provider!.saveState(), { service: STATE_SERVICE });
const notify = () => listeners.forEach(listener => listener());

function updateServer() {
  const serve = !!provider && foreground && (pairings > 0 || provider.pairedClients().length > 0);
  if (serve && !server) server = sdk().RemoteServer.start(provider!, { relays: RELAYS, providerId: PROVIDER_ID });
  if (!serve && server) {
    server.close();
    server = undefined;
  }
}

async function changed() {
  await saveState();
  updateServer();
  notify();
}

/** Creates the Provider once; `onPrompt` shows a prompt and resolves when the User has answered it. */
export function startPwc(getWallets: () => TWallet[], onPrompt: (prompt: Sdk.Prompt) => Promise<void>): Promise<void> {
  starting ??= (async () => {
    const { Provider, StateError } = sdk();
    const { PwcWalletBackend } = require('../class/pwc-backend') as typeof import('../class/pwc-backend');
    backend = new PwcWalletBackend(getWallets);
    const options: Sdk.ProviderOptions = {
      backend,
      onPrompt: async prompt => {
        await onPrompt(prompt);
        await changed();
      },
      config: { providerName: 'PurityWallet', delegation: true },
    };
    const saved = await Keychain.getGenericPassword({ service: STATE_SERVICE });
    try {
      provider = Provider.create({ ...options, state: saved ? saved.password : undefined });
    } catch (e) {
      if (!(e instanceof StateError)) throw e;
      console.error('PWC: discarding a state that cannot be restored:', e.kind);
      provider = Provider.create(options);
    }
    // 'inactive' (system dialogs, Face ID) is not leaving the app.
    foreground = AppState.currentState !== 'background';
    AppState.addEventListener('change', async status => {
      foreground = status !== 'background';
      updateServer();
      if (!foreground) await saveState();
    });
    updateServer();
    notify();
  })();
  return starting;
}

export async function pairPwc(uri: string): Promise<Sdk.PairedClient> {
  pairings++;
  try {
    updateServer();
    return await server!.pair(uri);
  } finally {
    pairings--;
    await changed();
  }
}

export const pwcClients = (): Sdk.PairedClient[] => provider?.pairedClients() ?? [];

export const pwcGrants = (): Sdk.Grant[] => provider?.grants() ?? [];

export const pwcWallets = async (): Promise<Sdk.WalletInfo[]> => (backend ? backend.wallets() : []);

export async function revokePwcGrant(grantId: string) {
  provider!.revokeGrant(grantId);
  await changed();
}

/** The websites a delegator acts for. */
export const pwcWebsites = (clientId: string): Sdk.DelegatedPrincipal[] => provider?.delegatedPrincipals(clientId) ?? [];

export async function revokePwcWebsite(clientId: string) {
  provider!.revokeDelegated(clientId);
  await changed();
}

export async function unpairPwcClient(clientId: string) {
  provider!.unpairClient(clientId);
  await changed();
}

export function onPwcChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
