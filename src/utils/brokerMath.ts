import {
  BTC_NETWORK_FEE_BTC,
  CAPITEC_WIRE_FEE_USD,
  CurrencyCode,
  ETH_NETWORK_FEE_ETH,
  FiatAccount,
  LIMITS,
  MarketQuotes,
  PYUSD_FEE_RATE,
  PYUSD_NETWORK_FEE_PYUSD,
  Portfolio,
  SWIFT_WIRE_FEE_USD,
  TRADING_FEE_RATE,
  TimeframeKey,
  Transaction,
  TxType,
  VaultAsset,
  WOtpChallenge,
  WOTP_TTL_MS,
} from '../types/broker';

export const FX_TO_USD: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  ZAR: 18.4,
  NGN: 1580,
  CAD: 1.39,
  AUD: 1.54,
};

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  ZAR: 'en-ZA',
  NGN: 'en-NG',
  CAD: 'en-CA',
  AUD: 'en-AU',
};

export function toUsd(amountInCurrency: number, currency: CurrencyCode): number {
  const rate = FX_TO_USD[currency] || 1;
  return roundCents(amountInCurrency / rate);
}

export function fromUsd(amountUsd: number, currency: CurrencyCode): number {
  const rate = FX_TO_USD[currency] || 1;
  return amountUsd * rate;
}

export function roundCents(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function roundSats(val: number): number {
  return Math.round((val + Number.EPSILON) * 1e8) / 1e8;
}

export function formatFiat(
  amountUsd: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; compact?: boolean; alreadyConverted?: boolean }
): string {
  const numeric = options?.alreadyConverted ? amountUsd : fromUsd(amountUsd, currency);
  const absVal = Math.abs(numeric);
  const sign = options?.signed ? (numeric > 0 ? '+' : numeric < 0 ? '-' : '') : numeric < 0 ? '-' : '';
  const zeroDecimals = currency === 'NGN';
  const formatter = new Intl.NumberFormat(CURRENCY_LOCALES[currency] || 'en-US', {
    style: 'currency',
    currency,
    notation: options?.compact && absVal >= 100_000 ? 'compact' : 'standard',
    minimumFractionDigits: zeroDecimals ? 0 : options?.compact && absVal >= 1000 ? 0 : 2,
    maximumFractionDigits: zeroDecimals ? 0 : options?.compact && absVal >= 1000 ? 1 : 2,
  });
  return `${sign}${formatter.format(absVal)}`;
}

export function formatAssetUnits(amount: number, asset: VaultAsset, decimals?: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const prec = decimals ?? (asset === 'PYUSD' ? 2 : asset === 'ETH' ? 5 : 6);
  const cleaned = asset === 'PYUSD' ? safe.toFixed(prec) : safe.toFixed(prec).replace(/\.?0+$/, '') || '0';
  return `${cleaned} ${asset}`;
}

export function formatBtc(btc: number, decimals: number = 6): string {
  return formatAssetUnits(btc, 'BTC', decimals);
}

export function getAccountLabel(account: FiatAccount): string {
  switch (account) {
    case 'checking':
      return 'Private Checking';
    case 'savings':
      return 'Reserve Savings';
    case 'brokerage':
      return 'Brokerage Cash';
  }
}

export function getAssetName(asset: VaultAsset): string {
  switch (asset) {
    case 'BTC':
      return 'Bitcoin';
    case 'ETH':
      return 'Ethereum';
    case 'PYUSD':
      return 'PayPal USD';
  }
}

export function getNetworkFeeUnits(asset: VaultAsset): number {
  switch (asset) {
    case 'BTC':
      return BTC_NETWORK_FEE_BTC;
    case 'ETH':
      return ETH_NETWORK_FEE_ETH;
    case 'PYUSD':
      return PYUSD_NETWORK_FEE_PYUSD;
  }
}

export function getWireFeeUsd(method: string): number {
  if (method.toLowerCase().includes('swift')) return SWIFT_WIRE_FEE_USD;
  if (method.toLowerCase().includes('capitec')) return CAPITEC_WIRE_FEE_USD;
  return 0;
}

export function getFiatAccountBalance(portfolio: Portfolio, account: FiatAccount): number {
  if (account === 'checking') return portfolio.checkingBalanceUsd;
  if (account === 'savings') return portfolio.savingsBalanceUsd;
  return portfolio.cashBalanceUsd;
}

export function withFiatAccountBalance(
  portfolio: Portfolio,
  account: FiatAccount,
  nextBalance: number
): Portfolio {
  const clamped = Math.max(0, Math.min(LIMITS.maxCashUsd, roundCents(nextBalance)));
  if (account === 'checking') return { ...portfolio, checkingBalanceUsd: clamped };
  if (account === 'savings') return { ...portfolio, savingsBalanceUsd: clamped };
  return { ...portfolio, cashBalanceUsd: clamped };
}

