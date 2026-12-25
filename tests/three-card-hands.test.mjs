import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { allThreeCardHands, buildSnapshot, compareSnapshots, describeHand, snapshotUrl } from './support/hand-snapshot.mjs';
import { cardName, rules } from './support/rules.mjs';

test('all 26,235 three-card hands keep their type, value, points and strength', () => {
  assert.equal(allThreeCardHands().length, 26_235);
  const changes = compareSnapshots(readFileSync(snapshotUrl, 'utf8'), buildSnapshot());
  const shown = changes.slice(0, 25).map(change => `  ${change}`).join('\n');
  const hidden = changes.length > 25 ? `\n  ...and ${changes.length - 25} more` : '';
  assert.ok(changes.length === 0,
    `The rules now treat some hands differently (${changes.length} snapshot lines):\n${shown}${hidden}\n` +
    'If you did not mean to change a rule, undo it. If you did, run "npm run test:update-hands" and review the diff.');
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
