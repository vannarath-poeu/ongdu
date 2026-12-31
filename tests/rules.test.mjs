import assert from 'node:assert/strict';
import test from 'node:test';
import { arrange, cards, HandType, layers, player, rules } from './support/rules.mjs';

// Cards are written as rank + suit (h, d, c, s). W is a wildcard.
// Each row: hand, type, points when it wins, result against, other hand.
const {
  THREE_OF_KIND_PURE: PURE_TRIPLE,
  STRAIGHT_FLUSH_JQK: STRAIGHT_FLUSH,
  THREE_OF_KIND_WILD: WILD_TRIPLE,
  STRAIGHT_FLUSH_JQK_WILD: WILD_STRAIGHT_FLUSH,
  THREE_FACE_CARDS: FACES,
  SUM_MODULO: SUM,
} = HandType;

const HANDS = [
  // Three of a kind without wildcards. Aces are high.
  ['2h 2d 2c',    PURE_TRIPLE,    5, 'beats',    'Jh Qh Kh'],
  ['Ah Ad Ac',    PURE_TRIPLE,    5, 'beats',    'Kh Kd Kc'],
  ['Kh Kd Kc',    PURE_TRIPLE,    5, 'beats',    'Qh Qd Qc'],
  ['10h 10d 10c', PURE_TRIPLE,    5, 'loses to', 'Jh Jd Jc'],
  ['2h 2d 2c',    PURE_TRIPLE,    5, 'beats',    'W Ah Ad'],

  // J-Q-K of one suit without wildcards. All of these tie.
  ['Jh Qh Kh',    STRAIGHT_FLUSH, 5, 'ties',     'Js Qs Ks'],
  ['Jh Qh Kh',    STRAIGHT_FLUSH, 5, 'beats',    'Js Qd Kc'],
  ['Kd Jd Qd',    STRAIGHT_FLUSH, 5, 'beats',    'W Ah As'],
  ['Jh Qh Kh',    STRAIGHT_FLUSH, 5, 'beats',    'W Js Qs'],
  ['Jh Qh Kh',    STRAIGHT_FLUSH, 5, 'loses to', '2h 2d 2c'],

  // Three of a kind with one or two wildcards. The same rank ties.
  ['W 2h 2d',     WILD_TRIPLE,    5, 'beats',    'Kh Kd Qc'],
  ['W 2h 2d',     WILD_TRIPLE,    5, 'beats',    'Jh Qd Kc'],
  ['W Ah Ad',     WILD_TRIPLE,    5, 'beats',    'W Kh Kd'],
  ['W W 3h',      WILD_TRIPLE,    5, 'beats',    'W 2h 2d'],
  ['W 7h 7d',     WILD_TRIPLE,    5, 'ties',     'W W 7c'],
  ['W W Ah',      WILD_TRIPLE,    5, 'loses to', '2h 2d 2c'],
  // Two wildcards never make J-Q-K.
  ['W W Kh',      WILD_TRIPLE,    5, 'ties',     'W Kd Kc'],
  ['W W Kh',      WILD_TRIPLE,    5, 'loses to', 'W Ah Ad'],
  ['W W Kh',      WILD_TRIPLE,    5, 'loses to', 'Js Qs Ks'],
  ['W Jh Jd',     WILD_TRIPLE,    5, 'beats',    'Kh Kd Qs'],

  // J-Q-K of one suit completed by a wildcard. All of these tie.
  ['W Jh Qh',     WILD_STRAIGHT_FLUSH, 5, 'ties',     'W Qs Ks'],
  ['W Jh Kh',     WILD_STRAIGHT_FLUSH, 5, 'ties',     'W Jh Qh'],
  ['W Jh Qh',     WILD_STRAIGHT_FLUSH, 5, 'loses to', 'W 2h 2d'],
  ['W Qh Kh',     WILD_STRAIGHT_FLUSH, 5, 'beats',    'Jh Jd Qc'],
  ['W Qh Kh',     WILD_STRAIGHT_FLUSH, 5, 'beats',    'Js Qd Kc'],
  ['W Qh Kh',     WILD_STRAIGHT_FLUSH, 5, 'loses to', '2h 2d 2c'],

  // Three face cards all tie, J-Q-K of mixed suits included. An ace or a ten is
  // not a face card.
  ['Jh Jd Qc',    FACES,          3, 'ties',     'Kh Kd Qs'],
  ['Jh Qd Kc',    FACES,          3, 'ties',     'Js Jc Qh'],
  ['W Qh Ks',     FACES,          3, 'ties',     'Jh Jd Qc'],
  ['W Jh Qd',     FACES,          3, 'ties',     'Js Qh Kd'],
  ['Jh Jd Qc',    FACES,          3, 'beats',    '2h 3d 4c'],
  ['Kh Kd Jc',    FACES,          3, 'loses to', 'W 2h 2d'],
  ['Jh Qd Kc',    FACES,          3, 'loses to', '2h 2d 2c'],
  ['Qh Kd Ac',    SUM,            1, 'loses to', 'Jh Jd Qc'],
  ['10h Jd Qc',   SUM,            1, 'loses to', 'Jh Js Qd'],

  // Last digit of the sum. Nine is best and zero is worst. Aces count 1, faces 10.
  ['2h 3d 4c',    SUM,            1, 'beats',    '8h Kd Qc'],
  ['2h 3d 4c',    SUM,            1, 'beats',    '10h 5d 5c'],
  ['9h 9d Ac',    SUM,            1, 'ties',     '2h 3d 4c'],
  ['10h 5d 5c',   SUM,            1, 'loses to', 'Ah 10d Kc'],
  ['Ah 2d 3c',    SUM,            1, 'loses to', '2h 2d 3s'],
  ['Kh Kd 9c',    SUM,            1, 'beats',    'Qh Kc 8d'],
  ['Kh Kd 5c',    SUM,            1, 'ties',     '10h 2d 3c'],

  // One suit pays more, but does not make the hand stronger.
  ['2h 3h 4h',    SUM,            3, 'ties',     '2s 3d 4c'],
  ['7h 8h 9h',    SUM,            3, 'loses to', '2h 3d Kc'],
  ['Jh Qh Ah',    SUM,            3, 'ties',     'Js Qd Ac'],

  // Zero is a legal hand, and the smallest.
  ['5h 5d Kc',    SUM,            1, 'ties',     'Jh Qd 10c'],
  ['5h 5d Kc',    SUM,            1, 'loses to', 'Ah Kd Qc'],

  // Any other hand with a wildcard is nine. The wildcard takes the others' suit.
  ['W 2h 5d',     SUM,            1, 'beats',    '3h 5c Kd'],
  ['W Kh 5d',     SUM,            1, 'ties',     '2h 3d 4c'],
  ['W 2h 5d',     SUM,            1, 'loses to', 'Jh Jd Qc'],
  ['W 2h 5h',     SUM,            3, 'ties',     '2s 3d 4c'],
  ['W Kh Ah',     SUM,            3, 'beats',    '3h 5c Kd'],
];

