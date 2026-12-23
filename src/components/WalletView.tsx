import React, { useState } from 'react';
import {
  Bitcoin,
  Building2,
  Coins,
  CreditCard,
  Globe,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  CURRENCIES,
  CurrencyCode,
  DestinationKind,
  FiatAccount,
  LIMITS,
  MarketQuotes,
  Portfolio,
  SavedDestination,
  VaultAsset,
  WireRail,
} from '../types/broker';
import {
  applyAssetDeposit,
  applyAssetWithdrawal,
  applyCashDeposit,
  applyCashWithdrawal,
  applyInternalTransfer,
  computePortfolioMetrics,
  formatAssetUnits,
  formatFiat,
  fromUsd,
  getAccountLabel,
  getAssetBalance,
  getFiatAccountBalance,
  getNetworkFeeUnits,
  getWireFeeUsd,
  toUsd,
} from '../utils/brokerMath';

interface WalletViewProps {
  initialTab?: 'deposit' | 'withdraw' | 'transfer';
  portfolio: Portfolio;
  currency: CurrencyCode;
  quotes: MarketQuotes;
  savedDestinations: SavedDestination[];
  loadingDestinations?: boolean;
  onCashDeposit: (
    targetAccount: FiatAccount,
    amountUsd: number,
    displayCurrency: CurrencyCode,
    displayAmount: number,
    method: string,
    note: string,
    senderSummary?: string
  ) => Promise<void>;
  onRequestCashDebit: (sourceAccount: FiatAccount, amountUsd: number, displayCurrency: CurrencyCode, displayAmount: number, method: string, destinationLabel: string, note: string, feeUsd: number) => void;
  onInternalTransfer: (fromAccount: FiatAccount, toAccount: FiatAccount, amountUsd: number, note: string) => Promise<void>;
  onAssetDeposit: (asset: VaultAsset, units: number, note: string, senderSummary?: string) => Promise<void>;
  onRequestAssetDebit: (asset: VaultAsset, units: number, destinationLabel: string, note: string) => void;
  onSaveDestination: (draft: { label: string; kind: DestinationKind; maskedRef: string }) => Promise<void>;
  onDeleteDestination: (id: string) => Promise<void>;
}

type DepositMethodId =
  | 'banking_details'
  | 'bitcoin'
  | 'paypal'
  | 'google_pay_card'
  | 'crypto_payment'
  | 'banking_or_card'
  | 'google';

const DEPOSIT_METHOD_OPTIONS: Array<{
  id: DepositMethodId;
  label: string;
  methodName: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'banking_details', label: 'Banking details', methodName: 'Banking details', icon: Building2 },
  { id: 'bitcoin', label: 'Bitcoin', methodName: 'Bitcoin', icon: Bitcoin },
  { id: 'paypal', label: 'PayPal', methodName: 'PayPal', icon: Wallet },
  { id: 'google_pay_card', label: 'Google Pay card', methodName: 'Google Pay card', icon: Smartphone },
  { id: 'crypto_payment', label: 'Crypto payment', methodName: 'Crypto payment', icon: Coins },
  { id: 'banking_or_card', label: 'Banking or card', methodName: 'Banking or card', icon: CreditCard },
  { id: 'google', label: 'Google', methodName: 'Google', icon: Globe },
];

const BANK_RAILS = ['Bank Transfer', 'Capitec Instant EFT', 'SWIFT International Wire'] as const;
const CARD_BRANDS = ['Visa', 'Mastercard', 'Amex', 'Other'] as const;
const CRYPTO_NETWORKS = ['USDT (TRC-20)', 'USDT (ERC-20)', 'USDC', 'ETH', 'SOL', 'BNB', 'Other'] as const;

const WITHDRAW_RAILS: WireRail[] = [
  'Capitec Instant EFT',
  'SWIFT International Wire',
  'Bank Transfer',
  'Debit Card',
];
const FIAT_ACCOUNTS: FiatAccount[] = ['checking', 'savings', 'brokerage'];
const PRESET_USD = [100, 500, 1000, 5000];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LAST4_RE = /^\d{4}$/;
const EXPIRY_RE = /^(0[1-9]|1[0-2])\/\d{2}$/;

const clamp = (value: string, max: number) => value.trim().slice(0, max);

const joinParts = (parts: Array<string | undefined | null>, sep = ' | ', max = LIMITS.note) =>
  clamp(parts.filter((p): p is string => Boolean(p && p.trim())).map((p) => p.trim()).join(sep), max);

