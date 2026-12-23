import test from 'node:test';
import assert from 'node:assert/strict';
import { Portfolio } from '../types/broker';
import {
  applyAssetDeposit,
  applyAssetWithdrawal,
  applyCashDeposit,
  applyCashWithdrawal,
  applyInternalTransfer,
  applyPendingTxToPortfolio,
  applyProfitClaim,
  buildTransactionsCsv,
  computePortfolioMetrics,
  createWOtpChallenge,
  generateReferenceCode,
  getCountdownParts,
  getWireFeeUsd,
  quoteBuyAsset,
  quoteSellAsset,
  verifyWOtpChallenge,
} from './brokerMath';

function makePortfolio(overrides: Partial<Portfolio> = {}): Portfolio {
  return {
    ownerId: 'user_1',
    cashBalanceUsd: 10000,
    checkingBalanceUsd: 5000,
    savingsBalanceUsd: 15000,
    profitBalanceUsd: 0,
    profitRatePct: 0,
    profitOption: 'none',
    profitAutoCompound: false,
    profitCycleLabel: 'Standard Ledger',
    totalProfitClaimedUsd: 0,
    btcBalance: 0.2,
    costBasisUsd: 8000,
    ethBalance: 2,
    ethCostBasisUsd: 5000,
    pyusdBalance: 1000,
    totalDepositedUsd: 35000,
    totalWithdrawnUsd: 0,
    wOtpEnabled: true,
    withdrawalLocked: false,
    accountTier: 'standard',
    ...overrides,
  };
}

test('computePortfolioMetrics aggregates banking accounts and multi-asset vaults', () => {
  const m = computePortfolioMetrics(makePortfolio(), {
    BTC: { priceUsd: 45000, change24hPct: 1, source: 'reference', updatedAtMs: 0 },
    ETH: { priceUsd: 2650, change24hPct: 2, source: 'reference', updatedAtMs: 0 },
    PYUSD: { priceUsd: 1, change24hPct: 0, source: 'reference', updatedAtMs: 0 },
  });
  assert.equal(m.totalFiatUsd, 30000);
  assert.equal(m.btcValueUsd, 9000);
  assert.equal(m.ethValueUsd, 5300);
  assert.equal(m.pyusdValueUsd, 1000);
  assert.equal(m.totalCryptoUsd, 15300);
  assert.equal(m.totalPortfolioUsd, 45300);
  assert.equal(m.unrealizedPnlUsd, 1300); // (9000+5300) - (8000+5000)
});

test('internal transfer moves money cleanly between checking, savings, and brokerage', () => {
  const p = makePortfolio();
  const res = applyInternalTransfer(p, 'savings', 'checking', 2500);
  assert.equal(res.ok, true);
  assert.equal(res.nextPortfolio?.savingsBalanceUsd, 12500);
  assert.equal(res.nextPortfolio?.checkingBalanceUsd, 7500);
  assert.equal(res.nextPortfolio?.totalDepositedUsd, p.totalDepositedUsd);

  const same = applyInternalTransfer(p, 'checking', 'checking', 100);
  assert.equal(same.ok, false);
});

test('Capitec and SWIFT wire fees are deducted accurately', () => {
  assert.equal(getWireFeeUsd('Capitec Instant EFT'), 2.5);
  assert.equal(getWireFeeUsd('SWIFT International Wire'), 25);
  assert.equal(getWireFeeUsd('Bank Transfer'), 0);

  const res = applyCashWithdrawal(makePortfolio(), 1000, 'checking', 25);
  assert.equal(res.ok, true);
  assert.equal(res.nextPortfolio?.checkingBalanceUsd, 3975);
  assert.equal(res.nextPortfolio?.totalWithdrawnUsd, 1000);

  const tooMuch = applyCashWithdrawal(makePortfolio({ checkingBalanceUsd: 1000 }), 1000, 'checking', 25);
  assert.equal(tooMuch.ok, false);
});

