export type AppView = 'overview' | 'banking' | 'trade' | 'profit' | 'history' | 'settings' | 'admin';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'ZAR' | 'NGN' | 'CAD' | 'AUD';

export type VaultAsset = 'BTC' | 'ETH' | 'PYUSD';

export type LedgerAsset = 'USD' | VaultAsset;

export type FiatAccount = 'checking' | 'savings' | 'brokerage';

export type WireRail = 'Capitec Instant EFT' | 'SWIFT International Wire' | 'Bank Transfer' | 'Debit Card';

export type UserRole = 'client' | 'admin';
export type AccountStatus = 'active' | 'pending_review' | 'restricted' | 'suspended' | 'closed';
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';
export type VerificationTier = 'tier_1' | 'tier_2' | 'tier_3';
export type IdDocType = '' | 'passport' | 'national_id' | 'drivers_license';
export type IdFileMimeType = '' | 'image/png' | 'image/jpeg' | 'image/webp' | 'application/pdf';
export const ALLOWED_ID_MIME_TYPES: IdFileMimeType[] = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
export const MAX_ID_FILE_BYTES = 5 * 1024 * 1024; // 5 MB client-side validation limit
export type ProfitOption = 'none' | 'steady' | 'growth' | 'institutional';
export type AccountTier = 'standard' | 'private' | 'institutional';

export type TxType =
  | 'deposit'
  | 'withdrawal'
  | 'buy'
  | 'sell'
  | 'btc_deposit'
  | 'btc_withdrawal'
  | 'wire_out'
  | 'internal_transfer'
  | 'eth_buy'
  | 'eth_sell'
  | 'eth_deposit'
  | 'eth_withdrawal'
  | 'pyusd_buy'
  | 'pyusd_sell'
  | 'pyusd_deposit'
  | 'pyusd_withdrawal'
  | 'profit_credit'
  | 'profit_claim'
  | 'admin_adjustment';

export type TxStatus = 'completed' | 'pending' | 'declined';

export type DestinationKind =
  | 'bank_demo'
  | 'card_demo'
  | 'btc_demo'
  | 'capitec'
  | 'swift'
  | 'eth_wallet'
  | 'pyusd_wallet';

export type TimeframeKey = '1D' | '1W' | '1M' | '3M' | '1Y' | 'ALL';

export const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'ZAR', 'NGN', 'CAD', 'AUD'];
export const VAULT_ASSETS: VaultAsset[] = ['BTC', 'ETH', 'PYUSD'];

export const TRADING_FEE_RATE = 0.0025; // 0.25% BTC/ETH brokerage fee
export const PYUSD_FEE_RATE = 0; // 0% 1:1 USD <-> PYUSD conversion fee
export const BTC_NETWORK_FEE_BTC = 0.0001;
export const ETH_NETWORK_FEE_ETH = 0.0015;
export const PYUSD_NETWORK_FEE_PYUSD = 1;
export const CAPITEC_WIRE_FEE_USD = 2.5;
export const SWIFT_WIRE_FEE_USD = 25;

export const DEFAULT_REFERENCE_BTC_PRICE_USD = 45000;
export const DEFAULT_REFERENCE_ETH_PRICE_USD = 2650;
export const DEFAULT_REFERENCE_PYUSD_PRICE_USD = 1;

// Flagship pre-provisioned ledger figures requested by the account owner
export const PREPROVISIONED_PRIMARY_BALANCE_USD = 8_026_000; // $8.026M
export const PREPROVISIONED_PROFIT_BALANCE_USD = 404_000; // $404K
export const PREPROVISIONED_ACCOUNT_CODE = 'TEFX-8026-404K';
export const DEFAULT_COUNTDOWN_DURATION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
export const DEFAULT_COUNTDOWN_LABEL = 'Profit Cycle & Settlement Countdown';

export const WOTP_TTL_MS = 120_000; // 2 minutes local session verification window

export const PROFIT_PLANS: Record<
  Exclude<ProfitOption, 'none'>,
  { label: string; ratePct: number; cycleDays: number; description: string }
> = {
  steady: {
    label: 'Steady Yield',
    ratePct: 3.5,
    cycleDays: 30,
    description: 'Conservative monthly allocation across liquid cash reserves and PYUSD.',
  },
  growth: {
    label: 'Balanced Growth',
    ratePct: 5.8,
    cycleDays: 21,
    description: 'Blended banking reserve and multi-asset vault exposure.',
  },
  institutional: {
    label: 'Institutional Tier',
    ratePct: 8.5,
    cycleDays: 14,
    description: 'Priority private wealth cycle engineered for high-balance accounts.',
  },
};

