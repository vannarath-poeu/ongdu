import assert from 'node:assert/strict';
import test from 'node:test';
import { arrange, cards, HandType, layers, player, rules } from './support/rules.mjs';

// Cards are written as rank + suit (h, d, c, s). RJ, BJ and RBJ are the
// Red, Black and Red & Black Joker, and W is any Joker.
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
const BOOM_3          = '2h 3c 4d / 9s 10h Jc / 8d Ah Kc';   // three mixed nines
const FOUR_NINES      = '9h 2d 3c / 9d 4h 2s / 9c 9s Kd';    // 4, 5, 8
const ILLEGAL_FOUR_NINES = '9h 9d 9c / 9s 2d 3c / 4h 5c 6d'; // triple on top
const THREE_WILDS     = 'W 3d Kc / W 5s 6h / W 8c 8d';       // 9, 9, triple
const ILLEGAL_THREE_WILDS = 'W W W / 2h 3d 5c / 4s 6h Kd';   // wildcards on top
const RED_NINE        = '2h 4d 7h / RJ Kd 10h / RBJ Qh Qd';   // 3, 9, triple
const BLACK_NINE      = 'BJ 2s 5c / 9s 9c 3s / Ac Ks 4c';     // one color, wrong order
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
  assert.deepEqual(layerComparisons.map(({ layer, winner, points }) => [layer, winner, points]), [['top', 'b', 1], ['middle', 'a', 3], ['bottom', 'a', 5]]);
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
  assert.equal(legal(BOOM_3), true, 'equal layers are legal');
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

const specialHand = text => rules.getSpecialHand(layers(text));
const specialHandId = text => specialHand(text)?.id ?? null;

// Every order of the three layers of an arrangement.
const LAYER_ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const reorder = text => {
  const parts = text.split(' / ');
  return LAYER_ORDERS.map(order => order.map(i => parts[i]).join(' / '));
};

test('special hands are one color, all three wildcards, four of a kind anywhere, or a Boom', () => {
  assert.equal(specialHandId(RED_NINE), 'single-color');
  assert.equal(specialHandId(THREE_WILDS), 'three-wildcards');
  assert.equal(specialHandId(FOUR_NINES), 'four-of-a-kind');
  assert.equal(specialHandId(BOOM_3), 'boom');
  assert.equal(specialHandId('W 3d Kc / W 5s 6h / 7h 8c 8d'), null, 'two wildcards are not enough');
  assert.equal(specialHandId(TRIPLE_BOTTOM), null);
  assert.equal(specialHandId('9h 2d 3c / 9d 4h 2s / W 9c Kd'), null, 'a wildcard does not complete four of a kind');
});

test('a Boom needs a nine or better in every layer, and no wildcard', () => {
  assert.equal(specialHandId('2h 3c 3d / 9s 10h Jc / 8d Ah Kc'), null, 'one layer is only 8');
  for (const withWildcard of ['2h 3c 4d / 9s 10h Jc / W 8d Kc', '2h 3c 4d / Jh Qd Kc / W 5d 5c', '2h 3c 4d / Jh Qd Kc / W Js Qs']) {
    assert.equal(specialHandId(withWildcard), null, withWildcard);
  }
});

// Every total a Boom can have, with each kind of layer in at least one of them.
const BOOMS = [
  [3, BOOM_3],
  [5, '2h 3h 4h / 9s 10h Jc / 8d Ad Kc'],
  [7, '2h 3c 4d / 9s 10s Js / Jh Qd Kc'],
  [7, '2h 3c 4d / 9s 10h Jc / 7h 7d 7c'],
  [9, '2h 3c 4d / Jh Jd Qc / 7h 7d 7c'],
  [9, 'Jh Jd Qc / Js Qd Kc / Qh Kd Ks'],
  [11, '2h 3c 4d / 7h 7d 7c / Js Qs Ks'],
  [11, '2h 3h 4h / Jd Qh Kc / 7h 7d 7c'],
  [13, 'Jh Jd Qc / 7h 7d 7c / Js Qs Ks'],
  [15, '7h 7d 7c / Js Qs Ks / Ah Ad Ac'],
];

