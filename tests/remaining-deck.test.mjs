import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/expected-value.ts');
const { getRemainingDeck } = load('lib/expected-value.ts');

const ordinary = [['2', 'hearts'], ['3', 'clubs'], ['4', 'diamonds'], ['9', 'spades'], ['10', 'hearts'], ['J', 'clubs'], ['K', 'clubs']]
  .map(([rank, suit], i) => ({ id: `scan-${i}`, rank, suit, isWild: false }));
const joker = (suit, id = suit) => ({ id, rank: 'WILD', suit, isWild: true });
const JOKERS = ['red-joker', 'black-joker', 'red-black-joker'];
const jokersLeft = hand => getRemainingDeck(hand).filter(card => card.isWild).map(card => card.suit);

// Dealt, typed and picked Jokers have the ID of the deck. Scanned ones do not.
for (const [source, idOf] of Object.entries({ dealt: suit => suit, scanned: suit => `scan-${suit}-7` })) {
  test(`the deck left over lacks exactly the Jokers and cards that are held: ${source}`, () => {
    for (const left of JOKERS) {
      const held = JOKERS.filter(suit => suit !== left);
      const hand = [...ordinary, ...held.map(suit => joker(suit, idOf(suit)))];
      const remaining = getRemainingDeck(hand);
      assert.equal(remaining.length, 46);
      assert.deepEqual(jokersLeft(hand), [left]);
      assert.deepEqual(jokersLeft([...ordinary, joker(left, idOf(left))]), held);
      for (const card of ordinary) {
        assert.ok(!remaining.some(({ rank, suit }) => rank === card.rank && suit === card.suit), `${card.rank} ${card.suit}`);
      }
    }
  });
}

test('holding no Jokers or all three leaves three or none', () => {
  assert.deepEqual(jokersLeft(ordinary), JOKERS);
  assert.deepEqual(jokersLeft([...ordinary, ...JOKERS.map(suit => joker(suit))]), []);
});
