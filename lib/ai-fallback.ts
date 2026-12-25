// Legal plays for an AI player whose real request failed. They run on the main
// thread and use only the hand-ranking rules, not the worker or the AI search.
// They keep the round going; they are not meant to be strong.

import { Card, PlayerArrangement } from './types';
import { compareHands, evaluateHand } from './game-logic';

// Any three groups of three are legal once the weakest is on top.
export function getFallbackArrangement(hand: Card[]): PlayerArrangement {
  const [top, middle, bottom] = [0, 3, 6]
    .map(start => hand.slice(start, start + 3))
    .sort((a, b) => compareHands(evaluateHand(a), evaluateHand(b)));

  return { top: { cards: top }, middle: { cards: middle }, bottom: { cards: bottom } };
}

// Any card may be discarded, but do not throw away a wildcard.
export function getFallbackDiscard(hand: Card[]): Card {
  return hand.find(card => !card.isWild) ?? hand[0];
}
