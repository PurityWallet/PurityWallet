import type {
  MessageSignPrompt,
  PermissionPrompt,
  Prompt,
  PsbtSignPrompt,
  RemotePairingPrompt,
  Requester,
  WalletInfo,
} from '@bitcoinpurity/pwc-provider-rn';
import * as bitcoin from 'bitcoinjs-lib';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LegacyUtxo } from '../blue_modules/legacy-chain';
import { isPwcAvailable, pwcWallets, startPwc } from '../blue_modules/pwc-provider';
import { uint8ArrayToHex } from '../blue_modules/uint8array-extras';
import { useStorage } from '../hooks/context/useStorage';
import loc, { formatBalance } from '../loc';
import { BitcoinUnit } from '../models/bitcoinUnits';
import { confirmLegacyReplayRisk } from '../screen/send/confirmLegacyReplayRisk';
import BlueText from './BlueText';
import Button from './Button';
import ListItem from './ListItem';
import { useTheme } from './themes';

type Answer = (reply: () => void) => void;
type ViewProps<P> = { prompt: P; answer: Answer; reject: () => void; wallets: WalletInfo[] };

const accountName = (wallets: WalletInfo[], accountId: string) =>
  wallets.find(w => w.accountIds.includes(accountId))?.displayName ?? accountId;

const Field = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.field}>
    <BlueText bold>{label}</BlueText>
    <BlueText selectable>{value}</BlueText>
  </View>
);

const RequesterNote = ({ requester: { delegation } }: { requester: Requester }) =>
  delegation ? (
    <>
      <BlueText>{loc.formatString(loc.pwc.delegated_via, { name: delegation.viaName })}</BlueText>
      {delegation.isPrivate && <BlueText>{loc.pwc.delegated_private}</BlueText>}
    </>
  ) : (
    <BlueText>{loc.pwc.claimed_name}</BlueText>
  );

const PairingView = ({ prompt, answer, reject }: Omit<ViewProps<RemotePairingPrompt>, 'wallets'>) => (
  <>
    <BlueText h3>{loc.formatString(loc.pwc.pairing_title, { name: prompt.claimedName })}</BlueText>
    <BlueText>{loc.pwc.claimed_name}</BlueText>
    {prompt.isDelegator && <BlueText>{loc.pwc.pairing_delegator}</BlueText>}
    <BlueText>{loc.pwc.pairing_code}</BlueText>
    <BlueText h1 style={styles.code}>
      {prompt.sas}
    </BlueText>
    <Field label={loc.pwc.relays} value={prompt.relays.join('\n')} />
    <Actions onApprove={() => answer(() => prompt.approve())} onReject={reject} />
  </>
);

const PermissionView = ({ prompt, answer, reject, wallets }: ViewProps<PermissionPrompt>) => {
  const [chosen, setChosen] = useState<string[]>([]);
  const network = prompt.network ?? 'mainnet';
  const listed = prompt.walletIds.length > 0 || prompt.accountIds.length > 0;
  const offered = wallets.filter(
    w =>
      w.network === network && (!listed || prompt.walletIds.includes(w.walletId) || w.accountIds.some(a => prompt.accountIds.includes(a))),
  );
  const toggle = (walletId: string) => setChosen(c => (c.includes(walletId) ? c.filter(id => id !== walletId) : [...c, walletId]));
  const grant = () => {
    const granted = offered.filter(w => chosen.includes(w.walletId));
    answer(() =>
      prompt.grant({
        network,
        scopes: prompt.scopes,
        walletIds: granted.map(w => w.walletId),
        accountIds: granted.flatMap(w => w.accountIds),
        expiresAt: prompt.expiresAt,
        constraints: prompt.constraints,
      }),
    );
  };
  const maxAmount = prompt.constraints?.maxAmountSatsPerRequest;
  return (
    <>
      <BlueText h3>{loc.formatString(loc.pwc.permission_title, { name: prompt.requester.claimedName })}</BlueText>
      <RequesterNote requester={prompt.requester} />
      <View style={styles.field}>
        <BlueText bold>{loc.pwc.scopes}</BlueText>
        {prompt.scopes.map(scope => (
          <BlueText key={scope}>{scope}</BlueText>
        ))}
      </View>
      {prompt.scopes.includes('psbt:create') && <BlueText>{loc.pwc.psbt_create_disclosure}</BlueText>}
      <Field label={loc.pwc.network} value={network} />
      {prompt.expiresAt && <BlueText>{loc.formatString(loc.pwc.expires, { date: prompt.expiresAt.toLocaleString() })}</BlueText>}
      {maxAmount !== undefined && (
        <BlueText>{loc.formatString(loc.pwc.max_amount, { amount: formatBalance(maxAmount, BitcoinUnit.BTC) })}</BlueText>
      )}
      <BlueText bold>{loc.pwc.accounts}</BlueText>
      {offered.length === 0 && <BlueText>{loc.pwc.no_accounts}</BlueText>}
      {offered.map(w => (
        <ListItem
          key={w.walletId}
          testID={`PwcAccount-${w.walletId}`}
          title={w.displayName}
          checkmark={chosen.includes(w.walletId)}
          onPress={() => toggle(w.walletId)}
        />
      ))}
      <Actions onApprove={grant} onReject={reject} approveDisabled={chosen.length === 0} />
    </>
  );
};

