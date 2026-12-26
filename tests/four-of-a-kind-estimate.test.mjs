import assert from 'node:assert/strict';
import test from 'node:test';
import { cards } from './support/rules.mjs';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/expected-value.ts');
const { findBestArrangementsByEV, chooseDiscardWithRisk } = load('lib/expected-value.ts');
const { validateArrangement } = load('lib/game-logic.ts');

test('four of a kind is estimated at 10 points per opponent, less the rare draws', () => {
  const results = findBestArrangementsByEV(cards('9h 9d 9c 9s 2d 3c 4h 5c 6d'), 3, 4, 300);
  assert.equal(results.length, 4);
  for (const { arrangement, ev } of results) {
    assert.ok(validateArrangement(arrangement));
    // Sampled, so not always exactly 30: now and then an opponent has a special hand too.
    assert.ok(ev.totalEV > 24 && ev.totalEV <= 30, `${ev.totalEV}`);
    assert.ok(Math.abs(ev.topEV + ev.middleEV + ev.bottomEV - ev.totalEV) < 1e-9);
  }
});

test('the hard discard keeps four of a kind', () => {
  const discard = chooseDiscardWithRisk(cards('9h 9d 9c 9s 2d 3c 4h 5c 6d 7s'), 1000, [1000], 1000, 1, 50);
  assert.notEqual(discard.rank, '9');
});