export function WalletView({
  initialTab = 'deposit',
  portfolio,
  currency,
  quotes,
  savedDestinations,
  loadingDestinations = false,
  onCashDeposit,
  onRequestCashDebit,
  onInternalTransfer,
  onAssetDeposit,
  onRequestAssetDebit,
  onSaveDestination,
  onDeleteDestination,
}: WalletViewProps) {
  const [tab, setTab] = useState<'deposit' | 'withdraw' | 'transfer'>(initialTab);
  const [assetChoice, setAssetChoice] = useState<'USD' | VaultAsset>('USD');
  const [fiatAccount, setFiatAccount] = useState<FiatAccount>('checking');
  const [toAccount, setToAccount] = useState<FiatAccount>('brokerage');
  const [inputCurrency, setInputCurrency] = useState<CurrencyCode>(currency);
  const [amountInput, setAmountInput] = useState<string>('1000');
  const [depositMethod, setDepositMethod] = useState<DepositMethodId>('banking_details');
  const [wireRail, setWireRail] = useState<WireRail>('Capitec Instant EFT');
  const [destinationLabel, setDestinationLabel] = useState<string>(savedDestinations[0]?.label || '');
  const [note, setNote] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  // Masked / non-sensitive deposit details state
  const [bankRail, setBankRail] = useState<string>(BANK_RAILS[0]);
  const [bankName, setBankName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [accountLast4, setAccountLast4] = useState('');
  const [swiftOrRouting, setSwiftOrRouting] = useState('');

  const [btcSenderLabel, setBtcSenderLabel] = useState('');
  const [txReferenceId, setTxReferenceId] = useState('');

  const [paypalEmail, setPaypalEmail] = useState('');
  const [paypalHolder, setPaypalHolder] = useState('');

  const [googleEmail, setGoogleEmail] = useState('');
  const [cardBrand, setCardBrand] = useState<string>(CARD_BRANDS[0]);
  const [cardLast4, setCardLast4] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');

  const [cryptoNetwork, setCryptoNetwork] = useState<string>(CRYPTO_NETWORKS[0]);
  const [cryptoSenderWallet, setCryptoSenderWallet] = useState('');

  const [bankOrCardMode, setBankOrCardMode] = useState<'bank' | 'card'>('bank');

  // Add saved nickname form
  const [addingDest, setAddingDest] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newKind, setNewKind] = useState<DestinationKind>('capitec');
  const [newMaskedRef, setNewMaskedRef] = useState('');

  const metrics = computePortfolioMetrics(portfolio, quotes);
  const numericAmount = Number(amountInput);
  const activeWireFeeUsd = tab === 'withdraw' && assetChoice === 'USD' ? getWireFeeUsd(wireRail) : 0;

  const previewResult = (() => {
    if (tab === 'transfer') {
      const usdVal = Number.isFinite(numericAmount) ? toUsd(numericAmount, inputCurrency) : 0;
      return applyInternalTransfer(portfolio, fiatAccount, toAccount, usdVal);
    }
    if (assetChoice === 'USD') {
      const usdVal = Number.isFinite(numericAmount) ? toUsd(numericAmount, inputCurrency) : 0;
      return tab === 'deposit'
        ? applyCashDeposit(portfolio, usdVal, fiatAccount)
        : applyCashWithdrawal(portfolio, usdVal, fiatAccount, activeWireFeeUsd);
    }
    const unitPrice = quotes[assetChoice].priceUsd;
    return tab === 'deposit'
      ? applyAssetDeposit(portfolio, assetChoice, Number.isFinite(numericAmount) ? numericAmount : 0, unitPrice)
      : applyAssetWithdrawal(portfolio, assetChoice, Number.isFinite(numericAmount) ? numericAmount : 0, unitPrice);
  })();

  const resetDepositDetailFields = () => {
    setBankName('');
    setAccountHolder('');
    setAccountLast4('');
    setSwiftOrRouting('');
    setBtcSenderLabel('');
    setTxReferenceId('');
    setPaypalEmail('');
    setPaypalHolder('');
    setGoogleEmail('');
    setCardLast4('');
    setCardholderName('');
    setCardExpiry('');
    setCryptoSenderWallet('');
  };

  const buildDepositPayload = ():
    | { ok: true; methodName: string; senderSummary: string; composedNote: string }
    | { ok: false; error: string } => {
    const userMemo = note.trim();

    if (assetChoice !== 'USD') {
      const sender = cryptoSenderWallet.trim();
      if (!sender) {
        return { ok: false, error: `Enter your sender ${assetChoice} wallet label or masked address suffix.` };
      }
      const ref = txReferenceId.trim();
      return {
        ok: true,
        methodName: clamp(`${assetChoice} Network Deposit`, LIMITS.method),
        senderSummary: clamp(`${assetChoice} from ${sender}`, LIMITS.destinationLabel),
        composedNote: joinParts([`Wallet: ${sender}`, ref ? `TxRef: ${ref}` : '', userMemo ? `Note: ${userMemo}` : '']),
      };
    }

    switch (depositMethod) {
      case 'banking_details': {
        if (!bankName.trim() || !accountHolder.trim() || !accountLast4.trim()) {
          return { ok: false, error: 'Enter bank name, account holder name, and account last 4 digits or reference.' };
        }
        return {
          ok: true,
          methodName: clamp(`Banking details (${bankRail})`, LIMITS.method),
          senderSummary: clamp(`${bankName.trim()} ••••${accountLast4.trim()}`, LIMITS.destinationLabel),
          composedNote: joinParts([
            `Rail: ${bankRail}`,
            `Bank: ${bankName.trim()}`,
            `Holder: ${accountHolder.trim()}`,
            `Acct/Ref: ${accountLast4.trim()}`,
            swiftOrRouting.trim() ? `Code: ${swiftOrRouting.trim()}` : '',
            userMemo ? `Note: ${userMemo}` : '',
          ]),
        };
      }
      case 'bitcoin': {
        if (!btcSenderLabel.trim() || !txReferenceId.trim()) {
          return { ok: false, error: 'Enter your sender Bitcoin address label and transaction hash or reference ID.' };
        }
        return {
          ok: true,
          methodName: 'Bitcoin',
          senderSummary: clamp(`BTC ${btcSenderLabel.trim()}`, LIMITS.destinationLabel),
          composedNote: joinParts([
            'Network: Bitcoin Mainnet',
            `Sender: ${btcSenderLabel.trim()}`,
            `TxRef: ${txReferenceId.trim()}`,
            userMemo ? `Note: ${userMemo}` : '',
          ]),
        };
      }
      case 'paypal': {
        if (!EMAIL_RE.test(paypalEmail.trim())) {
          return { ok: false, error: 'Enter a valid PayPal email address.' };
        }
        if (!paypalHolder.trim() || !txReferenceId.trim()) {
          return { ok: false, error: 'Enter the PayPal account holder name and payment reference ID.' };
        }
        return {
          ok: true,
          methodName: 'PayPal',
          senderSummary: clamp(`PayPal ${paypalEmail.trim()}`, LIMITS.destinationLabel),
          composedNote: joinParts([
            `PayPal: ${paypalEmail.trim()}`,
            `Holder: ${paypalHolder.trim()}`,
            `Ref: ${txReferenceId.trim()}`,
            userMemo ? `Note: ${userMemo}` : '',
          ]),
        };
      }
      case 'google_pay_card': {
        if (!EMAIL_RE.test(googleEmail.trim())) {
          return { ok: false, error: 'Enter a valid Google Pay email address.' };
        }
        if (!LAST4_RE.test(cardLast4.trim())) {
          return { ok: false, error: 'Enter the last 4 digits of the card only (no full card number or CVV).' };
        }
        return {
          ok: true,
          methodName: 'Google Pay card',
          senderSummary: clamp(`GPay ${cardBrand} ••••${cardLast4.trim()}`, LIMITS.destinationLabel),
          composedNote: joinParts([
            `GPay: ${googleEmail.trim()}`,
            `Card: ${cardBrand} ••••${cardLast4.trim()}`,
            cardholderName.trim() ? `Holder: ${cardholderName.trim()}` : '',
            userMemo ? `Note: ${userMemo}` : '',
          ]),
        };
      }
      case 'crypto_payment': {
        if (!cryptoSenderWallet.trim() || !txReferenceId.trim()) {
          return { ok: false, error: 'Enter your sender wallet label and transaction hash or reference ID.' };
        }
        return {
          ok: true,
          methodName: clamp(`Crypto payment (${cryptoNetwork})`, LIMITS.method),
          senderSummary: clamp(`${cryptoNetwork} ${cryptoSenderWallet.trim()}`, LIMITS.destinationLabel),
          composedNote: joinParts([
            `Network: ${cryptoNetwork}`,
            `Sender: ${cryptoSenderWallet.trim()}`,
            `TxRef: ${txReferenceId.trim()}`,
            userMemo ? `Note: ${userMemo}` : '',
          ]),
        };
      }
      case 'banking_or_card': {
        if (bankOrCardMode === 'bank') {
          if (!bankName.trim() || !accountHolder.trim() || !accountLast4.trim()) {
            return { ok: false, error: 'Enter bank name, account holder name, and account last 4 digits or reference.' };
          }
          return {
            ok: true,
            methodName: 'Banking or card (Bank)',
            senderSummary: clamp(`${bankName.trim()} ••••${accountLast4.trim()}`, LIMITS.destinationLabel),
            composedNote: joinParts([
              'Type: Bank',
              `Bank: ${bankName.trim()}`,
              `Holder: ${accountHolder.trim()}`,
              `Acct/Ref: ${accountLast4.trim()}`,
              userMemo ? `Note: ${userMemo}` : '',
            ]),
          };
        }
        if (!cardholderName.trim()) {
          return { ok: false, error: 'Enter the cardholder name.' };
        }
        if (!LAST4_RE.test(cardLast4.trim())) {
          return { ok: false, error: 'Enter the last 4 digits of the card only (no full card number or CVV).' };
        }
        if (cardExpiry.trim() && !EXPIRY_RE.test(cardExpiry.trim())) {
          return { ok: false, error: 'Enter card expiry as MM/YY (for example 09/28).' };
        }
        return {
          ok: true,
          methodName: 'Banking or card (Card)',
          senderSummary: clamp(`${cardBrand} ••••${cardLast4.trim()}`, LIMITS.destinationLabel),
          composedNote: joinParts([
            'Type: Card',
            `Card: ${cardBrand} ••••${cardLast4.trim()}`,
            `Holder: ${cardholderName.trim()}`,
            cardExpiry.trim() ? `Exp: ${cardExpiry.trim()}` : '',
            userMemo ? `Note: ${userMemo}` : '',
          ]),
        };
      }
      case 'google': {
        if (!EMAIL_RE.test(googleEmail.trim())) {
          return { ok: false, error: 'Enter a valid Google account email address.' };
        }
        if (!txReferenceId.trim()) {
          return { ok: false, error: 'Enter your Google payment or receipt reference ID.' };
        }
        return {
          ok: true,
          methodName: 'Google',
          senderSummary: clamp(`Google ${googleEmail.trim()}`, LIMITS.destinationLabel),
          composedNote: joinParts([
            `Google: ${googleEmail.trim()}`,
            `Ref: ${txReferenceId.trim()}`,
            userMemo ? `Note: ${userMemo}` : '',
          ]),
        };
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!previewResult.ok) {
      setFeedback({ kind: 'err', msg: previewResult.error || 'Please check transfer details.' });
      return;
    }
    if (tab === 'withdraw' && !destinationLabel.trim()) {
      setFeedback({ kind: 'err', msg: 'Enter a beneficiary or wallet destination nickname.' });
      return;
    }

    let depositPayload: { methodName: string; senderSummary: string; composedNote: string } | null = null;
    if (tab === 'deposit') {
      const built = buildDepositPayload();
      if (!built.ok) {
        setFeedback({ kind: 'err', msg: built.error });
        return;
      }
      depositPayload = built;
    }

    setBusy(true);
    try {
      if (tab === 'transfer') {
        await onInternalTransfer(fiatAccount, toAccount, previewResult.amountUsd, note.trim());
        setFeedback({
          kind: 'ok',
          msg: `Moved ${formatFiat(previewResult.amountUsd, currency)} from ${getAccountLabel(fiatAccount)} to ${getAccountLabel(toAccount)}.`,
        });
        setNote('');
      } else if (tab === 'deposit' && assetChoice === 'USD' && depositPayload) {
        await onCashDeposit(
          fiatAccount,
          previewResult.amountUsd,
          inputCurrency,
          numericAmount,
          depositPayload.methodName,
          depositPayload.composedNote,
          depositPayload.senderSummary
        );
        setFeedback({
          kind: 'ok',
          msg: `Deposit request for ${formatFiat(previewResult.amountUsd, currency)} via ${depositPayload.methodName} submitted for approval. Your ${getAccountLabel(fiatAccount)} balance updates once verified.`,
        });
        setNote('');
        resetDepositDetailFields();
      } else if (tab === 'deposit' && assetChoice !== 'USD' && depositPayload) {
        await onAssetDeposit(assetChoice, previewResult.btcAmount, depositPayload.composedNote, depositPayload.senderSummary);
        setFeedback({
          kind: 'ok',
          msg: `${formatAssetUnits(previewResult.btcAmount, assetChoice)} deposit submitted for approval. Your vault balance updates once verified.`,
        });
        setNote('');
        resetDepositDetailFields();
      } else if (tab === 'withdraw' && assetChoice === 'USD') {
        onRequestCashDebit(
          fiatAccount,
          previewResult.amountUsd,
          inputCurrency,
          numericAmount,
          wireRail,
          destinationLabel.trim(),
          note.trim(),
          activeWireFeeUsd
        );
      } else if (tab === 'withdraw' && assetChoice !== 'USD') {
        onRequestAssetDebit(assetChoice, previewResult.btcAmount, destinationLabel.trim(), note.trim());
      }
    } catch {
      setFeedback({ kind: 'err', msg: 'Transfer could not be saved. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAddDest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    await onSaveDestination({
      label: newLabel.trim(),
      kind: newKind,
      maskedRef: newMaskedRef.trim() || 'SAVED-LABEL',
    });
    setDestinationLabel(newLabel.trim());
    setNewLabel('');
    setNewMaskedRef('');
    setAddingDest(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Split Banner */}
      <section className="card-elevated rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 md:h-[210px]">
        <div className="p-6 sm:p-8 md:col-span-7 flex flex-col justify-center">
          <p className="text-xs text-slate-500">
            Private banking &amp; global rails
            <span className="mx-1.5" aria-hidden="true">·</span>
            {portfolio.wOtpEnabled ? 'W-OTP debit guard enabled' : 'W-OTP guard disabled'}
          </p>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight">
            Banking, Wires &amp; Transfers
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-lg leading-relaxed">
            Fund Checking, Savings, or Brokerage Cash, move balances internally, or route Capitec, SWIFT, BTC, ETH &amp; PYUSD debits. Never enter real bank numbers or seed phrases.
          </p>
        </div>
        <div className="md:col-span-5 h-44 md:h-full overflow-hidden bg-slate-100">
          <img
            src="/src/assets/images/wallet_vault_surface_1797860876482.jpg"
            alt="Frosted sapphire glass panels and brushed steel vault texture"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Card */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 card-elevated rounded-2xl p-6 space-y-5">
          {/* 3 Action Tabs */}
          <div className="grid grid-cols-3 p-1 rounded-lg bg-slate-100" role="tablist" aria-label="Banking action">
            {[
              { id: 'deposit' as const, label: 'Deposit' },
              { id: 'withdraw' as const, label: 'Withdraw & Wire' },
              { id: 'transfer' as const, label: 'Transfer' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                  setFeedback(null);
                  if (item.id === 'transfer') {
                    setAssetChoice('USD');
                    setAmountInput('500');
                  }
                }}
                className={`py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item.id ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Asset Switch (Deposit / Withdraw only) */}
          {tab !== 'transfer' && (
            <div className="flex flex-wrap items-center gap-2">
              {(['USD', 'BTC', 'ETH', 'PYUSD'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setAssetChoice(a);
                    setFeedback(null);
                    setAmountInput(a === 'USD' ? '1000' : a === 'PYUSD' ? '500' : a === 'ETH' ? '0.5' : '0.05');
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    assetChoice === a
                      ? 'bg-[#EFF6FF] text-[#003580]'
                      : 'bg-slate-100 text-slate-600 hover:text-[#0A192F]'
                  }`}
                >
                  {a === 'USD' ? `Cash (${inputCurrency})` : a}
                </button>
              ))}
            </div>
          )}

          {/* Account Picker */}
          {(assetChoice === 'USD' || tab === 'transfer') && (
            <div className={`grid gap-3 ${tab === 'transfer' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <div>
                <label htmlFor="fiat-account-select" className="block text-sm font-medium text-[#0A192F] mb-1.5">
                  {tab === 'deposit' ? 'Destination account' : 'Source account'}
                </label>
                <select
                  id="fiat-account-select"
                  value={fiatAccount}
                  onChange={(e) => setFiatAccount(e.target.value as FiatAccount)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                >
                  {FIAT_ACCOUNTS.map((acc) => (
                    <option key={acc} value={acc}>
                      {getAccountLabel(acc)} ({formatFiat(getFiatAccountBalance(portfolio, acc), currency)})
                    </option>
                  ))}
                </select>
              </div>

              {tab === 'transfer' && (
                <div>
                  <label htmlFor="to-account-select" className="block text-sm font-medium text-[#0A192F] mb-1.5">
                    To account
                  </label>
                  <select
                    id="to-account-select"
                    value={toAccount}
                    onChange={(e) => setToAccount(e.target.value as FiatAccount)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  >
                    {FIAT_ACCOUNTS.map((acc) => (
                      <option key={acc} value={acc}>
                        {getAccountLabel(acc)} ({formatFiat(getFiatAccountBalance(portfolio, acc), currency)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Amount Input */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="wallet-amount" className="text-sm font-medium text-[#0A192F]">
                Amount
              </label>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                Available:{' '}
                {assetChoice === 'USD' || tab === 'transfer'
                  ? formatFiat(getFiatAccountBalance(portfolio, fiatAccount), currency)
                  : formatAssetUnits(getAssetBalance(portfolio, assetChoice), assetChoice)}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                id="wallet-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setFeedback(null);
                }}
                className="flex-1 px-3.5 py-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-lg text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF] focus:border-transparent"
              />
              {(assetChoice === 'USD' || tab === 'transfer') && (
                <select
                  aria-label="Amount currency"
                  value={inputCurrency}
                  onChange={(e) => setInputCurrency(e.target.value as CurrencyCode)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {assetChoice === 'USD' || tab === 'transfer' ? (
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {PRESET_USD.map((usdAmt) => {
                  const localVal = Math.round(fromUsd(usdAmt, inputCurrency));
                  const label = new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: inputCurrency,
                    maximumFractionDigits: 0,
                  }).format(localVal);
                  return (
                    <button
                      key={usdAmt}
                      type="button"
                      onClick={() => {
                        setAmountInput(String(localVal));
                        setFeedback(null);
                      }}
                      className="py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 font-mono tabular-nums text-xs font-medium text-slate-700 transition-colors"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {(assetChoice === 'BTC'
                  ? ['0.01', '0.05', '0.1', '0.25']
                  : assetChoice === 'ETH'
                    ? ['0.1', '0.5', '1', '2']
                    : ['100', '500', '1000', '5000']
                ).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setAmountInput(val);
                      setFeedback(null);
                    }}
                    className="py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 font-mono tabular-nums text-xs font-medium text-slate-700 transition-colors"
                  >
                    {val} {assetChoice}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Deposit Method Selector & Required Non-Sensitive Details */}
          {tab === 'deposit' && assetChoice === 'USD' && (
            <div className="space-y-4">
              <div>
                <p className="block text-sm font-medium text-[#0A192F] mb-2">
                  Choose deposit method
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Deposit method">
                  {DEPOSIT_METHOD_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = depositMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setDepositMethod(opt.id);
                          setFeedback(null);
                        }}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-xs sm:text-sm font-medium transition-colors min-w-0 ${
                          active
                            ? 'border-[#0066FF] bg-[#EFF6FF] text-[#003580]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <p className="text-sm font-semibold text-[#0A192F]">
                    {DEPOSIT_METHOD_OPTIONS.find((o) => o.id === depositMethod)?.label} details
                  </p>
                  <span className="text-[11px] font-medium text-slate-500">
                    Required for verification
                  </span>
                </div>

                {depositMethod === 'banking_details' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="dep-bank-rail" className="block text-xs font-medium text-slate-700 mb-1">
                        Transfer rail
                      </label>
                      <select
                        id="dep-bank-rail"
                        value={bankRail}
                        onChange={(e) => setBankRail(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      >
                        {BANK_RAILS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dep-bank-name" className="block text-xs font-medium text-slate-700 mb-1">
                        Bank name
                      </label>
                      <input
                        id="dep-bank-name"
                        type="text"
                        maxLength={50}
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g., Capitec / Chase / HSBC"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-bank-holder" className="block text-xs font-medium text-slate-700 mb-1">
                        Account holder name
                      </label>
                      <input
                        id="dep-bank-holder"
                        type="text"
                        maxLength={60}
                        value={accountHolder}
                        onChange={(e) => setAccountHolder(e.target.value)}
                        placeholder="Full name on account"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-bank-last4" className="block text-xs font-medium text-slate-700 mb-1">
                        Account last 4 digits or reference
                      </label>
                      <input
                        id="dep-bank-last4"
                        type="text"
                        maxLength={24}
                        value={accountLast4}
                        onChange={(e) => setAccountLast4(e.target.value)}
                        placeholder="e.g., 4821 or EFT-REF"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-bank-code" className="block text-xs font-medium text-slate-700 mb-1">
                        SWIFT / Routing label (optional)
                      </label>
                      <input
                        id="dep-bank-code"
                        type="text"
                        maxLength={20}
                        value={swiftOrRouting}
                        onChange={(e) => setSwiftOrRouting(e.target.value)}
                        placeholder="e.g., Branch or SWIFT code"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                )}

                {depositMethod === 'bitcoin' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2 flex items-center justify-between text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
                      <span>Network</span>
                      <span className="font-mono font-medium text-[#0A192F]">Bitcoin Mainnet (BTC)</span>
                    </div>
                    <div>
                      <label htmlFor="dep-btc-sender" className="block text-xs font-medium text-slate-700 mb-1">
                        Sender BTC address label / suffix
                      </label>
                      <input
                        id="dep-btc-sender"
                        type="text"
                        maxLength={60}
                        value={btcSenderLabel}
                        onChange={(e) => setBtcSenderLabel(e.target.value)}
                        placeholder="e.g., bc1q...9x2f or Ledger"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-btc-tx" className="block text-xs font-medium text-slate-700 mb-1">
                        Transaction hash / reference ID
                      </label>
                      <input
                        id="dep-btc-tx"
                        type="text"
                        maxLength={80}
                        value={txReferenceId}
                        onChange={(e) => setTxReferenceId(e.target.value)}
                        placeholder="e.g., TxID prefix or reference"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                )}

                {depositMethod === 'paypal' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dep-paypal-email" className="block text-xs font-medium text-slate-700 mb-1">
                        PayPal email address
                      </label>
                      <input
                        id="dep-paypal-email"
                        type="email"
                        maxLength={80}
                        value={paypalEmail}
                        onChange={(e) => setPaypalEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-paypal-holder" className="block text-xs font-medium text-slate-700 mb-1">
                        Account holder name
                      </label>
                      <input
                        id="dep-paypal-holder"
                        type="text"
                        maxLength={60}
                        value={paypalHolder}
                        onChange={(e) => setPaypalHolder(e.target.value)}
                        placeholder="Full name on PayPal"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="dep-paypal-ref" className="block text-xs font-medium text-slate-700 mb-1">
                        Payment / transaction reference ID
                      </label>
                      <input
                        id="dep-paypal-ref"
                        type="text"
                        maxLength={60}
                        value={txReferenceId}
                        onChange={(e) => setTxReferenceId(e.target.value)}
                        placeholder="e.g., PP-849201"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                )}

                {depositMethod === 'google_pay_card' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="dep-gpay-email" className="block text-xs font-medium text-slate-700 mb-1">
                        Google Pay email address
                      </label>
                      <input
                        id="dep-gpay-email"
                        type="email"
                        maxLength={80}
                        value={googleEmail}
                        onChange={(e) => setGoogleEmail(e.target.value)}
                        placeholder="name@gmail.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-gpay-brand" className="block text-xs font-medium text-slate-700 mb-1">
                        Card brand
                      </label>
                      <select
                        id="dep-gpay-brand"
                        value={cardBrand}
                        onChange={(e) => setCardBrand(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      >
                        {CARD_BRANDS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dep-gpay-last4" className="block text-xs font-medium text-slate-700 mb-1">
                        Card last 4 digits only
                      </label>
                      <input
                        id="dep-gpay-last4"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="1234"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="dep-gpay-holder" className="block text-xs font-medium text-slate-700 mb-1">
                        Cardholder name (optional)
                      </label>
                      <input
                        id="dep-gpay-holder"
                        type="text"
                        maxLength={60}
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        placeholder="Name on card"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                )}

                {depositMethod === 'crypto_payment' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="dep-crypto-net" className="block text-xs font-medium text-slate-700 mb-1">
                        Token &amp; network
                      </label>
                      <select
                        id="dep-crypto-net"
                        value={cryptoNetwork}
                        onChange={(e) => setCryptoNetwork(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      >
                        {CRYPTO_NETWORKS.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dep-crypto-wallet" className="block text-xs font-medium text-slate-700 mb-1">
                        Sender wallet label / suffix
                      </label>
                      <input
                        id="dep-crypto-wallet"
                        type="text"
                        maxLength={60}
                        value={cryptoSenderWallet}
                        onChange={(e) => setCryptoSenderWallet(e.target.value)}
                        placeholder="e.g., 0x...8a4c or Trust Wallet"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-crypto-tx" className="block text-xs font-medium text-slate-700 mb-1">
                        Transaction hash / reference ID
                      </label>
                      <input
                        id="dep-crypto-tx"
                        type="text"
                        maxLength={80}
                        value={txReferenceId}
                        onChange={(e) => setTxReferenceId(e.target.value)}
                        placeholder="e.g., TxID prefix or ref"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                )}

                {depositMethod === 'banking_or_card' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-200/70">
                      {(['bank', 'card'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setBankOrCardMode(m);
                            setFeedback(null);
                          }}
                          className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                            bankOrCardMode === m ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          {m === 'bank' ? 'Bank account' : 'Debit / Credit card'}
                        </button>
                      ))}
                    </div>

                    {bankOrCardMode === 'bank' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="dep-bc-bank" className="block text-xs font-medium text-slate-700 mb-1">
                            Bank name
                          </label>
                          <input
                            id="dep-bc-bank"
                            type="text"
                            maxLength={50}
                            value={bankName}
                            onChange={(e) => setBankName(e.target.value)}
                            placeholder="Bank name"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                          />
                        </div>
                        <div>
                          <label htmlFor="dep-bc-holder" className="block text-xs font-medium text-slate-700 mb-1">
                            Account holder name
                          </label>
                          <input
                            id="dep-bc-holder"
                            type="text"
                            maxLength={60}
                            value={accountHolder}
                            onChange={(e) => setAccountHolder(e.target.value)}
                            placeholder="Full name"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="dep-bc-last4" className="block text-xs font-medium text-slate-700 mb-1">
                            Account last 4 digits or reference
                          </label>
                          <input
                            id="dep-bc-last4"
                            type="text"
                            maxLength={24}
                            value={accountLast4}
                            onChange={(e) => setAccountLast4(e.target.value)}
                            placeholder="e.g., 4821 or transfer ref"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label htmlFor="dep-card-holder" className="block text-xs font-medium text-slate-700 mb-1">
                            Cardholder name
                          </label>
                          <input
                            id="dep-card-holder"
                            type="text"
                            maxLength={60}
                            value={cardholderName}
                            onChange={(e) => setCardholderName(e.target.value)}
                            placeholder="Full name on card"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                          />
                        </div>
                        <div>
                          <label htmlFor="dep-card-brand" className="block text-xs font-medium text-slate-700 mb-1">
                            Card brand
                          </label>
                          <select
                            id="dep-card-brand"
                            value={cardBrand}
                            onChange={(e) => setCardBrand(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                          >
                            {CARD_BRANDS.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="dep-card-last4" className="block text-xs font-medium text-slate-700 mb-1">
                            Card last 4 digits only
                          </label>
                          <input
                            id="dep-card-last4"
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={cardLast4}
                            onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="1234"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="dep-card-exp" className="block text-xs font-medium text-slate-700 mb-1">
                            Expiry MM/YY (optional)
                          </label>
                          <input
                            id="dep-card-exp"
                            type="text"
                            maxLength={5}
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder="09/28"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {depositMethod === 'google' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dep-google-email" className="block text-xs font-medium text-slate-700 mb-1">
                        Google account email
                      </label>
                      <input
                        id="dep-google-email"
                        type="email"
                        maxLength={80}
                        value={googleEmail}
                        onChange={(e) => setGoogleEmail(e.target.value)}
                        placeholder="name@gmail.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="dep-google-ref" className="block text-xs font-medium text-slate-700 mb-1">
                        Payment / receipt reference ID
                      </label>
                      <input
                        id="dep-google-ref"
                        type="text"
                        maxLength={60}
                        value={txReferenceId}
                        onChange={(e) => setTxReferenceId(e.target.value)}
                        placeholder="e.g., GGL-39104"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                )}

                <p className="text-[11px] leading-relaxed text-slate-600 pt-1 border-t border-slate-200/80">
                  Enter reference labels and last 4 digits only — never enter full card numbers, CVV/PIN codes, bank passwords, or wallet seed phrases.
                </p>
              </div>
            </div>
          )}

          {/* Crypto Vault Deposit Sender Details */}
          {tab === 'deposit' && assetChoice !== 'USD' && (
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
              <p className="text-sm font-semibold text-[#0A192F]">
                {assetChoice} sender details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dep-vault-sender" className="block text-xs font-medium text-slate-700 mb-1">
                    Sender wallet label / suffix
                  </label>
                  <input
                    id="dep-vault-sender"
                    type="text"
                    maxLength={60}
                    value={cryptoSenderWallet}
                    onChange={(e) => setCryptoSenderWallet(e.target.value)}
                    placeholder={`e.g., ${assetChoice} Wallet ...4f9a`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </div>
                <div>
                  <label htmlFor="dep-vault-tx" className="block text-xs font-medium text-slate-700 mb-1">
                    Transaction hash / reference (optional)
                  </label>
                  <input
                    id="dep-vault-tx"
                    type="text"
                    maxLength={80}
                    value={txReferenceId}
                    onChange={(e) => setTxReferenceId(e.target.value)}
                    placeholder="TxID prefix or reference"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-600">
                Never enter wallet seed phrases or private keys.
              </p>
            </div>
          )}

          {tab === 'withdraw' && assetChoice === 'USD' && (
            <div>
              <label htmlFor="wire-rail" className="block text-sm font-medium text-[#0A192F] mb-1.5">
                Withdrawal / Wire rail
              </label>
              <select
                id="wire-rail"
                value={wireRail}
                onChange={(e) => setWireRail(e.target.value as WireRail)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              >
                {WITHDRAW_RAILS.map((r) => (
                  <option key={r} value={r}>
                    {r} {getWireFeeUsd(r) > 0 ? `(Fee: ${formatFiat(getWireFeeUsd(r), 'USD')})` : '(No fee)'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {tab === 'withdraw' && (
            <div>
              <label htmlFor="wallet-destination" className="block text-sm font-medium text-[#0A192F] mb-1.5">
                Beneficiary / Destination nickname
              </label>
              <input
                id="wallet-destination"
                type="text"
                maxLength={100}
                value={destinationLabel}
                onChange={(e) => setDestinationLabel(e.target.value)}
                placeholder={
                  assetChoice !== 'USD'
                    ? `e.g., ${assetChoice} Cold Vault`
                    : wireRail.includes('Capitec')
                      ? 'e.g., Capitec Personal Label'
                      : 'e.g., International SWIFT Recipient'
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>
          )}

          <div>
            <label htmlFor="wallet-note" className="block text-sm font-medium text-[#0A192F] mb-1.5">
              Reference note (optional)
            </label>
            <input
              id="wallet-note"
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a memo for your unified ledger"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
            />
          </div>

          {/* Summary */}
          <dl className="pt-4 border-t border-slate-100 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Ledger USD equivalent</dt>
              <dd className="font-mono tabular-nums font-medium text-[#0A192F]">
                {formatFiat(previewResult.amountUsd || 0, 'USD', { alreadyConverted: true })}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Estimated fee</dt>
              <dd className="font-mono tabular-nums text-[#0A192F]">
                {tab === 'withdraw' && assetChoice !== 'USD'
                  ? `${getNetworkFeeUnits(assetChoice)} ${assetChoice} (${formatFiat(previewResult.feeUsd, currency)})`
                  : formatFiat(previewResult.feeUsd || 0, currency)}
              </dd>
            </div>
            {tab === 'withdraw' && portfolio.wOtpEnabled && (
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Debit authorization</dt>
                <dd className="inline-flex items-center gap-1 text-[#003580] font-medium">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  W-OTP 6-digit confirmation
                </dd>
              </div>
            )}
          </dl>

          {tab !== 'transfer' && (
            <p className="text-xs px-3.5 py-2.5 rounded-lg bg-[#EFF6FF] border border-blue-100 text-[#003580]">
              All deposits and withdrawals require verification approval before balances update. Track status anytime in History.
            </p>
          )}

          {feedback && (
            <p
              role={feedback.kind === 'err' ? 'alert' : 'status'}
              className={`text-sm px-3.5 py-2.5 rounded-lg ${
                feedback.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
              }`}
            >
              {feedback.msg}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !previewResult.ok}
            className="w-full py-3 px-4 min-h-[44px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-medium transition-colors"
          >
            {busy
              ? 'Submitting...'
              : tab === 'transfer'
                ? 'Confirm Internal Transfer'
                : tab === 'deposit'
                  ? `Submit ${assetChoice === 'USD' ? 'Deposit' : `${assetChoice} Deposit`} for Approval`
                  : portfolio.wOtpEnabled
                    ? `Continue to W-OTP & Approval`
                    : `Submit ${assetChoice === 'USD' ? 'Withdrawal / Wire' : `${assetChoice} Withdrawal`} for Approval`}
          </button>
        </form>

        {/* Right Rail: Accounts & Saved Destinations */}
        <aside className="lg:col-span-5 space-y-6">
          <section className="card-elevated rounded-2xl p-6 space-y-3.5">
            <h2 className="font-display text-base font-semibold text-[#0A192F]">
              Account &amp; vault balances
            </h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Private Checking</dt>
                <dd className="font-mono tabular-nums font-medium text-[#0A192F]">
                  {formatFiat(portfolio.checkingBalanceUsd, currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Reserve Savings</dt>
                <dd className="font-mono tabular-nums font-medium text-[#0A192F]">
                  {formatFiat(portfolio.savingsBalanceUsd, currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Brokerage Cash</dt>
                <dd className="font-mono tabular-nums font-medium text-[#0A192F]">
                  {formatFiat(portfolio.cashBalanceUsd, currency)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                <dt className="text-slate-500">BTC Vault</dt>
                <dd className="font-mono tabular-nums text-[#0A192F]">{formatAssetUnits(portfolio.btcBalance, 'BTC', 5)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">ETH Vault</dt>
                <dd className="font-mono tabular-nums text-[#0A192F]">{formatAssetUnits(portfolio.ethBalance, 'ETH', 4)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">PYUSD Vault</dt>
                <dd className="font-mono tabular-nums text-[#0A192F]">{formatAssetUnits(portfolio.pyusdBalance, 'PYUSD', 2)}</dd>
              </div>
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                <dt className="text-slate-500">Net cash flow</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#003580]">
                  {formatFiat(metrics.netDepositsUsd, currency)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card-elevated rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0A192F]">
                  Saved beneficiaries
                </h2>
                <p className="text-xs text-slate-500">Nicknames only — no real account details</p>
              </div>
              <button
                type="button"
                onClick={() => setAddingDest((v) => !v)}
                className="text-sm font-medium text-[#0066FF] hover:text-[#003580] whitespace-nowrap shrink-0"
              >
                {addingDest ? 'Cancel' : 'Add'}
              </button>
            </div>

            {addingDest && (
              <form onSubmit={handleAddDest} className="mb-4 p-4 rounded-xl bg-[#F8FAFC] space-y-3">
                <input
                  type="text"
                  maxLength={60}
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Label (e.g., Capitec Personal)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newKind}
                    onChange={(e) => setNewKind(e.target.value as DestinationKind)}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                  >
                    <option value="capitec">Capitec Label</option>
                    <option value="swift">SWIFT Label</option>
                    <option value="bank_demo">Bank Label</option>
                    <option value="card_demo">Card Label</option>
                    <option value="btc_demo">BTC Vault Label</option>
                    <option value="eth_wallet">ETH Vault Label</option>
                    <option value="pyusd_wallet">PYUSD Vault Label</option>
                  </select>
                  <input
                    type="text"
                    maxLength={60}
                    value={newMaskedRef}
                    onChange={(e) => setNewMaskedRef(e.target.value)}
                    placeholder="Reference note"
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#0A192F] text-white text-sm font-medium hover:bg-[#0D2342]"
                >
                  Save Nickname
                </button>
              </form>
            )}

            {loadingDestinations ? (
              <p className="text-sm text-slate-500 py-3">Loading saved beneficiaries...</p>
            ) : savedDestinations.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">No saved beneficiary nicknames yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {savedDestinations.map((d) => (
                  <li key={d.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDestinationLabel(d.label);
                        setTab('withdraw');
                        if (d.kind === 'btc_demo') setAssetChoice('BTC');
                        else if (d.kind === 'eth_wallet') setAssetChoice('ETH');
                        else if (d.kind === 'pyusd_wallet') setAssetChoice('PYUSD');
                        else {
                          setAssetChoice('USD');
                          if (d.kind === 'capitec') setWireRail('Capitec Instant EFT');
                          if (d.kind === 'swift') setWireRail('SWIFT International Wire');
                        }
                      }}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <p className="text-sm font-medium text-[#0A192F] group-hover:text-[#0066FF] truncate">
                        {d.label}
                      </p>
                      <p className="text-xs text-slate-500 font-mono truncate">{d.maskedRef}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDestination(d.id)}
                      aria-label={`Remove ${d.label}`}
                      className="p-2 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