const RESULTS = { beats: 1, ties: 0, 'loses to': -1 };

function checkHands(label, rows) {
  for (const [hand, type, points, result, other] of rows) {
    test(`${label}: ${hand} is ${HandType[type]} for ${points}, and ${result} ${other}`, () => {
      const mine = rules.evaluateHand(cards(hand));
      const theirs = rules.evaluateHand(cards(other));
      assert.equal(HandType[mine.type], HandType[type]);
      assert.equal(rules.getHandPoints(mine), points);
      assert.equal(Math.sign(rules.compareHands(mine, theirs)), RESULTS[result]);
      assert.equal(Math.sign(rules.compareHands(theirs, mine)), 0 - RESULTS[result]);
    });
  }
}
checkHands('hand', HANDS);

// Arrangements are written top / middle / bottom.
const TRIPLE_BOTTOM   = '2h 2d 9c / Jh Jd Qc / 7h 7d 7c';    // 3, faces, triple
const STRAIGHT_BOTTOM = '3h 4d Ac / 5h 6d 8c / Js Qs Ks';    // 8, 9, straight flush
const ALL_NINES       = '2h 3c 4d / 9s 10h Jc / 8d Ah Kc';
const FOUR_NINES      = '9h 2d 3c / 9d 4h 2s / 9c 9s Kd';    // 4, 5, 8
const ILLEGAL_FOUR_NINES = '9h 9d 9c / 9s 2d 3c / 4h 5c 6d'; // triple on top
const THREE_WILDS     = 'W 3d Kc / W 5s 6h / W 8c 8d';       // 9, 9, triple
const ILLEGAL_THREE_WILDS = 'W W W / 2h 3d 5c / 4s 6h Kd';   // wildcards on top
const FOUL            = 'Kh Kd Kc / 2c 3s 5c / 4h 4s 6h';    // triple on top
const OTHER_FOUL      = '3d 5d 6c / 8h 8s 8d / 10c 10d 4c';  // triple in the middle