for (const [total, boom] of BOOMS) {
  test(`${boom} is a Boom of ${total} in any layer order`, () => {
    for (const text of reorder(boom)) {
      assert.equal(specialHandId(text), 'boom', text);
      assert.equal(specialHand(text).points, total, text);
      assert.equal(rules.isFoul(player('a', layers(text))), false, text);
      checkMatchup(text, TRIPLE_BOTTOM, [total, 0]);          // an ordinary hand
      checkMatchup(text, FOUL, [Math.max(10, total), 0]);     // at least 10 from a foul
      checkMatchup(text, null, [Math.max(10, total), 0]);
      checkMatchup(text, FOUR_NINES, [0, 10]);                // whatever the total
      checkMatchup(text, THREE_WILDS, [0, 10]);
    }
  });
}

test('between two Booms the higher total wins its own points', () => {
  for (const [totalA, a] of BOOMS) for (const [totalB, b] of BOOMS) {
    if (totalA > totalB) checkMatchup(a, b, [totalA, 0]);
  }
});

test('Booms with equal totals compare their layers from strongest to weakest', () => {
  const rows = [
    // Decided by the strongest layer.
    ['2h 3c 4d / Jh Jd Qc / 7h 7d 7c', 'Js Jc Qh / Kd Kc Qd / Ks Qs Jd', [9, 0]],
    ['2h 3c 4d / Jh Jd Qc / 8h 8d 8c', '2s 3d 4c / Js Jc Qh / 7h 7d 7c', [9, 0]],
    // Decided by the second: a triple beats J-Q-K of one suit.
    ['2h 3c 4d / 8h 8d 8c / 9h 9d 9c', '2s 3d 4c / Js Qs Ks / 9h 9d 9c', [11, 0]],
    // Decided by the weakest: 5+5+3, faces against a same-suit nine.
    ['Jh Jd Qc / 7h 7d 7c / 8h 8d 8c', '2h 3h 4h / 7h 7d 7c / 8h 8d 8c', [13, 0]],
    // Every layer ties.
    [BOOM_3, '3h 2c 4s / 9d 10s Qc / 8h As Kd', [0, 0]],
    ['Jh Jd Qc / Js Qd Kc / Qh Kd Ks', 'Js Jc Qh / Kd Kc Qd / Ks Qs Jd', [0, 0]],
  ];
  // Each layout is judged by itself, so one card may appear on both sides.
  for (const [a, b, expected] of rows) {
    for (const orderA of reorder(a)) for (const orderB of reorder(b)) checkMatchup(orderA, orderB, expected);
  }
});

test('between two fours of a kind the higher rank wins, aces highest', () => {
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const four = rank => {
    const others = ranks.filter(other => other !== rank).slice(0, 5).map(other => `${other}h`);
    return `${rank}h ${rank}d ${rank}c / ${rank}s ${others.slice(0, 2).join(' ')} / ${others.slice(2).join(' ')}`;
  };
  ranks.forEach((rank, i) => {
    for (const lower of ranks.slice(0, i)) checkMatchup(four(rank), four(lower), [10, 0]);
  });
});

test('a hand with two fours of a kind counts the higher one', () => {
  const twoFours = '2h 2d 2c / 2s Kh Kd / Kc Ks 5h';
  checkMatchup(twoFours, '9h 9d 9c / 9s 3h 4d / 5c 6d 7h', [10, 0]);
  checkMatchup(twoFours, 'Ah Ad Ac / As 3h 4d / 5c 6d 7h', [0, 10]);
});

test('three wildcards beat everything except Single Color, four of a kind included', () => {
  for (const hand of [THREE_WILDS, ILLEGAL_THREE_WILDS]) {
    for (const other of [TRIPLE_BOTTOM, FOUL, null, FOUR_NINES, ILLEGAL_FOUR_NINES, 'Ah Ad Ac / As 3h 4d / 5c 6d 7h', BOOM_3]) {
      checkMatchup(hand, other, [10, 0]);
    }
  }
  assert.equal(specialHandId('W W W / 9h 9d 9c / 9s 2d 3c'), 'three-wildcards', 'the higher name when a hand has both');
  const players = [ILLEGAL_THREE_WILDS, STRAIGHT_BOTTOM, FOUL].map((text, i) => player(`p${i}`, layers(text)));
  assert.deepEqual(rules.calculateRoundScores(players).map(score => score.cashChange), [20, 0, -20]);
});

