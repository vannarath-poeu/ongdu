import assert from 'node:assert/strict';
import test from 'node:test';
import { player, rules } from './support/rules.mjs';

// Final cash by seat -> each player's place and icon.
function standings(...cash) {
  const players = cash.map((amount, i) => player(`p${i}`, null, amount));
  return {
    places: players.map(p => rules.getPlace(players, p)),
    icons: players.map(p => rules.getFinalIcon(players, p)),
  };
}

test('the richest player wins, and only bankrupt players get the trash can', () => {
  assert.deepEqual(standings(0, 40, 150), { places: [3, 2, 1], icons: ['bankrupt', null, 'winner'] });
});

test('everyone at zero or less is bankrupt, whether human or not', () => {
  assert.deepEqual(standings(-3, 129, 0, 66), { places: [4, 1, 3, 2], icons: ['bankrupt', 'winner', 'bankrupt', null] });
});

test('players who tie for richest all win, and ties share a place', () => {
  assert.deepEqual(standings(70, -5, 70, 20, 20), { places: [1, 5, 1, 3, 3], icons: ['winner', 'bankrupt', 'winner', null, null] });
});

test('a winner without cash still gets the winner icon', () => {
  assert.deepEqual(standings(0, -4).icons, ['winner', 'bankrupt']);
});