function signedInputs(prompt: PsbtSignPrompt): LegacyUtxo[] {
  const psbt = bitcoin.Psbt.fromBuffer(prompt.psbt);
  return prompt.inputsToSign.map(index => {
    const { hash, index: vout } = psbt.txInputs[index];
    const input = psbt.data.inputs[index];
    const previous = input.witnessUtxo ?? bitcoin.Transaction.fromBuffer(input.nonWitnessUtxo!).outs[vout];
    return {
      txid: uint8ArrayToHex(Uint8Array.from(hash).reverse()),
      vout,
      value: Number(previous.value),
      address: bitcoin.address.fromOutputScript(previous.script),
    };
  });
}

const PsbtView = ({ prompt, answer, reject, wallets }: ViewProps<PsbtSignPrompt>) => {
  const approve = async () => {
    if (await confirmLegacyReplayRisk(signedInputs(prompt), () => !prompt.isWithdrawn())) answer(() => prompt.approve());
  };
  return (
    <>
      <BlueText h3>{loc.formatString(loc.pwc.psbt_title, { name: prompt.requester.claimedName })}</BlueText>
      <RequesterNote requester={prompt.requester} />
      <Field label={loc.pwc.account} value={accountName(wallets, prompt.accountId)} />
      <BlueText bold>{loc.pwc.outputs}</BlueText>
      {prompt.outputs.map((output, n) => (
        <View key={n} style={styles.output}>
          <BlueText selectable>{output.address ?? output.scriptPubKey}</BlueText>
          <BlueText>{formatBalance(output.amountSats, BitcoinUnit.BTC)}</BlueText>
          {output.toThisAccount && <BlueText>{loc.pwc.to_this_account}</BlueText>}
        </View>
      ))}
      <View style={styles.field}>
        <BlueText bold>{loc.pwc.fee}</BlueText>
        <BlueText>{formatBalance(prompt.feeSats, BitcoinUnit.SATS)}</BlueText>
        <BlueText>{loc.formatString(loc.pwc.fee_rate, { rate: prompt.feeRateSatPerKvb / 1000 })}</BlueText>
      </View>
      <BlueText>{loc.formatString(loc.pwc.inputs, { count: prompt.inputsToSign.length, total: prompt.inputCount })}</BlueText>
      <Actions onApprove={approve} onReject={reject} />
    </>
  );
};

const MessageView = ({ prompt, answer, reject, wallets }: ViewProps<MessageSignPrompt>) => (
  <>
    <BlueText h3>{loc.formatString(loc.pwc.message_title, { name: prompt.requester.claimedName })}</BlueText>
    <RequesterNote requester={prompt.requester} />
    <Field label={loc.pwc.account} value={accountName(wallets, prompt.accountId)} />
    <Field label={loc.pwc.address} value={prompt.address} />
    <Field label={loc.pwc.format} value={prompt.format} />
    <Field label={loc.pwc.message} value={prompt.message} />
    <Actions onApprove={() => answer(() => prompt.approve())} onReject={reject} />
  </>
);

const Actions = ({ onApprove, onReject, approveDisabled }: { onApprove: () => void; onReject: () => void; approveDisabled?: boolean }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.actions}>
      <Button testID="PwcApprove" title={loc.pwc.approve} onPress={onApprove} disabled={approveDisabled} />
      <View style={styles.gap} />
      <Button
        testID="PwcReject"
        title={loc.pwc.reject}
        onPress={onReject}
        backgroundColor={colors.lightButton}
        buttonTextColor={colors.buttonAlternativeTextColor}
      />
    </View>
  );
};

/** Starts the PWC Provider once the wallets are loaded and shows its prompts, one at a time. */
const PwcPromptHost = () => {
  const { wallets, walletsInitialized } = useStorage();
  const { colors } = useTheme();
  const walletsRef = useRef(wallets);
  walletsRef.current = wallets;
  const [shown, setShown] = useState<{ prompt: Prompt; done: () => void }>();
  const [accounts, setAccounts] = useState<WalletInfo[]>([]);

  useEffect(() => {
    if (!walletsInitialized || !isPwcAvailable()) return;
    startPwc(
      () => walletsRef.current,
      prompt =>
        new Promise<void>(resolve => {
          pwcWallets().then(setAccounts);
          setShown({
            prompt,
            done: () => {
              setShown(undefined);
              resolve();
            },
          });
        }),
    );
  }, [walletsInitialized]);

  useEffect(() => {
    if (!shown) return;
    const timer = setInterval(() => {
      if (shown.prompt.isWithdrawn()) shown.done();
    }, 1000);
    return () => clearInterval(timer);
  }, [shown]);

  if (!shown) return null;
  const { prompt, done } = shown;
  const answer: Answer = reply => {
    reply();
    done();
  };
  const reject = () => answer(() => prompt.reject());
  const props = { answer, reject, wallets: accounts };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={reject}>
      <SafeAreaView style={[styles.root, { backgroundColor: colors.elevated }]}>
        <ScrollView contentContainerStyle={styles.content}>
          {prompt.kind === 'remotePairing' && <PairingView prompt={prompt} {...props} />}
          {prompt.kind === 'permission' && <PermissionView prompt={prompt} {...props} />}
          {prompt.kind === 'psbtSign' && <PsbtView prompt={prompt} {...props} />}
          {prompt.kind === 'messageSign' && <MessageView prompt={prompt} {...props} />}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

export default PwcPromptHost;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 12,
  },
  field: {
    gap: 4,
  },
  output: {
    gap: 2,
    paddingVertical: 4,
  },
  code: {
    textAlign: 'center',
    letterSpacing: 8,
  },
  actions: {
    marginTop: 12,
  },
  gap: {
    height: 12,
  },
});
