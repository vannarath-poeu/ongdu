import assert from 'node:assert/strict';
import test from 'node:test';
import { cards } from './support/rules.mjs';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/ai.ts');
const { findBestArrangementsByEV, findBestArrangementsByEVFor10, chooseDiscardWithRisk } = load('lib/expected-value.ts');
const { findBestArrangementByDifficulty, chooseCardToDiscardByDifficulty } = load('lib/ai.ts');
const { checkBonuses, getCardsFromArrangement, validateArrangement } = load('lib/game-logic.ts');

const ids = hand => hand.map(card => card.id).sort();
const context = difficulty => ({
  difficulty, myCash: 1000, opponentCashes: [1000, 1000, 1000, 1000, 1000], startingCash: 1000, numOpponents: 5,
});

for (const [name, hand] of [
  ['four of a kind', '9h 9d 9c 9s 2d 3c 4h 5c 6d'],
  ['three wildcards', 'W W W 9s 2d 3c 4h 5c 6d'],
]) {
  test(`${name} is estimated at 10 points per opponent, less the rare draws`, () => {
    const results = findBestArrangementsByEV(cards(hand), 3, 4, 300);
    assert.equal(results.length, 4);
    for (const { arrangement, ev } of results) {
      assert.ok(validateArrangement(arrangement));
      // Sampled, so not always exactly 30: now and then an opponent has a special hand too.
      assert.ok(ev.totalEV > 24 && ev.totalEV <= 30, `${ev.totalEV}`);
      assert.ok(Math.abs(ev.topEV + ev.middleEV + ev.bottomEV - ev.totalEV) < 1e-9);
    }
  });
}

test('choosing a discard keeps four of a kind, even next to another three of a kind', () => {
  const ten = cards('9h 9d 9c 9s Kh Kd Kc 2h 3d 6c');
  assert.notEqual(chooseDiscardWithRisk(ten, 1000, [1000], 1000, 1, 50).rank, '9');
  const results = findBestArrangementsByEVFor10(ten, 1, 4, 50);
  assert.equal(results.length, 4);
  for (const { discardedCard } of results) assert.notEqual(discardedCard.rank, '9');
});

// The second hand has strong layers without the third wildcard, which could tempt a
// player to give one up.
const TEN_WITH_THREE_WILDS = ['W W W 2h 3d 5c 6s 8h 10d Kc', 'W W W Ah Ad Ac Kh Kd Kc 2s'];

for (const difficulty of ['easy', 'medium', 'hard']) {
  test(`${difficulty} AI keeps three wildcards and plays them as a special hand`, () => {
    for (const text of TEN_WITH_THREE_WILDS) {
      const ten = cards(text);
      const discard = chooseCardToDiscardByDifficulty(ten, context(difficulty));
      assert.equal(discard.isWild, false, `discarded a wildcard from ${text}`);

      const nine = ten.filter(card => card.id !== discard.id);
      const arrangement = findBestArrangementByDifficulty(nine, context(difficulty));
      assert.deepEqual(ids(getCardsFromArrangement(arrangement)), ids(nine));
      assert.equal(checkBonuses({ arrangement }).specialHandId, 'three-wildcards');
    }
  });
}

test('the helper keeps three wildcards when it recommends a discard', () => {
  for (const text of TEN_WITH_THREE_WILDS) {
    const results = findBestArrangementsByEVFor10(cards(text), 1, 4, 50);
    assert.equal(results.length, 4);
    for (const { discardedCard } of results) assert.equal(discardedCard.isWild, false);
  }
});