test('multi-asset buy and sell enforce fees (0.25% BTC/ETH, 0% PYUSD)', () => {
  const p = makePortfolio();
  const btcBuy = quoteBuyAsset(p, 'BTC', 1000, 50000);
  assert.equal(btcBuy.ok, true);
  assert.equal(btcBuy.feeUsd, 2.5);
  assert.equal(btcBuy.netUsd, 997.5);
  assert.equal(btcBuy.assetAmount, 0.01995);

  const ethSell = quoteSellAsset(p, 'ETH', 1, 2600);
  assert.equal(ethSell.ok, true);
  assert.equal(ethSell.feeUsd, 6.5);
  assert.equal(ethSell.netUsd, 2593.5);
  assert.equal(ethSell.nextPortfolio?.ethBalance, 1);

  const pyusdBuy = quoteBuyAsset(p, 'PYUSD', 500, 1);
  assert.equal(pyusdBuy.ok, true);
  assert.equal(pyusdBuy.feeUsd, 0);
  assert.equal(pyusdBuy.assetAmount, 500);
  assert.equal(pyusdBuy.nextPortfolio?.pyusdBalance, 1500);
});

test('multi-asset deposits and withdrawals enforce minimums and network fees', () => {
  const p = makePortfolio();
  const dep = applyAssetDeposit(p, 'ETH', 0.5, 2600);
  assert.equal(dep.ok, true);
  assert.equal(dep.nextPortfolio?.ethBalance, 2.5);
  assert.equal(dep.nextPortfolio?.ethCostBasisUsd, 6300);

  const wd = applyAssetWithdrawal(p, 'PYUSD', 100, 1);
  assert.equal(wd.ok, true);
  assert.equal(wd.feeUsd, 1);
  assert.equal(wd.nextPortfolio?.pyusdBalance, 899);

  const badWd = applyAssetWithdrawal(p, 'BTC', 0.2, 45000);
  assert.equal(badWd.ok, false); // lacks network fee
});

test('W-OTP challenge enforces 6-digit match and expiration', () => {
  const ch = createWOtpChallenge('SWIFT Wire', '$1,000.00', 'Checking', 1000);
  assert.match(ch.code, /^\d{6}$/);
  assert.equal(verifyWOtpChallenge(ch, ch.code, 2000).ok, true);
  assert.equal(verifyWOtpChallenge(ch, '000000', 2000).ok, false);
  assert.equal(verifyWOtpChallenge(ch, ch.code, ch.expiresAtMs + 1).ok, false);
});

