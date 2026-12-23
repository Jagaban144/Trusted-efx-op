import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { DocumentData, DocumentSnapshot } from 'firebase/firestore';
import {
  AppView,
  BrokerWorkspace,
  CurrencyCode,
  DEFAULT_REFERENCE_BTC_PRICE_USD,
  DEFAULT_REFERENCE_ETH_PRICE_USD,
  DEFAULT_REFERENCE_PYUSD_PRICE_USD,
  DestinationKind,
  FiatAccount,
  IdDocType,
  IdFileMimeType,
  MarketQuotes,
  Portfolio,
  Transaction,
  TxType,
  UserProfile,
  VaultAsset,
  WOtpChallenge,
} from './types/broker';
import {
  applyAssetDeposit,
  applyAssetWithdrawal,
  applyCashDeposit,
  applyCashWithdrawal,
  applyInternalTransfer,
  applyProfitClaim,
  buildTransactionsCsv,
  createWOtpChallenge,
  formatAssetUnits,
  formatFiat,
  fromUsd,
  generateReferenceCode,
  generateSafeId,
  getAccountLabel,
  quoteBuyAsset,
  quoteSellAsset,
} from './utils/brokerMath';
import {
  applyFlagshipPresetToWorkspace,
  createSeedBrokerWorkspace,
} from './utils/brokerSeed';
import {
  auth,
  changeCurrentUserPassword,
  formatAuthError,
  isAdminAuthUser,
  isEmailPasswordUser,
  reloadCurrentAuthUser,
  sendResetPassword,
  sendVerificationEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmail,
  testConnection,
} from './lib/firebase';
import {
  TX_PAGE_SIZE,
  cloudCommitTransactionAndPortfolio,
  cloudDeleteDestination,
  cloudSaveDestination,
  cloudSubmitPendingTransaction,
  cloudSubmitVerification,
  cloudUpdateProfile,
  cloudUpdateProfitPreferences,
  cloudUpdateWOtpSetting,
  fetchBrokerCloudBootstrap,
  fetchBrokerCloudExport,
  fetchMarketQuotes,
  fetchSavedDestinations,
  fetchTransactionsPage,
  loadLocalBrokerWorkspace,
  provisionBrokerCloudUser,
  saveLocalBrokerWorkspace,
} from './lib/brokerStorage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppLoadingScreen, SectionLoader } from './components/LoadingScreen';
import { LandingPage } from './components/LandingPage';
import { AuthTabMode, LoginView, SignUpPayload } from './components/LoginView';
import { VerifyEmailView } from './components/VerifyEmailView';
import { AccountClosedView } from './components/AccountClosedView';
import { BrokerTopNav } from './components/BrokerTopNav';
import { BrokerOverviewView } from './components/BrokerOverviewView';
import { TradeView } from './components/TradeView';
import { WalletView } from './components/WalletView';
import { ProfitView } from './components/ProfitView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { AdminView } from './components/AdminView';
import { BrokerAccountModal } from './components/BrokerAccountModal';
import { WOtpModal } from './components/WOtpModal';

type ScreenMode = 'landing' | 'login' | 'app';

interface PendingDebit {
  challenge: WOtpChallenge;
  execute: (wOtpVerified: boolean) => Promise<void>;
}

const DEFAULT_QUOTES: MarketQuotes = {
  BTC: { priceUsd: DEFAULT_REFERENCE_BTC_PRICE_USD, change24hPct: 1.84, source: 'reference', updatedAtMs: Date.now() },
  ETH: { priceUsd: DEFAULT_REFERENCE_ETH_PRICE_USD, change24hPct: 2.32, source: 'reference', updatedAtMs: Date.now() },
  PYUSD: { priceUsd: DEFAULT_REFERENCE_PYUSD_PRICE_USD, change24hPct: 0.0, source: 'reference', updatedAtMs: Date.now() },
};

