import { CurrencyCode, LIMITS, LedgerAsset, Transaction, TxType } from '../types/broker';

export const HISTORICAL_SEED_PREFIX = 'tx_hist_';
export const JOHN_PADULA_TWO_TX_COUNT = 2;
export const JOHN_REGULAR_TX_COUNT = 91; // 84 (2020-2025) + 7 (2026 up to ~4 months back)

interface AnnualTemplate {
  month: number; // 1..12
  day: number; // 1..28
  hour: number;
  type: TxType;
  asset: LedgerAsset;
  amountUsd: number;
  feeUsd?: number;
  btcPriceUsd?: number;
  method: string;
  destinationLabel: string;
  accountRail: string;
  targetAccount?: 'checking' | 'savings' | 'brokerage';
  note: string;
}

const BTC_YEARLY_PRICES: Record<number, number[]> = {
  2020: [8720, 9650, 7180, 9150, 11340, 13780, 19120, 27450],
  2021: [32400, 48900, 57600, 35800, 44200, 61300, 54100, 47900],
  2022: [41800, 44100, 31200, 21900, 23400, 19600, 16850, 16520],
  2023: [21300, 24800, 28100, 27600, 29400, 26800, 34900, 42150],
  2024: [42600, 51800, 68400, 63900, 59200, 62800, 79500, 95400],
  2025: [98200, 91400, 86500, 94800, 104200, 109600, 114300, 96800],
};

const ETH_YEARLY_PRICES: Record<number, number[]> = {
  2020: [165, 220, 185, 240, 385, 455, 590, 725],
  2021: [1280, 1820, 2490, 2140, 3180, 4210, 4090, 3760],
  2022: [3120, 2980, 2040, 1480, 1690, 1310, 1220, 1195],
  2023: [1580, 1650, 1890, 1820, 1840, 1630, 1960, 2280],
  2024: [2490, 2950, 3540, 3190, 2760, 2610, 3180, 3490],
  2025: [3380, 2910, 2480, 2760, 3120, 3410, 3890, 3260],
};

const clamp = (value: string, max: number) => value.trim().slice(0, max);