test('reference codes and CSV export include unified ledger fields', () => {
  const ref = generateReferenceCode('TEFX');
  assert.match(ref, /^TEFX-\d{6}-[0-9A-F]{6}$/);

  const csv = buildTransactionsCsv([
    {
      id: 'tx_1',
      ownerId: 'u1',
      type: 'wire_out',
      status: 'completed',
      amountUsd: 1000,
      btcAmount: 0,
      btcPriceUsd: 0,
      feeUsd: 25,
      displayCurrency: 'USD',
      displayAmount: 1000,
      method: 'SWIFT International Wire',
      destinationLabel: 'Cape Reserve',
      note: '=formula',
      asset: 'USD',
      accountRail: 'Checking',
      referenceCode: ref,
      wOtpVerified: true,
      createdAtMs: Date.UTC(2026, 11, 21),
    },
  ]);
  assert.match(csv, /Reference/);
  assert.match(csv, /W-OTP Verified/);
  assert.match(csv, /'=formula/); // CSV injection neutralized
  assert.match(csv, /,Yes,/);
});

test('flagship $8.026M checking + $404K profit totals and profit transfers are exact', () => {
  const flagship = makePortfolio({
    checkingBalanceUsd: 8_026_000,
    savingsBalanceUsd: 0,
    cashBalanceUsd: 0,
    profitBalanceUsd: 404_000,
    btcBalance: 0,
    costBasisUsd: 0,
    ethBalance: 0,
    ethCostBasisUsd: 0,
    pyusdBalance: 0,
  });
  const metrics = computePortfolioMetrics(flagship, {
    BTC: { priceUsd: 45000, change24hPct: 0, source: 'reference', updatedAtMs: 0 },
    ETH: { priceUsd: 2650, change24hPct: 0, source: 'reference', updatedAtMs: 0 },
    PYUSD: { priceUsd: 1, change24hPct: 0, source: 'reference', updatedAtMs: 0 },
  });
  assert.equal(metrics.totalFiatUsd, 8_026_000);
  assert.equal(metrics.profitBalanceUsd, 404_000);
  assert.equal(metrics.totalPortfolioUsd, 8_430_000);

  const claim = applyProfitClaim(flagship, 100_000, 'checking');
  assert.equal(claim.ok, true);
  assert.equal(claim.nextPortfolio?.checkingBalanceUsd, 8_126_000);
  assert.equal(claim.nextPortfolio?.profitBalanceUsd, 304_000);
  assert.equal(claim.nextPortfolio?.totalProfitClaimedUsd, 100_000);

  const over = applyProfitClaim(flagship, 500_000, 'checking');
  assert.equal(over.ok, false);
});

test('getCountdownParts splits remaining milliseconds into days/hours/minutes/seconds', () => {
  const now = 1_000_000;
  const delta = ((2 * 86400) + (5 * 3600) + (12 * 60) + 9) * 1000;
  const parts = getCountdownParts(now + delta, now);
  assert.equal(parts.expired, false);
  assert.equal(parts.days, 2);
  assert.equal(parts.hours, 5);
  assert.equal(parts.minutes, 12);
  assert.equal(parts.seconds, 9);

  const done = getCountdownParts(now - 5000, now);
  assert.equal(done.expired, true);
  assert.equal(done.days, 0);
});

test('applyPendingTxToPortfolio settles deposits, wires, and crypto vault requests accurately', () => {
  const base = makePortfolio({ checkingBalanceUsd: 5000, btcBalance: 0.5, costBasisUsd: 20000 });
  const dep = applyPendingTxToPortfolio(base, {
    id: 'tx_dep',
    ownerId: 'user_1',
    type: 'deposit',
    status: 'pending',
    amountUsd: 2500,
    btcAmount: 0,
    btcPriceUsd: 1,
    feeUsd: 0,
    displayCurrency: 'USD',
    displayAmount: 2500,
    method: 'Bank Transfer',
    destinationLabel: 'Private Checking',
    targetAccount: 'checking',
    note: '',
    createdAtMs: 1000,
  });
  assert.equal(dep.ok, true);
  assert.equal(dep.nextPortfolio?.checkingBalanceUsd, 7500);

  const wire = applyPendingTxToPortfolio(base, {
    id: 'tx_wire',
    ownerId: 'user_1',
    type: 'wire_out',
    status: 'pending',
    amountUsd: 1000,
    btcAmount: 0,
    btcPriceUsd: 1,
    feeUsd: 25,
    displayCurrency: 'USD',
    displayAmount: 1000,
    method: 'SWIFT International Wire',
    destinationLabel: 'External Bank',
    targetAccount: 'checking',
    note: '',
    createdAtMs: 2000,
  });
  assert.equal(wire.ok, true);
  assert.equal(wire.nextPortfolio?.checkingBalanceUsd, 3975);

  const btcDep = applyPendingTxToPortfolio(base, {
    id: 'tx_btc',
    ownerId: 'user_1',
    type: 'btc_deposit',
    status: 'pending',
    amountUsd: 4500,
    btcAmount: 0.1,
    btcPriceUsd: 45000,
    feeUsd: 0,
    displayCurrency: 'USD',
    displayAmount: 4500,
    method: 'BTC Network Deposit',
    destinationLabel: 'BTC Vault',
    note: '',
    createdAtMs: 3000,
  });
  assert.equal(btcDep.ok, true);
  assert.equal(btcDep.nextPortfolio?.btcBalance, 0.6);

  const badType = applyPendingTxToPortfolio(base, {
    id: 'tx_buy',
    ownerId: 'user_1',
    type: 'buy',
    status: 'pending',
    amountUsd: 500,
    btcAmount: 0.01,
    btcPriceUsd: 50000,
    feeUsd: 1.25,
    displayCurrency: 'USD',
    displayAmount: 500,
    method: 'Market Order',
    destinationLabel: 'BTC Vault',
    note: '',
    createdAtMs: 4000,
  });
  assert.equal(badType.ok, false);
});

