import assert from 'node:assert/strict';
import test from 'node:test';
import { LIMITS } from '../types/broker';
import {
  HISTORICAL_SEED_PREFIX,
  JOHN_PADULA_TWO_TX_COUNT,
  JOHN_REGULAR_TX_COUNT,
  buildJohnPadulaTwoTxHistory,
  buildJohnRegularHistory,
  compute2026CutoffMs,
  isJohnPadulaClient,
} from './johnRegularHistory';

test('buildJohnPadulaTwoTxHistory creates exactly 2 entries (Dec 2025 + Aug 2026)', () => {
  const dec22_2026 = Date.UTC(2026, 11, 22, 16, 22, 0, 0);
  const txs = buildJohnPadulaTwoTxHistory('uid-john-padula', 'USD', dec22_2026);

  assert.equal(txs.length, JOHN_PADULA_TWO_TX_COUNT);
  assert.equal(txs.length, 2);

  for (const tx of txs) {
    assert.ok(tx.id.startsWith(HISTORICAL_SEED_PREFIX));
    assert.equal(tx.ownerId, 'uid-john-padula');
    assert.equal(tx.status, 'completed');
    assert.ok(tx.note.includes('John Padula'));
    assert.ok(tx.method.length <= LIMITS.method);
    assert.ok(tx.destinationLabel.length <= LIMITS.destinationLabel);
    assert.ok(tx.note.length <= LIMITS.note);
    assert.ok((tx.referenceCode || '').length <= LIMITS.referenceCode);
  }

  // Sorted newest first: 2026 (Aug 2026, 4 months back) then 2025 (Dec 2025)
  assert.equal(new Date(txs[0].createdAtMs).getUTCFullYear(), 2026);
  assert.equal(new Date(txs[0].createdAtMs).getUTCMonth(), 7); // August
  assert.equal(new Date(txs[1].createdAtMs).getUTCFullYear(), 2025);
  assert.equal(new Date(txs[1].createdAtMs).getUTCMonth(), 11); // December
});

test('buildJohnRegularHistory uses John Padula and spans 2020-2025 + 2026 4 months back', () => {
  const dec22_2026 = Date.UTC(2026, 11, 22, 16, 22, 0, 0);
  const txs = buildJohnRegularHistory('uid-john-padula', 'USD', dec22_2026);

  assert.equal(txs.length, JOHN_REGULAR_TX_COUNT);
  assert.equal(txs.length, 91);

  const ids = new Set(txs.map((t) => t.id));
  assert.equal(ids.size, txs.length, 'every transaction ID must be unique');

  const years = new Map<number, number>();
  for (const tx of txs) {
    assert.ok(tx.id.startsWith(HISTORICAL_SEED_PREFIX));
    assert.equal(tx.ownerId, 'uid-john-padula');
    assert.equal(tx.status, 'completed');
    assert.ok(!tx.note.includes('John Regular'));
    assert.ok(tx.method.length >= 1 && tx.method.length <= LIMITS.method);
    assert.ok(tx.destinationLabel.length <= LIMITS.destinationLabel);
    assert.ok(tx.note.length <= LIMITS.note);
    assert.ok((tx.accountRail || '').length <= LIMITS.accountRail);
    assert.ok((tx.referenceCode || '').length <= LIMITS.referenceCode);

    const y = new Date(tx.createdAtMs).getUTCFullYear();
    years.set(y, (years.get(y) || 0) + 1);
  }

  for (const y of [2020, 2021, 2022, 2023, 2024, 2025]) {
    assert.equal(years.get(y), 14, `expected 14 entries in ${y}`);
  }
  assert.equal(years.get(2026), 7, 'expected 7 transfers in 2026');

  const txs2026 = txs.filter((t) => t.id.includes('_2026_'));
  const max2026 = Math.max(...txs2026.map((t) => t.createdAtMs));
  assert.ok(max2026 <= compute2026CutoffMs(dec22_2026));
  assert.equal(new Date(max2026).getUTCMonth(), 7);
});

test('isJohnPadulaClient matches John Padula spellings safely', () => {
  assert.equal(isJohnPadulaClient('John Padula', '', ''), true);
  assert.equal(isJohnPadulaClient('J. P.', 'john.padula', ''), true);
  assert.equal(isJohnPadulaClient('Account', '', 'johnpadula@example.com'), true);
  assert.equal(isJohnPadulaClient('Alice Smith', 'alice', 'alice@example.com'), false);
});