const points = (a, b) => {
  const result = rules.compareArrangements(player('a', a && layers(a)), player('b', b && layers(b)));
  return [result.player1TotalPoints, result.player2TotalPoints];
};
// Checks the matchup from both sides of the table.
function checkMatchup(a, b, expected) {
  assert.deepEqual(points(a, b), expected);
  assert.deepEqual(points(b, a), [...expected].reverse());
}

test('each layer pays its winner the value of the winning hand', () => {
  // Top: 8 beats 3 for 1. Middle: faces beat 9 for 3. Bottom: triple beats straight flush for 5.
  checkMatchup(TRIPLE_BOTTOM, STRAIGHT_BOTTOM, [8, 1]);
  const { layerComparisons } = rules.compareArrangements(
    player('a', layers(TRIPLE_BOTTOM)), player('b', layers(STRAIGHT_BOTTOM)));
  assert.deepEqual(layerComparisons.map(({ layer, winner }) => [layer, winner]), [['top', 'b'], ['middle', 'a'], ['bottom', 'a']]);
});

test('tied layers pay nobody, and a losing one-suit hand earns no bonus', () => {
  // Top: 5 ties 5. Middle: one-suit 6 loses to a mixed 7 for 1. Bottom: 9 beats 8,
  // for 1 when the nine is of mixed suits and for 3 when it is one suit.
  const other = '2s 3h Kd / Ah 2d 4c / Kh Qd 8c';
  checkMatchup('2h 3d Kc / Ac 2c 3c / 4d 5s Qs', other, [1, 1]);
  checkMatchup('2h 3d Kc / Ac 2c 3c / 4s 5s Qs', other, [3, 1]);
});

test('layers must not get weaker from top to bottom', () => {
  const legal = text => rules.validateArrangement(layers(text));
  assert.equal(legal(TRIPLE_BOTTOM), true);
  assert.equal(legal(ALL_NINES), true, 'equal layers are legal');
  assert.equal(legal('4h Ad Kd / 2h Ac Kc / 7h 7d 7c'), false, 'top 5 above middle 3');
  assert.equal(legal('2h Ac Kc / 7h 7d 7c / 4h Ad Kd'), false, 'middle triple above bottom 5');
  assert.equal(legal(FOUL), false);
  assert.equal(legal(OTHER_FOUL), false);
});

test('unfinished arrangements are not legal', () => {
  const unfinished = layers(TRIPLE_BOTTOM);
  unfinished.top.cards[1] = null;
  assert.equal(rules.validateArrangement(unfinished), false);
  assert.equal(rules.validateArrangement(rules.createEmptyArrangement()), false);
});

test('a foul loses 10 points, and two fouls cancel out', () => {
  checkMatchup(STRAIGHT_BOTTOM, FOUL, [10, 0]);
  checkMatchup(FOUL, OTHER_FOUL, [0, 0]);
  checkMatchup(STRAIGHT_BOTTOM, null, [10, 0]); // no arrangement at all
  checkMatchup(FOUL, null, [0, 0]);
});

const specialHand = text => {
  const p = player('a', layers(text));
  const { isSpecialHand, specialHandId } = rules.checkBonuses(p);
  assert.equal(isSpecialHand, rules.hasSpecialHand(p), 'the label and the score disagree about special hands');
  return specialHandId;
};

test('special hands are three layers of nine, four of a kind anywhere, or all three wildcards', () => {
  assert.equal(specialHand(ALL_NINES), 'all-nines');
  assert.equal(specialHand(FOUR_NINES), 'four-of-a-kind');
  assert.equal(specialHand(THREE_WILDS), 'three-wildcards');
  assert.equal(specialHand('W 3d Kc / W 5s 6h / 7h 8c 8d'), null, 'two wildcards are not enough');
  assert.equal(specialHand(TRIPLE_BOTTOM), null);
  assert.equal(specialHand('2h 3c 3d / 9s 10h Jc / 8d Ah Kc'), null, 'one layer is only 8');
  assert.equal(specialHand('2h 3c 4d / 9s 10h Jc / W 8d Kc'), null, 'one nine needs a wildcard');
});