test('four of a kind wins in any layer order and is never a foul', () => {
  assert.equal(rules.validateArrangement(layers(ILLEGAL_FOUR_NINES)), false);
  assert.equal(rules.isFoul(player('a', layers(ILLEGAL_FOUR_NINES))), false);
  assert.equal(specialHandId(ILLEGAL_FOUR_NINES), 'four-of-a-kind');
  // Compared layer by layer, FOUR_NINES would lose to TRIPLE_BOTTOM.
  for (const hand of [FOUR_NINES, ILLEGAL_FOUR_NINES]) {
    for (const other of [TRIPLE_BOTTOM, STRAIGHT_BOTTOM, FOUL, null, BOOM_3]) checkMatchup(hand, other, [10, 0]);
  }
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
    assert.equal(rules.getSpecialHand(p.arrangement).id, 'three-wildcards');
    assert.equal(rules.compareArrangements(p, player('b', layers(STRAIGHT_BOTTOM))).player1TotalPoints, 10);
  }
  assert.ok(illegal > 0, 'none of these broke the layer order');
});

// Nine cards of each color, with every Joker that color allows.
const SINGLE_COLORS = [
  '2h 4d 7h / 9d Kd 10h / 3d Qh Qd',
  'RJ 4d 7h / 9d Kd 10h / 3d Qh Qd',
  'RBJ 4d 7h / 9d Kd 10h / 3d Qh Qd',
  RED_NINE,
  '2s 4c 7s / 9c Kc 10s / 3c Qs Qc',
  'BJ 4c 7s / 9c Kc 10s / 3c Qs Qc',
  'RBJ 4c 7s / 9c Kc 10s / 3c Qs Qc',
  'BJ RBJ 7s / 9c Kc 10s / 3c Qs Qc',
  BLACK_NINE,
];

test('Single Color is nine cards of one color, and the Red & Black Joker counts as either', () => {
  for (const hand of SINGLE_COLORS) {
    assert.deepEqual(specialHand(hand), { id: 'single-color', points: 10, value: 0 }, hand);
    // Known from the deal, so it can be confirmed without arranging.
    assert.equal(rules.getDealtSpecialHand(cards(hand.replaceAll('/', ' ')))?.id, 'single-color', hand);
  }
  for (const hand of [
    'BJ 4d 7h / 9d Kd 10h / 3d Qh Qd',  // eight red cards and the Black Joker
    'BJ RBJ 7h / 9d Kd 10h / 3d Qh Qd',
    'RJ 4c 7s / 9c Kc 10s / 3c Qs Qc',  // eight black cards and the Red Joker
    'RJ RBJ 7s / 9c Kc 10s / 3c Qs Qc',
    '2s 4d 7h / 9d Kd 10h / 3d Qh Qd',  // one ordinary card of the other color
  ]) assert.equal(specialHandId(hand), null, hand);
  assert.equal(specialHandId('RJ BJ RBJ / 9d Kd 10h / 3d Qh Qd'), 'three-wildcards');
});

test('an unfinished arrangement of one color is not Single Color', () => {
  const unfinished = layers(RED_NINE);
  unfinished.top.cards[0] = null;
  assert.equal(rules.getSpecialHand(unfinished), null);
});

test('Single Color wins in any order of its cards and is never a foul', () => {
  let illegal = 0;
  for (const hand of SINGLE_COLORS) {
    const nine = cards(hand.replaceAll('/', ' '));
    // Stepping through the cards gives different groups, and each is tried in every layer order.
    for (const step of [1, 2, 4, 5, 7, 8]) {
      const mixed = nine.map((_, i) => nine[(i * step) % 9]);
      for (const order of LAYER_ORDERS) {
        const p = player('a', arrange(order.flatMap(i => mixed.slice(i * 3, i * 3 + 3))));
        if (!rules.validateArrangement(p.arrangement)) illegal++;
        assert.equal(rules.isFoul(p), false);
        assert.equal(rules.getSpecialHand(p.arrangement).id, 'single-color');
        assert.equal(rules.compareArrangements(p, player('b', layers(STRAIGHT_BOTTOM))).player1TotalPoints, 10);
      }
    }
  }
  assert.ok(illegal > 0, 'none of these broke the layer order');
});

test('Single Color beats every other hand for 10 points, and draws with itself', () => {
  for (const hand of SINGLE_COLORS) {
    const others = [THREE_WILDS, ILLEGAL_THREE_WILDS, FOUR_NINES, 'Ah Ad Ac / As 3h 4d / 5c 6d 7h',
      ...BOOMS.map(([, boom]) => boom), TRIPLE_BOTTOM, STRAIGHT_BOTTOM, FOUL, null];
    for (const other of others) checkMatchup(hand, other, [10, 0]);
    for (const other of SINGLE_COLORS) checkMatchup(hand, other, [0, 0]);
  }
});

