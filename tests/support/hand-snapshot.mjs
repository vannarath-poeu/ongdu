import { cardName, HandType, rules } from './rules.mjs';

export const snapshotUrl = new URL('../snapshots/three-card-hands.txt', import.meta.url);

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', 'WILD'];

const HEADER = `# What every three-card hand is worth today. Generated: do not edit by hand.
# If you changed a rule on purpose, run "npm run test:update-hands" and review the diff.
#
# "strength" lines list the possible results from weakest to strongest.
# The other lines cover all 26,235 hands, grouped by rank. "suited" means that all
# the ordinary cards (two or more) share a suit. W is any of the three Jokers.
`;

export function allThreeCardHands() {
  const deck = rules.createDeck();
  const hands = [];
  for (let a = 0; a < deck.length; a++)
    for (let b = a + 1; b < deck.length; b++)
      for (let c = b + 1; c < deck.length; c++) hands.push([deck[a], deck[b], deck[c]]);
  return hands;
}

function groupName(hand) {
  const sorted = [...hand].sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank));
  const ordinary = hand.filter(card => !card.isWild);
  const suited = ordinary.length > 1 && ordinary.every(card => card.suit === ordinary[0].suit);
  return sorted.map(card => (card.isWild ? 'W' : card.rank)).join(' ') + (suited ? ' suited' : '');
}

const resultName = evaluation => `${HandType[evaluation.type]} ${evaluation.value}`;

export function describeHand(hand) {
  const evaluation = rules.evaluateHand(hand);
  return `${resultName(evaluation)}, ${rules.getHandPoints(evaluation)} pt`;
}

function strengthLines(evaluations) {
  const ordered = [...evaluations].sort(rules.compareHands);
  const levels = [];
  for (const evaluation of ordered) {
    const level = levels.at(-1);
    if (level && rules.compareHands(level[0], evaluation) === 0) level.push(evaluation);
    else levels.push([evaluation]);
  }
  // Sorting only looks at some pairs. Check them all, so that a rule under which
  // A beats B, B beats C and C beats A cannot hide.
  const flat = levels.flatMap((level, strength) => level.map(evaluation => ({ evaluation, strength })));
  for (const a of flat) {
    for (const b of flat) {
      if (Math.sign(rules.compareHands(a.evaluation, b.evaluation)) !== Math.sign(a.strength - b.strength)) {
        throw new Error(`Hand ranking contradicts itself: ${resultName(a.evaluation)} against ${resultName(b.evaluation)}`);
      }
    }
  }
  return levels.map((level, i) => `strength ${String(i + 1).padStart(2, '0')}: ${level.map(resultName).sort().join(' = ')}`);
}

export function buildSnapshot() {
  const groups = new Map();
  const evaluations = new Map();
  for (const hand of allThreeCardHands()) {
    const name = groupName(hand);
    const result = describeHand(hand);
    const first = groups.get(name);
    if (first && first.result !== result) {
      throw new Error(
        `"${name}" hands no longer all score alike: ${first.hand.map(cardName).join(' ')} is ${first.result}, ` +
        `but ${hand.map(cardName).join(' ')} is ${result}. If that is intended, make groupName() in ` +
        'tests/support/hand-snapshot.mjs tell them apart, then run "npm run test:update-hands".');
    }
    if (!first) groups.set(name, { hand, result });
    const evaluation = rules.evaluateHand(hand);
    evaluations.set(resultName(evaluation), evaluation);
  }
  const lines = [...strengthLines(evaluations.values()), ...[...groups].map(([name, { result }]) => `${name}: ${result}`)];
  return `${HEADER}\n${lines.join('\n')}\n`;
}

// Returns readable differences, or an empty list when nothing changed. Changed
// hands come first, because one new result shifts every "strength" line after it.
export function compareSnapshots(expected, actual) {
  const read = text => new Map(text.split(/\r?\n/).filter(line => line && !line.startsWith('#')).map(line => line.split(': ')));
  const before = read(expected);
  const after = read(actual);
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter(key => before.get(key) !== after.get(key))
    .sort((a, b) => Number(a.startsWith('strength')) - Number(b.startsWith('strength')))
    .map(key => `${key}: was ${before.get(key) ?? 'absent'}, now ${after.get(key) ?? 'absent'}`);
}