export function getAssetBalance(portfolio: Portfolio, asset: VaultAsset): number {
  if (asset === 'BTC') return portfolio.btcBalance;
  if (asset === 'ETH') return portfolio.ethBalance;
  return portfolio.pyusdBalance;
}

export function generateSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateReferenceCode(prefix: string = 'TEFX'): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(3);
    crypto.getRandomValues(bytes);
    suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  } else {
    suffix = Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0').toUpperCase();
  }
  return `${prefix}-${datePart}-${suffix}`;
}

export function generateWOtpCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(100000 + Math.floor(Math.random() * 900000));
}

export function createWOtpChallenge(
  actionSummary: string,
  amountLabel: string,
  railLabel: string,
  nowMs: number = Date.now()
): WOtpChallenge {
  return {
    code: generateWOtpCode(),
    actionSummary,
    amountLabel,
    railLabel,
    expiresAtMs: nowMs + WOTP_TTL_MS,
  };
}

export function verifyWOtpChallenge(
  challenge: WOtpChallenge | null,
  enteredCode: string,
  nowMs: number = Date.now()
): { ok: boolean; error?: string } {
  if (!challenge) {
    return { ok: false, error: 'Request a W-OTP confirmation code first.' };
  }
  if (nowMs > challenge.expiresAtMs) {
    return { ok: false, error: 'This W-OTP code has expired. Generate a new code.' };
  }
  const clean = enteredCode.replace(/\D/g, '');
  if (clean.length !== 6) {
    return { ok: false, error: 'Enter the 6-digit W-OTP confirmation code.' };
  }
  if (clean !== challenge.code) {
    return { ok: false, error: 'W-OTP code does not match. Please double-check and try again.' };
  }
  return { ok: true };
}

export interface PortfolioMetrics {
  btcValueUsd: number;
  ethValueUsd: number;
  pyusdValueUsd: number;
  totalCryptoUsd: number;
  totalFiatUsd: number;
  profitBalanceUsd: number;
  totalPortfolioUsd: number;
  avgBuyPriceUsd: number;
  ethAvgBuyPriceUsd: number;
  unrealizedPnlUsd: number;
  unrealizedPnlPct: number;
  btcAllocationPct: number;
  ethAllocationPct: number;
  pyusdAllocationPct: number;
  cashAllocationPct: number;
  netDepositsUsd: number;
}

export function computePortfolioMetrics(
  portfolio: Portfolio,
  btcPriceUsdOrQuotes: number | MarketQuotes
): PortfolioMetrics {
  const btcPrice =
    typeof btcPriceUsdOrQuotes === 'number'
      ? Math.max(0, btcPriceUsdOrQuotes)
      : Math.max(0, btcPriceUsdOrQuotes.BTC.priceUsd);
  const ethPrice =
    typeof btcPriceUsdOrQuotes === 'number' ? 0 : Math.max(0, btcPriceUsdOrQuotes.ETH.priceUsd);
  const pyusdPrice =
    typeof btcPriceUsdOrQuotes === 'number' ? 1 : Math.max(0, btcPriceUsdOrQuotes.PYUSD.priceUsd);

  const btcValueUsd = roundCents(portfolio.btcBalance * btcPrice);
  const ethValueUsd = roundCents((portfolio.ethBalance || 0) * ethPrice);
  const pyusdValueUsd = roundCents((portfolio.pyusdBalance || 0) * pyusdPrice);
  const totalCryptoUsd = roundCents(btcValueUsd + ethValueUsd + pyusdValueUsd);
  const totalFiatUsd = roundCents(
    (portfolio.checkingBalanceUsd || 0) +
      (portfolio.savingsBalanceUsd || 0) +
      (portfolio.cashBalanceUsd || 0)
  );
  const profitBalanceUsd = Math.max(0, roundCents(portfolio.profitBalanceUsd || 0));
  const totalPortfolioUsd = roundCents(totalFiatUsd + totalCryptoUsd + profitBalanceUsd);

  const avgBuyPriceUsd =
    portfolio.btcBalance > 0 ? roundCents(portfolio.costBasisUsd / portfolio.btcBalance) : 0;
  const ethAvgBuyPriceUsd =
    portfolio.ethBalance > 0 ? roundCents((portfolio.ethCostBasisUsd || 0) / portfolio.ethBalance) : 0;

  const combinedCostBasis = (portfolio.btcBalance > 0 ? portfolio.costBasisUsd : 0) +
    (portfolio.ethBalance > 0 ? portfolio.ethCostBasisUsd || 0 : 0);
  const combinedRiskValue = btcValueUsd + ethValueUsd;
  const unrealizedPnlUsd = combinedCostBasis > 0 ? roundCents(combinedRiskValue - combinedCostBasis) : 0;
  const unrealizedPnlPct = combinedCostBasis > 0 ? (unrealizedPnlUsd / combinedCostBasis) * 100 : 0;

  const btcAllocationPct = totalPortfolioUsd > 0 ? (btcValueUsd / totalPortfolioUsd) * 100 : 0;
  const ethAllocationPct = totalPortfolioUsd > 0 ? (ethValueUsd / totalPortfolioUsd) * 100 : 0;
  const pyusdAllocationPct = totalPortfolioUsd > 0 ? (pyusdValueUsd / totalPortfolioUsd) * 100 : 0;
  const cashAllocationPct = totalPortfolioUsd > 0 ? Math.max(0, 100 - btcAllocationPct - ethAllocationPct - pyusdAllocationPct) : 0;
  const netDepositsUsd = roundCents(portfolio.totalDepositedUsd - portfolio.totalWithdrawnUsd);

  return {
    btcValueUsd,
    ethValueUsd,
    pyusdValueUsd,
    totalCryptoUsd,
    totalFiatUsd,
    profitBalanceUsd,
    totalPortfolioUsd,
    avgBuyPriceUsd,
    ethAvgBuyPriceUsd,
    unrealizedPnlUsd,
    unrealizedPnlPct,
    btcAllocationPct,
    ethAllocationPct,
    pyusdAllocationPct,
    cashAllocationPct,
    netDepositsUsd,
  };
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  remainingMs: number;
  expired: boolean;
}

