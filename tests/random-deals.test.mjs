import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './support/load-typescript.mjs';
import { arrange, cardName, player, rules } from './support/rules.mjs';

const { summarizeRound } = loadTypeScript('lib/score-summary.ts').load('lib/score-summary.ts');

// The same seed gives the same deals on every run. Change it to try others.
const SEED = 20251225;
const DEALS_PER_TABLE_SIZE = 200;

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return (x ^ (x >>> 14)) >>> 0;
  };
}

// Runs the real shuffle and deal, with only the source of randomness replaced.
function forEachDeal(t, check) {
  const random = seededRandom(SEED);
  t.mock.method(globalThis.crypto, 'getRandomValues', array => array.map((_, i) => (array[i] = random())));
  for (let playerCount = 2; playerCount <= 6; playerCount++) {
    for (let i = 0; i < DEALS_PER_TABLE_SIZE; i++) {
      const startingPlayer = i % playerCount;
      const deal = rules.dealCards(rules.createDeck(), playerCount, startingPlayer);
      check({ ...deal, playerCount, startingPlayer, label: `seed ${SEED}, ${playerCount} players, deal ${i}` });
    }
  }
}

const ids = cards => cards.map(card => card.id).sort();

// Weakest three first. Legal whenever hand comparison is a consistent order.
function sortIntoLayers(nineCards) {
  const groups = [0, 3, 6].map(start => nineCards.slice(start, start + 3));
  groups.sort((a, b) => rules.compareHands(rules.evaluateHand(a), rules.evaluateHand(b)));
  return arrange(groups.flat());
}

test('every deal uses each card once and gives everyone the right number', t => {
  const fullDeck = ids(rules.createDeck());
  forEachDeal(t, ({ hands, remainingDeck, playerCount, startingPlayer, label }) => {
    assert.deepEqual(ids([...hands.flat(), ...remainingDeck]), fullDeck, label);
    const expected = Array.from({ length: playerCount }, (_, i) => (playerCount === 6 && i === startingPlayer ? 10 : 9));
    assert.deepEqual(hands.map(hand => hand.length), expected, label);
  });
});

test('every nine-card hand has a legal arrangement', t => {
  forEachDeal(t, ({ hands, label }) => {
    for (const hand of hands) {
      const nine = hand.slice(0, 9);
      assert.ok(rules.validateArrangement(sortIntoLayers(nine)), `${label}: ${nine.map(cardName).join(' ')}`);
    }
  });
});

test('points between every two players, and over the whole table, sum to zero', t => {
  const seen = { ordinary: 0, 'single-color': 0, 'three-wildcards': 0, 'four-of-a-kind': 0, boom: 0, foul: 0 };
  forEachDeal(t, ({ hands, label }) => {
    // Most players arrange legally. Every third keeps the dealt order, which is often a foul.
    const players = hands.map((hand, i) => {
      const nine = hand.slice(0, 9);
      return player(`p${i}`, i % 3 === 2 ? arrange(nine) : sortIntoLayers(nine));
    });
    for (const p of players) {
      seen[rules.isFoul(p) ? 'foul' : rules.getSpecialHand(p.arrangement)?.id ?? 'ordinary']++;
    }

    const scores = rules.calculateRoundScores(players);
    let tableTotal = 0;
    for (const [i, score] of scores.entries()) {
      let total = 0;
      for (const [j, other] of scores.entries()) {
        if (i === j) continue;
        const net = score.pointsAgainst[other.playerId];
        assert.equal(net + other.pointsAgainst[score.playerId], 0, `${label}: ${score.playerId} against ${other.playerId}`);
        const matchup = rules.compareArrangements(players[i], players[j]);
        // Compared with === because a drawn matchup can be -0, which assert.equal treats as different.
        assert.ok(net === matchup.player1TotalPoints - matchup.player2TotalPoints, `${label}: seat order changed the result`);
        total += net;
      }
      assert.equal(score.totalPoints, total, label);
      assert.equal(score.cashChange, total, label);
      tableTotal += total;
    }
    assert.equal(tableTotal, 0, label);
  });
  for (const [kind, count] of Object.entries(seen)) assert.ok(count > 0, `The random deals never produced: ${kind}`);
});

test('the layer points on the score screen add up to the totals that are paid', t => {
  const seen = { ordinary: 0, 'single-color': 0, 'three-wildcards': 0, 'four-of-a-kind': 0, boom: 0, foul: 0, tiedLayer: 0, tiedPair: 0 };
  const sum = numbers => numbers.reduce((a, b) => a + b, 0);
  forEachDeal(t, ({ hands, startingPlayer: human, label }) => {
    // The human sits in a different seat each time, so that the human fouls too.
    const players = hands.map((hand, i) => {
      const nine = hand.slice(0, 9);
      return { ...player(`p${i}`, i % 3 === 2 ? arrange(nine) : sortIntoLayers(nine)), isHuman: i === human };
    });
    const scores = rules.calculateRoundScores(players);
    const summary = summarizeRound(players, scores, false);
    assert.equal(summary.you, players[human], label);
    assert.deepEqual(summary.opponents.map(o => o.player), players.filter((_, i) => i !== human), 'seat order');

    const kind = p => (rules.isFoul(p) ? 'foul' : rules.getSpecialHand(p.arrangement)?.id ?? 'ordinary');
    seen[kind(summary.you)]++;
    let decidedElsewhere = 0;
    for (const { player: opponent, cashChange, net, layers } of summary.opponents) {
      seen[kind(opponent)]++;
      assert.equal(cashChange, scores.find(s => s.playerId === opponent.id).cashChange, label);
      const compared = kind(summary.you) === 'ordinary' && kind(opponent) === 'ordinary';
      assert.equal(layers !== null, compared, label);
      if (net === 0) seen.tiedPair++;
      if (!layers) { decidedElsewhere += net; continue; }
      assert.equal(layers.length, 3);
      seen.tiedLayer += layers.filter(points => points === 0).length;
      // === because a tie can be -0, which assert.equal treats as different.
      assert.ok(sum(layers) === net, label);
    }
    assert.ok(sum(summary.layerTotals ?? []) + decidedElsewhere === summary.cashChange, label);
  });
  for (const [kind, count] of Object.entries(seen)) assert.ok(count > 0, `The random deals never produced: ${kind}`);
});

test('at game over the opponents are sorted by cash', () => {
  const players = [50, 20, 90, -4].map((cash, i) => ({ ...player(`p${i}`, null, cash), isHuman: i === 0 }));
  const { opponents } = summarizeRound(players, rules.calculateRoundScores(players.map(p => ({ ...p, isBankrupt: false }))), true);
  assert.deepEqual(opponents.map(o => o.player.id), ['p2', 'p1', 'p3']);
});