function UnifiedTrustedEfxApp() {
  const [workspace, setWorkspace] = useState<BrokerWorkspace>(() => loadLocalBrokerWorkspace());
  const [screen, setScreen] = useState<ScreenMode>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<AuthTabMode>('login');
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [tradeInitialAsset, setTradeInitialAsset] = useState<VaultAsset>('BTC');
  const [tradeInitialSide, setTradeInitialSide] = useState<'buy' | 'sell'>('buy');
  const [bankingInitialTab, setBankingInitialTab] = useState<'deposit' | 'withdraw' | 'transfer'>('deposit');

  const [quotes, setQuotes] = useState<MarketQuotes>(DEFAULT_QUOTES);

  // Opening & returning loading states
  const [booting, setBooting] = useState(true);
  const [bootMessage, setBootMessage] = useState<{ title: string; subtitle: string }>({
    title: 'Preparing your vault',
    subtitle: 'Checking session and BTC, ETH & PYUSD market quotes',
  });
  const [returningLoader, setReturningLoader] = useState<{ title: string; subtitle: string } | null>(null);
  const [sectionLoading, setSectionLoading] = useState(false);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginInfo, setLoginInfo] = useState<string | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [pendingDebit, setPendingDebit] = useState<PendingDebit | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Pagination & lazy-loading refs
  const [txCursor, setTxCursor] = useState<DocumentSnapshot<DocumentData> | null>(null);
  const [txHasMore, setTxHasMore] = useState(false);
  const [loadingMoreTx, setLoadingMoreTx] = useState(false);
  const [txTypeFilter, setTxTypeFilter] = useState<TxType | 'all'>('all');
  const destinationsLoadedRef = useRef(false);
  const [loadingDestinations, setLoadingDestinations] = useState(false);
  const pendingSignupMetaRef = useRef<{
    displayName: string;
    firstName: string;
    surname: string;
    username: string;
    country: string;
    currency: CurrencyCode;
  } | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [emailVerifiedTick, setEmailVerifiedTick] = useState(0);
  const bootStartRef = useRef<number>(Date.now());
  const sectionTimerRef = useRef<number | null>(null);
  const returnTimerRef = useRef<number | null>(null);

  const isAdmin = isAdminAuthUser(authUser);
  const needsEmailVerification = Boolean(
    authUser && isEmailPasswordUser(authUser) && !authUser.emailVerified && emailVerifiedTick >= 0
  );

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    return () => {
      if (sectionTimerRef.current) window.clearTimeout(sectionTimerRef.current);
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
    };
  }, []);

  // Boot connectivity check + parallel live BTC/ETH/PYUSD spot quotes
  useEffect(() => {
    void testConnection();
    let mounted = true;
    fetchMarketQuotes().then((q) => {
      if (mounted) setQuotes(q);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const refreshCloudWorkspace = useCallback(async (user: User) => {
    const boot = await fetchBrokerCloudBootstrap(
      user.uid,
      user.displayName || 'Account Holder',
      user.email || ''
    );
    if (boot) {
      setTxCursor(boot.transactionsPage.lastDoc);
      setTxHasMore(boot.transactionsPage.hasMore);
      setWorkspace((prev) => ({
        profile: boot.profile,
        portfolio: boot.portfolio,
        transactions: boot.transactionsPage.items,
        savedDestinations: prev.savedDestinations,
      }));
    }
  }, []);

  // Auth listener with lightweight cloud bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      destinationsLoadedRef.current = false;
      setTxCursor(null);
      setTxHasMore(false);

      if (!user) {
        setWorkspace(loadLocalBrokerWorkspace());
        setAuthResolved(true);
        return;
      }

      setBootMessage({
        title: 'Welcome back',
        subtitle: 'Loading banking accounts, profit option, and ledger...',
      });
      setCloudLoading(true);
      try {
        const boot = await fetchBrokerCloudBootstrap(
          user.uid,
          user.displayName || 'Account Holder',
          user.email || ''
        );
        if (boot) {
          setTxCursor(boot.transactionsPage.lastDoc);
          setTxHasMore(boot.transactionsPage.hasMore);
          setWorkspace({
            profile: boot.profile,
            portfolio: boot.portfolio,
            transactions: boot.transactionsPage.items,
            savedDestinations: [],
          });
        } else {
          const signupMeta = pendingSignupMetaRef.current;
          pendingSignupMetaRef.current = null;
          const userIsAdmin = isAdminAuthUser(user);
          const base = createSeedBrokerWorkspace(user.uid, {
            displayName: signupMeta?.displayName || user.displayName || 'Account Holder',
            firstName: signupMeta?.firstName || '',
            surname: signupMeta?.surname || '',
            username: signupMeta?.username || '',
            country: signupMeta?.country || '',
            email: user.email || 'member@example.com',
            currency: signupMeta?.currency || 'USD',
            role: userIsAdmin ? 'admin' : 'client',
          });
          // Provision owner/admin account with requested $8.026M primary and $404K profit balances
          const initialWorkspace = userIsAdmin ? applyFlagshipPresetToWorkspace(base) : base;
          const created = await provisionBrokerCloudUser(
            user.uid,
            initialWorkspace.profile.displayName,
            initialWorkspace.profile.email,
            initialWorkspace,
            userIsAdmin
          );
          destinationsLoadedRef.current = true;
          setWorkspace(created);
          notify(
            userIsAdmin
              ? 'Admin workspace ready with $8,026,000.00 balance & $404,000.00 profit.'
              : 'Your TrustedEfx Option account is ready.'
          );
        }
        setScreen('app');
        if (isAdminAuthUser(user) && window.location.hash === '#admin') {
          setActiveView('admin');
        }
      } catch {
        notify('Could not load your account right now.');
      } finally {
        setCloudLoading(false);
        setAuthResolved(true);
      }
    });
    return unsub;
  }, [notify]);

  // Smooth opening splash completion
  useEffect(() => {
    if (!authResolved || cloudLoading) return;
    const elapsed = Date.now() - bootStartRef.current;
    const remaining = Math.max(0, 750 - elapsed);
    const t = window.setTimeout(() => {
      setBooting(false);
    }, remaining);
    return () => window.clearTimeout(t);
  }, [authResolved, cloudLoading]);

  const transitionWithLoader = useCallback(
    (nextScreen: ScreenMode, title: string, subtitle: string, nextView?: AppView) => {
      setReturningLoader({ title, subtitle });
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
      returnTimerRef.current = window.setTimeout(() => {
        if (nextView) setActiveView(nextView);
        setScreen(nextScreen);
        setReturningLoader(null);
      }, 420);
    },
    []
  );

  const navigateView = useCallback(
    (nextView: AppView) => {
      if (nextView === 'admin' && !isAdmin) return;
      if (nextView === activeView && screen === 'app') return;
      setActiveView(nextView);
      setSectionLoading(true);
      if (sectionTimerRef.current) window.clearTimeout(sectionTimerRef.current);
      sectionTimerRef.current = window.setTimeout(() => {
        setSectionLoading(false);
      }, 220);
    },
    [activeView, screen, isAdmin]
  );

  // Lazy-load saved beneficiary nicknames only when Banking tab opens
  useEffect(() => {
    if (!authUser || screen !== 'app' || activeView !== 'banking' || destinationsLoadedRef.current) return;
    let cancelled = false;
    setLoadingDestinations(true);
    fetchSavedDestinations(authUser.uid)
      .then((items) => {
        if (cancelled) return;
        destinationsLoadedRef.current = true;
        setWorkspace((prev) => ({ ...prev, savedDestinations: items }));
      })
      .catch(() => {
        if (!cancelled) notify('Could not load saved beneficiaries.');
      })
      .finally(() => {
        if (!cancelled) setLoadingDestinations(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, screen, activeView, notify]);

  const commitWorkspace = useCallback(
    (updater: (prev: BrokerWorkspace) => BrokerWorkspace) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        if (!authUser) saveLocalBrokerWorkspace(next);
        return next;
      });
    },
    [authUser]
  );

  const commitTx = async (nextPortfolio: BrokerWorkspace['portfolio'], tx: Transaction) => {
    if (authUser) {
      await cloudCommitTransactionAndPortfolio(authUser.uid, nextPortfolio, tx);
    }
    commitWorkspace((prev) => ({
      ...prev,
      portfolio: nextPortfolio,
      transactions: [tx, ...prev.transactions],
    }));
  };

  const submitPendingTx = async (tx: Transaction) => {
    const pendingTx: Transaction = { ...tx, status: 'pending' };
    if (authUser) {
      await cloudSubmitPendingTransaction(authUser.uid, pendingTx);
    }
    commitWorkspace((prev) => ({
      ...prev,
      transactions: [pendingTx, ...prev.transactions],
    }));
  };

  const handleLoadMoreTransactions = async () => {
    if (!authUser || !txHasMore || !txCursor) return;
    setLoadingMoreTx(true);
    try {
      const page = await fetchTransactionsPage(authUser.uid, 'all', txCursor, TX_PAGE_SIZE);
      setTxCursor(page.lastDoc);
      setTxHasMore(page.hasMore);
      setWorkspace((prev) => {
        const seen = new Set(prev.transactions.map((t) => t.id));
        return {
          ...prev,
          transactions: [...prev.transactions, ...page.items.filter((t) => !seen.has(t.id))].sort(
            (a, b) => b.createdAtMs - a.createdAtMs
          ),
        };
      });
    } catch {
      notify('Could not load older transactions.');
    } finally {
      setLoadingMoreTx(false);
    }
  };

  // --- Multi-Asset Trading Actions ---
  const handleExecuteBuy = async (
    asset: VaultAsset,
    spendUsd: number,
    displayAmount: number,
    note: string
  ) => {
    const unitPrice = quotes[asset].priceUsd;
    const q = quoteBuyAsset(workspace.portfolio, asset, spendUsd, unitPrice);
    if (!q.ok || !q.nextPortfolio) throw new Error(q.error || 'Invalid buy quote');
    const type: TxType = asset === 'BTC' ? 'buy' : asset === 'ETH' ? 'eth_buy' : 'pyusd_buy';
    const tx: Transaction = {
      id: generateSafeId('tx'),
      ownerId: authUser?.uid ?? '',
      type,
      status: 'completed',
      amountUsd: q.grossUsd,
      btcAmount: q.assetAmount,
      btcPriceUsd: unitPrice,
      feeUsd: q.feeUsd,
      displayCurrency: workspace.profile.currency,
      displayAmount,
      method: 'Market Order',
      destinationLabel: `${asset} Vault`,
      note,
      asset,
      accountRail: 'Brokerage Cash',
      referenceCode: generateReferenceCode('TEFX'),
      wOtpVerified: false,
      createdAtMs: Date.now(),
    };
    await commitTx(q.nextPortfolio, tx);
    notify(`${asset} order recorded.`);
  };

  const handleExecuteSell = async (asset: VaultAsset, assetAmount: number, note: string) => {
    const unitPrice = quotes[asset].priceUsd;
    const q = quoteSellAsset(workspace.portfolio, asset, assetAmount, unitPrice);
    if (!q.ok || !q.nextPortfolio) throw new Error(q.error || 'Invalid sell quote');
    const type: TxType = asset === 'BTC' ? 'sell' : asset === 'ETH' ? 'eth_sell' : 'pyusd_sell';
    const tx: Transaction = {
      id: generateSafeId('tx'),
      ownerId: authUser?.uid ?? '',
      type,
      status: 'completed',
      amountUsd: q.netUsd,
      btcAmount: q.assetAmount,
      btcPriceUsd: unitPrice,
      feeUsd: q.feeUsd,
      displayCurrency: workspace.profile.currency,
      displayAmount: fromUsd(q.netUsd, workspace.profile.currency),
      method: 'Market Order',
      destinationLabel: 'Brokerage Cash',
      note,
      asset,
      accountRail: `${asset} Vault`,
      referenceCode: generateReferenceCode('TEFX'),
      wOtpVerified: false,
      createdAtMs: Date.now(),
    };
    await commitTx(q.nextPortfolio, tx);
    notify(`${asset} sale recorded.`);
  };

  // --- Profit Actions ---
  const handleClaimProfit = async (amountUsd: number, targetAccount: FiatAccount, note: string) => {
    const res = applyProfitClaim(workspace.portfolio, amountUsd, targetAccount);
    if (!res.ok || !res.nextPortfolio) throw new Error(res.error || 'Invalid profit transfer');
    const tx: Transaction = {
      id: generateSafeId('tx'),
      ownerId: authUser?.uid ?? '',
      type: 'profit_claim',
      status: 'completed',
      amountUsd: res.amountUsd,
      btcAmount: 0,
      btcPriceUsd: 1,
      feeUsd: 0,
      displayCurrency: workspace.profile.currency,
      displayAmount: fromUsd(res.amountUsd, workspace.profile.currency),
      method: 'Profit Transfer',
      destinationLabel: getAccountLabel(targetAccount),
      note,
      asset: 'USD',
      accountRail: `Profit Balance -> ${getAccountLabel(targetAccount)}`,
      referenceCode: generateReferenceCode('PRF'),
      wOtpVerified: false,
      createdAtMs: Date.now(),
    };
    await commitTx(res.nextPortfolio, tx);
    notify(`Transferred profit to ${getAccountLabel(targetAccount)}.`);
  };

  const handleUpdateProfitPreferences = async (
    patch: Pick<Portfolio, 'profitOption' | 'profitAutoCompound'>
  ) => {
    if (authUser) {
      await cloudUpdateProfitPreferences(authUser.uid, patch);
    }
    commitWorkspace((prev) => ({
      ...prev,
      portfolio: { ...prev.portfolio, ...patch },
    }));
    notify('Profit option preferences updated.');
  };

  // --- Banking, Transfers & Global Wires ---
  const handleCashDeposit = async (
    targetAccount: FiatAccount,
    amountUsd: number,
    displayCurrency: CurrencyCode,
    displayAmount: number,
    method: string,
    note: string,
    senderSummary?: string
  ) => {
    const res = applyCashDeposit(workspace.portfolio, amountUsd, targetAccount);
    if (!res.ok) throw new Error(res.error || 'Invalid deposit');
    const safeMethod = method.trim().slice(0, 60);
    const safeAccount = getAccountLabel(targetAccount);
    const safeDest = senderSummary
      ? `${safeAccount} · ${senderSummary.trim()}`.slice(0, 100)
      : safeAccount;
    const tx: Transaction = {
      id: generateSafeId('tx'),
      ownerId: authUser?.uid ?? '',
      type: 'deposit',
      status: 'pending',
      amountUsd: res.amountUsd,
      btcAmount: 0,
      btcPriceUsd: 1,
      feeUsd: 0,
      displayCurrency,
      displayAmount,
      method: safeMethod,
      destinationLabel: safeDest,
      note: note.trim().slice(0, 240),
      asset: 'USD',
      accountRail: safeAccount.slice(0, 40),
      targetAccount,
      referenceCode: generateReferenceCode('TEFX'),
      wOtpVerified: false,
      createdAtMs: Date.now(),
    };
    await submitPendingTx(tx);
    notify(`Deposit request submitted — awaiting verification approval.`);
  };

  const handleInternalTransfer = async (
    fromAccount: FiatAccount,
    toAccount: FiatAccount,
    amountUsd: number,
    note: string
  ) => {
    const res = applyInternalTransfer(workspace.portfolio, fromAccount, toAccount, amountUsd);
    if (!res.ok || !res.nextPortfolio) throw new Error(res.error || 'Invalid transfer');
    const tx: Transaction = {
      id: generateSafeId('tx'),
      ownerId: authUser?.uid ?? '',
      type: 'internal_transfer',
      status: 'completed',
      amountUsd: res.amountUsd,
      btcAmount: 0,
      btcPriceUsd: 1,
      feeUsd: 0,
      displayCurrency: workspace.profile.currency,
      displayAmount: fromUsd(res.amountUsd, workspace.profile.currency),
      method: 'Internal Transfer',
      destinationLabel: getAccountLabel(toAccount),
      note,
      asset: 'USD',
      accountRail: `${getAccountLabel(fromAccount)} -> ${getAccountLabel(toAccount)}`,
      referenceCode: generateReferenceCode('TEFX'),
      wOtpVerified: false,
      createdAtMs: Date.now(),
    };
    await commitTx(res.nextPortfolio, tx);
    notify('Internal transfer recorded.');
  };

  const handleAssetDeposit = async (
    asset: VaultAsset,
    units: number,
    note: string,
    senderSummary?: string
  ) => {
    const unitPrice = quotes[asset].priceUsd;
    const res = applyAssetDeposit(workspace.portfolio, asset, units, unitPrice);
    if (!res.ok) throw new Error(res.error || 'Invalid asset deposit');
    const type: TxType = asset === 'BTC' ? 'btc_deposit' : asset === 'ETH' ? 'eth_deposit' : 'pyusd_deposit';
    const safeDest = senderSummary
      ? `${asset} Vault · ${senderSummary.trim()}`.slice(0, 100)
      : `${asset} Vault`;
    const tx: Transaction = {
      id: generateSafeId('tx'),
      ownerId: authUser?.uid ?? '',
      type,
      status: 'pending',
      amountUsd: res.amountUsd,
      btcAmount: res.btcAmount,
      btcPriceUsd: unitPrice,
      feeUsd: 0,
      displayCurrency: workspace.profile.currency,
      displayAmount: fromUsd(res.amountUsd, workspace.profile.currency),
      method: `${asset} Network Deposit`,
      destinationLabel: safeDest,
      note: note.trim().slice(0, 240),
      asset,
      accountRail: `${asset} Vault`,
      referenceCode: generateReferenceCode('TEFX'),
      wOtpVerified: false,
      createdAtMs: Date.now(),
    };
    await submitPendingTx(tx);
    notify(`${asset} deposit submitted — awaiting verification approval.`);
  };

  const requestDebitWithOptionalOtp = (
    actionSummary: string,
    amountLabel: string,
    railLabel: string,
    execute: (wOtpVerified: boolean) => Promise<void>
  ) => {
    if (workspace.portfolio.withdrawalLocked) {
      notify('Outbound withdrawals are temporarily paused pending verification review.');
      return;
    }
    if (!workspace.portfolio.wOtpEnabled) {
      void execute(false).catch(() => notify('Request could not be submitted.'));
      return;
    }
    setPendingDebit({
      challenge: createWOtpChallenge(actionSummary, amountLabel, railLabel),
      execute,
    });
  };

  const handleRequestCashDebit = (
    sourceAccount: FiatAccount,
    amountUsd: number,
    displayCurrency: CurrencyCode,
    displayAmount: number,
    method: string,
    destinationLabel: string,
    note: string,
    feeUsd: number
  ) => {
    const isWire = method.toLowerCase().includes('capitec') || method.toLowerCase().includes('swift');
    const execute = async (wOtpVerified: boolean) => {
      const res = applyCashWithdrawal(workspace.portfolio, amountUsd, sourceAccount, feeUsd);
      if (!res.ok) throw new Error(res.error || 'Insufficient balance');
      const tx: Transaction = {
        id: generateSafeId('tx'),
        ownerId: authUser?.uid ?? '',
        type: isWire ? 'wire_out' : 'withdrawal',
        status: 'pending',
        amountUsd: res.amountUsd,
        btcAmount: 0,
        btcPriceUsd: 1,
        feeUsd: res.feeUsd,
        displayCurrency,
        displayAmount,
        method,
        destinationLabel,
        note,
        asset: 'USD',
        accountRail: method,
        targetAccount: sourceAccount,
        referenceCode: generateReferenceCode(isWire ? 'WIRE' : 'TEFX'),
        wOtpVerified,
        createdAtMs: Date.now(),
      };
      await submitPendingTx(tx);
      notify(
        isWire
          ? `${method} request submitted — awaiting verification approval.`
          : 'Withdrawal request submitted — awaiting verification approval.'
      );
    };

    requestDebitWithOptionalOtp(
      `${method} to ${destinationLabel}`,
      formatFiat(amountUsd, workspace.profile.currency),
      getAccountLabel(sourceAccount),
      execute
    );
  };

  const handleRequestAssetDebit = (
    asset: VaultAsset,
    units: number,
    destinationLabel: string,
    note: string
  ) => {
    const unitPrice = quotes[asset].priceUsd;
    const execute = async (wOtpVerified: boolean) => {
      const res = applyAssetWithdrawal(workspace.portfolio, asset, units, unitPrice);
      if (!res.ok) throw new Error(res.error || 'Invalid withdrawal');
      const type: TxType =
        asset === 'BTC' ? 'btc_withdrawal' : asset === 'ETH' ? 'eth_withdrawal' : 'pyusd_withdrawal';
      const tx: Transaction = {
        id: generateSafeId('tx'),
        ownerId: authUser?.uid ?? '',
        type,
        status: 'pending',
        amountUsd: res.amountUsd,
        btcAmount: res.btcAmount,
        btcPriceUsd: unitPrice,
        feeUsd: res.feeUsd,
        displayCurrency: workspace.profile.currency,
        displayAmount: fromUsd(res.amountUsd, workspace.profile.currency),
        method: `${asset} Network Transfer`,
        destinationLabel,
        note,
        asset,
        accountRail: `${asset} Vault`,
        referenceCode: generateReferenceCode(asset),
        wOtpVerified,
        createdAtMs: Date.now(),
      };
      await submitPendingTx(tx);
      notify(`${asset} withdrawal request submitted — awaiting verification approval.`);
    };

    requestDebitWithOptionalOtp(
      `Withdraw ${formatAssetUnits(units, asset)} to ${destinationLabel}`,
      formatFiat(units * unitPrice, workspace.profile.currency),
      `${asset} Vault`,
      execute
    );
  };

  const handleConfirmPendingDebit = async () => {
    if (!pendingDebit) return;
    setOtpBusy(true);
    try {
      await pendingDebit.execute(true);
      setPendingDebit(null);
    } catch {
      notify('Debit could not be authorized. Check your balance and try again.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleToggleWOtp = async (enabled: boolean) => {
    if (authUser) {
      await cloudUpdateWOtpSetting(authUser.uid, enabled);
    }
    commitWorkspace((prev) => ({
      ...prev,
      portfolio: { ...prev.portfolio, wOtpEnabled: enabled },
    }));
    notify(enabled ? 'W-OTP debit protection enabled.' : 'W-OTP debit protection disabled.');
  };

  const handleSaveDestination = async (draft: {
    label: string;
    kind: DestinationKind;
    maskedRef: string;
  }) => {
    const dest = {
      id: generateSafeId('dst'),
      ownerId: authUser?.uid ?? 'local-preview',
      ...draft,
    };
    if (authUser) await cloudSaveDestination(authUser.uid, dest, true);
    commitWorkspace((prev) => ({
      ...prev,
      savedDestinations: [dest, ...prev.savedDestinations],
    }));
    notify('Beneficiary nickname saved.');
  };

  const handleDeleteDestination = async (destId: string) => {
    if (authUser) await cloudDeleteDestination(authUser.uid, destId);
    commitWorkspace((prev) => ({
      ...prev,
      savedDestinations: prev.savedDestinations.filter((d) => d.id !== destId),
    }));
    notify('Beneficiary removed.');
  };

  const handleUpdateProfile = async (
    patch: Partial<
      Pick<
        UserProfile,
        | 'displayName'
        | 'firstName'
        | 'surname'
        | 'username'
        | 'dateOfBirth'
        | 'currency'
        | 'phone'
        | 'country'
        | 'city'
        | 'postalCode'
        | 'address'
        | 'occupation'
        | 'twoFactorEnabled'
        | 'notifyEmails'
        | 'notifyAlerts'
      >
    >
  ) => {
    if (authUser) await cloudUpdateProfile(authUser.uid, patch);
    commitWorkspace((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
    notify('Settings saved.');
  };

  const handleSubmitVerification = async (payload: {
    idDocType: IdDocType;
    idDocNumber: string;
    idFileName?: string;
    idFileSizeBytes?: number;
    idFileMimeType?: IdFileMimeType;
    idFileUploadedAtMs?: number;
    proofOfAddressFileName?: string;
    country: string;
    city?: string;
    postalCode?: string;
    address: string;
    phone: string;
    occupation: string;
    dateOfBirth?: string;
  }) => {
    if (authUser) {
      await cloudSubmitVerification(authUser.uid, payload);
    }
    commitWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...payload,
        idSubmittedAtMs: Date.now(),
        verificationStatus: 'pending',
      },
    }));
    notify('Verification submitted for review.');
  };

  const handleSendEmailVerification = async () => {
    if (!authUser) return;
    try {
      await sendVerificationEmail(authUser);
      setVerifyMsg('A new verification link has been sent to your email.');
      setVerifyErr(null);
      notify('Verification link sent to your email.');
    } catch {
      setVerifyErr('Could not send verification email right now. Please wait a moment and retry.');
      notify('Could not send verification email right now.');
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!authUser) return;
    setVerifyBusy(true);
    setVerifyErr(null);
    setVerifyMsg(null);
    try {
      const verified = await reloadCurrentAuthUser(authUser);
      setEmailVerifiedTick((t) => t + 1);
      if (verified) {
        notify('Email verified! Welcome to TrustedEfx Option.');
      } else {
        setVerifyErr('Your email is not verified yet. Open the link in your inbox, then click Continue again.');
      }
    } catch (err) {
      setVerifyErr(formatAuthError(err));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSendPasswordResetFromSettings = async () => {
    if (!authUser?.email) return;
    try {
      await sendResetPassword(authUser.email);
      notify('Password reset email sent.');
    } catch (err) {
      notify(formatAuthError(err));
    }
  };

  const handleChangeOwnPassword = async (currentPassword: string, newPassword: string) => {
    await changeCurrentUserPassword(currentPassword, newPassword);
    notify('Your password has been updated.');
  };

  // --- Auth Handlers ---
  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setLoginError(null);
    setLoginInfo(null);
    try {
      await signInWithGoogle();
      setAccountOpen(false);
    } catch (err) {
      const msg = formatAuthError(err);
      setLoginError(msg);
      notify(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthBusy(true);
    setLoginError(null);
    setLoginInfo(null);
    try {
      await signInWithEmail(email, password);
      setAccountOpen(false);
    } catch (err) {
      setLoginError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignUp = async (payload: SignUpPayload) => {
    setAuthBusy(true);
    setLoginError(null);
    setLoginInfo(null);
    pendingSignupMetaRef.current = {
      displayName: payload.fullName,
      firstName: payload.firstName,
      surname: payload.surname,
      username: payload.username,
      country: payload.country,
      currency: payload.currency,
    };
    try {
      await signUpWithEmail(payload.email, payload.password, payload.fullName);
      setVerifyMsg('Account created! Please verify your email address before entering your dashboard.');
      setVerifyErr(null);
      setAccountOpen(false);
    } catch (err) {
      pendingSignupMetaRef.current = null;
      setLoginError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (email: string) => {
    setAuthBusy(true);
    setLoginError(null);
    setLoginInfo(null);
    try {
      await sendResetPassword(email);
      setLoginInfo('Password reset email sent. Check your inbox and spam folder.');
    } catch (err) {
      setLoginError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutAccount();
      setAccountOpen(false);
      setActiveView('overview');
      transitionWithLoader('landing', 'Signing out', 'Returning to TrustedEfx Option home');
      notify('Signed out.');
    } finally {
      setAuthBusy(false);
    }
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = async () => {
    try {
      const full = authUser
        ? await fetchBrokerCloudExport(authUser.uid, workspace.profile, workspace.portfolio)
        : workspace;
      const dayKey = new Date().toISOString().slice(0, 10);
      downloadFile(JSON.stringify(full, null, 2), `trustedefx-ledger-${dayKey}.json`, 'application/json');
      notify('JSON backup downloaded.');
    } catch {
      notify('Could not export backup right now.');
    }
  };

  const handleExportCsv = async () => {
    try {
      const full = authUser
        ? await fetchBrokerCloudExport(authUser.uid, workspace.profile, workspace.portfolio)
        : workspace;
      const dayKey = new Date().toISOString().slice(0, 10);
      downloadFile(buildTransactionsCsv(full.transactions), `trustedefx-history-${dayKey}.csv`, 'text/csv;charset=utf-8');
      notify('Transaction CSV downloaded.');
    } catch {
      notify('Could not export CSV right now.');
    }
  };

  if (booting) {
    return <AppLoadingScreen title={bootMessage.title} subtitle={bootMessage.subtitle} />;
  }

  if (returningLoader) {
    return <AppLoadingScreen title={returningLoader.title} subtitle={returningLoader.subtitle} />;
  }

  if (screen === 'landing') {
    return (
      <LandingPage
        quotes={quotes}
        currency={workspace.profile.currency}
        isSignedIn={Boolean(authUser)}
        onOpenLogin={() => {
          setAuthInitialMode('login');
          setLoginError(null);
          setLoginInfo(null);
          transitionWithLoader('login', 'Opening sign in', 'Preparing secure authentication');
        }}
        onOpenSignup={() => {
          setAuthInitialMode('signup');
          setLoginError(null);
          setLoginInfo(null);
          transitionWithLoader('login', 'Create account', 'Setting up your TrustedEfx Option registration');
        }}
        onEnterDashboard={() =>
          transitionWithLoader('app', 'Welcome back', 'Opening your TrustedEfx Option dashboard', 'overview')
        }
      />
    );
  }

  if (screen === 'login' || !authUser) {
    return (
      <LoginView
        key={authInitialMode}
        initialMode={authInitialMode}
        authBusy={authBusy}
        errorMessage={loginError}
        infoMessage={loginInfo}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onPasswordReset={handlePasswordReset}
        onClearMessages={() => {
          setLoginError(null);
          setLoginInfo(null);
        }}
        onBackHome={() =>
          transitionWithLoader('landing', 'Returning home', 'Opening TrustedEfx Option overview')
        }
      />
    );
  }

  if (needsEmailVerification) {
    return (
      <VerifyEmailView
        email={authUser.email || workspace.profile.email}
        busy={verifyBusy}
        message={verifyMsg}
        error={verifyErr}
        onRefreshStatus={handleCheckEmailVerified}
        onResendEmail={handleSendEmailVerification}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!isAdmin && (workspace.profile.accountStatus === 'closed' || workspace.profile.accountStatus === 'suspended')) {
    return (
      <AccountClosedView
        status={workspace.profile.accountStatus}
        email={authUser.email || workspace.profile.email}
        accountCode={workspace.profile.accountCode}
        note={workspace.profile.verificationNote}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A192F] flex flex-col">
      <BrokerTopNav
        activeView={activeView}
        onSelectView={navigateView}
        onOpenAccount={() => setAccountOpen(true)}
        isSignedIn={Boolean(authUser)}
        isAdmin={isAdmin}
        displayName={workspace.profile.displayName}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:py-10">
        {cloudLoading || sectionLoading ? (
          <SectionLoader view={activeView} />
        ) : (
          <div key={activeView} className="animate-section-fade">
            {activeView === 'overview' && (
              <BrokerOverviewView
                profile={workspace.profile}
                portfolio={workspace.portfolio}
                currency={workspace.profile.currency}
                quotes={quotes}
                transactions={workspace.transactions}
                onNavigate={navigateView}
                onOpenBankingTab={(tab) => {
                  setBankingInitialTab(tab);
                  navigateView('banking');
                }}
                onOpenTrade={(asset, side) => {
                  setTradeInitialAsset(asset);
                  setTradeInitialSide(side);
                  navigateView('trade');
                }}
              />
            )}

            {activeView === 'banking' && (
              <WalletView
                key={bankingInitialTab}
                initialTab={bankingInitialTab}
                portfolio={workspace.portfolio}
                currency={workspace.profile.currency}
                quotes={quotes}
                savedDestinations={workspace.savedDestinations}
                loadingDestinations={loadingDestinations}
                onCashDeposit={handleCashDeposit}
                onRequestCashDebit={handleRequestCashDebit}
                onInternalTransfer={handleInternalTransfer}
                onAssetDeposit={handleAssetDeposit}
                onRequestAssetDebit={handleRequestAssetDebit}
                onSaveDestination={handleSaveDestination}
                onDeleteDestination={handleDeleteDestination}
              />
            )}

            {activeView === 'trade' && (
              <TradeView
                key={`${tradeInitialAsset}-${tradeInitialSide}`}
                initialAsset={tradeInitialAsset}
                initialSide={tradeInitialSide}
                portfolio={workspace.portfolio}
                currency={workspace.profile.currency}
                quotes={quotes}
                transactions={workspace.transactions}
                onExecuteBuy={handleExecuteBuy}
                onExecuteSell={handleExecuteSell}
              />
            )}

            {activeView === 'profit' && (
              <ProfitView
                profile={workspace.profile}
                portfolio={workspace.portfolio}
                currency={workspace.profile.currency}
                transactions={workspace.transactions}
                onClaimProfit={handleClaimProfit}
                onUpdateProfitPreferences={handleUpdateProfitPreferences}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                portfolio={workspace.portfolio}
                currency={workspace.profile.currency}
                transactions={workspace.transactions}
                typeFilter={txTypeFilter}
                onChangeTypeFilter={setTxTypeFilter}
                hasMore={Boolean(authUser && txHasMore)}
                loadingMore={loadingMoreTx}
                onLoadMore={handleLoadMoreTransactions}
                onExportCsv={handleExportCsv}
                onExportJson={handleExportJson}
              />
            )}

            {activeView === 'settings' && (
              <SettingsView
                profile={workspace.profile}
                portfolio={workspace.portfolio}
                emailVerified={Boolean(authUser.emailVerified)}
                canChangePassword={isEmailPasswordUser(authUser)}
                isAdmin={isAdmin}
                onUpdateProfile={handleUpdateProfile}
                onSubmitVerification={handleSubmitVerification}
                onToggleWOtp={handleToggleWOtp}
                onSendVerificationEmail={handleSendEmailVerification}
                onSendPasswordReset={handleSendPasswordResetFromSettings}
                onChangePassword={handleChangeOwnPassword}
                onExportCsv={handleExportCsv}
                onExportJson={handleExportJson}
                onSignOut={handleSignOut}
                onOpenAdmin={isAdmin ? () => navigateView('admin') : undefined}
              />
            )}

            {activeView === 'admin' && isAdmin && (
              <AdminView
                adminUid={authUser.uid}
                adminEmail={authUser.email || ''}
                canChangeOwnPassword={isEmailPasswordUser(authUser)}
                currency={workspace.profile.currency}
                onNotify={notify}
                onChangeOwnPassword={handleChangeOwnPassword}
                onSendOwnPasswordReset={handleSendPasswordResetFromSettings}
                onOwnAccountUpdated={() => refreshCloudWorkspace(authUser)}
              />
            )}
          </div>
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200/70 bg-white">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 py-5 flex items-center justify-between text-xs text-slate-500">
          <span>
            TrustedEfx Option · Private banking &amp; multi-asset ledger
          </span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => transitionWithLoader('landing', 'Returning home', 'Opening TrustedEfx Option overview')}
              className="hover:text-[#0A192F] transition-colors"
            >
              Landing page
            </button>
            <button
              type="button"
              onClick={() => navigateView('settings')}
              className="hover:text-[#0A192F] transition-colors"
            >
              Verification &amp; settings
            </button>
          </div>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#0A192F] text-white text-sm font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      <BrokerAccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        isSignedIn={Boolean(authUser)}
        authBusy={authBusy}
        profile={workspace.profile}
        wOtpEnabled={workspace.portfolio.wOtpEnabled}
        onToggleWOtp={handleToggleWOtp}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onUpdateProfile={handleUpdateProfile}
        onExportJson={handleExportJson}
        onExportCsv={handleExportCsv}
        onGoLanding={() => transitionWithLoader('landing', 'Returning home', 'Opening TrustedEfx Option overview')}
        onGoLogin={() => {
          setAuthInitialMode('login');
          setLoginError(null);
          setLoginInfo(null);
          transitionWithLoader('login', 'Opening sign in', 'Preparing secure authentication');
        }}
      />

      <WOtpModal
        challenge={pendingDebit?.challenge ?? null}
        busy={otpBusy}
        onRegenerate={() => {
          if (!pendingDebit) return;
          setPendingDebit({
            ...pendingDebit,
            challenge: createWOtpChallenge(
              pendingDebit.challenge.actionSummary,
              pendingDebit.challenge.amountLabel,
              pendingDebit.challenge.railLabel
            ),
          });
        }}
        onCancel={() => setPendingDebit(null)}
        onConfirm={handleConfirmPendingDebit}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <UnifiedTrustedEfxApp />
    </ErrorBoundary>
  );
}