export function getCountdownParts(targetMs: number, nowMs: number = Date.now()): CountdownParts {
  const remainingMs = Math.max(0, (Number.isFinite(targetMs) ? targetMs : 0) - nowMs);
  if (remainingMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, remainingMs: 0, expired: true };
  }
  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, remainingMs, expired: false };
}

export function applyProfitClaim(
  portfolio: Portfolio,
  amountUsd: number,
  targetAccount: FiatAccount = 'checking'
): WalletActionResult {
  const clean = roundCents(amountUsd);
  const available = Math.max(0, roundCents(portfolio.profitBalanceUsd || 0));
  if (!Number.isFinite(clean) || clean < 1) {
    return { ok: false, error: 'Minimum profit transfer is $1.00 USD equivalent.', amountUsd: clean, btcAmount: 0, feeUsd: 0 };
  }
  if (clean > available + 0.0001) {
    return { ok: false, error: 'Insufficient accrued profit balance.', amountUsd: clean, btcAmount: 0, feeUsd: 0 };
  }
  const currentTarget = getFiatAccountBalance(portfolio, targetAccount);
  const updated = withFiatAccountBalance(portfolio, targetAccount, currentTarget + clean);
  return {
    ok: true,
    amountUsd: clean,
    btcAmount: 0,
    feeUsd: 0,
    nextPortfolio: {
      ...updated,
      profitBalanceUsd: Math.max(0, roundCents(available - clean)),
      totalProfitClaimedUsd: Math.min(
        LIMITS.maxCashUsd * 10,
        roundCents((portfolio.totalProfitClaimedUsd || 0) + clean)
      ),
    },
  };
}

export interface TradeQuoteResult {
  ok: boolean;
  error?: string;
  asset: VaultAsset;
  grossUsd: number;
  feeUsd: number;
  netUsd: number;
  assetAmount: number;
  btcAmount: number; // Alias for BTC backwards compatibility
  nextPortfolio?: Portfolio;
}

