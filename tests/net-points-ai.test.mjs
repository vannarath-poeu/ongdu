import assert from 'node:assert/strict';
import test from 'node:test';
import { cards } from './support/rules.mjs';
import { loadTypeScript } from './support/load-typescript.mjs';

// The searches sample random opponents. Every hand here is clear-cut, so the answer
// does not depend on the sample.
const { load } = loadTypeScript('lib/ai.ts');
const { rankDiscards, rankLayouts } = load('lib/expected-value.ts');
const { findBestArrangementByDifficulty, chooseCardToDiscardByDifficulty, findBestHand } = load('lib/ai.ts');
const { validateArrangement } = load('lib/game-logic.ts');

const names = layer => layer.cards.map(card => (card.isWild ? 'Joker' : card.rank)).sort().join(' ');
const THREE_ACES = 'A A Joker';

// The old search counted only points won. It broke up the aces to make a suited 7.
const ACES = '5c Ac 7h Ad 6d Kd 8c 8s W';

test('Best Hand and the helper keep three aces at the bottom', () => {
  const hand = cards(ACES);
  for (const arrangement of [findBestHand(hand, 3), rankLayouts(hand, 3)[0].arrangement]) {
    assert.equal(names(arrangement.bottom), THREE_ACES);
    assert.equal(names(arrangement.middle), '5 6 8');
    assert.equal(names(arrangement.top), '7 8 K');
  }
});

for (const difficulty of ['medium', 'hard']) {
  const context = { difficulty, numOpponents: 3 };

  test(`${difficulty} AI keeps three aces at the bottom`, () => {
    const arrangement = findBestArrangementByDifficulty(cards(ACES), context);
    assert.equal(names(arrangement.bottom), THREE_ACES);
    assert.ok(validateArrangement(arrangement));
  });

  test(`${difficulty} AI makes its own discard, not Easy's`, () => {
    // Easy gives up the 4h for a higher total. Keeping 4h 5h 9h makes the top layer
    // pay 3 points instead of 1, and costs almost nothing when it loses.
    const ten = cards('W W 5d 9h 4h 5h Ac 10c 10s As');
    assert.equal(chooseCardToDiscardByDifficulty(ten, { difficulty: 'easy', numOpponents: 5 }).id, '4-hearts');
    assert.equal(chooseCardToDiscardByDifficulty(ten, { difficulty, numOpponents: 5 }).id, '5-diamonds');
  });
}

test('the helper keeps three aces when it recommends a discard', () => {
  const ten = cards(`${ACES} 2s`);
  const results = rankDiscards(ten, 5);
  assert.equal(names(results[0].arrangement.bottom), THREE_ACES);
  assert.equal(new Set(results.map(({ discardedCard }) => discardedCard.id)).size, 10, 'every discard is considered');
});

test('the value of a layout is points won minus points lost', () => {
  const weak = rankLayouts(cards('2h 2d 4c 4s 6h 8d 10c Jh Qd'), 3);
  assert.ok(weak[0].ev.totalEV < 0, 'a weak hand loses points on average');
  assert.ok(rankLayouts(cards(ACES), 3)[0].ev.totalEV > 0);
  for (const { ev } of weak) {
    // Three opponents can each take at most 15 points from ordinary layers.
    assert.ok(ev.totalEV > -45 && ev.totalEV < 45);
    assert.ok(Math.abs(ev.topEV + ev.middleEV + ev.bottomEV - ev.totalEV) < 1e-9);
  }
});

test('a hand of the wrong size has no layouts to rank', () => {
  assert.deepEqual(rankLayouts(cards('2h 3h'), 1), []);
  assert.deepEqual(rankDiscards(cards(ACES), 1), []);
});
