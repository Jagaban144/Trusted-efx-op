import {
  BrokerWorkspace,
  CurrencyCode,
  DEFAULT_COUNTDOWN_DURATION_MS,
  DEFAULT_COUNTDOWN_LABEL,
  ManagedAccount,
  PREPROVISIONED_ACCOUNT_CODE,
  PREPROVISIONED_PRIMARY_BALANCE_USD,
  PREPROVISIONED_PROFIT_BALANCE_USD,
} from '../types/broker';
import { generateReferenceCode } from './brokerMath';

export function createSeedBrokerWorkspace(
  ownerId: string = '',
  options?: {
    displayName?: string;
    firstName?: string;
    surname?: string;
    username?: string;
    country?: string;
    email?: string;
    currency?: CurrencyCode;
    role?: 'client' | 'admin';
  }
): BrokerWorkspace {
  const defaultCountdownTargetMs = Date.now() + DEFAULT_COUNTDOWN_DURATION_MS;
  return {
    profile: {
      ownerId,
      displayName: options?.displayName || 'Account Holder',
      firstName: options?.firstName || '',
      surname: options?.surname || '',
      username: options?.username || '',
      dateOfBirth: '',
      email: options?.email || '',
      currency: options?.currency || 'USD',
      activeTrackerId: '',
      role: options?.role || 'client',
      accountStatus: 'active',
      verificationStatus: 'unverified',
      verificationTier: 'tier_1',
      verificationNote: '',
      phone: '',
      country: options?.country || '',
      city: '',
      postalCode: '',
      address: '',
      occupation: '',
      idDocType: '',
      idDocNumber: '',
      idFileName: '',
      idFileSizeBytes: 0,
      idFileMimeType: '',
      proofOfAddressFileName: '',
      twoFactorEnabled: false,
      notifyEmails: true,
      notifyAlerts: true,
      countdownLabel: DEFAULT_COUNTDOWN_LABEL,
      countdownTargetMs: defaultCountdownTargetMs,
      countdownActive: true,
      accountCode: generateReferenceCode('TEFX'),
    },
    portfolio: {
      ownerId,
      cashBalanceUsd: 0,
      checkingBalanceUsd: 0,
      savingsBalanceUsd: 0,
      profitBalanceUsd: 0,
      profitRatePct: 0,
      profitOption: 'none',
      profitAutoCompound: false,
      profitCycleLabel: 'Standard Ledger',
      totalProfitClaimedUsd: 0,
      btcBalance: 0,
      costBasisUsd: 0,
      ethBalance: 0,
      ethCostBasisUsd: 0,
      pyusdBalance: 0,
      totalDepositedUsd: 0,
      totalWithdrawnUsd: 0,
      wOtpEnabled: true,
      withdrawalLocked: false,
      accountTier: 'standard',
    },
    transactions: [],
    savedDestinations: [],
  };
}

/**
 * Builds the pre-provisioned flagship private ledger record with
 * $8,026,000.00 primary balance and $404,000.00 profit balance.
 */
export function createPreprovisionedManagedAccount(
  id: string = 'flagship-8026-404k',
  ownerEmail: string = 'denzy1212@gmail.com'
): ManagedAccount {
  return {
    id,
    source: 'managed',
    accountCode: PREPROVISIONED_ACCOUNT_CODE,
    displayName: 'Flagship Private Account',
    firstName: 'Flagship',
    surname: 'Private',
    username: 'flagship.tefx',
    dateOfBirth: '',
    email: ownerEmail,
    phone: '',
    country: 'Global Private Desk',
    city: '',
    postalCode: '',
    address: '',
    occupation: '',
    idDocType: '',
    idDocNumber: '',
    idFileName: '',
    idFileSizeBytes: 0,
    idFileMimeType: '',
    proofOfAddressFileName: '',
    currency: 'USD',
    accountStatus: 'active',
    accountTier: 'institutional',
    verificationStatus: 'pending',
    verificationTier: 'tier_3',
    verificationNote: 'Pre-provisioned flagship portfolio awaiting verification approval.',
    checkingBalanceUsd: PREPROVISIONED_PRIMARY_BALANCE_USD,
    savingsBalanceUsd: 0,
    cashBalanceUsd: 0,
    profitBalanceUsd: PREPROVISIONED_PROFIT_BALANCE_USD,
    btcBalance: 0,
    ethBalance: 0,
    pyusdBalance: 0,
    profitRatePct: 8.5,
    profitOption: 'institutional',
    profitCycleLabel: 'Institutional Yield Cycle',
    wOtpEnabled: true,
    withdrawalLocked: false,
    countdownLabel: DEFAULT_COUNTDOWN_LABEL,
    countdownTargetMs: Date.now() + DEFAULT_COUNTDOWN_DURATION_MS,
    countdownActive: true,
    notes: 'Pre-created account initialized with $8,026,000.00 primary balance and $404,000.00 profit balance.',
    updatedAtMs: Date.now(),
  };
}

/**
 * Applies the $8.026M primary balance and $404K profit balance to a newly provisioned owner workspace.
 */
export function applyFlagshipPresetToWorkspace(ws: BrokerWorkspace): BrokerWorkspace {
  return {
    ...ws,
    profile: {
      ...ws.profile,
      accountCode: PREPROVISIONED_ACCOUNT_CODE,
      verificationTier: 'tier_3',
      countdownLabel: DEFAULT_COUNTDOWN_LABEL,
      countdownTargetMs: Date.now() + DEFAULT_COUNTDOWN_DURATION_MS,
      countdownActive: true,
    },
    portfolio: {
      ...ws.portfolio,
      checkingBalanceUsd: PREPROVISIONED_PRIMARY_BALANCE_USD,
      savingsBalanceUsd: 0,
      cashBalanceUsd: 0,
      profitBalanceUsd: PREPROVISIONED_PROFIT_BALANCE_USD,
      profitRatePct: 8.5,
      profitOption: 'institutional',
      profitCycleLabel: 'Institutional Yield Cycle',
      totalDepositedUsd: PREPROVISIONED_PRIMARY_BALANCE_USD,
      accountTier: 'institutional',
    },
  };
}