export function quoteBuyAsset(
  portfolio: Portfolio,
  asset: VaultAsset,
  spendUsd: number,
  unitPriceUsd: number
): TradeQuoteResult {
  if (!Number.isFinite(spendUsd) || spendUsd <= 0) {
    return { ok: false, asset, error: 'Enter an amount greater than zero.', grossUsd: 0, feeUsd: 0, netUsd: 0, assetAmount: 0, btcAmount: 0 };
  }
  if (!Number.isFinite(unitPriceUsd) || unitPriceUsd <= 0) {
    return { ok: false, asset, error: `Reference ${asset} price unavailable.`, grossUsd: 0, feeUsd: 0, netUsd: 0, assetAmount: 0, btcAmount: 0 };
  }
  const grossUsd = roundCents(spendUsd);
  if (grossUsd < 1) {
    return { ok: false, asset, error: 'Minimum order is $1.00 USD equivalent.', grossUsd, feeUsd: 0, netUsd: 0, assetAmount: 0, btcAmount: 0 };
  }
  if (grossUsd > LIMITS.maxSingleTxUsd) {
    return { ok: false, asset, error: 'Order exceeds single-trade limit.', grossUsd, feeUsd: 0, netUsd: 0, assetAmount: 0, btcAmount: 0 };
  }
  if (grossUsd > portfolio.cashBalanceUsd + 0.0001) {
    return { ok: false, asset, error: 'Insufficient Brokerage Cash. Transfer from Checking or deposit first.', grossUsd, feeUsd: 0, netUsd: 0, assetAmount: 0, btcAmount: 0 };
  }

  const feeRate = asset === 'PYUSD' ? PYUSD_FEE_RATE : TRADING_FEE_RATE;
  const feeUsd = roundCents(grossUsd * feeRate);
  const netUsd = roundCents(grossUsd - feeUsd);
  const assetAmount = asset === 'PYUSD' ? roundCents(netUsd / unitPriceUsd) : roundSats(netUsd / unitPriceUsd);
  if (assetAmount <= 0) {
    return { ok: false, asset, error: `Order amount is too small to buy ${asset}.`, grossUsd, feeUsd, netUsd, assetAmount: 0, btcAmount: 0 };
  }

  const nextCash = Math.max(0, roundCents(portfolio.cashBalanceUsd - grossUsd));
  let nextPortfolio: Portfolio = { ...portfolio, cashBalanceUsd: nextCash };

  if (asset === 'BTC') {
    nextPortfolio = {
      ...nextPortfolio,
      btcBalance: Math.min(LIMITS.maxBtc, roundSats(portfolio.btcBalance + assetAmount)),
      costBasisUsd: Math.min(LIMITS.maxCashUsd, roundCents(portfolio.costBasisUsd + grossUsd)),
    };
  } else if (asset === 'ETH') {
    nextPortfolio = {
      ...nextPortfolio,
      ethBalance: Math.min(LIMITS.maxAsset, roundSats((portfolio.ethBalance || 0) + assetAmount)),
      ethCostBasisUsd: Math.min(LIMITS.maxCashUsd, roundCents((portfolio.ethCostBasisUsd || 0) + grossUsd)),
    };
  } else {
    nextPortfolio = {
      ...nextPortfolio,
      pyusdBalance: Math.min(LIMITS.maxAsset, roundCents((portfolio.pyusdBalance || 0) + assetAmount)),
    };
  }

  return {
    ok: true,
    asset,
    grossUsd,
    feeUsd,
    netUsd,
    assetAmount,
    btcAmount: assetAmount,
    nextPortfolio,
  };
}

export function quoteSellAsset(
  portfolio: Portfolio,
  asset: VaultAsset,
  unitsToSell: number,
  unitPriceUsd: number
): TradeQuoteResult {
  if (!Number.isFinite(unitsToSell) || unitsToSell <= 0) {
    return { ok: false, asset, error: `Enter a ${asset} amount greater than zero.`, grossUsd: 0, feeUsd: 0, netUsd: 0, assetAmount: 0, btcAmount: 0 };
  }
  if (!Number.isFinite(unitPriceUsd) || unitPriceUsd <= 0) {
    return { ok: false, asset, error: `Reference ${asset} price unavailable.`, grossUsd: 0, feeUsd: 0, netUsd: 0, assetAmount: 0, btcAmount: 0 };
  }
  const available = getAssetBalance(portfolio, asset);
  const cleanUnits = asset === 'PYUSD' ? roundCents(unitsToSell) : roundSats(unitsToSell);
  if (cleanUnits > available + 1e-8) {
    return { ok: false, asset, error: `Insufficient ${asset} balance for this sale.`, grossUsd: 0, feeUsd: 0, netUsd: 0, assetAmount: cleanUnits, btcAmount: cleanUnits };
  }

  const grossUsd = roundCents(cleanUnits * unitPriceUsd);
  if (grossUsd < 1) {
    return { ok: false, asset, error: 'Minimum sale is $1.00 USD equivalent.', grossUsd, feeUsd: 0, netUsd: 0, assetAmount: cleanUnits, btcAmount: cleanUnits };
  }

  const feeRate = asset === 'PYUSD' ? PYUSD_FEE_RATE : TRADING_FEE_RATE;
  const feeUsd = roundCents(grossUsd * feeRate);
  const netUsd = Math.max(0, roundCents(grossUsd - feeUsd));
  const nextCash = Math.min(LIMITS.maxCashUsd, roundCents(portfolio.cashBalanceUsd + netUsd));

  let nextPortfolio: Portfolio = { ...portfolio, cashBalanceUsd: nextCash };
  if (asset === 'BTC') {
    const nextBtc = Math.max(0, roundSats(portfolio.btcBalance - cleanUnits));
    const soldRatio = portfolio.btcBalance > 0 ? Math.min(1, cleanUnits / portfolio.btcBalance) : 1;
    nextPortfolio = {
      ...nextPortfolio,
      btcBalance: nextBtc,
      costBasisUsd: nextBtc === 0 ? 0 : Math.max(0, roundCents(portfolio.costBasisUsd * (1 - soldRatio))),
    };
  } else if (asset === 'ETH') {
    const nextEth = Math.max(0, roundSats((portfolio.ethBalance || 0) - cleanUnits));
    const soldRatio = portfolio.ethBalance > 0 ? Math.min(1, cleanUnits / portfolio.ethBalance) : 1;
    nextPortfolio = {
      ...nextPortfolio,
      ethBalance: nextEth,
      ethCostBasisUsd: nextEth === 0 ? 0 : Math.max(0, roundCents((portfolio.ethCostBasisUsd || 0) * (1 - soldRatio))),
    };
  } else {
    nextPortfolio = {
      ...nextPortfolio,
      pyusdBalance: Math.max(0, roundCents((portfolio.pyusdBalance || 0) - cleanUnits)),
    };
  }

  return {
    ok: true,
    asset,
    grossUsd,
    feeUsd,
    netUsd,
    assetAmount: cleanUnits,
    btcAmount: cleanUnits,
    nextPortfolio,
  };
}

