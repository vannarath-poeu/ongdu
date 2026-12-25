import assert from 'node:assert/strict';
import test from 'node:test';
import { player, rules } from './support/rules.mjs';

// Each row: player, final cash, change in the last round.
function rank(rows, isGameOver) {
  const players = rows.map(([id, cash]) => player(id, null, cash));
  const scores = rows.map(([playerId, , cashChange]) => ({
    playerId, playerName: playerId, pointsAgainst: {}, totalPoints: cashChange, cashChange,
  }));
  const before = structuredClone(scores);
  const result = rules.rankResults(players, scores, isGameOver);
  assert.deepEqual(scores, before, 'ranking must not reorder the scores it was given');
  return { order: result.scores.map(score => score.playerId), winners: result.winnerIds };
}

const LAST_ROUND = [['phoenix', 0, -9], ['dragon', 40, 12], ['you', 150, -3]];

test('the final screen crowns the richest player, not the winner of the last round', () => {
  assert.deepEqual(rank(LAST_ROUND, true), { order: ['you', 'dragon', 'phoenix'], winners: ['you'] });
});

test('between rounds the crown goes to the winner of that round', () => {
  assert.deepEqual(rank(LAST_ROUND, false), { order: ['dragon', 'you', 'phoenix'], winners: ['dragon'] });
  assert.deepEqual(rank([['a', 50, 0], ['b', 60, 0]], false).winners, [], 'nobody wins a drawn round');
});

test('players who tie for richest are all crowned, in any seat order', () => {
  const rows = [['a', 70, -5], ['b', -5, -10], ['c', 70, 15]];
  assert.deepEqual(rank(rows, true).winners.sort(), ['a', 'c']);
  assert.deepEqual(rank([...rows].reverse(), true).winners.sort(), ['a', 'c']);
  assert.equal(rank(rows, true).order.at(-1), 'b');
});
