import assert from 'node:assert/strict';
import test from 'node:test';
import { cards } from './support/rules.mjs';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/ai.ts');
const { rankDiscards, rankLayouts } = load('lib/expected-value.ts');
const { findBestArrangementByDifficulty, chooseCardToDiscardByDifficulty } = load('lib/ai.ts');
const { getSpecialHand, getBestDealtSpecialHand, getCardsFromArrangement, compareSpecialHands, validateArrangement } = load('lib/game-logic.ts');

const ids = hand => hand.map(card => card.id).sort();
const context = difficulty => ({ difficulty, numOpponents: 5 });

for (const [name, hand] of [
  ['four of a kind', '9h 9d 9c 9s 2d 3c 4h 5c 6d'],
  ['three wildcards', 'W W W 9s 2d 3c 4h 5c 6d'],
  ['Single Color', 'RJ 9h 2d 3d 4h 5h 6d Kd Kh'],
]) {
  test(`${name} is estimated at 10 points per opponent, less the rare losses`, () => {
    const results = rankLayouts(cards(hand), 3);
    for (const { arrangement, ev } of results) {
      assert.ok(validateArrangement(arrangement));
      // Sampled, so not always exactly 30: now and then an opponent has a higher four of a kind.
      assert.ok(ev.totalEV > 24 && ev.totalEV <= 30, `${ev.totalEV}`);
      assert.ok(Math.abs(ev.topEV + ev.middleEV + ev.bottomEV - ev.totalEV) < 1e-9);
    }
  });
}

test('choosing a discard keeps four of a kind, even next to another three of a kind', () => {
  const ten = cards('9h 9d 9c 9s Kh Kd Kc 2h 3d 6c');
  for (const { discardedCard } of rankDiscards(ten, 1).slice(0, 4)) assert.notEqual(discardedCard.rank, '9');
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
      assert.equal(getSpecialHand(arrangement).id, 'three-wildcards');
    }
  });
}

test('the helper keeps three wildcards when it recommends a discard', () => {
  for (const text of TEN_WITH_THREE_WILDS) {
    for (const { discardedCard } of rankDiscards(cards(text), 1).slice(0, 4)) assert.equal(discardedCard.isWild, false);
  }
});

// Without the 2h, three layers of 5 points. Without the 7s, nine red cards.
const BOOM_OR_SINGLE_COLOR = 'Jh Qh Kh Jd Qd Kd 7h 7d 2h 7s';

const best = (hand, difficulty) => findBestArrangementByDifficulty(cards(hand), context(difficulty));

for (const difficulty of ['easy', 'medium', 'hard']) {
  test(`${difficulty} AI plays the highest-paying Boom`, () => {
    for (const [hand, points] of [
      ['2h 3c 4d 9s 10h Jc 8d Ah Kc', 3],
      ['2h 3c 4d Jh Jd Qc 7h 7d 7c', 9],
      ['7h 7d 7c Js Qs Ks Ah Ad Ac', 15],
      ['2h 3h 4h 2c 3c 4c 9s 10d Jh', 7], // only 3 when the suits are mixed
    ]) {
      const arrangement = best(hand, difficulty);
      assert.equal(getSpecialHand(arrangement)?.points, points, hand);
      assert.ok(validateArrangement(arrangement), 'the weakest layer goes on top');
    }
  });

  test(`${difficulty} AI passes over a small Boom when ordinary layers are worth more`, () => {
    // The best Boom here pays 7. Three kings with three fours win more on average.
    const arrangement = best('4d 7h 9d 4h 4c Kc 2d Kh Ks', difficulty);
    assert.equal(getSpecialHand(arrangement), null);
    assert.ok(validateArrangement(arrangement));
  });

  test(`${difficulty} AI discards the card that leaves the best Boom`, () => {
    const ten = cards('2h 3c 4d Jh Jd Qc 7h 7d 7c 8s');
    assert.equal(chooseCardToDiscardByDifficulty(ten, context(difficulty)).id, '8-spades');
    // Four kings pay 10. Giving one up leaves a 15-point Boom.
    const fourOrBoom = cards('Kh Kd Kc Ks Qh Qd Qc Ah Ad Ac');
    assert.equal(chooseCardToDiscardByDifficulty(fourOrBoom, context(difficulty)).rank, 'K');
  });
}

for (const difficulty of ['easy', 'medium', 'hard']) {
  test(`${difficulty} AI discards the only card that leaves Single Color, and plays it`, () => {
    for (const [text, discarded] of [
      ['2h 4d 7h 9d Kd 10h 3d Qh 5d 8s', '8-spades'],
      ['2s 4c 7s 9c Kc 10s 3c Qs 5c 8h', '8-hearts'],
      ['RJ RBJ 7h 9d Kd 10h 3d Qh 5d 8s', '8-spades'],
      // The wrong Joker is the card to give up, however useful it is in a layer.
      ['BJ 4d 7h 9d Kd 10h 3d Qh Qd 5d', 'black-joker'],
      // Three Jokers pay the same, but Single Color ranks above them.
      ['RJ RBJ BJ 4c 7s 9c Kc 10s 3c Qs', 'red-joker'],
    ]) {
      const ten = cards(text);
      const discard = chooseCardToDiscardByDifficulty(ten, context(difficulty));
      assert.equal(discard.id, discarded, text);
      const nine = ten.filter(card => card.id !== discard.id);
      const arrangement = findBestArrangementByDifficulty(nine, context(difficulty));
      assert.deepEqual(ids(getCardsFromArrangement(arrangement)), ids(nine));
      assert.equal(getSpecialHand(arrangement).id, 'single-color');
    }
  });

  // The discard that is worth more wins, although Single Color ranks above every Boom.
  test(`${difficulty} AI gives up Single Color for a Boom of 15`, () => {
    const ten = cards(BOOM_OR_SINGLE_COLOR);
    const discard = chooseCardToDiscardByDifficulty(ten, context(difficulty));
    assert.equal(discard.id, '2-hearts');
    const nine = ten.filter(card => card.id !== discard.id);
    const boom = getSpecialHand(findBestArrangementByDifficulty(nine, context(difficulty)));
    assert.equal(boom.id, 'boom');
    assert.equal(boom.points, 15);
  });
}

test('the helper gives up Single Color for a Boom of 15 and can name what it gave up', () => {
  const ten = cards(BOOM_OR_SINGLE_COLOR);
  const [{ arrangement, discardedCard }] = rankDiscards(ten, 5);
  assert.equal(discardedCard.id, '2-hearts');
  const boom = getSpecialHand(arrangement);
  assert.equal(boom.points, 15);
  const givenUp = getBestDealtSpecialHand(ten);
  assert.equal(givenUp.id, 'single-color');
  assert.equal(compareSpecialHands(givenUp, boom), 1, 'Single Color still beats the Boom when they meet');
  assert.equal(getBestDealtSpecialHand(cards('2h 3c 4d Jh Jd Qc 7h 7d 7c 8s')), null);
});

test('the helper recommends the discard that leaves Single Color', () => {
  for (const { arrangement, discardedCard } of rankDiscards(cards('BJ 4d 7h 9d Kd 10h 3d Qh Qd 5d'), 1).slice(0, 4)) {
    assert.equal(discardedCard.id, 'black-joker');
    assert.equal(getSpecialHand(arrangement).id, 'single-color');
  }
});