export function quoteBuyBtc(portfolio: Portfolio, spendUsd: number, btcPriceUsd: number): TradeQuoteResult {
  return quoteBuyAsset(portfolio, 'BTC', spendUsd, btcPriceUsd);
}

export function quoteSellBtc(portfolio: Portfolio, btcToSell: number, btcPriceUsd: number): TradeQuoteResult {
  return quoteSellAsset(portfolio, 'BTC', btcToSell, btcPriceUsd);
}

export interface WalletActionResult {
  ok: boolean;
  error?: string;
  amountUsd: number;
  btcAmount: number;
  feeUsd: number;
  nextPortfolio?: Portfolio;
}

export function applyCashDeposit(
  portfolio: Portfolio,
  amountUsd: number,
  targetAccount: FiatAccount = 'brokerage'
): WalletActionResult {
  const clean = roundCents(amountUsd);
  if (!Number.isFinite(clean) || clean < 10) {
    return { ok: false, error: 'Minimum deposit is $10.00 USD equivalent.', amountUsd: clean, btcAmount: 0, feeUsd: 0 };
  }
  if (clean > 1_000_000) {
    return { ok: false, error: 'Single deposit cap is $1,000,000 USD.', amountUsd: clean, btcAmount: 0, feeUsd: 0 };
  }
  const current = getFiatAccountBalance(portfolio, targetAccount);
  if (current + clean > LIMITS.maxCashUsd) {
    return { ok: false, error: 'Balance cap reached for this account.', amountUsd: clean, btcAmount: 0, feeUsd: 0 };
  }

  const updated = withFiatAccountBalance(portfolio, targetAccount, current + clean);
  return {
    ok: true,
    amountUsd: clean,
    btcAmount: 0,
    feeUsd: 0,
    nextPortfolio: {
      ...updated,
      totalDepositedUsd: roundCents(portfolio.totalDepositedUsd + clean),
    },
  };
}

export function applyCashWithdrawal(
  portfolio: Portfolio,
  amountUsd: number,
  sourceAccount: FiatAccount = 'brokerage',
  feeUsd: number = 0
): WalletActionResult {
  const clean = roundCents(amountUsd);
  const cleanFee = Math.max(0, roundCents(feeUsd));
  if (!Number.isFinite(clean) || clean < 10) {
    return { ok: false, error: 'Minimum withdrawal or wire is $10.00 USD equivalent.', amountUsd: clean, btcAmount: 0, feeUsd: cleanFee };
  }
  const totalDebit = roundCents(clean + cleanFee);
  const current = getFiatAccountBalance(portfolio, sourceAccount);
  if (totalDebit > current + 0.0001) {
    return {
      ok: false,
      error:
        cleanFee > 0
          ? `Insufficient balance in ${getAccountLabel(sourceAccount)} (need amount plus $${cleanFee.toFixed(2)} wire fee).`
          : `Insufficient balance in ${getAccountLabel(sourceAccount)}.`,
      amountUsd: clean,
      btcAmount: 0,
      feeUsd: cleanFee,
    };
  }

  const updated = withFiatAccountBalance(portfolio, sourceAccount, current - totalDebit);
  return {
    ok: true,
    amountUsd: clean,
    btcAmount: 0,
    feeUsd: cleanFee,
    nextPortfolio: {
      ...updated,
      totalWithdrawnUsd: roundCents(portfolio.totalWithdrawnUsd + clean),
    },
  };
}