const round2 = (n: number) => Math.round(n * 100) / 100;
const round6 = (n: number) => Math.round(n * 1_000_000) / 1_000_000;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildAnnualEvents(year: number): AnnualTemplate[] {
  const scale = 1 + (year - 2020) * 0.14;
  const btcPrices = BTC_YEARLY_PRICES[year] || BTC_YEARLY_PRICES[2025];
  const ethPrices = ETH_YEARLY_PRICES[year] || ETH_YEARLY_PRICES[2025];

  return [
    {
      month: 1,
      day: 14,
      hour: 10,
      type: 'deposit',
      asset: 'USD',
      amountUsd: round2(18500 * scale),
      method: 'Banking details (SWIFT International Wire)',
      destinationLabel: `Private Checking · Chase Bank ••••4821`,
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      note: `Rail: SWIFT International Wire | Bank: Chase Bank | Holder: John Padula | Acct/Ref: 4821`,
    },
    {
      month: 2,
      day: 6,
      hour: 14,
      type: 'internal_transfer',
      asset: 'USD',
      amountUsd: round2(7500 * scale),
      method: 'Internal Transfer',
      destinationLabel: 'Reserve Savings',
      accountRail: 'Private Checking -> Reserve Savings',
      note: `Q1 capital reserve allocation (${year})`,
    },
    {
      month: 2,
      day: 24,
      hour: 11,
      type: 'buy',
      asset: 'BTC',
      amountUsd: round2(6400 * scale),
      btcPriceUsd: btcPrices[0],
      feeUsd: round2(16 * scale),
      method: 'Brokerage Cash',
      destinationLabel: 'BTC Vault',
      accountRail: 'Spot Desk',
      note: `Executed BTC accumulation order`,
    },
    {
      month: 3,
      day: 19,
      hour: 9,
      type: 'profit_credit',
      asset: 'USD',
      amountUsd: round2(4200 * scale),
      method: 'Profit Credit',
      destinationLabel: 'Profit Balance',
      accountRail: 'Yield Desk',
      note: `Q1 ${year} institutional yield distribution`,
    },
    {
      month: 4,
      day: 11,
      hour: 15,
      type: 'deposit',
      asset: 'USD',
      amountUsd: round2(12400 * scale),
      method: 'PayPal',
      destinationLabel: 'Private Checking · PayPal john.regular@mail.com',
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      note: `PayPal settlement | Ref: PP-${year}0411`,
    },
    {
      month: 5,
      day: 8,
      hour: 13,
      type: 'eth_buy',
      asset: 'ETH',
      amountUsd: round2(4800 * scale),
      btcPriceUsd: ethPrices[2],
      feeUsd: round2(12 * scale),
      method: 'Brokerage Cash',
      destinationLabel: 'ETH Vault',
      accountRail: 'Spot Desk',
      note: `ETH core vault addition (${year})`,
    },
    {
      month: 6,
      day: 21,
      hour: 10,
      type: 'wire_out',
      asset: 'USD',
      amountUsd: round2(5200 * scale),
      feeUsd: 25,
      method: 'SWIFT International Wire',
      destinationLabel: 'External Treasury Label',
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      note: `Mid-year outbound wire settlement (${year})`,
    },
    {
      month: 7,
      day: 15,
      hour: 12,
      type: 'profit_credit',
      asset: 'USD',
      amountUsd: round2(5600 * scale),
      method: 'Profit Credit',
      destinationLabel: 'Profit Balance',
      accountRail: 'Yield Desk',
      note: `Q2 ${year} yield cycle payout`,
    },
    {
      month: 8,
      day: 9,
      hour: 16,
      type: 'deposit',
      asset: 'USD',
      amountUsd: round2(14200 * scale),
      method: 'Banking details (Bank Transfer)',
      destinationLabel: 'Brokerage Cash · Barclays ••••7310',
      accountRail: 'Brokerage Cash',
      targetAccount: 'brokerage',
      note: `Rail: Bank Transfer | Bank: Barclays | Holder: John Padula | Acct/Ref: 7310`,
    },
    {
      month: 9,
      day: 17,
      hour: 11,
      type: 'internal_transfer',
      asset: 'USD',
      amountUsd: round2(6800 * scale),
      method: 'Internal Transfer',
      destinationLabel: 'Brokerage Cash',
      accountRail: 'Reserve Savings -> Brokerage Cash',
      note: `Q3 liquidity rebalance (${year})`,
    },
    {
      month: 10,
      day: 12,
      hour: 14,
      type: 'sell',
      asset: 'BTC',
      amountUsd: round2(5900 * scale),
      btcPriceUsd: btcPrices[5],
      feeUsd: round2(14.75 * scale),
      method: 'Spot Desk',
      destinationLabel: 'Brokerage Cash',
      accountRail: 'BTC Vault',
      note: `Partial BTC profit-taking trade (${year})`,
    },
    {
      month: 11,
      day: 6,
      hour: 10,
      type: 'withdrawal',
      asset: 'USD',
      amountUsd: round2(4100 * scale),
      feeUsd: 0,
      method: 'Capitec Instant EFT',
      destinationLabel: 'Personal Banking Label',
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      note: `Scheduled EFT disbursement (${year})`,
    },
    {
      month: 12,
      day: 10,
      hour: 15,
      type: 'pyusd_buy',
      asset: 'PYUSD',
      amountUsd: round2(4500 * scale),
      btcPriceUsd: 1,
      feeUsd: 0,
      method: 'Brokerage Cash',
      destinationLabel: 'PYUSD Vault',
      accountRail: 'Stablecoin Desk',
      note: `Year-end stablecoin reserve (${year})`,
    },
    {
      month: 12,
      day: 28,
      hour: 16,
      type: 'profit_credit',
      asset: 'USD',
      amountUsd: round2(7450 * scale),
      method: 'Profit Credit',
      destinationLabel: 'Profit Balance',
      accountRail: 'Yield Desk',
      note: `Year-end ${year} verified profit distribution`,
    },
  ];
}

/**
 * Computes the end of the 2026 transfer window: 4 calendar months before `nowMs`,
 * clamped strictly inside calendar year 2026 (Jan 20 .. Dec 28).
 */
export function compute2026CutoffMs(nowMs: number = Date.now()): number {
  const ref = new Date(nowMs);
  const candidate = new Date(
    Date.UTC(
      ref.getUTCFullYear(),
      ref.getUTCMonth() - 4,
      Math.min(ref.getUTCDate(), 28),
      15,
      30,
      0,
      0
    )
  );
  const min2026 = Date.UTC(2026, 0, 20, 12, 0, 0, 0);
  const max2026 = Date.UTC(2026, 11, 28, 18, 0, 0, 0);
  if (candidate.getTime() < min2026) return min2026;
  if (candidate.getTime() > max2026) return max2026;
  return candidate.getTime();
}

export function isJohnPadulaClient(
  displayName?: string,
  username?: string,
  email?: string
): boolean {
  const combined = `${displayName || ''} ${username || ''} ${email || ''}`.toLowerCase();
  return combined.includes('john padula') || combined.includes('john.padula') || combined.includes('johnpadula');
}

