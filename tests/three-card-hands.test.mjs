import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { allThreeCardHands, buildSnapshot, compareSnapshots, describeHand, snapshotUrl } from './support/hand-snapshot.mjs';
import { cardName, cards, HandType, rules } from './support/rules.mjs';

test('all 26,235 three-card hands keep their type, value, points and strength', () => {
  assert.equal(allThreeCardHands().length, 26_235);
  const changes = compareSnapshots(readFileSync(snapshotUrl, 'utf8'), buildSnapshot());
  const shown = changes.slice(0, 25).map(change => `  ${change}`).join('\n');
  const hidden = changes.length > 25 ? `\n  ...and ${changes.length - 25} more` : '';
  assert.ok(changes.length === 0,
    `The rules now treat some hands differently (${changes.length} snapshot lines):\n${shown}${hidden}\n` +
    'If you did not mean to change a rule, undo it. If you did, run "npm run test:update-hands" and review the diff.');
});

test('each kind of hand occurs as often as the rules imply', () => {
  const counts = {};
  for (const hand of allThreeCardHands()) {
    const evaluation = rules.evaluateHand(hand);
    const key = `${HandType[evaluation.type]} ${rules.getHandPoints(evaluation)}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  assert.deepEqual(counts, {
    'THREE_OF_KIND_PURE 5': 52,
    'STRAIGHT_FLUSH_JQK 5': 4,
    'THREE_OF_KIND_WILD 5': 391, // 390, and the three Jokers
    'STRAIGHT_FLUSH_JQK_WILD 5': 36,
    'THREE_FACE_CARDS 3': 312,
    'SUM_MODULO 1': 23_400,
    'SUM_MODULO 3': 2_040,       // one suit
  });
});

test('the order of the cards within a hand never matters', () => {
  const hands = allThreeCardHands();
  const expected = hands.map(describeHand);
  // evaluateHand remembers hands regardless of order, which would hide a difference.
  rules.clearHandEvaluationCache();
  hands.forEach(([a, b, c], i) => {
    const reordered = i % 2 ? [c, a, b] : [b, c, a];
    assert.equal(describeHand(reordered), expected[i], reordered.map(cardName).join(' '));
  });
});

test('all three Jokers give the same result with any other cards', () => {
  const deck = rules.createDeck();
  const jokers = deck.filter(card => card.isWild);
  const ordinary = deck.filter(card => !card.isWild);
  assert.equal(jokers.length, 3);
  rules.clearHandEvaluationCache();
  const checkAlike = hands => {
    const [first, ...others] = hands.map(hand => rules.evaluateHand(hand));
    for (const other of others) assert.deepEqual(other, first, hands[0].map(cardName).join(' '));
  };
  ordinary.forEach((a, i) => {
    checkAlike(jokers.map(left => [...jokers.filter(joker => joker !== left), a]));
    for (const b of ordinary.slice(i + 1)) checkAlike(jokers.map(joker => [joker, a, b]));
  });
  // The color of the Joker does not matter for the same-suit bonus.
  for (const text of ['RJ 2s 5s', 'BJ 2s 5s', 'RBJ 2s 5s']) {
    assert.equal(rules.getHandPoints(rules.evaluateHand(cards(text))), 3, text);
  }
});