export function applyInternalTransfer(
  portfolio: Portfolio,
  fromAccount: FiatAccount,
  toAccount: FiatAccount,
  amountUsd: number
): WalletActionResult {
  if (fromAccount === toAccount) {
    return { ok: false, error: 'Choose two different accounts for an internal transfer.', amountUsd: 0, btcAmount: 0, feeUsd: 0 };
  }
  const clean = roundCents(amountUsd);
  if (!Number.isFinite(clean) || clean < 1) {
    return { ok: false, error: 'Minimum internal transfer is $1.00 USD equivalent.', amountUsd: clean, btcAmount: 0, feeUsd: 0 };
  }
  const srcBalance = getFiatAccountBalance(portfolio, fromAccount);
  if (clean > srcBalance + 0.0001) {
    return { ok: false, error: `Insufficient funds in ${getAccountLabel(fromAccount)}.`, amountUsd: clean, btcAmount: 0, feeUsd: 0 };
  }
  const dstBalance = getFiatAccountBalance(portfolio, toAccount);
  const afterDebit = withFiatAccountBalance(portfolio, fromAccount, srcBalance - clean);
  const afterCredit = withFiatAccountBalance(afterDebit, toAccount, dstBalance + clean);

  return {
    ok: true,
    amountUsd: clean,
    btcAmount: 0,
    feeUsd: 0,
    nextPortfolio: afterCredit,
  };
}

export function applyAssetDeposit(
  portfolio: Portfolio,
  asset: VaultAsset,
  units: number,
  unitPriceUsd: number
): WalletActionResult {
  const clean = asset === 'PYUSD' ? roundCents(units) : roundSats(units);
  const minDeposit = asset === 'BTC' ? 0.0001 : asset === 'ETH' ? 0.001 : 10;
  if (!Number.isFinite(clean) || clean < minDeposit) {
    return { ok: false, error: `Minimum ${asset} deposit is ${minDeposit} ${asset}.`, amountUsd: 0, btcAmount: clean, feeUsd: 0 };
  }
  const current = getAssetBalance(portfolio, asset);
  const maxCap = asset === 'BTC' ? LIMITS.maxBtc : LIMITS.maxAsset;
  if (current + clean > maxCap) {
    return { ok: false, error: `Amount exceeds maximum ${asset} ledger cap.`, amountUsd: 0, btcAmount: clean, feeUsd: 0 };
  }
  const usdValue = roundCents(clean * unitPriceUsd);
  const nextPortfolio: Portfolio =
    asset === 'BTC'
      ? {
          ...portfolio,
          btcBalance: roundSats(portfolio.btcBalance + clean),
          costBasisUsd: roundCents(portfolio.costBasisUsd + usdValue),
          totalDepositedUsd: roundCents(portfolio.totalDepositedUsd + usdValue),
        }
      : asset === 'ETH'
        ? {
            ...portfolio,
            ethBalance: roundSats((portfolio.ethBalance || 0) + clean),
            ethCostBasisUsd: roundCents((portfolio.ethCostBasisUsd || 0) + usdValue),
            totalDepositedUsd: roundCents(portfolio.totalDepositedUsd + usdValue),
          }
        : {
            ...portfolio,
            pyusdBalance: roundCents((portfolio.pyusdBalance || 0) + clean),
            totalDepositedUsd: roundCents(portfolio.totalDepositedUsd + usdValue),
          };

  return { ok: true, amountUsd: usdValue, btcAmount: clean, feeUsd: 0, nextPortfolio };
}

export function applyAssetWithdrawal(
  portfolio: Portfolio,
  asset: VaultAsset,
  units: number,
  unitPriceUsd: number
): WalletActionResult {
  const clean = asset === 'PYUSD' ? roundCents(units) : roundSats(units);
  const minWithdraw = asset === 'BTC' ? 0.0005 : asset === 'ETH' ? 0.005 : 10;
  if (!Number.isFinite(clean) || clean < minWithdraw) {
    return { ok: false, error: `Minimum ${asset} withdrawal is ${minWithdraw} ${asset}.`, amountUsd: 0, btcAmount: clean, feeUsd: 0 };
  }
  const networkFee = getNetworkFeeUnits(asset);
  const totalDeducted = asset === 'PYUSD' ? roundCents(clean + networkFee) : roundSats(clean + networkFee);
  const available = getAssetBalance(portfolio, asset);
  const feeUsd = roundCents(networkFee * unitPriceUsd);

  if (totalDeducted > available + 1e-8) {
    return {
      ok: false,
      error: `Need at least ${formatAssetUnits(totalDeducted, asset)} including ${networkFee} ${asset} network fee.`,
      amountUsd: 0,
      btcAmount: clean,
      feeUsd,
    };
  }
  const usdValue = roundCents(clean * unitPriceUsd);

  let nextPortfolio: Portfolio = { ...portfolio };
  if (asset === 'BTC') {
    const nextBtc = Math.max(0, roundSats(portfolio.btcBalance - totalDeducted));
    const ratio = portfolio.btcBalance > 0 ? Math.min(1, totalDeducted / portfolio.btcBalance) : 1;
    nextPortfolio = {
      ...nextPortfolio,
      btcBalance: nextBtc,
      costBasisUsd: nextBtc === 0 ? 0 : Math.max(0, roundCents(portfolio.costBasisUsd * (1 - ratio))),
      totalWithdrawnUsd: roundCents(portfolio.totalWithdrawnUsd + usdValue),
    };
  } else if (asset === 'ETH') {
    const nextEth = Math.max(0, roundSats((portfolio.ethBalance || 0) - totalDeducted));
    const ratio = portfolio.ethBalance > 0 ? Math.min(1, totalDeducted / portfolio.ethBalance) : 1;
    nextPortfolio = {
      ...nextPortfolio,
      ethBalance: nextEth,
      ethCostBasisUsd: nextEth === 0 ? 0 : Math.max(0, roundCents((portfolio.ethCostBasisUsd || 0) * (1 - ratio))),
      totalWithdrawnUsd: roundCents(portfolio.totalWithdrawnUsd + usdValue),
    };
  } else {
    nextPortfolio = {
      ...nextPortfolio,
      pyusdBalance: Math.max(0, roundCents((portfolio.pyusdBalance || 0) - totalDeducted)),
      totalWithdrawnUsd: roundCents(portfolio.totalWithdrawnUsd + usdValue),
    };
  }

  return { ok: true, amountUsd: usdValue, btcAmount: clean, feeUsd, nextPortfolio };
}