test('better hands count towards all nines', () => {
  assert.equal(specialHand('2h 3c 4d / Jh Qd Kc / 5h 5d 5c'), 'all-nines');
});

test('a wildcard does not complete four of a kind', () => {
  assert.equal(specialHand('9h 2d 3c / 9d 4h 2s / W 9c Kd'), null);
});

test('a special hand wins exactly 10 points, and two special hands cancel out', () => {
  // Compared layer by layer, FOUR_NINES would lose to TRIPLE_BOTTOM.
  checkMatchup(FOUR_NINES, TRIPLE_BOTTOM, [10, 0]);
  checkMatchup(ALL_NINES, TRIPLE_BOTTOM, [10, 0]);
  checkMatchup(ALL_NINES, FOUR_NINES, [0, 0]);
  checkMatchup(ALL_NINES, FOUL, [10, 0]);
});

test('four of a kind wins in any layer order and is never a foul', () => {
  assert.equal(rules.validateArrangement(layers(ILLEGAL_FOUR_NINES)), false);
  assert.equal(rules.isFoul(player('a', layers(ILLEGAL_FOUR_NINES))), false);
  assert.equal(specialHand(ILLEGAL_FOUR_NINES), 'four-of-a-kind');
  checkMatchup(ILLEGAL_FOUR_NINES, STRAIGHT_BOTTOM, [10, 0]);
  checkMatchup(ILLEGAL_FOUR_NINES, FOUL, [10, 0]);
  checkMatchup(ILLEGAL_FOUR_NINES, null, [10, 0]);
  checkMatchup(ILLEGAL_FOUR_NINES, ALL_NINES, [0, 0]);
  checkMatchup(ILLEGAL_FOUR_NINES, '5h 5d 5c / 5s 2h 3h / 4d 6c 7s', [0, 0]);
});

test('three wildcards win in any layer order and are never a foul', () => {
  const [w1, w2, w3, ...others] = cards('W W W 2h 3d 5c 4s 6h Kd');
  let illegal = 0;
  // Every way to place the wildcards among the nine slots.
  for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) for (let c = b + 1; c < 9; c++) {
    const nine = [...others];
    nine.splice(a, 0, w1);
    nine.splice(b, 0, w2);
    nine.splice(c, 0, w3);
    const p = player('a', arrange(nine));
    if (!rules.validateArrangement(p.arrangement)) illegal++;
    assert.equal(rules.isFoul(p), false);
    assert.equal(rules.checkBonuses(p).specialHandId, 'three-wildcards');
    assert.equal(rules.compareArrangements(p, player('b', layers(STRAIGHT_BOTTOM))).player1TotalPoints, 10);
  }
  assert.ok(illegal > 0, 'none of these broke the layer order');
});

test('three wildcards win 10 points, and draw with any other special hand', () => {
  for (const hand of [THREE_WILDS, ILLEGAL_THREE_WILDS]) {
    checkMatchup(hand, TRIPLE_BOTTOM, [10, 0]);
    checkMatchup(hand, FOUL, [10, 0]);
    checkMatchup(hand, null, [10, 0]);
    checkMatchup(hand, FOUR_NINES, [0, 0]);
    checkMatchup(hand, ILLEGAL_FOUR_NINES, [0, 0]);
    checkMatchup(hand, ALL_NINES, [0, 0]);
  }
  const players = [ILLEGAL_THREE_WILDS, STRAIGHT_BOTTOM, FOUL].map((text, i) => player(`p${i}`, layers(text)));
  assert.deepEqual(rules.calculateRoundScores(players).map(score => score.cashChange), [20, 0, -20]);
});

test('four of a kind keeps its name when every layer is also nine or better', () => {
  assert.equal(specialHand('9h 9d 9c / Jh Qh Kh / 9s 2d 8c'), 'four-of-a-kind');
});

test('all nines arranged illegally is still a foul', () => {
  const illegalAllNines = '5h 5d 5c / 9s 10h Jc / 8d Ah Kc';
  assert.equal(specialHand(illegalAllNines), 'all-nines');
  checkMatchup(illegalAllNines, STRAIGHT_BOTTOM, [0, 10]);
});

