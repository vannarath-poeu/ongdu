import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './support/load-typescript.mjs';
import { cards, layers, player } from './support/rules.mjs';

const { load } = loadTypeScript('lib/round.ts');
const { finishRound, isRoundReady, setPlayerReady, startAIArrangements } = load('lib/round.ts');

const HANDS = ['2h 3c 4d 9s 10h Jc 8d Ah Kc', '2d 3h 4c 9h 10c Jd 8s Ad Ks', '2s 3d 5c 9c 10d Js 8h Ac Kd'];
const HUMAN = layers('2c 4h 5h / 6c 6h 7c / Qh Qd Qs');
const LEGAL = HANDS.map(hand => layers(hand));
const settle = () => new Promise(resolve => setImmediate(resolve));

// A table in the arrangement phase. The AI answers only when the test says so.
function setUp({ cash = [100, 100, 100] } = {}) {
  const players = ['human', 'ai-0', 'ai-1'].map((id, i) => ({
    ...player(id, null, cash[i]), isHuman: i === 0, isReady: false, hand: cards(i ? HANDS[i] : '2c 4h 5h 6c 6h 7c Qh Qd Qs'),
  }));
  const table = { state: { phase: 'arrangement', players, currentRound: 1, roundScores: null } };
  table.asked = [];
  const requests = players.slice(1).map(aiPlayer => ({ aiPlayer, context: { difficulty: 'hard', numOpponents: 3 } }));
  table.stop = startAIArrangements(
    requests,
    (hand, context) => new Promise((resolve, reject) => table.asked.push({ hand, context, resolve, reject })),
    (id, arrangement) => { table.state = setPlayerReady(table.state, id, arrangement); },
  );
  table.confirm = () => { table.state = setPlayerReady(table.state, 'human', HUMAN); };
  return table;
}

test('the AI starts before the human confirms, and is given only its own cards', () => {
  const { asked, state } = setUp();
  assert.equal(state.players[0].isReady, false);
  assert.deepEqual(asked.map(({ hand }) => hand), state.players.slice(1).map(p => p.hand));
  const sent = JSON.stringify(asked.map(({ hand, context }) => ({ hand, context })));
  for (const { id } of state.players[0].hand) assert.ok(!sent.includes(`"${id}"`), id);
});

test('an early AI waits for the human, without touching the human hand', async () => {
  const table = setUp();
  const { hand } = table.state.players[0];
  table.asked.forEach(({ resolve }, i) => resolve(LEGAL[i + 1]));
  await settle();
  assert.deepEqual(table.state.players.map(p => p.isReady), [false, true, true]);
  assert.equal(table.state.players[0].hand, hand, 'a new array would clear the board');
  assert.equal(isRoundReady(table.state), false);
  assert.equal(finishRound(table.state), table.state);
  table.confirm();
  assert.equal(finishRound(table.state).phase, 'scoring');
});

test('a late AI holds the round until its last arrangement', async () => {
  const table = setUp();
  table.confirm();
  table.asked[1].resolve(LEGAL[2]);
  await settle();
  assert.equal(isRoundReady(table.state), false);
  table.asked[0].resolve(LEGAL[1]);
  await settle();
  assert.equal(isRoundReady(table.state), true);
  assert.deepEqual(table.state.players.slice(1).map(p => p.arrangement), LEGAL.slice(1));
});

test('a failed AI falls back to a legal arrangement of its own cards', async t => {
  const log = t.mock.method(console, 'error', () => {});
  const table = setUp();
  table.asked[0].reject(new Error('worker crashed'));
  table.asked[1].resolve(LEGAL[2]);
  table.confirm();
  await settle();
  assert.equal(log.mock.callCount(), 1);
  const { arrangement, hand } = table.state.players[1];
  const placed = [arrangement.top, arrangement.middle, arrangement.bottom].flatMap(layer => layer.cards.map(card => card.id));
  assert.deepEqual(placed.sort(), hand.map(card => card.id).sort());
  assert.equal(finishRound(table.state).phase, 'scoring');
});

test('nothing arrives after quitting, whether the AI answers or is cancelled', async t => {
  const log = t.mock.method(console, 'error', () => {});
  const table = setUp();
  const before = table.state;
  table.stop();
  table.asked[0].resolve(LEGAL[1]);
  table.asked[1].reject(new DOMException('cancelled', 'AbortError'));
  await settle();
  assert.equal(table.state, before);
  assert.equal(log.mock.callCount(), 0);
  const lobby = { ...before, phase: 'lobby', players: [] };
  assert.equal(finishRound(lobby), lobby, 'a late timer does nothing in the lobby');
});

test('a round is scored once, and goes straight to game over on a bankruptcy', async () => {
  for (const [cash, phase] of [[[100, 100, 100], 'scoring'], [[100, 1, 1], 'gameOver']]) {
    const table = setUp({ cash });
    table.asked.forEach(({ resolve }, i) => resolve(LEGAL[i + 1]));
    table.confirm();
    await settle();
    const done = finishRound(table.state);
    assert.equal(done.phase, phase);
    done.players.forEach((p, i) => assert.equal(p.cash, cash[i] + done.roundScores[i].cashChange));
    assert.ok(done.roundScores[0].cashChange > 0);
    assert.equal(finishRound(done), done);
  }
});
