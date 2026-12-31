import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './support/load-typescript.mjs';
import { cards, rules } from './support/rules.mjs';

const { load } = loadTypeScript('lib/ai-worker-client.ts', 'lib/ai-fallback.ts');
const { createAIWorkerClient } = load('lib/ai-worker-client.ts');
const { getFallbackArrangement, getFallbackDiscard } = load('lib/ai-fallback.ts');

const HAND = cards('2h 3c 4d 9s 10h Jc 8d Ah Kc');
const RESULT = { top: 'any arrangement' };

// A stand-in for the browser's Worker. behave() decides what a request does.
function setUp(behave, timeoutMs = 60_000) {
  const workers = [];
  const client = createAIWorkerClient(() => {
    const worker = {
      terminated: false,
      terminate() { this.terminated = true; },
      postMessage(request) { queueMicrotask(() => behave(this, request, workers.length)); },
    };
    workers.push(worker);
    return worker;
  }, timeoutMs);
  return { client, workers };
}
const answer = (worker, { id, type }) => worker.onmessage({ data: { id, type, result: RESULT } });

test('requests are answered, and one worker is reused', async () => {
  const { client, workers } = setUp(answer);
  client.warmUp();
  assert.deepEqual(await Promise.all([client.getArrangement(HAND, {}), client.getDiscard(HAND, {})]), [RESULT, RESULT]);
  client.cancel();
  assert.equal(workers.length, 1);
  assert.equal(workers[0].terminated, false, 'cancelling with nothing waiting keeps the worker');
  client.dispose();
  assert.equal(workers[0].terminated, true);
});

test('Best Hand has its own request, which does not name a difficulty', async () => {
  let sent;
  const { client } = setUp((worker, request) => { sent = request; answer(worker, request); });
  assert.equal(await client.getBestHand(HAND, 3), RESULT);
  assert.deepEqual(sent, { type: 'best-hand', id: sent.id, cards: HAND, numOpponents: 3 });
  client.dispose();
});

test('an error or an empty answer rejects only that request', async () => {
  const { client, workers } = setUp((worker, request) => {
    if (request.type === 'arrangement') answer(worker, request);
    else worker.onmessage({ data: { id: request.id, result: null, error: request.cards.length ? 'broken rule' : undefined } });
  });
  const [failed, empty, fine] = await Promise.allSettled([
    client.getDiscard(HAND, {}), client.getDiscard([], {}), client.getArrangement(HAND, {}),
  ]);
  assert.match(failed.reason.message, /broken rule/);
  assert.match(empty.reason.message, /no result/);
  assert.equal(fine.value, RESULT);
  assert.equal(workers.length, 1);
  client.dispose();
});

test('a crash rejects everything waiting, and the next request gets a new worker', async () => {
  const { client, workers } = setUp((worker, request, count) => {
    if (count === 1) worker.onerror({ message: 'out of memory' });
    else answer(worker, request);
  });
  const results = await Promise.allSettled([client.getArrangement(HAND, {}), client.getArrangement(HAND, {})]);
  for (const { reason } of results) assert.match(reason.message, /out of memory/);
  assert.equal(workers[0].terminated, true);
  assert.equal(await client.getArrangement(HAND, {}), RESULT);
  assert.equal(workers.length, 2);
  client.dispose();
});

test('a silent worker is given up on after the timeout, then replaced', async () => {
  const { client, workers } = setUp((worker, request, count) => { if (count > 1) answer(worker, request); }, 20);
  await assert.rejects(client.getDiscard(HAND, {}), /did not answer within 20 ms/);
  assert.equal(workers[0].terminated, true);
  assert.equal(await client.getDiscard(HAND, {}), RESULT);
  client.dispose();
});

test('a worker that cannot be created rejects requests instead of throwing', async t => {
  t.mock.method(console, 'error', () => {});
  const client = createAIWorkerClient(() => { throw new Error('workers are blocked'); });
  client.warmUp();
  await assert.rejects(client.getArrangement(HAND, {}), /workers are blocked/);
});

test('cancelling or unmounting settles waiting requests and stops their worker', async () => {
  for (const stop of ['cancel', 'dispose']) {
    const { client, workers } = setUp(() => {});
    const waiting = client.getArrangement(HAND, {});
    client[stop]();
    await assert.rejects(waiting, { name: 'AbortError' });
    assert.equal(workers[0].terminated, true, stop);
  }
});

test('the fallback arrangement is legal and uses every card, whatever order they come in', () => {
  for (const text of ['2h 3c 4d 9s 10h Jc 8d Ah Kc', 'Kh Kd Kc 2h 2d 2c 3h 5c 9d', 'W W W Jh Qh Kh 2h 4d 5c', 'Ah Ad Ac As 2h 3h 4h W W']) {
    const hand = cards(text);
    for (let shift = 0; shift < 9; shift++) {
      const turned = [...hand.slice(shift), ...hand.slice(0, shift)];
      const arrangement = getFallbackArrangement(turned);
      assert.ok(rules.validateArrangement(arrangement), text);
      assert.deepEqual(rules.getCardsFromArrangement(arrangement).map(card => card.id).sort(), hand.map(card => card.id).sort());
    }
  }
});

test('the fallback discard comes from the hand and keeps Jokers', () => {
  const hand = cards('W W 5h 2c 3c 4d 9s 10h Jc 8d');
  assert.equal(getFallbackDiscard(hand).id, '5-hearts');
  assert.equal(hand.length, 10);
});