/**
 * Generates a 2-transaction history for John Padula:
 * 1) Dec 28, 2025 — closes out the 2020–2025 period
 * 2) ~4 months before `nowMs` (Aug 2026 for Dec 2026) — recent 2026 transfer
 */
export function buildJohnPadulaTwoTxHistory(
  ownerId: string,
  currency: CurrencyCode = 'USD',
  nowMs: number = Date.now()
): Transaction[] {
  const dec2025Ms = Date.UTC(2025, 11, 28, 16, 30, 0, 0);
  const transfer2026Ms = compute2026CutoffMs(nowMs);
  const d26 = new Date(transfer2026Ms);
  const m26 = pad2(d26.getUTCMonth() + 1);
  const day26 = pad2(d26.getUTCDate());

  const items: Transaction[] = [
    {
      id: `${HISTORICAL_SEED_PREFIX}padula_2025_01`,
      ownerId,
      type: 'deposit',
      status: 'completed',
      amountUsd: 185000,
      btcAmount: 0,
      btcPriceUsd: 1,
      feeUsd: 0,
      displayCurrency: currency,
      displayAmount: 185000,
      method: clamp('Banking details (SWIFT International Wire)', LIMITS.method),
      destinationLabel: clamp('Private Checking · Chase Bank ••••4821', LIMITS.destinationLabel),
      note: clamp(
        '2020–2025 consolidated verified settlement | Holder: John Padula | Acct/Ref: 4821',
        LIMITS.note
      ),
      asset: 'USD',
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      referenceCode: 'TEFX-2025-1228-01',
      wOtpVerified: false,
      adminNote: 'Verified historical ledger settlement.',
      reviewedAtMs: dec2025Ms + 3_600_000,
      createdAtMs: dec2025Ms,
    },
    {
      id: `${HISTORICAL_SEED_PREFIX}padula_2026_01`,
      ownerId,
      type: 'internal_transfer',
      status: 'completed',
      amountUsd: 15250,
      btcAmount: 0,
      btcPriceUsd: 1,
      feeUsd: 0,
      displayCurrency: currency,
      displayAmount: 15250,
      method: 'Internal Transfer',
      destinationLabel: 'Reserve Savings',
      accountRail: 'Private Checking -> Reserve Savings',
      note: clamp('2026 reserve transfer | Holder: John Padula', LIMITS.note),
      asset: 'USD',
      referenceCode: `TEFX-2026-${m26}${day26}-01`,
      wOtpVerified: false,
      adminNote: 'Verified historical ledger settlement.',
      reviewedAtMs: transfer2026Ms + 3_600_000,
      createdAtMs: transfer2026Ms,
    },
  ];

  return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/**
 * Generates a deterministic, idempotent, non-sensitive historical ledger for John Padula:
 * - 84 verified entries spanning Jan 2020 – Dec 2025 (ends strictly in Dec 2025)
 * - 7 transfers inside 2026 ending ~4 months before `nowMs` (no entries in the most recent 4 months)
 */
export function buildJohnRegularHistory(
  ownerId: string,
  currency: CurrencyCode = 'USD',
  nowMs: number = Date.now()
): Transaction[] {
  const items: Transaction[] = [];

  // 1) Long history: Jan 2020 through Dec 2025 (14 entries x 6 years = 84)
  for (let year = 2020; year <= 2025; year++) {
    const events = buildAnnualEvents(year);
    events.forEach((ev, idx) => {
      const seq = idx + 1;
      const createdAtMs = Date.UTC(year, ev.month - 1, ev.day, ev.hour, 15 + idx, 0, 0);
      const unitPrice = ev.asset === 'USD' ? 1 : ev.btcPriceUsd || 1;
      const assetUnits = ev.asset === 'USD' ? 0 : round6(ev.amountUsd / unitPrice);

      const tx: Transaction = {
        id: `${HISTORICAL_SEED_PREFIX}${year}_${pad2(seq)}`,
        ownerId,
        type: ev.type,
        status: 'completed',
        amountUsd: ev.amountUsd,
        btcAmount: assetUnits,
        btcPriceUsd: unitPrice,
        feeUsd: ev.feeUsd ?? 0,
        displayCurrency: currency,
        displayAmount: ev.amountUsd,
        method: clamp(ev.method, LIMITS.method),
        destinationLabel: clamp(ev.destinationLabel, LIMITS.destinationLabel),
        note: clamp(ev.note, LIMITS.note),
        asset: ev.asset,
        accountRail: clamp(ev.accountRail, LIMITS.accountRail),
        referenceCode: `TEFX-${year}-${pad2(ev.month)}${pad2(ev.day)}-${pad2(seq)}`,
        wOtpVerified: ev.type === 'wire_out' || ev.type === 'withdrawal',
        adminNote: 'Verified historical ledger settlement.',
        reviewedAtMs: createdAtMs + 3_600_000,
        createdAtMs,
      };
      if (ev.targetAccount) tx.targetAccount = ev.targetAccount;
      items.push(tx);
    });
  }

  // 2) Short 2026 transfer block ending ~4 months back from `nowMs`
  const start2026Ms = Date.UTC(2026, 0, 18, 10, 20, 0, 0);
  const cutoff2026Ms = compute2026CutoffMs(nowMs);
  const span = Math.max(7 * 86_400_000, cutoff2026Ms - start2026Ms);

  const recent2026Templates: Array<{
    fraction: number;
    type: TxType;
    amountUsd: number;
    feeUsd?: number;
    method: string;
    destinationLabel: string;
    accountRail: string;
    targetAccount?: 'checking' | 'savings' | 'brokerage';
    note: string;
  }> = [
    {
      fraction: 0.0,
      type: 'internal_transfer',
      amountUsd: 14500,
      method: 'Internal Transfer',
      destinationLabel: 'Reserve Savings',
      accountRail: 'Private Checking -> Reserve Savings',
      note: '2026 opening reserve transfer',
    },
    {
      fraction: 0.17,
      type: 'deposit',
      amountUsd: 22800,
      method: 'Banking details (Bank Transfer)',
      destinationLabel: 'Private Checking · Chase Bank ••••4821',
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      note: 'Rail: Bank Transfer | Bank: Chase Bank | Holder: John Padula | Acct/Ref: 4821',
    },
    {
      fraction: 0.34,
      type: 'internal_transfer',
      amountUsd: 9200,
      method: 'Internal Transfer',
      destinationLabel: 'Brokerage Cash',
      accountRail: 'Private Checking -> Brokerage Cash',
      note: '2026 brokerage funding transfer',
    },
    {
      fraction: 0.51,
      type: 'profit_credit',
      amountUsd: 11400,
      method: 'Profit Credit',
      destinationLabel: 'Profit Balance',
      accountRail: 'Yield Desk',
      note: '2026 interim yield distribution',
    },
    {
      fraction: 0.68,
      type: 'wire_out',
      amountUsd: 8600,
      feeUsd: 25,
      method: 'SWIFT International Wire',
      destinationLabel: 'External Treasury Label',
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      note: '2026 outbound wire transfer',
    },
    {
      fraction: 0.85,
      type: 'internal_transfer',
      amountUsd: 6400,
      method: 'Internal Transfer',
      destinationLabel: 'Reserve Savings',
      accountRail: 'Brokerage Cash -> Reserve Savings',
      note: '2026 reserve rebalancing transfer',
    },
    {
      fraction: 1.0,
      type: 'deposit',
      amountUsd: 15250,
      method: 'Banking or card (Bank)',
      destinationLabel: 'Private Checking · Barclays ••••7310',
      accountRail: 'Private Checking',
      targetAccount: 'checking',
      note: 'Type: Bank | Bank: Barclays | Holder: John Padula | Acct/Ref: 7310',
    },
  ];

  recent2026Templates.forEach((tpl, idx) => {
    const seq = idx + 1;
    const rawTs = Math.round(start2026Ms + span * tpl.fraction);
    const createdAtMs = Math.min(rawTs, cutoff2026Ms);
    const dt = new Date(createdAtMs);
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();

    const tx: Transaction = {
      id: `${HISTORICAL_SEED_PREFIX}2026_${pad2(seq)}`,
      ownerId,
      type: tpl.type,
      status: 'completed',
      amountUsd: tpl.amountUsd,
      btcAmount: 0,
      btcPriceUsd: 1,
      feeUsd: tpl.feeUsd ?? 0,
      displayCurrency: currency,
      displayAmount: tpl.amountUsd,
      method: clamp(tpl.method, LIMITS.method),
      destinationLabel: clamp(tpl.destinationLabel, LIMITS.destinationLabel),
      note: clamp(tpl.note, LIMITS.note),
      asset: 'USD',
      accountRail: clamp(tpl.accountRail, LIMITS.accountRail),
      referenceCode: `TEFX-2026-${pad2(m)}${pad2(d)}-${pad2(seq)}`,
      wOtpVerified: tpl.type === 'wire_out',
      adminNote: 'Verified historical ledger settlement.',
      reviewedAtMs: createdAtMs + 3_600_000,
      createdAtMs,
    };
    if (tpl.targetAccount) tx.targetAccount = tpl.targetAccount;
    items.push(tx);
  });

  // Sort newest first to match Firestore default ledger ordering
  return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
}
