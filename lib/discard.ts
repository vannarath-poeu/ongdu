import type { Card, GameState, Player } from './types';

export interface FaceUpDiscard {
  player: Player;
  card: Card;
}

// The starting player's discard in a 6-player game, which everyone may see while
// hands are arranged. Null in games and phases without one. Display only: the AI
// is not given this card.
export function getFaceUpDiscard(
  { phase, players, discardPile, startingPlayerIndex }: Pick<GameState, 'phase' | 'players' | 'discardPile' | 'startingPlayerIndex'>
): FaceUpDiscard | null {
  const player = players[startingPlayerIndex];
  const card = discardPile[discardPile.length - 1];
  return phase === 'arrangement' && player && card ? { player, card } : null;
}