export function applyBtcDeposit(portfolio: Portfolio, btcAmount: number, btcPriceUsd: number): WalletActionResult {
  return applyAssetDeposit(portfolio, 'BTC', btcAmount, btcPriceUsd);
}

export function applyBtcWithdrawal(portfolio: Portfolio, btcAmount: number, btcPriceUsd: number): WalletActionResult {
  return applyAssetWithdrawal(portfolio, 'BTC', btcAmount, btcPriceUsd);
}

export function applyPendingTxToPortfolio(portfolio: Portfolio, tx: Transaction): WalletActionResult {
  const target: FiatAccount = tx.targetAccount || 'checking';
  switch (tx.type) {
    case 'deposit':
      return applyCashDeposit(portfolio, tx.amountUsd, target);
    case 'withdrawal':
    case 'wire_out':
      return applyCashWithdrawal(portfolio, tx.amountUsd, target, tx.feeUsd || 0);
    case 'btc_deposit':
      return applyAssetDeposit(portfolio, 'BTC', tx.btcAmount, tx.btcPriceUsd || 1);
    case 'eth_deposit':
      return applyAssetDeposit(portfolio, 'ETH', tx.btcAmount, tx.btcPriceUsd || 1);
    case 'pyusd_deposit':
      return applyAssetDeposit(portfolio, 'PYUSD', tx.btcAmount, tx.btcPriceUsd || 1);
    case 'btc_withdrawal':
      return applyAssetWithdrawal(portfolio, 'BTC', tx.btcAmount, tx.btcPriceUsd || 1);
    case 'eth_withdrawal':
      return applyAssetWithdrawal(portfolio, 'ETH', tx.btcAmount, tx.btcPriceUsd || 1);
    case 'pyusd_withdrawal':
      return applyAssetWithdrawal(portfolio, 'PYUSD', tx.btcAmount, tx.btcPriceUsd || 1);
    default:
      return {
        ok: false,
        error: `Transaction type "${tx.type}" does not support pending balance settlement.`,
        amountUsd: tx.amountUsd,
        btcAmount: tx.btcAmount,
        feeUsd: tx.feeUsd,
      };
  }
}

export interface PricePoint {
  label: string;
  priceUsd: number;
}

