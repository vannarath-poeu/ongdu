import assert from 'node:assert/strict';
import { loadTypeScript } from './load-typescript.mjs';

const { load } = loadTypeScript('lib/game-logic.ts', 'lib/types.ts');
export const rules = load('lib/game-logic.ts');
export const { HandType } = load('lib/types.ts');

const SUITS = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' };

// 'W 10h Kd' -> a wildcard, the ten of hearts and the king of diamonds.
export function cards(text) {
  let wildcards = 0;
  const parsed = text.trim().split(/\s+/).map(name => {
    if (name === 'W') return { id: `wild-${++wildcards}`, suit: 'wild', rank: 'WILD', isWild: true };
    const [, rank, suit] = /^(10|[2-9JQKA])([hdcs])$/.exec(name) ?? assert.fail(`Unknown card: ${name}`);
    return { id: `${rank}-${SUITS[suit]}`, suit: SUITS[suit], rank, isWild: false };
  });
  assert.equal(new Set(parsed.map(card => card.id)).size, parsed.length, `Repeated card in: ${text}`);
  return parsed;
}

export const cardName = card => (card.isWild ? 'W' : `${card.rank}${card.suit[0]}`);

export function arrange(nineCards) {
  const layer = start => ({ cards: nineCards.slice(start, start + 3) });
  return { top: layer(0), middle: layer(3), bottom: layer(6) };
}

// '2h 3c 4d / 9s 10h Jc / 8d Ah Kc' -> top / middle / bottom.
export const layers = text => arrange(cards(text.replaceAll('/', ' ')));

export const player = (id, arrangement, cash = 100) => ({
  id, name: id, isHuman: false, cash, hand: [], arrangement, isReady: true, isBankrupt: cash <= 0,
});