test('a round pays an illegally arranged four of a kind from every opponent', () => {
  const players = [
    player('a', layers(ILLEGAL_FOUR_NINES)), player('b', layers(STRAIGHT_BOTTOM)), player('c', layers(FOUL))];
  const scores = rules.calculateRoundScores(players);
  assert.deepEqual(scores.map(score => score.cashChange), [20, 0, -20]);
  assert.deepEqual(rules.applyRoundScores(players, scores).map(p => p.cash), [120, 100, 80]);
});

test('cards that are not placed fill the empty slots, each exactly once', () => {
  const hand = cards('9h 2d W 9d 4h 2s 9c 9s Kd');
  const placedAs = {
    none: rules.createEmptyArrangement(),
    some: { top: { cards: [null, hand[8], null] }, middle: { cards: [null, null, null] }, bottom: { cards: [hand[0], null, hand[2]] } },
    all: layers('9c 9s Kd / 9d 4h 2s / 9h 2d W'),
  };
  for (const [label, placed] of Object.entries(placedAs)) {
    const before = structuredClone(placed);
    const filled = rules.fillArrangement(placed, hand);
    const ids = rules.getCardsFromArrangement(filled).map(card => card.id);
    assert.deepEqual([...ids].sort(), hand.map(card => card.id).sort(), label);
    for (const layer of ['top', 'middle', 'bottom']) {
      assert.equal(filled[layer].cards.length, 3, label);
      placed[layer].cards.forEach((card, i) => card && assert.equal(filled[layer].cards[i], card, `${label}: a placed card moved`));
    }
    assert.deepEqual(placed, before, 'filling must not change the arrangement it was given');
  }
});

const table = () => [
  player('a', layers(TRIPLE_BOTTOM), 20),
  player('b', layers(STRAIGHT_BOTTOM), 20),
  player('c', layers(FOUL), 20),
];

test('a round adds up every matchup and moves one dollar per point', () => {
  const players = table();
  const before = structuredClone(players);
  const scores = rules.calculateRoundScores(players);
  assert.deepEqual(scores.map(score => [score.playerId, score.pointsAgainst, score.totalPoints, score.cashChange]), [
    ['a', { b: 7, c: 10 }, 17, 17],
    ['b', { a: -7, c: 10 }, 3, 3],
    ['c', { a: -10, b: -10 }, -20, -20],
  ]);
  assert.deepEqual(rules.applyRoundScores(players, scores).map(p => p.cash), [37, 23, 0]);
  assert.deepEqual(players, before, 'scoring must not change the players it was given');
});

test('reaching zero or less is bankruptcy and ends the game', () => {
  const settle = cashChange => rules.applyRoundScores(
    [player('a', null, 10), player('b', null, 10)], [{ playerId: 'a', cashChange }]);
  for (const [cashChange, cash, bankrupt] of [[-9, 1, false], [-10, 0, true], [-11, -1, true]]) {
    const players = settle(cashChange);
    assert.equal(players[0].cash, cash);
    assert.equal(players[0].isBankrupt, bankrupt);
    assert.equal(players[1].cash, 10, 'a player without a score keeps their cash');
    assert.equal(rules.shouldGameEnd(players), bankrupt);
  }
});

test('bankrupt players are left out of scoring', () => {
  const players = table();
  players[2] = player('c', layers(FOUL), 0);
  assert.deepEqual(rules.calculateRoundScores(players).map(score => [score.playerId, score.totalPoints]), [['a', 7], ['b', -7]]);
});

test('the deck is 52 ordinary cards and 3 wildcards, all different', () => {
  const deck = rules.createDeck();
  assert.equal(deck.length, 55);
  assert.equal(new Set(deck.map(card => card.id)).size, 55);
  assert.equal(deck.filter(card => card.isWild).length, 3);
  assert.equal(new Set(deck.filter(card => !card.isWild).map(card => `${card.rank} ${card.suit}`)).size, 52);
});

test('everyone gets 9 cards, except the starting player of six, who gets 10', () => {
  for (let playerCount = 2; playerCount <= 6; playerCount++) {
    for (let start = 0; start < playerCount; start++) {
      const { hands, remainingDeck } = rules.dealCards(rules.createDeck(), playerCount, start);
      assert.deepEqual(hands.map(hand => hand.length), hands.map((_, i) => (playerCount === 6 && i === start ? 10 : 9)));
      assert.equal(hands.length, playerCount);
      assert.equal(remainingDeck.length, 55 - 9 * playerCount - (playerCount === 6 ? 1 : 0));
    }
  }
});