export function buildPriceSeries(spotPriceUsd: number, timeframe: TimeframeKey): PricePoint[] {
  const configs: Record<TimeframeKey, { points: number; drift: number; vol: number; labels: string[] }> = {
    '1D': { points: 24, drift: 0.018, vol: 0.008, labels: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`) },
    '1W': { points: 21, drift: 0.042, vol: 0.018, labels: Array.from({ length: 21 }, (_, i) => `D${Math.floor(i / 3) + 1}`) },
    '1M': { points: 30, drift: 0.088, vol: 0.029, labels: Array.from({ length: 30 }, (_, i) => `Day ${i + 1}`) },
    '3M': { points: 24, drift: 0.21, vol: 0.045, labels: Array.from({ length: 24 }, (_, i) => `Wk ${Math.floor(i / 2) + 1}`) },
    '1Y': {
      points: 24,
      drift: 0.62,
      vol: 0.075,
      labels: ['Jan', 'Jan', 'Feb', 'Feb', 'Mar', 'Mar', 'Apr', 'Apr', 'May', 'May', 'Jun', 'Jun', 'Jul', 'Jul', 'Aug', 'Aug', 'Sep', 'Sep', 'Oct', 'Oct', 'Nov', 'Nov', 'Dec', 'Now'],
    },
    ALL: {
      points: 24,
      drift: 1.85,
      vol: 0.14,
      labels: ['2021', '', '2021', '', '2022', '', '2022', '', '2023', '', '2023', '', '2024', '', '2024', '', '2025', '', '2025', '', '2026', '', '2026', 'Now'],
    },
  };

  const cfg = configs[timeframe];
  const isStable = spotPriceUsd > 0.9 && spotPriceUsd < 1.1;
  const startPrice = isStable ? 1 : spotPriceUsd / (1 + cfg.drift);
  const seedOffset = timeframe.charCodeAt(0) * 1.7 + timeframe.length;

  const raw: number[] = [];
  for (let i = 0; i < cfg.points; i++) {
    const t = i / (cfg.points - 1);
    const wave =
      Math.sin(t * Math.PI * 3.1 + seedOffset) * 0.55 +
      Math.cos(t * Math.PI * 7.3 + seedOffset * 0.7) * 0.3 +
      Math.sin(t * Math.PI * 13.7 + seedOffset * 1.3) * 0.15;
    const base = startPrice + (spotPriceUsd - startPrice) * t;
    const dampedVol = isStable ? 0.0012 : cfg.vol * (1 - t * 0.65);
    raw.push(Math.max(isStable ? 0.995 : 10, base * (1 + wave * dampedVol)));
  }
  raw[raw.length - 1] = spotPriceUsd;

  return raw.map((priceUsd, idx) => ({
    label: cfg.labels[idx] || `${idx + 1}`,
    priceUsd: isStable ? Number(priceUsd.toFixed(4)) : roundCents(priceUsd),
  }));
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildTransactionsCsv(transactions: Transaction[]): string {
  const header = [
    'ID',
    'Reference',
    'Date (UTC)',
    'Asset',
    'Type',
    'Status',
    'Account Rail',
    'USD Value',
    'Asset Units',
    'Unit Price (USD)',
    'Fee (USD)',
    'Display Currency',
    'Display Amount',
    'Method',
    'Destination',
    'W-OTP Verified',
    'Note',
  ].join(',');

  const rows = transactions.map((tx) =>
    [
      escapeCsvCell(tx.id),
      escapeCsvCell(tx.referenceCode || ''),
      escapeCsvCell(new Date(tx.createdAtMs).toISOString()),
      escapeCsvCell(tx.asset || inferTxAsset(tx.type)),
      escapeCsvCell(tx.type),
      escapeCsvCell(tx.status),
      escapeCsvCell(tx.accountRail || ''),
      tx.amountUsd.toFixed(2),
      tx.btcAmount.toFixed(8),
      tx.btcPriceUsd.toFixed(2),
      tx.feeUsd.toFixed(2),
      escapeCsvCell(tx.displayCurrency),
      tx.displayAmount.toFixed(2),
      escapeCsvCell(tx.method),
      escapeCsvCell(tx.destinationLabel),
      tx.wOtpVerified ? 'Yes' : 'No',
      escapeCsvCell(tx.note),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export function inferTxAsset(type: TxType): 'USD' | VaultAsset {
  if (type === 'buy' || type === 'sell' || type === 'btc_deposit' || type === 'btc_withdrawal') return 'BTC';
  if (type.startsWith('eth_')) return 'ETH';
  if (type.startsWith('pyusd_')) return 'PYUSD';
  return 'USD';
}

export function getTxLabel(type: TxType): string {
  switch (type) {
    case 'deposit':
      return 'Cash Deposit';
    case 'withdrawal':
      return 'Cash Withdrawal';
    case 'wire_out':
      return 'International Wire';
    case 'internal_transfer':
      return 'Internal Transfer';
    case 'buy':
      return 'Bought BTC';
    case 'sell':
      return 'Sold BTC';
    case 'btc_deposit':
      return 'BTC Deposit';
    case 'btc_withdrawal':
      return 'BTC Withdrawal';
    case 'eth_buy':
      return 'Bought ETH';
    case 'eth_sell':
      return 'Sold ETH';
    case 'eth_deposit':
      return 'ETH Deposit';
    case 'eth_withdrawal':
      return 'ETH Withdrawal';
    case 'pyusd_buy':
      return 'Converted USD to PYUSD';
    case 'pyusd_sell':
      return 'Converted PYUSD to USD';
    case 'pyusd_deposit':
      return 'PYUSD Deposit';
    case 'pyusd_withdrawal':
      return 'PYUSD Withdrawal';
    case 'profit_credit':
      return 'Profit Allocation Credit';
    case 'profit_claim':
      return 'Profit Transfer to Account';
    case 'admin_adjustment':
      return 'Ledger Balance Adjustment';
  }
}

export function isInboundTx(type: TxType): boolean {
  return (
    type === 'deposit' ||
    type === 'btc_deposit' ||
    type === 'eth_deposit' ||
    type === 'pyusd_deposit' ||
    type === 'sell' ||
    type === 'eth_sell' ||
    type === 'pyusd_sell' ||
    type === 'profit_credit' ||
    type === 'profit_claim'
  );
}