test('Single Color that also makes a Boom pays 10, whatever the Boom would pay', () => {
  // As Booms these would pay 5 + 5 + 3 = 13 and 1 + 1 + 1 = 3.
  for (const boom of ['Jh Qh Kh / Jd Qd Kd / 2h 3h 4h', '2h 3d 4h / 9d 10h Jd / 8h Ad Kh']) {
    const evaluations = boom.split(' / ').map(layer => rules.evaluateHand(cards(layer)));
    assert.ok(rules.getBoom(evaluations, false), boom);
    for (const text of reorder(boom)) {
      assert.equal(specialHandId(text), 'single-color', text);
      checkMatchup(text, TRIPLE_BOTTOM, [10, 0]);
      checkMatchup(text, BOOMS.at(-1)[1], [10, 0]);
    }
  }
});

// Counts hands without dealing them: whether a hand is Single Color depends only on
// how many red and black cards it has and on which Jokers.
test('Single Color is as rare as the deck implies', () => {
  const choose = (n, k) => { let result = 1; for (let i = 0; i < k; i++) result = result * (n - i) / (i + 1); return result; };
  const deck = rules.createDeck();
  const reds = deck.filter(card => ['hearts', 'diamonds'].includes(card.suit));
  const blacks = deck.filter(card => ['clubs', 'spades'].includes(card.suit));
  const jokers = deck.filter(card => card.isWild);
  const isSingleColor = nine => rules.getDealtSpecialHand(nine)?.id === 'single-color';
  const count = (size, matches) => {
    let matching = 0;
    let all = 0;
    for (let chosen = 0; chosen < 8; chosen++) {
      const held = jokers.filter((_, i) => chosen & (1 << i));
      for (let red = 0; red <= size - held.length; red++) {
        const black = size - held.length - red;
        const hands = choose(26, red) * choose(26, black);
        all += hands;
        if (matches([...held, ...reds.slice(0, red), ...blacks.slice(0, black)])) matching += hands;
      }
    }
    return [matching, all];
  };
  assert.deepEqual(count(9, isSingleColor), [13_813_800, 6_358_402_050]); // 1 in 460
  // Ten cards that can reach it with a discard: 1 in 73.
  assert.deepEqual(count(10, ten => ten.some((_, i) => isSingleColor(ten.toSpliced(i, 1)))), [399_218_820, 29_248_649_430]);
});

test('four of a kind that also makes three Boom layers pays 10', () => {
  // The layers alone would pay 5 + 5 + 1 = 11.
  for (const text of reorder('9h 9d 9c / Jh Qh Kh / 9s 2d 8c')) {
    assert.equal(specialHandId(text), 'four-of-a-kind');
    checkMatchup(text, TRIPLE_BOTTOM, [10, 0]);
    checkMatchup(text, BOOMS.at(-1)[1], [10, 0]);
  }
});

test('cards that could make a Boom but are arranged as something else are an ordinary hand', () => {
  // The cards of the 7-point Boom 2h 3c 4d / 9s 10h Jc / 7h 7d 7c.
  const legal = '2h 4d 7h / 7c 10h Jc / 3c 7d 9s'; // 3, 7, 9
  const foul = '7h 7d 7c / 2h 3c 10h / 4d 9s Jc';
  assert.equal(specialHandId(legal), null);
  assert.equal(specialHandId(foul), null);
  assert.equal(rules.isFoul(player('a', layers(legal))), false);
  checkMatchup(legal, STRAIGHT_BOTTOM, [0, 7]); // 3-8, 7-9, 9-straight flush: 1 + 1 + 5
  assert.equal(rules.isFoul(player('a', layers(foul))), true);
  checkMatchup(foul, STRAIGHT_BOTTOM, [0, 10]);
});

test('an unfinished arrangement is not a Boom', () => {
  const unfinished = layers(BOOM_3);
  unfinished.middle.cards[2] = null;
  assert.equal(rules.getSpecialHand(unfinished), null);
  assert.equal(rules.isFoul(player('a', unfinished)), true);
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

test('the deck is 52 ordinary cards and 3 different Jokers', () => {
  const deck = rules.createDeck();
  assert.equal(deck.length, 55);
  assert.equal(new Set(deck.map(card => card.id)).size, 55);
  assert.deepEqual(deck.filter(card => card.isWild).map(card => card.suit), ['red-joker', 'black-joker', 'red-black-joker']);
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
