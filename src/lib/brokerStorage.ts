import {
  DocumentData,
  DocumentSnapshot,
  QueryConstraint,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CurrencyCode,
  DEFAULT_COUNTDOWN_DURATION_MS,
  DEFAULT_COUNTDOWN_LABEL,
  DEFAULT_REFERENCE_BTC_PRICE_USD,
  DEFAULT_REFERENCE_ETH_PRICE_USD,
  DEFAULT_REFERENCE_PYUSD_PRICE_USD,
  ALLOWED_ID_MIME_TYPES,
  FiatAccount,
  IdDocType,
  IdFileMimeType,
  LIMITS,
  LedgerAsset,
  ManagedAccount,
  MarketQuotes,
  Portfolio,
  ProfitOption,
  RegisteredClientSummary,
  SavedDestination,
  SpotPriceState,
  Transaction,
  TxStatus,
  TxType,
  UserProfile,
  UserRole,
  VerificationStatus,
  VerificationTier,
  AccountStatus,
  AccountTier,
  BrokerWorkspace,
} from '../types/broker';
import {
  createPreprovisionedManagedAccount,
  createSeedBrokerWorkspace,
} from '../utils/brokerSeed';
import {
  applyPendingTxToPortfolio,
  generateReferenceCode,
  generateSafeId,
} from '../utils/brokerMath';
import { OperationType, db, handleFirestoreError } from './firebase';

const LOCAL_STORAGE_KEY = 'trustedefx_option_ledger_v1';

export const TX_PAGE_SIZE = 20;
export const DESTINATIONS_LIMIT = 25;
export const ADMIN_CLIENTS_LIMIT = 50;

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: DocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface BrokerBootstrapResult {
  profile: UserProfile;
  portfolio: Portfolio;
  transactionsPage: PaginatedResult<Transaction>;
}

function clamp(str: string, max: number): string {
  return str.slice(0, max);
}

function sanitizeUsername(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, LIMITS.username);
}

function sanitizeIdMimeType(raw: unknown): IdFileMimeType {
  return typeof raw === 'string' && ALLOWED_ID_MIME_TYPES.includes(raw as IdFileMimeType)
    ? (raw as IdFileMimeType)
    : '';
}

export function loadLocalBrokerWorkspace(): BrokerWorkspace {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedBrokerWorkspace();
      saveLocalBrokerWorkspace(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<BrokerWorkspace>;
    const fallback = createSeedBrokerWorkspace();
    if (!parsed || !parsed.portfolio || !parsed.profile || !Array.isArray(parsed.transactions)) {
      return fallback;
    }
    return {
      profile: { ...fallback.profile, ...parsed.profile },
      portfolio: { ...fallback.portfolio, ...parsed.portfolio },
      transactions: parsed.transactions,
      savedDestinations: Array.isArray(parsed.savedDestinations) ? parsed.savedDestinations : [],
    };
  } catch {
    return createSeedBrokerWorkspace();
  }
}

export function saveLocalBrokerWorkspace(workspace: BrokerWorkspace): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore storage quota errors in restricted preview frames
  }
}

