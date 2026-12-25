import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/expected-value.ts');
const { getRemainingDeck } = load('lib/expected-value.ts');

const ordinary = [['2', 'hearts'], ['3', 'clubs'], ['4', 'diamonds'], ['9', 'spades'], ['10', 'hearts'], ['J', 'clubs'], ['K', 'clubs']]
  .map(([rank, suit], i) => ({ id: `scan-${i}`, rank, suit, isWild: false }));
const wild = id => ({ id, rank: 'WILD', suit: 'wild', isWild: true });

for (const [source, wildcardIds] of Object.entries({
  dealt: ['wild-1', 'wild-3'],
  typed: ['wild-parse-1700000000000-7', 'wild-parse-1700000000000-8'],
  scanned: ['scan-7', 'scan-8'],
  // The picker numbers a wildcard by how many are held, so removing the first
  // of two and adding another gives two that are both number 2.
  'picked, removed and picked again': ['wild-2-1700000000000', 'wild-2-1700000005000'],
})) {
  test(`nine cards with two wildcards leave 46 cards and one wildcard: ${source}`, () => {
    const remaining = getRemainingDeck([...ordinary, ...wildcardIds.map(wild)]);
    assert.equal(remaining.length, 46);
    assert.equal(remaining.filter(card => card.isWild).length, 1);
    for (const held of ordinary) {
      assert.ok(!remaining.some(card => card.rank === held.rank && card.suit === held.suit), `${held.rank} ${held.suit}`);
    }
  });
}

test('holding no wildcards or all three leaves three or none', () => {
  const wildcardsLeft = hand => getRemainingDeck(hand).filter(card => card.isWild).length;
  assert.equal(wildcardsLeft(ordinary), 3);
  assert.equal(wildcardsLeft([...ordinary, ...['x', 'y', 'z'].map(wild)]), 0);
});
