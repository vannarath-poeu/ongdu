import assert from 'node:assert/strict';
import test from 'node:test';
import { cards } from './support/rules.mjs';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/expected-value.ts');
const { findBestArrangementsByEV, findBestArrangementsByEVFor10, chooseDiscardWithRisk } = load('lib/expected-value.ts');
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

test('choosing a discard keeps four of a kind, even next to another three of a kind', () => {
  const ten = cards('9h 9d 9c 9s Kh Kd Kc 2h 3d 6c');
  assert.notEqual(chooseDiscardWithRisk(ten, 1000, [1000], 1000, 1, 50).rank, '9');
  const results = findBestArrangementsByEVFor10(ten, 1, 4, 50);
  assert.equal(results.length, 4);
  for (const { discardedCard } of results) assert.notEqual(discardedCard.rank, '9');
});
