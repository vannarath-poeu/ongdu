// Talks to the AI worker. Every request settles: with a result, or with an error
// if the worker reports one, crashes, cannot start, stays silent or is cancelled.

import type { Card, PlayerArrangement } from './types';
import type { AIContext } from './ai';
import type { AIWorkerRequest, AIWorkerResponse, AIWorkerTask } from './ai.worker';

// A worker can die without any event, so silence has to count as a failure.
// The slowest requests take about 50 ms on a laptop, and up to six are asked for at
// once. 30 s leaves a phone about 100 times that before we give up on it.
export const AI_REQUEST_TIMEOUT_MS = 30_000;

type PendingRequest = {
  resolve: (result: PlayerArrangement | Card) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export function createAIWorkerClient(createWorker: () => Worker, timeoutMs = AI_REQUEST_TIMEOUT_MS) {
  let worker: Worker | null = null;
  let requestCount = 0;
  const pending = new Map<string, PendingRequest>();

  // Drop the worker and everything waiting for it. The next request starts a new one.
  const stop = (reason: Error) => {
    worker?.terminate();
    worker = null;
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(reason);
    }
    pending.clear();
  };

  const start = (): Worker => {
    if (worker) return worker;

    const started = createWorker();
    started.onmessage = ({ data }: MessageEvent<AIWorkerResponse>) => {
      const request = pending.get(data.id);
      if (!request) return;
      pending.delete(data.id);
      clearTimeout(request.timer);
      if (data.error || !data.result) {
        request.reject(new Error(data.error ?? 'The AI worker returned no result'));
      } else {
        request.resolve(data.result);
      }
    };
    const fail = (message: string) => {
      if (worker === started) stop(new Error(message));
    };
    started.onerror = event => fail(`The AI worker crashed or could not start: ${event.message ?? 'no details'}`);
    started.onmessageerror = () => fail('The AI worker sent an unreadable message');
    worker = started;
    return started;
  };

  const send = (task: AIWorkerTask) =>
    new Promise<PlayerArrangement | Card>((resolve, reject) => {
      const target = start(); // If this throws, the promise rejects.
      const id = `${task.type}-${++requestCount}`;
      // The worker handles one request at a time, so if one is stuck, all are.
      const timer = setTimeout(() => stop(new Error(`The AI worker did not answer within ${timeoutMs} ms`)), timeoutMs);
      pending.set(id, { resolve, reject, timer });
      target.postMessage({ ...task, id } satisfies AIWorkerRequest);
    });

  const cancelled = () => new DOMException('AI request cancelled', 'AbortError');

  return {
    // Load the worker early. A failure here is not final: the first request tries again.
    warmUp: () => {
      try {
        start();
      } catch (error) {
        console.error('AI worker could not start:', error);
      }
    },
    getArrangement: (cards: Card[], context: AIContext) =>
      send({ type: 'arrangement', cards, context }) as Promise<PlayerArrangement>,
    getDiscard: (cards: Card[], context: AIContext) =>
      send({ type: 'discard', cards, context }) as Promise<Card>,
    getBestHand: (cards: Card[], numOpponents: number) =>
      send({ type: 'best-hand', cards, numOpponents }) as Promise<PlayerArrangement>,
    // Abandon unfinished work, but keep an idle worker for the next request.
    cancel: () => {
      if (pending.size > 0) stop(cancelled());
    },
    dispose: () => stop(cancelled()),
  };
}
