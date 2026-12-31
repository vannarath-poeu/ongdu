// The steps of a round between arranging and the results, kept apart from React
// so that they can be tested.

import type { Card, GameState, Player, PlayerArrangement } from './types';
import type { AIContext } from './ai';
import { applyRoundScores, calculateRoundScores, shouldGameEnd } from './game-logic';
import { getFallbackArrangement } from './ai-fallback';

// How long the table stays once everyone is ready, so that confirming does not
// jump straight to the results.
export const RESULTS_DELAY_MS = 400;

// Asks for every AI player's arrangement at once and reports each one as it comes.
// A failed request gives a legal fallback. Returns a function that stops the
// reporting; it does not stop the worker.
export function startAIArrangements(
  requests: { aiPlayer: Player; context: AIContext }[],
  getArrangement: (hand: Card[], context: AIContext) => Promise<PlayerArrangement>,
  onArranged: (playerId: string, arrangement: PlayerArrangement) => void,
): () => void {
  let cancelled = false;

  for (const { aiPlayer, context } of requests) {
    getArrangement(aiPlayer.hand, context)
      .catch(error => {
        if (!cancelled) console.error('AI arrangement failed, using a fallback:', error);
        return getFallbackArrangement(aiPlayer.hand);
      })
      .then(arrangement => {
        if (!cancelled) onArranged(aiPlayer.id, arrangement);
      });
  }

  return () => { cancelled = true; };
}

export function setPlayerReady(state: GameState, playerId: string, arrangement: PlayerArrangement): GameState {
  return {
    ...state,
    players: state.players.map(p => (p.id === playerId ? { ...p, arrangement, isReady: true } : p)),
  };
}

export function isRoundReady({ phase, players }: GameState): boolean {
  return phase === 'arrangement' && players.every(p => p.isReady);
}

// Scores the round and moves to the results, or to game over if someone is
// bankrupt. Any other state comes back unchanged, so a round is scored only once.
export function finishRound(state: GameState): GameState {
  if (!isRoundReady(state)) return state;

  const roundScores = calculateRoundScores(state.players);
  const players = applyRoundScores(state.players, roundScores);
  return { ...state, phase: shouldGameEnd(players) ? 'gameOver' : 'scoring', players, roundScores };
}