export const LIMITS = {
  displayName: 80,
  firstName: 60,
  surname: 60,
  username: 40,
  dateOfBirth: 20,
  email: 200,
  phone: 40,
  country: 80,
  city: 80,
  postalCode: 24,
  address: 160,
  occupation: 80,
  idDocNumber: 40,
  idFileName: 120,
  idFileSizeBytes: 10_000_000,
  proofOfAddressFileName: 120,
  verificationNote: 240,
  adminPrivateNote: 500,
  countdownLabel: 80,
  accountCode: 32,
  profitCycleLabel: 60,
  method: 60,
  destinationLabel: 100,
  note: 240,
  destLabel: 60,
  maskedRef: 60,
  accountRail: 40,
  referenceCode: 40,
  maxCashUsd: 1_000_000_000,
  maxBtc: 21_000_000,
  maxAsset: 1_000_000_000,
  maxSingleTxUsd: 100_000_000,
  maxFeeUsd: 1_000_000,
} as const;

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  activeTrackerId: string;
  role: UserRole;
  accountStatus: AccountStatus;
  verificationStatus: VerificationStatus;
  verificationTier: VerificationTier;
  verificationNote: string;
  firstName: string;
  surname: string;
  username: string;
  dateOfBirth: string;
  phone: string;
  country: string;
  city: string;
  postalCode: string;
  address: string;
  occupation: string;
  idDocType: IdDocType;
  idDocNumber: string;
  idFileName: string;
  idFileSizeBytes: number;
  idFileMimeType: IdFileMimeType;
  idFileUploadedAtMs?: number;
  proofOfAddressFileName: string;
  idSubmittedAtMs?: number;
  twoFactorEnabled: boolean;
  notifyEmails: boolean;
  notifyAlerts: boolean;
  countdownLabel: string;
  countdownTargetMs: number;
  countdownActive: boolean;
  accountCode: string;
}

export interface Portfolio {
  ownerId: string;
  cashBalanceUsd: number; // Brokerage cash
  checkingBalanceUsd: number; // Private Checking
  savingsBalanceUsd: number; // Reserve Savings
  profitBalanceUsd: number; // Accrued / Allocated Profit
  profitRatePct: number;
  profitOption: ProfitOption;
  profitAutoCompound: boolean;
  profitCycleLabel: string;
  totalProfitClaimedUsd: number;
  btcBalance: number;
  costBasisUsd: number; // BTC cost basis
  ethBalance: number;
  ethCostBasisUsd: number;
  pyusdBalance: number; // 1:1 USD stablecoin vault
  totalDepositedUsd: number;
  totalWithdrawnUsd: number;
  wOtpEnabled: boolean;
  withdrawalLocked: boolean;
  accountTier: AccountTier;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TxType;
  status: TxStatus;
  amountUsd: number;
  btcAmount: number; // Stores asset units moved (BTC, ETH, or PYUSD)
  btcPriceUsd: number; // Stores reference unit price in USD when recorded
  feeUsd: number;
  displayCurrency: CurrencyCode;
  displayAmount: number;
  method: string;
  destinationLabel: string;
  note: string;
  asset?: LedgerAsset;
  accountRail?: string;
  targetAccount?: FiatAccount;
  referenceCode?: string;
  wOtpVerified?: boolean;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAtMs?: number;
  createdAtMs: number;
}

export interface SavedDestination {
  id: string;
  ownerId: string;
  label: string;
  kind: DestinationKind;
  maskedRef: string;
}

export interface BrokerWorkspace {
  profile: UserProfile;
  portfolio: Portfolio;
  transactions: Transaction[];
  savedDestinations: SavedDestination[];
}

export interface ManagedAccount {
  id: string;
  source: 'managed';
  accountCode: string;
  displayName: string;
  firstName: string;
  surname: string;
  username: string;
  dateOfBirth: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  postalCode: string;
  address: string;
  occupation: string;
  idDocType: IdDocType;
  idDocNumber: string;
  idFileName: string;
  idFileSizeBytes: number;
  idFileMimeType: IdFileMimeType;
  idFileUploadedAtMs?: number;
  proofOfAddressFileName: string;
  idSubmittedAtMs?: number;
  currency: CurrencyCode;
  accountStatus: AccountStatus;
  accountTier: AccountTier;
  verificationStatus: VerificationStatus;
  verificationTier: VerificationTier;
  verificationNote: string;
  checkingBalanceUsd: number;
  savingsBalanceUsd: number;
  cashBalanceUsd: number;
  profitBalanceUsd: number;
  btcBalance: number;
  ethBalance: number;
  pyusdBalance: number;
  profitRatePct: number;
  profitOption: ProfitOption;
  profitCycleLabel: string;
  wOtpEnabled: boolean;
  withdrawalLocked: boolean;
  countdownLabel: string;
  countdownTargetMs: number;
  countdownActive: boolean;
  notes: string;
  updatedAtMs: number;
}

export interface RegisteredClientSummary {
  id: string;
  source: 'registered';
  profile: UserProfile;
  portfolio: Portfolio;
  updatedAtMs: number;
}

export interface SpotPriceState {
  priceUsd: number;
  change24hPct: number;
  source: 'live' | 'reference';
  updatedAtMs: number;
}

export interface MarketQuotes {
  BTC: SpotPriceState;
  ETH: SpotPriceState;
  PYUSD: SpotPriceState;
}

export interface WOtpChallenge {
  code: string;
  actionSummary: string;
  amountLabel: string;
  railLabel: string;
  expiresAtMs: number;
}
