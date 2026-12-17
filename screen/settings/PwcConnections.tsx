import type { Grant, PairedClient, WalletInfo } from '@bitcoinpurity/pwc-provider-rn';
import React, { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  onPwcChange,
  pairPwc,
  pwcClients,
  pwcGrants,
  pwcWallets,
  pwcWebsites,
  revokePwcGrant,
  revokePwcWebsite,
  unpairPwcClient,
} from '../../blue_modules/pwc-provider';
import presentAlert from '../../components/Alert';
import BlueText from '../../components/BlueText';
import Button from '../../components/Button';
import { SettingsScrollView, SettingsSection, settingsCardContent } from '../../components/SettingsSection';
import { useTheme } from '../../components/themes';
import { scanQrHelper } from '../../helpers/scan-qr';
import loc from '../../loc';

const PwcConnections: React.FC = () => {
  const { colors } = useTheme();
  const [uri, setUri] = useState('');
  const [busy, setBusy] = useState(false);
  const [clients, setClients] = useState<PairedClient[]>(pwcClients);
  const [grants, setGrants] = useState<Grant[]>(pwcGrants);
  const [wallets, setWallets] = useState<WalletInfo[]>([]);

  useEffect(() => {
    const refresh = () => {
      setClients(pwcClients());
      setGrants(pwcGrants());
      pwcWallets().then(setWallets);
    };
    refresh();
    // A delegator opens and closes websites without a prompt, which the Provider does not report.
    const timer = setInterval(refresh, 2000);
    const unsubscribe = onPwcChange(refresh);
    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, []);

  const pair = async (link: string) => {
    setBusy(true);
    try {
      await pairPwc(link.trim());
      setUri('');
    } catch (e) {
      presentAlert({ message: loc.formatString(loc.pwc.pair_failed, { error: (e as { kind?: string }).kind ?? (e as Error).message }) });
    } finally {
      setBusy(false);
    }
  };

  const scan = async () => pair(await scanQrHelper());

  const unpair = (client: PairedClient) =>
    presentAlert({
      message: loc.formatString(loc.pwc.unpair_confirm, { name: client.claimedName }),
      buttons: [
        { text: loc._.cancel, style: 'cancel' },
        { text: loc.pwc.unpair, style: 'destructive', onPress: () => unpairPwcClient(client.clientId) },
      ],
      options: { cancelable: true },
    });

  const grantedNames = (grant: Grant) =>
    wallets
      .filter(w => grant.walletIds.includes(w.walletId) || w.accountIds.some(a => grant.accountIds.includes(a)))
      .map(w => w.displayName)
      .join(', ');

  const grantsOf = (clientId: string) =>
    grants
      .filter(grant => grant.clientId === clientId)
      .map(grant => (
        <View key={grant.grantId} style={styles.gap}>
          <BlueText>{grant.scopes.join(', ')}</BlueText>
          <BlueText>{`${grantedNames(grant)} · ${grant.status}`}</BlueText>
          {grant.status === 'active' && (
            <Button testID={`PwcRevoke-${grant.grantId}`} title={loc.pwc.revoke} onPress={() => revokePwcGrant(grant.grantId)} />
          )}
        </View>
      ));

  return (
    <SettingsScrollView automaticallyAdjustKeyboardInsets>
      <SettingsSection title={loc.pwc.pair_header}>
        <View style={[settingsCardContent, styles.gap]}>
          <BlueText>{loc.pwc.pair_explain}</BlueText>
          <TextInput
            testID="PwcPairInput"
            style={[
              styles.input,
              { color: colors.foregroundColor, borderColor: colors.formBorder, backgroundColor: colors.inputBackgroundColor },
            ]}
            value={uri}
            onChangeText={setUri}
            placeholder="pwc-remote:"
            placeholderTextColor={colors.placeholderTextColor}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Button
            testID="PwcPair"
            title={loc.pwc.pair}
            disabled={busy || !uri.trim()}
            showActivityIndicator={busy}
            onPress={() => pair(uri)}
          />
          <Button testID="PwcScan" title={loc.pwc.scan} disabled={busy} onPress={scan} />
        </View>
      </SettingsSection>

      <SettingsSection title={loc.pwc.clients}>
        {clients.length === 0 && (
          <View style={settingsCardContent}>
            <BlueText>{loc.pwc.no_clients}</BlueText>
          </View>
        )}
        {clients.map(client => (
          <View key={client.clientId} style={[settingsCardContent, styles.gap]}>
            <BlueText bold>{client.claimedName}</BlueText>
            <BlueText>{loc.formatString(loc.pwc.paired_at, { date: client.pairedAt.toLocaleString() })}</BlueText>
            {grantsOf(client.clientId)}
            {client.isDelegator &&
              pwcWebsites(client.clientId).map(website => (
                <View key={website.clientId} style={styles.gap}>
                  <BlueText bold>{website.isPrivate ? `${website.origin} · ${loc.pwc.delegated_private}` : website.origin}</BlueText>
                  {grantsOf(website.clientId)}
                  <Button
                    testID={`PwcRevokeWebsite-${website.clientId}`}
                    title={loc.pwc.revoke_website}
                    onPress={() => revokePwcWebsite(website.clientId)}
                  />
                </View>
              ))}
            <Button testID={`PwcUnpair-${client.clientId}`} title={loc.pwc.unpair} onPress={() => unpair(client)} />
          </View>
        ))}
      </SettingsSection>
    </SettingsScrollView>
  );
};

export default PwcConnections;

const styles = StyleSheet.create({
  gap: {
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 8,
  },
});