async function fetchCoinbaseSpot(pair: string, fallbackPrice: number, fallbackChange: number): Promise<SpotPriceState> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${pair}/spot`, {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('Quote unavailable');
    const json = (await res.json()) as { data?: { amount?: string } };
    const parsed = Number(json?.data?.amount);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10_000_000) {
      throw new Error('Invalid price');
    }
    return {
      priceUsd: parsed,
      change24hPct: fallbackChange,
      source: 'live',
      updatedAtMs: Date.now(),
    };
  } catch {
    return {
      priceUsd: fallbackPrice,
      change24hPct: fallbackChange,
      source: 'reference',
      updatedAtMs: Date.now(),
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function fetchMarketQuotes(): Promise<MarketQuotes> {
  const [btc, eth, pyusd] = await Promise.all([
    fetchCoinbaseSpot('BTC-USD', DEFAULT_REFERENCE_BTC_PRICE_USD, 1.84),
    fetchCoinbaseSpot('ETH-USD', DEFAULT_REFERENCE_ETH_PRICE_USD, 2.32),
    fetchCoinbaseSpot('PYUSD-USD', DEFAULT_REFERENCE_PYUSD_PRICE_USD, 0.0),
  ]);
  return { BTC: btc, ETH: eth, PYUSD: pyusd };
}

export async function fetchBtcSpotPrice(): Promise<SpotPriceState> {
  return fetchCoinbaseSpot('BTC-USD', DEFAULT_REFERENCE_BTC_PRICE_USD, 1.84);
}

function mapUserProfileDoc(
  uid: string,
  data: DocumentData,
  fallbackDisplayName: string = 'Account Holder',
  fallbackEmail: string = ''
): UserProfile {
  return {
    ownerId: uid,
    displayName: String(data.displayName || fallbackDisplayName || 'Account Holder'),
    email: String(data.email || fallbackEmail || ''),
    currency: (data.currency ?? 'USD') as CurrencyCode,
    activeTrackerId: String(data.activeTrackerId ?? ''),
    role: (data.role === 'admin' ? 'admin' : 'client') as UserRole,
    accountStatus: (['active', 'pending_review', 'restricted', 'suspended', 'closed'].includes(data.accountStatus)
      ? data.accountStatus
      : 'active') as AccountStatus,
    verificationStatus: (['unverified', 'pending', 'verified', 'rejected'].includes(data.verificationStatus)
      ? data.verificationStatus
      : 'unverified') as VerificationStatus,
    verificationTier: (['tier_1', 'tier_2', 'tier_3'].includes(data.verificationTier)
      ? data.verificationTier
      : 'tier_1') as VerificationTier,
    verificationNote: String(data.verificationNote ?? ''),
    firstName: String(data.firstName ?? ''),
    surname: String(data.surname ?? ''),
    username: String(data.username ?? ''),
    dateOfBirth: String(data.dateOfBirth ?? ''),
    phone: String(data.phone ?? ''),
    country: String(data.country ?? ''),
    city: String(data.city ?? ''),
    postalCode: String(data.postalCode ?? ''),
    address: String(data.address ?? ''),
    occupation: String(data.occupation ?? ''),
    idDocType: (['passport', 'national_id', 'drivers_license'].includes(data.idDocType)
      ? data.idDocType
      : '') as IdDocType,
    idDocNumber: String(data.idDocNumber ?? ''),
    idFileName: String(data.idFileName ?? ''),
    idFileSizeBytes: Math.max(0, Number(data.idFileSizeBytes ?? 0)),
    idFileMimeType: sanitizeIdMimeType(data.idFileMimeType),
    idFileUploadedAtMs: typeof data.idFileUploadedAtMs === 'number' ? data.idFileUploadedAtMs : undefined,
    proofOfAddressFileName: String(data.proofOfAddressFileName ?? ''),
    idSubmittedAtMs: typeof data.idSubmittedAtMs === 'number' ? data.idSubmittedAtMs : undefined,
    twoFactorEnabled: typeof data.twoFactorEnabled === 'boolean' ? data.twoFactorEnabled : false,
    notifyEmails: typeof data.notifyEmails === 'boolean' ? data.notifyEmails : true,
    notifyAlerts: typeof data.notifyAlerts === 'boolean' ? data.notifyAlerts : true,
    countdownLabel: String(data.countdownLabel || DEFAULT_COUNTDOWN_LABEL),
    countdownTargetMs:
      typeof data.countdownTargetMs === 'number' && data.countdownTargetMs > 0
        ? data.countdownTargetMs
        : Date.now() + DEFAULT_COUNTDOWN_DURATION_MS,
    countdownActive: typeof data.countdownActive === 'boolean' ? data.countdownActive : true,
    accountCode: String(data.accountCode || `TEFX-${uid.slice(0, 6).toUpperCase()}`),
  };
}

function mapPortfolioDoc(uid: string, data: DocumentData): Portfolio {
  return {
    ownerId: uid,
    cashBalanceUsd: Math.max(0, Number(data.cashBalanceUsd ?? 0)),
    checkingBalanceUsd: Math.max(0, Number(data.checkingBalanceUsd ?? 0)),
    savingsBalanceUsd: Math.max(0, Number(data.savingsBalanceUsd ?? 0)),
    profitBalanceUsd: Math.max(0, Number(data.profitBalanceUsd ?? 0)),
    profitRatePct: Math.max(0, Math.min(100, Number(data.profitRatePct ?? 0))),
    profitOption: (['none', 'steady', 'growth', 'institutional'].includes(data.profitOption)
      ? data.profitOption
      : 'none') as ProfitOption,
    profitAutoCompound: typeof data.profitAutoCompound === 'boolean' ? data.profitAutoCompound : false,
    profitCycleLabel: String(data.profitCycleLabel || 'Standard Ledger'),
    totalProfitClaimedUsd: Math.max(0, Number(data.totalProfitClaimedUsd ?? 0)),
    btcBalance: Math.max(0, Number(data.btcBalance ?? 0)),
    costBasisUsd: Math.max(0, Number(data.costBasisUsd ?? 0)),
    ethBalance: Math.max(0, Number(data.ethBalance ?? 0)),
    ethCostBasisUsd: Math.max(0, Number(data.ethCostBasisUsd ?? 0)),
    pyusdBalance: Math.max(0, Number(data.pyusdBalance ?? 0)),
    totalDepositedUsd: Math.max(0, Number(data.totalDepositedUsd ?? 0)),
    totalWithdrawnUsd: Math.max(0, Number(data.totalWithdrawnUsd ?? 0)),
    wOtpEnabled: typeof data.wOtpEnabled === 'boolean' ? data.wOtpEnabled : true,
    withdrawalLocked: typeof data.withdrawalLocked === 'boolean' ? data.withdrawalLocked : false,
    accountTier: (['standard', 'private', 'institutional'].includes(data.accountTier)
      ? data.accountTier
      : 'standard') as AccountTier,
  };
}

function mapTransactionDoc(id: string, uid: string, data: DocumentData): Transaction {
  const status: TxStatus =
    data.status === 'pending' ? 'pending' : data.status === 'declined' ? 'declined' : 'completed';
  const targetAccount: FiatAccount | undefined =
    data.targetAccount === 'checking' || data.targetAccount === 'savings' || data.targetAccount === 'brokerage'
      ? data.targetAccount
      : undefined;
  return {
    id,
    ownerId: uid,
    type: data.type as TxType,
    status,
    amountUsd: Math.max(0, Number(data.amountUsd ?? 0)),
    btcAmount: Math.max(0, Number(data.btcAmount ?? 0)),
    btcPriceUsd: Math.max(0, Number(data.btcPriceUsd ?? 0)),
    feeUsd: Math.max(0, Number(data.feeUsd ?? 0)),
    displayCurrency: (data.displayCurrency ?? 'USD') as CurrencyCode,
    displayAmount: Math.max(0, Number(data.displayAmount ?? 0)),
    method: String(data.method ?? ''),
    destinationLabel: String(data.destinationLabel ?? ''),
    note: String(data.note ?? ''),
    asset: data.asset ? (String(data.asset) as LedgerAsset) : undefined,
    accountRail: data.accountRail ? String(data.accountRail) : undefined,
    targetAccount,
    referenceCode: data.referenceCode ? String(data.referenceCode) : undefined,
    wOtpVerified: typeof data.wOtpVerified === 'boolean' ? data.wOtpVerified : undefined,
    adminNote: data.adminNote ? String(data.adminNote) : undefined,
    reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
    reviewedAtMs: typeof data.reviewedAtMs === 'number' ? data.reviewedAtMs : undefined,
    createdAtMs: Number(data.createdAtMs ?? Date.now()),
  };
}

function mapDestinationDoc(id: string, uid: string, data: DocumentData): SavedDestination {
  return {
    id,
    ownerId: uid,
    label: String(data.label ?? ''),
    kind: data.kind,
    maskedRef: String(data.maskedRef ?? ''),
  };
}

function mapManagedAccountDoc(id: string, data: DocumentData): ManagedAccount {
  const updatedTs = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now();
  return {
    id,
    source: 'managed',
    accountCode: String(data.accountCode || id),
    displayName: String(data.displayName || 'Managed Client'),
    firstName: String(data.firstName || ''),
    surname: String(data.surname || ''),
    username: String(data.username || ''),
    dateOfBirth: String(data.dateOfBirth || ''),
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    country: String(data.country || ''),
    city: String(data.city || ''),
    postalCode: String(data.postalCode || ''),
    address: String(data.address || ''),
    occupation: String(data.occupation || ''),
    idDocType: (['passport', 'national_id', 'drivers_license'].includes(data.idDocType)
      ? data.idDocType
      : '') as IdDocType,
    idDocNumber: String(data.idDocNumber || ''),
    idFileName: String(data.idFileName || ''),
    idFileSizeBytes: Math.max(0, Number(data.idFileSizeBytes ?? 0)),
    idFileMimeType: sanitizeIdMimeType(data.idFileMimeType),
    idFileUploadedAtMs: typeof data.idFileUploadedAtMs === 'number' ? data.idFileUploadedAtMs : undefined,
    proofOfAddressFileName: String(data.proofOfAddressFileName || ''),
    idSubmittedAtMs: typeof data.idSubmittedAtMs === 'number' ? data.idSubmittedAtMs : undefined,
    currency: (data.currency ?? 'USD') as CurrencyCode,
    accountStatus: (['active', 'pending_review', 'restricted', 'suspended', 'closed'].includes(data.accountStatus)
      ? data.accountStatus
      : 'active') as AccountStatus,
    accountTier: (['standard', 'private', 'institutional'].includes(data.accountTier)
      ? data.accountTier
      : 'private') as AccountTier,
    verificationStatus: (['unverified', 'pending', 'verified', 'rejected'].includes(data.verificationStatus)
      ? data.verificationStatus
      : 'pending') as VerificationStatus,
    verificationTier: (['tier_1', 'tier_2', 'tier_3'].includes(data.verificationTier)
      ? data.verificationTier
      : 'tier_1') as VerificationTier,
    verificationNote: String(data.verificationNote || ''),
    checkingBalanceUsd: Math.max(0, Number(data.checkingBalanceUsd ?? 0)),
    savingsBalanceUsd: Math.max(0, Number(data.savingsBalanceUsd ?? 0)),
    cashBalanceUsd: Math.max(0, Number(data.cashBalanceUsd ?? 0)),
    profitBalanceUsd: Math.max(0, Number(data.profitBalanceUsd ?? 0)),
    btcBalance: Math.max(0, Number(data.btcBalance ?? 0)),
    ethBalance: Math.max(0, Number(data.ethBalance ?? 0)),
    pyusdBalance: Math.max(0, Number(data.pyusdBalance ?? 0)),
    profitRatePct: Math.max(0, Math.min(100, Number(data.profitRatePct ?? 0))),
    profitOption: (['none', 'steady', 'growth', 'institutional'].includes(data.profitOption)
      ? data.profitOption
      : 'none') as ProfitOption,
    profitCycleLabel: String(data.profitCycleLabel || 'Standard Cycle'),
    wOtpEnabled: typeof data.wOtpEnabled === 'boolean' ? data.wOtpEnabled : true,
    withdrawalLocked: typeof data.withdrawalLocked === 'boolean' ? data.withdrawalLocked : false,
    countdownLabel: String(data.countdownLabel || DEFAULT_COUNTDOWN_LABEL),
    countdownTargetMs:
      typeof data.countdownTargetMs === 'number' && data.countdownTargetMs > 0
        ? data.countdownTargetMs
        : Date.now() + DEFAULT_COUNTDOWN_DURATION_MS,
    countdownActive: typeof data.countdownActive === 'boolean' ? data.countdownActive : true,
    notes: String(data.notes || ''),
    updatedAtMs: updatedTs,
  };
}

export async function fetchTransactionsPage(
  uid: string,
  typeFilter: TxType | 'all' = 'all',
  cursor?: DocumentSnapshot<DocumentData> | null,
  pageSize: number = TX_PAGE_SIZE
): Promise<PaginatedResult<Transaction>> {
  const path = `users/${uid}/transactions`;
  try {
    const constraints: QueryConstraint[] = [where('ownerId', '==', uid)];
    if (typeFilter !== 'all') {
      constraints.push(where('type', '==', typeFilter));
    }
    constraints.push(orderBy('createdAtMs', 'desc'), orderBy(documentId(), 'desc'));
    if (cursor) {
      constraints.push(startAfter(cursor));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    return {
      items: pageDocs.map((d) => mapTransactionDoc(d.id, uid, d.data())),
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSavedDestinations(uid: string): Promise<SavedDestination[]> {
  const path = `users/${uid}/savedDestinations`;
  try {
    const snap = await getDocs(
      query(collection(db, path), where('ownerId', '==', uid), limit(DESTINATIONS_LIMIT))
    );
    return snap.docs.map((d) => mapDestinationDoc(d.id, uid, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBrokerCloudBootstrap(
  uid: string,
  authDisplayName: string,
  authEmail: string
): Promise<BrokerBootstrapResult | null> {
  const path = `users/${uid}`;
  try {
    const [userSnap, portfolioSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, `users/${uid}/portfolios`, 'main')),
    ]);

    if (!userSnap.exists() || !portfolioSnap.exists()) {
      return null;
    }

    const transactionsPage = await fetchTransactionsPage(uid, 'all', null, TX_PAGE_SIZE);

    return {
      profile: mapUserProfileDoc(uid, userSnap.data(), authDisplayName, authEmail),
      portfolio: mapPortfolioDoc(uid, portfolioSnap.data()),
      transactionsPage,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchBrokerCloudExport(
  uid: string,
  profile: UserProfile,
  portfolio: Portfolio
): Promise<BrokerWorkspace> {
  const path = `users/${uid}`;
  try {
    const [txSnap, destSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, `users/${uid}/transactions`),
          where('ownerId', '==', uid),
          orderBy('createdAtMs', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(db, `users/${uid}/savedDestinations`),
          where('ownerId', '==', uid),
          limit(50)
        )
      ),
    ]);
    return {
      profile,
      portfolio,
      transactions: txSnap.docs.map((d) => mapTransactionDoc(d.id, uid, d.data())),
      savedDestinations: destSnap.docs.map((d) => mapDestinationDoc(d.id, uid, d.data())),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function buildPortfolioPayload(uid: string, p: Portfolio) {
  return {
    ownerId: uid,
    cashBalanceUsd: p.cashBalanceUsd,
    checkingBalanceUsd: p.checkingBalanceUsd,
    savingsBalanceUsd: p.savingsBalanceUsd,
    profitBalanceUsd: p.profitBalanceUsd,
    profitRatePct: p.profitRatePct,
    profitOption: p.profitOption,
    profitAutoCompound: p.profitAutoCompound,
    profitCycleLabel: clamp(p.profitCycleLabel || 'Standard Ledger', LIMITS.profitCycleLabel),
    totalProfitClaimedUsd: p.totalProfitClaimedUsd,
    btcBalance: p.btcBalance,
    costBasisUsd: p.costBasisUsd,
    ethBalance: p.ethBalance,
    ethCostBasisUsd: p.ethCostBasisUsd,
    pyusdBalance: p.pyusdBalance,
    totalDepositedUsd: p.totalDepositedUsd,
    totalWithdrawnUsd: p.totalWithdrawnUsd,
    wOtpEnabled: p.wOtpEnabled,
    withdrawalLocked: p.withdrawalLocked,
    accountTier: p.accountTier,
  };
}

function buildTxPayload(uid: string, tx: Transaction) {
  const base: Record<string, unknown> = {
    ownerId: uid,
    type: tx.type,
    status: tx.status,
    amountUsd: tx.amountUsd,
    btcAmount: tx.btcAmount,
    btcPriceUsd: tx.btcPriceUsd,
    feeUsd: tx.feeUsd,
    displayCurrency: tx.displayCurrency,
    displayAmount: tx.displayAmount,
    method: clamp(tx.method || 'Ledger Transfer', LIMITS.method),
    destinationLabel: clamp(tx.destinationLabel, LIMITS.destinationLabel),
    note: clamp(tx.note, LIMITS.note),
    createdAtMs: tx.createdAtMs,
    createdAt: serverTimestamp(),
  };
  if (tx.asset) base.asset = tx.asset;
  if (tx.accountRail) base.accountRail = clamp(tx.accountRail, LIMITS.accountRail);
  if (tx.targetAccount) base.targetAccount = tx.targetAccount;
  if (tx.referenceCode) base.referenceCode = clamp(tx.referenceCode, LIMITS.referenceCode);
  if (typeof tx.wOtpVerified === 'boolean') base.wOtpVerified = tx.wOtpVerified;
  if (tx.adminNote) base.adminNote = clamp(tx.adminNote, LIMITS.note);
  if (tx.reviewedBy) base.reviewedBy = clamp(tx.reviewedBy, 128);
  if (typeof tx.reviewedAtMs === 'number') base.reviewedAtMs = tx.reviewedAtMs;
  return base;
}

export async function cloudSubmitPendingTransaction(uid: string, tx: Transaction): Promise<void> {
  const path = `users/${uid}/transactions/${tx.id}`;
  try {
    await setDoc(doc(db, path), buildTxPayload(uid, { ...tx, ownerId: uid, status: 'pending' }));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function provisionBrokerCloudUser(
  uid: string,
  displayName: string,
  email: string,
  seedWorkspace?: BrokerWorkspace,
  isAdminProvision: boolean = false
): Promise<BrokerWorkspace> {
  const path = `users/${uid}`;
  try {
    const existingUserSnap = await getDoc(doc(db, 'users', uid));
    const source = seedWorkspace ?? createSeedBrokerWorkspace(uid);
    const safeName = clamp((displayName || source.profile.displayName || 'Account Holder').trim(), LIMITS.displayName);
    const safeEmail = clamp(email || source.profile.email || 'member@example.com', LIMITS.email);

    const profile: UserProfile = existingUserSnap.exists()
      ? mapUserProfileDoc(uid, existingUserSnap.data(), safeName, safeEmail)
      : {
          ...source.profile,
          ownerId: uid,
          displayName: safeName,
          email: safeEmail,
          role: isAdminProvision ? 'admin' : 'client',
          accountStatus: 'active',
          verificationStatus: 'unverified',
          verificationTier: isAdminProvision ? source.profile.verificationTier : 'tier_1',
        };

    const portfolio: Portfolio = { ...source.portfolio, ownerId: uid };
    const batch = writeBatch(db);
    if (!existingUserSnap.exists()) {
      batch.set(doc(db, 'users', uid), {
        ownerId: uid,
        displayName: profile.displayName,
        email: profile.email,
        currency: profile.currency,
        activeTrackerId: '',
        role: profile.role,
        accountStatus: profile.accountStatus,
        verificationStatus: profile.verificationStatus,
        verificationTier: profile.verificationTier,
        verificationNote: clamp(profile.verificationNote, LIMITS.verificationNote),
        firstName: clamp(profile.firstName, LIMITS.firstName),
        surname: clamp(profile.surname, LIMITS.surname),
        username: sanitizeUsername(profile.username),
        dateOfBirth: clamp(profile.dateOfBirth, LIMITS.dateOfBirth),
        phone: clamp(profile.phone, LIMITS.phone),
        country: clamp(profile.country, LIMITS.country),
        city: clamp(profile.city, LIMITS.city),
        postalCode: clamp(profile.postalCode, LIMITS.postalCode),
        address: clamp(profile.address, LIMITS.address),
        occupation: clamp(profile.occupation, LIMITS.occupation),
        idDocType: profile.idDocType,
        idDocNumber: clamp(profile.idDocNumber, LIMITS.idDocNumber),
        idFileName: clamp(profile.idFileName, LIMITS.idFileName),
        idFileSizeBytes: Math.max(0, Math.min(LIMITS.idFileSizeBytes, profile.idFileSizeBytes || 0)),
        idFileMimeType: sanitizeIdMimeType(profile.idFileMimeType),
        proofOfAddressFileName: clamp(profile.proofOfAddressFileName, LIMITS.proofOfAddressFileName),
        twoFactorEnabled: profile.twoFactorEnabled,
        notifyEmails: profile.notifyEmails,
        notifyAlerts: profile.notifyAlerts,
        countdownLabel: clamp(profile.countdownLabel, LIMITS.countdownLabel),
        countdownTargetMs: profile.countdownTargetMs,
        countdownActive: profile.countdownActive,
        accountCode: clamp(profile.accountCode, LIMITS.accountCode),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, `users/${uid}/portfolios`, 'main'), {
      ...buildPortfolioPayload(uid, portfolio),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { profile, portfolio, transactions: [], savedDestinations: [] };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudUpdateProfile(
  uid: string,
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
) {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) {
      clean.displayName = clamp(patch.displayName.trim() || 'Account Holder', LIMITS.displayName);
    }
    if (patch.firstName !== undefined) clean.firstName = clamp(patch.firstName.trim(), LIMITS.firstName);
    if (patch.surname !== undefined) clean.surname = clamp(patch.surname.trim(), LIMITS.surname);
    if (patch.username !== undefined) clean.username = sanitizeUsername(patch.username);
    if (patch.dateOfBirth !== undefined) clean.dateOfBirth = clamp(patch.dateOfBirth.trim(), LIMITS.dateOfBirth);
    if (patch.currency !== undefined) clean.currency = patch.currency;
    if (patch.phone !== undefined) clean.phone = clamp(patch.phone.trim(), LIMITS.phone);
    if (patch.country !== undefined) clean.country = clamp(patch.country.trim(), LIMITS.country);
    if (patch.city !== undefined) clean.city = clamp(patch.city.trim(), LIMITS.city);
    if (patch.postalCode !== undefined) clean.postalCode = clamp(patch.postalCode.trim(), LIMITS.postalCode);
    if (patch.address !== undefined) clean.address = clamp(patch.address.trim(), LIMITS.address);
    if (patch.occupation !== undefined) clean.occupation = clamp(patch.occupation.trim(), LIMITS.occupation);
    if (patch.twoFactorEnabled !== undefined) clean.twoFactorEnabled = patch.twoFactorEnabled;
    if (patch.notifyEmails !== undefined) clean.notifyEmails = patch.notifyEmails;
    if (patch.notifyAlerts !== undefined) clean.notifyAlerts = patch.notifyAlerts;
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudSubmitVerification(
  uid: string,
  payload: {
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
  }
) {
  const path = `users/${uid}`;
  try {
    const updatePayload: Record<string, unknown> = {
      idDocType: payload.idDocType,
      idDocNumber: clamp(payload.idDocNumber.trim(), LIMITS.idDocNumber),
      country: clamp(payload.country.trim(), LIMITS.country),
      address: clamp(payload.address.trim(), LIMITS.address),
      phone: clamp(payload.phone.trim(), LIMITS.phone),
      occupation: clamp(payload.occupation.trim(), LIMITS.occupation),
      idSubmittedAtMs: Date.now(),
      verificationStatus: 'pending',
      updatedAt: serverTimestamp(),
    };
    if (payload.city !== undefined) updatePayload.city = clamp(payload.city.trim(), LIMITS.city);
    if (payload.postalCode !== undefined) updatePayload.postalCode = clamp(payload.postalCode.trim(), LIMITS.postalCode);
    if (payload.dateOfBirth !== undefined) updatePayload.dateOfBirth = clamp(payload.dateOfBirth.trim(), LIMITS.dateOfBirth);
    if (payload.idFileName !== undefined) updatePayload.idFileName = clamp(payload.idFileName.trim(), LIMITS.idFileName);
    if (payload.idFileSizeBytes !== undefined) {
      updatePayload.idFileSizeBytes = Math.max(0, Math.min(LIMITS.idFileSizeBytes, payload.idFileSizeBytes));
    }
    if (payload.idFileMimeType !== undefined) {
      updatePayload.idFileMimeType = sanitizeIdMimeType(payload.idFileMimeType);
    }
    if (payload.idFileUploadedAtMs !== undefined) {
      updatePayload.idFileUploadedAtMs = Math.max(0, payload.idFileUploadedAtMs);
    }
    if (payload.proofOfAddressFileName !== undefined) {
      updatePayload.proofOfAddressFileName = clamp(payload.proofOfAddressFileName.trim(), LIMITS.proofOfAddressFileName);
    }
    await updateDoc(doc(db, 'users', uid), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateWOtpSetting(uid: string, wOtpEnabled: boolean) {
  const path = `users/${uid}/portfolios/main`;
  try {
    await updateDoc(doc(db, `users/${uid}/portfolios`, 'main'), {
      wOtpEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateProfitPreferences(
  uid: string,
  patch: Pick<Portfolio, 'profitOption' | 'profitAutoCompound'>
) {
  const path = `users/${uid}/portfolios/main`;
  try {
    await updateDoc(doc(db, `users/${uid}/portfolios`, 'main'), {
      profitOption: patch.profitOption,
      profitAutoCompound: patch.profitAutoCompound,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCommitTransactionAndPortfolio(
  uid: string,
  nextPortfolio: Portfolio,
  tx: Transaction
) {
  const path = `users/${uid}/transactions/${tx.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, `users/${uid}/portfolios`, 'main'), {
      cashBalanceUsd: nextPortfolio.cashBalanceUsd,
      checkingBalanceUsd: nextPortfolio.checkingBalanceUsd,
      savingsBalanceUsd: nextPortfolio.savingsBalanceUsd,
      profitBalanceUsd: nextPortfolio.profitBalanceUsd,
      profitOption: nextPortfolio.profitOption,
      profitAutoCompound: nextPortfolio.profitAutoCompound,
      totalProfitClaimedUsd: nextPortfolio.totalProfitClaimedUsd,
      btcBalance: nextPortfolio.btcBalance,
      costBasisUsd: nextPortfolio.costBasisUsd,
      ethBalance: nextPortfolio.ethBalance,
      ethCostBasisUsd: nextPortfolio.ethCostBasisUsd,
      pyusdBalance: nextPortfolio.pyusdBalance,
      totalDepositedUsd: nextPortfolio.totalDepositedUsd,
      totalWithdrawnUsd: nextPortfolio.totalWithdrawnUsd,
      wOtpEnabled: nextPortfolio.wOtpEnabled,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `users/${uid}/transactions`, tx.id), buildTxPayload(uid, tx));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudSaveDestination(
  uid: string,
  dest: SavedDestination,
  isNew: boolean
) {
  const path = `users/${uid}/savedDestinations/${dest.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, path), {
        ownerId: uid,
        label: clamp(dest.label.trim(), LIMITS.destLabel),
        kind: dest.kind,
        maskedRef: clamp(dest.maskedRef.trim(), LIMITS.maskedRef),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        label: clamp(dest.label.trim(), LIMITS.destLabel),
        kind: dest.kind,
        maskedRef: clamp(dest.maskedRef.trim(), LIMITS.maskedRef),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudDeleteDestination(uid: string, destId: string) {
  const path = `users/${uid}/savedDestinations/${destId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudResetDemoAccount(uid: string): Promise<BrokerWorkspace> {
  const path = `users/${uid}/portfolios/main`;
  try {
    const seed = createSeedBrokerWorkspace(uid);
    const oldTxSnap = await getDocs(
      query(collection(db, `users/${uid}/transactions`), where('ownerId', '==', uid), limit(100))
    );
    const batch = writeBatch(db);
    for (const d of oldTxSnap.docs) {
      batch.delete(d.ref);
    }
    batch.update(doc(db, `users/${uid}/portfolios`, 'main'), {
      cashBalanceUsd: 0,
      checkingBalanceUsd: 0,
      savingsBalanceUsd: 0,
      profitBalanceUsd: 0,
      totalProfitClaimedUsd: 0,
      btcBalance: 0,
      costBasisUsd: 0,
      ethBalance: 0,
      ethCostBasisUsd: 0,
      pyusdBalance: 0,
      totalDepositedUsd: 0,
      totalWithdrawnUsd: 0,
      wOtpEnabled: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return seed;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================
// Admin-Only Control Center Operations (enforced by isAdmin())
// ============================================================

export async function fetchAdminRegisteredClients(): Promise<RegisteredClientSummary[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(ADMIN_CLIENTS_LIMIT)));
    const results = await Promise.all(
      snap.docs.map(async (userDoc) => {
        const uid = userDoc.id;
        const data = userDoc.data();
        const portfolioSnap = await getDoc(doc(db, `users/${uid}/portfolios`, 'main'));
        const fallbackPortfolio = createSeedBrokerWorkspace(uid).portfolio;
        const updatedMs = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now();
        return {
          id: uid,
          source: 'registered' as const,
          profile: mapUserProfileDoc(uid, data),
          portfolio: portfolioSnap.exists()
            ? mapPortfolioDoc(uid, portfolioSnap.data())
            : fallbackPortfolio,
          updatedAtMs: updatedMs,
        };
      })
    );
    return results.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminManagedAccounts(
  adminEmail: string
): Promise<ManagedAccount[]> {
  const path = 'managedAccounts';
  try {
    const snap = await getDocs(
      query(collection(db, 'managedAccounts'), limit(ADMIN_CLIENTS_LIMIT))
    );
    if (snap.empty) {
      const flagship = createPreprovisionedManagedAccount('flagship-8026-404k', adminEmail);
      await adminSaveManagedAccount(flagship, true);
      return [flagship];
    }
    return snap.docs
      .map((d) => mapManagedAccountDoc(d.id, d.data()))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSaveManagedAccount(
  account: ManagedAccount,
  isNew: boolean = false
): Promise<void> {
  const path = `managedAccounts/${account.id}`;
  try {
    const payload: Record<string, unknown> = {
      accountCode: clamp(account.accountCode.trim(), LIMITS.accountCode),
      displayName: clamp(account.displayName.trim(), LIMITS.displayName),
      firstName: clamp(account.firstName.trim(), LIMITS.firstName),
      surname: clamp(account.surname.trim(), LIMITS.surname),
      username: sanitizeUsername(account.username),
      dateOfBirth: clamp(account.dateOfBirth.trim(), LIMITS.dateOfBirth),
      email: clamp(account.email.trim(), LIMITS.email),
      phone: clamp(account.phone.trim(), LIMITS.phone),
      country: clamp(account.country.trim(), LIMITS.country),
      city: clamp(account.city.trim(), LIMITS.city),
      postalCode: clamp(account.postalCode.trim(), LIMITS.postalCode),
      address: clamp(account.address.trim(), LIMITS.address),
      occupation: clamp(account.occupation.trim(), LIMITS.occupation),
      idDocType: account.idDocType,
      idDocNumber: clamp(account.idDocNumber.trim(), LIMITS.idDocNumber),
      idFileName: clamp(account.idFileName.trim(), LIMITS.idFileName),
      idFileSizeBytes: Math.max(0, Math.min(LIMITS.idFileSizeBytes, account.idFileSizeBytes || 0)),
      idFileMimeType: sanitizeIdMimeType(account.idFileMimeType),
      proofOfAddressFileName: clamp(account.proofOfAddressFileName.trim(), LIMITS.proofOfAddressFileName),
      currency: account.currency,
      accountStatus: account.accountStatus,
      accountTier: account.accountTier,
      verificationStatus: account.verificationStatus,
      verificationTier: account.verificationTier,
      verificationNote: clamp(account.verificationNote.trim(), LIMITS.verificationNote),
      checkingBalanceUsd: Math.max(0, Math.min(LIMITS.maxCashUsd, account.checkingBalanceUsd)),
      savingsBalanceUsd: Math.max(0, Math.min(LIMITS.maxCashUsd, account.savingsBalanceUsd)),
      cashBalanceUsd: Math.max(0, Math.min(LIMITS.maxCashUsd, account.cashBalanceUsd)),
      profitBalanceUsd: Math.max(0, Math.min(LIMITS.maxCashUsd, account.profitBalanceUsd)),
      btcBalance: Math.max(0, Math.min(LIMITS.maxBtc, account.btcBalance)),
      ethBalance: Math.max(0, Math.min(LIMITS.maxAsset, account.ethBalance)),
      pyusdBalance: Math.max(0, Math.min(LIMITS.maxAsset, account.pyusdBalance)),
      profitRatePct: Math.max(0, Math.min(100, account.profitRatePct)),
      profitOption: account.profitOption,
      profitCycleLabel: clamp(account.profitCycleLabel.trim(), LIMITS.profitCycleLabel),
      wOtpEnabled: account.wOtpEnabled,
      withdrawalLocked: account.withdrawalLocked,
      countdownLabel: clamp(account.countdownLabel.trim(), LIMITS.countdownLabel),
      countdownTargetMs: Math.max(0, account.countdownTargetMs),
      countdownActive: account.countdownActive,
      notes: clamp(account.notes.trim(), LIMITS.note),
      updatedAt: serverTimestamp(),
    };
    if (typeof account.idFileUploadedAtMs === 'number' && account.idFileUploadedAtMs >= 0) {
      payload.idFileUploadedAtMs = account.idFileUploadedAtMs;
    }
    if (typeof account.idSubmittedAtMs === 'number' && account.idSubmittedAtMs >= 0) {
      payload.idSubmittedAtMs = account.idSubmittedAtMs;
    }
    if (isNew) {
      await setDoc(doc(db, path), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, path), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteManagedAccount(id: string): Promise<void> {
  const path = `managedAccounts/${id}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateRegisteredClient(
  clientId: string,
  profilePatch: Partial<UserProfile>,
  portfolioPatch: Partial<Portfolio>,
  audit?: {
    type: 'profit_credit' | 'admin_adjustment';
    amountUsd: number;
    note: string;
    currency: CurrencyCode;
  }
): Promise<void> {
  const path = `users/${clientId}`;
  try {
    const batch = writeBatch(db);
    const cleanProfile: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (profilePatch.displayName !== undefined) {
      cleanProfile.displayName = clamp(profilePatch.displayName.trim(), LIMITS.displayName);
    }
    if (profilePatch.firstName !== undefined) {
      cleanProfile.firstName = clamp(profilePatch.firstName.trim(), LIMITS.firstName);
    }
    if (profilePatch.surname !== undefined) {
      cleanProfile.surname = clamp(profilePatch.surname.trim(), LIMITS.surname);
    }
    if (profilePatch.username !== undefined) {
      cleanProfile.username = sanitizeUsername(profilePatch.username);
    }
    if (profilePatch.dateOfBirth !== undefined) {
      cleanProfile.dateOfBirth = clamp(profilePatch.dateOfBirth.trim(), LIMITS.dateOfBirth);
    }
    if (profilePatch.phone !== undefined) {
      cleanProfile.phone = clamp(profilePatch.phone.trim(), LIMITS.phone);
    }
    if (profilePatch.country !== undefined) {
      cleanProfile.country = clamp(profilePatch.country.trim(), LIMITS.country);
    }
    if (profilePatch.city !== undefined) {
      cleanProfile.city = clamp(profilePatch.city.trim(), LIMITS.city);
    }
    if (profilePatch.postalCode !== undefined) {
      cleanProfile.postalCode = clamp(profilePatch.postalCode.trim(), LIMITS.postalCode);
    }
    if (profilePatch.address !== undefined) {
      cleanProfile.address = clamp(profilePatch.address.trim(), LIMITS.address);
    }
    if (profilePatch.occupation !== undefined) {
      cleanProfile.occupation = clamp(profilePatch.occupation.trim(), LIMITS.occupation);
    }
    if (profilePatch.idDocType !== undefined) {
      cleanProfile.idDocType = profilePatch.idDocType;
    }
    if (profilePatch.idDocNumber !== undefined) {
      cleanProfile.idDocNumber = clamp(profilePatch.idDocNumber.trim(), LIMITS.idDocNumber);
    }
    if (profilePatch.idFileName !== undefined) {
      cleanProfile.idFileName = clamp(profilePatch.idFileName.trim(), LIMITS.idFileName);
    }
    if (profilePatch.idFileSizeBytes !== undefined) {
      cleanProfile.idFileSizeBytes = Math.max(0, Math.min(LIMITS.idFileSizeBytes, profilePatch.idFileSizeBytes));
    }
    if (profilePatch.idFileMimeType !== undefined) {
      cleanProfile.idFileMimeType = sanitizeIdMimeType(profilePatch.idFileMimeType);
    }
    if (typeof profilePatch.idFileUploadedAtMs === 'number' && profilePatch.idFileUploadedAtMs >= 0) {
      cleanProfile.idFileUploadedAtMs = profilePatch.idFileUploadedAtMs;
    }
    if (profilePatch.proofOfAddressFileName !== undefined) {
      cleanProfile.proofOfAddressFileName = clamp(profilePatch.proofOfAddressFileName.trim(), LIMITS.proofOfAddressFileName);
    }
    if (typeof profilePatch.idSubmittedAtMs === 'number' && profilePatch.idSubmittedAtMs >= 0) {
      cleanProfile.idSubmittedAtMs = profilePatch.idSubmittedAtMs;
    }
    if (profilePatch.currency !== undefined) cleanProfile.currency = profilePatch.currency;
    if (profilePatch.accountStatus !== undefined) cleanProfile.accountStatus = profilePatch.accountStatus;
    if (profilePatch.verificationStatus !== undefined) {
      cleanProfile.verificationStatus = profilePatch.verificationStatus;
    }
    if (profilePatch.verificationTier !== undefined) cleanProfile.verificationTier = profilePatch.verificationTier;
    if (profilePatch.verificationNote !== undefined) {
      cleanProfile.verificationNote = clamp(profilePatch.verificationNote.trim(), LIMITS.verificationNote);
    }
    if (profilePatch.countdownLabel !== undefined) {
      cleanProfile.countdownLabel = clamp(profilePatch.countdownLabel.trim(), LIMITS.countdownLabel);
    }
    if (profilePatch.countdownTargetMs !== undefined) {
      cleanProfile.countdownTargetMs = Math.max(0, profilePatch.countdownTargetMs);
    }
    if (profilePatch.countdownActive !== undefined) cleanProfile.countdownActive = profilePatch.countdownActive;
    if (profilePatch.accountCode !== undefined) {
      cleanProfile.accountCode = clamp(profilePatch.accountCode.trim(), LIMITS.accountCode);
    }
    batch.update(doc(db, 'users', clientId), cleanProfile);

    const cleanPortfolio: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (portfolioPatch.checkingBalanceUsd !== undefined) cleanPortfolio.checkingBalanceUsd = portfolioPatch.checkingBalanceUsd;
    if (portfolioPatch.savingsBalanceUsd !== undefined) cleanPortfolio.savingsBalanceUsd = portfolioPatch.savingsBalanceUsd;
    if (portfolioPatch.cashBalanceUsd !== undefined) cleanPortfolio.cashBalanceUsd = portfolioPatch.cashBalanceUsd;
    if (portfolioPatch.profitBalanceUsd !== undefined) cleanPortfolio.profitBalanceUsd = portfolioPatch.profitBalanceUsd;
    if (portfolioPatch.profitRatePct !== undefined) cleanPortfolio.profitRatePct = portfolioPatch.profitRatePct;
    if (portfolioPatch.profitOption !== undefined) cleanPortfolio.profitOption = portfolioPatch.profitOption;
    if (portfolioPatch.profitCycleLabel !== undefined) {
      cleanPortfolio.profitCycleLabel = clamp(portfolioPatch.profitCycleLabel.trim(), LIMITS.profitCycleLabel);
    }
    if (portfolioPatch.btcBalance !== undefined) cleanPortfolio.btcBalance = portfolioPatch.btcBalance;
    if (portfolioPatch.ethBalance !== undefined) cleanPortfolio.ethBalance = portfolioPatch.ethBalance;
    if (portfolioPatch.pyusdBalance !== undefined) cleanPortfolio.pyusdBalance = portfolioPatch.pyusdBalance;
    if (portfolioPatch.wOtpEnabled !== undefined) cleanPortfolio.wOtpEnabled = portfolioPatch.wOtpEnabled;
    if (portfolioPatch.withdrawalLocked !== undefined) cleanPortfolio.withdrawalLocked = portfolioPatch.withdrawalLocked;
    if (portfolioPatch.accountTier !== undefined) cleanPortfolio.accountTier = portfolioPatch.accountTier;
    batch.update(doc(db, `users/${clientId}/portfolios`, 'main'), cleanPortfolio);

    if (audit && audit.amountUsd > 0) {
      const txId = generateSafeId('tx');
      const tx: Transaction = {
        id: txId,
        ownerId: clientId,
        type: audit.type,
        status: 'completed',
        amountUsd: Math.min(LIMITS.maxSingleTxUsd, audit.amountUsd),
        btcAmount: 0,
        btcPriceUsd: 1,
        feeUsd: 0,
        displayCurrency: audit.currency,
        displayAmount: Math.min(LIMITS.maxSingleTxUsd, audit.amountUsd),
        method: audit.type === 'profit_credit' ? 'Profit Credit' : 'Admin Adjustment',
        destinationLabel: audit.type === 'profit_credit' ? 'Profit Balance' : 'Private Ledger',
        note: clamp(audit.note, LIMITS.note),
        asset: 'USD',
        accountRail: 'Admin Control',
        referenceCode: generateReferenceCode(audit.type === 'profit_credit' ? 'PRF' : 'ADM'),
        wOtpVerified: false,
        createdAtMs: Date.now(),
      };
      batch.set(doc(db, `users/${clientId}/transactions`, txId), buildTxPayload(clientId, tx));
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface PendingApprovalItem {
  id: string;
  ownerId: string;
  tx: Transaction;
  clientName: string;
  clientEmail: string;
  accountCode: string;
}

export async function fetchAdminPendingApprovals(
  clients: RegisteredClientSummary[]
): Promise<PendingApprovalItem[]> {
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const enrich = (txId: string, ownerId: string, data: DocumentData): PendingApprovalItem => {
    const client = clientMap.get(ownerId);
    return {
      id: `${ownerId}:${txId}`,
      ownerId,
      tx: mapTransactionDoc(txId, ownerId, data),
      clientName: client?.profile.displayName || 'Client Account',
      clientEmail: client?.profile.email || ownerId,
      accountCode: client?.profile.accountCode || ownerId.slice(0, 8).toUpperCase(),
    };
  };

  try {
    const snap = await getDocs(
      query(
        collectionGroup(db, 'transactions'),
        where('status', '==', 'pending'),
        orderBy('createdAtMs', 'desc'),
        limit(50)
      )
    );
    return snap.docs.map((d) => {
      const ownerId = String(d.data().ownerId || d.ref.parent.parent?.id || '');
      return enrich(d.id, ownerId, d.data());
    });
  } catch {
    // Fallback if COLLECTION_GROUP index is still building: scan registered clients directly.
    const perClient = await Promise.all(
      clients.slice(0, ADMIN_CLIENTS_LIMIT).map(async (c) => {
        try {
          const snap = await getDocs(
            query(
              collection(db, `users/${c.id}/transactions`),
              where('status', '==', 'pending'),
              limit(20)
            )
          );
          return snap.docs.map((d) => enrich(d.id, c.id, d.data()));
        } catch {
          return [] as PendingApprovalItem[];
        }
      })
    );
    return perClient.flat().sort((a, b) => b.tx.createdAtMs - a.tx.createdAtMs);
  }
}

export async function adminReviewTransaction(
  ownerId: string,
  tx: Transaction,
  decision: 'approve' | 'decline',
  adminUid: string,
  adminNote: string = ''
): Promise<{ ok: boolean; error?: string }> {
  const txPath = `users/${ownerId}/transactions/${tx.id}`;
  const cleanNote = clamp(adminNote.trim(), LIMITS.note);
  const reviewedAtMs = Date.now();

  try {
    if (decision === 'decline') {
      await updateDoc(doc(db, txPath), {
        status: 'declined',
        adminNote: cleanNote || 'Request declined after verification review.',
        reviewedBy: adminUid,
        reviewedAtMs,
      });
      return { ok: true };
    }

    const portfolioSnap = await getDoc(doc(db, `users/${ownerId}/portfolios`, 'main'));
    if (!portfolioSnap.exists()) {
      return { ok: false, error: 'Client portfolio document not found.' };
    }
    const currentPortfolio = mapPortfolioDoc(ownerId, portfolioSnap.data());
    const result = applyPendingTxToPortfolio(currentPortfolio, tx);
    if (!result.ok || !result.nextPortfolio) {
      return { ok: false, error: result.error || 'Cannot apply transaction to client balance.' };
    }
    const nextPortfolio = result.nextPortfolio;
    const batch = writeBatch(db);
    batch.update(doc(db, `users/${ownerId}/portfolios`, 'main'), {
      cashBalanceUsd: nextPortfolio.cashBalanceUsd,
      checkingBalanceUsd: nextPortfolio.checkingBalanceUsd,
      savingsBalanceUsd: nextPortfolio.savingsBalanceUsd,
      btcBalance: nextPortfolio.btcBalance,
      costBasisUsd: nextPortfolio.costBasisUsd,
      ethBalance: nextPortfolio.ethBalance,
      ethCostBasisUsd: nextPortfolio.ethCostBasisUsd,
      pyusdBalance: nextPortfolio.pyusdBalance,
      totalDepositedUsd: nextPortfolio.totalDepositedUsd,
      totalWithdrawnUsd: nextPortfolio.totalWithdrawnUsd,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, txPath), {
      status: 'completed',
      adminNote: cleanNote || 'Approved and settled.',
      reviewedBy: adminUid,
      reviewedAtMs,
    });
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, txPath);
  }
}

// ============================================================
// Admin-Only Private Client Notes (/adminNotes/{clientId})
// Strictly unreadable by clients via firestore.rules
// ============================================================

export async function fetchAdminPrivateNote(clientId: string): Promise<string> {
  const path = `adminNotes/${clientId}`;
  try {
    const snap = await getDoc(doc(db, 'adminNotes', clientId));
    if (!snap.exists()) return '';
    return String(snap.data().note ?? '');
  } catch {
    return '';
  }
}

export async function saveAdminPrivateNote(
  clientId: string,
  note: string,
  adminUid: string
): Promise<void> {
  const path = `adminNotes/${clientId}`;
  try {
    await setDoc(doc(db, 'adminNotes', clientId), {
      note: clamp(note.trim(), LIMITS.adminPrivateNote),
      updatedBy: clamp(adminUid, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSetClientAccountStatus(
  clientId: string,
  nextStatus: AccountStatus,
  adminUid: string,
  options?: {
    publicNote?: string;
    privateNote?: string;
    lockWithdrawals?: boolean;
    pauseCountdown?: boolean;
  }
): Promise<void> {
  const path = `users/${clientId}`;
  try {
    const batch = writeBatch(db);
    const profileUpdate: Record<string, unknown> = {
      accountStatus: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (options?.publicNote !== undefined) {
      profileUpdate.verificationNote = clamp(options.publicNote.trim(), LIMITS.verificationNote);
    }
    if (options?.pauseCountdown) {
      profileUpdate.countdownActive = false;
    } else if (nextStatus === 'active' && options?.pauseCountdown === false) {
      profileUpdate.countdownActive = true;
    }
    batch.update(doc(db, 'users', clientId), profileUpdate);

    if (options?.lockWithdrawals !== undefined) {
      batch.update(doc(db, `users/${clientId}/portfolios`, 'main'), {
        withdrawalLocked: options.lockWithdrawals,
        updatedAt: serverTimestamp(),
      });
    }

    if (options?.privateNote !== undefined) {
      batch.set(doc(db, 'adminNotes', clientId), {
        note: clamp(options.privateNote.trim(), LIMITS.adminPrivateNote),
        updatedBy: clamp(adminUid, 128),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface ClientTxSummary {
  count: number;
  oldestMs: number | null;
  newestMs: number | null;
  historicalSeededCount: number;
}

export async function fetchAdminClientTxSummary(clientId: string): Promise<ClientTxSummary> {
  const path = `users/${clientId}/transactions`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    let oldestMs: number | null = null;
    let newestMs: number | null = null;
    let historicalSeededCount = 0;

    for (const d of snap.docs) {
      if (d.id.startsWith('tx_hist_')) historicalSeededCount += 1;
      const ms = Number(d.data().createdAtMs || 0);
      if (Number.isFinite(ms) && ms > 0) {
        if (oldestMs === null || ms < oldestMs) oldestMs = ms;
        if (newestMs === null || ms > newestMs) newestMs = ms;
      }
    }

    return {
      count: snap.size,
      oldestMs,
      newestMs,
      historicalSeededCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSeedClientHistory(
  clientId: string,
  transactions: Transaction[],
  adminUid: string
): Promise<{ added: number; skipped: number }> {
  const path = `users/${clientId}/transactions`;
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(250)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const toInsert = transactions.filter((tx) => !existingIds.has(tx.id));

    if (toInsert.length === 0) {
      return { added: 0, skipped: transactions.length };
    }

    const CHUNK = 100;
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const slice = toInsert.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const tx of slice) {
        const ref = doc(db, path, tx.id);
        batch.set(
          ref,
          buildTxPayload(clientId, {
            ...tx,
            ownerId: clientId,
            reviewedBy: tx.reviewedBy || adminUid,
          })
        );
      }
      await batch.commit();
    }

    return { added: toInsert.length, skipped: transactions.length - toInsert.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminReplaceSeededHistory(
  clientId: string,
  transactions: Transaction[],
  adminUid: string
): Promise<{ added: number; removed: number }> {
  const path = `users/${clientId}/transactions`;
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(250)));
    const targetIds = new Set(transactions.map((tx) => tx.id));
    const toDelete = existingSnap.docs.filter(
      (d) => d.id.startsWith('tx_hist_') && !targetIds.has(d.id)
    );

    const CHUNK = 100;
    for (let i = 0; i < toDelete.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const d of toDelete.slice(i, i + CHUNK)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }

    for (let i = 0; i < transactions.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const tx of transactions.slice(i, i + CHUNK)) {
        batch.set(
          doc(db, path, tx.id),
          buildTxPayload(clientId, {
            ...tx,
            ownerId: clientId,
            reviewedBy: tx.reviewedBy || adminUid,
          })
        );
      }
      await batch.commit();
    }

    return { added: transactions.length, removed: toDelete.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

