// Web Worker for AI calculations - runs off main thread to keep UI responsive

import { Card, PlayerArrangement } from './types';
import {
  findBestArrangementByDifficulty,
  chooseCardToDiscardByDifficulty,
  findBestHand,
  AIContext,
} from './ai';

// Message types for worker communication
export type AIWorkerTask =
  | { type: 'arrangement' | 'discard'; cards: Card[]; context: AIContext }
  | { type: 'best-hand'; cards: Card[]; numOpponents: number };

export type AIWorkerRequest = AIWorkerTask & { id: string }; // For correlating responses

export interface AIWorkerResponse {
  type: AIWorkerRequest['type'];
  id: string;
  result: PlayerArrangement | Card | null;
  error?: string;
}

// Handle incoming messages
self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const request = event.data;
  const { type, id, cards } = request;

  try {
    let result: PlayerArrangement | Card | null = null;

    if (request.type === 'arrangement') {
      result = findBestArrangementByDifficulty(cards, request.context);
    } else if (request.type === 'discard') {
      result = chooseCardToDiscardByDifficulty(cards, request.context);
    } else if (request.type === 'best-hand') {
      result = findBestHand(cards, request.numOpponents);
    }

    const response: AIWorkerResponse = { type, id, result };
    self.postMessage(response);
  } catch (error) {
    const response: AIWorkerResponse = {
      type,
      id,
      result: null,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    self.postMessage(response);
  }
};
