import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/discard.ts');
const { getFaceUpDiscard } = load('lib/discard.ts');

const card = { id: '5-hearts', rank: '5', suit: 'hearts', isWild: false };
const players = ['human', 'ai-0', 'ai-1', 'ai-2', 'ai-3', 'ai-4'].map(id => ({ id }));
const state = { phase: 'arrangement', players, discardPile: [card], startingPlayerIndex: 0 };

test('the discard is shown with the starting player, human or AI', () => {
  for (const [startingPlayerIndex, player] of players.entries()) {
    assert.deepEqual(getFaceUpDiscard({ ...state, startingPlayerIndex }), { player, card });
  }
});

test('the discard is shown only while hands are arranged', () => {
  for (const phase of ['lobby', 'dealing', 'discard', 'reveal', 'scoring', 'gameOver']) {
    assert.equal(getFaceUpDiscard({ ...state, phase }), null, phase);
  }
});

test('nothing is shown in a round without a discard', () => {
  assert.equal(getFaceUpDiscard({ ...state, discardPile: [] }), null);
});
