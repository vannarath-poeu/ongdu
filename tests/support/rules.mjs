import assert from 'node:assert/strict';
import { loadTypeScript } from './load-typescript.mjs';

const { load } = loadTypeScript('lib/game-logic.ts', 'lib/types.ts');
export const rules = load('lib/game-logic.ts');
export const { HandType } = load('lib/types.ts');

const SUITS = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' };

const JOKERS = { RJ: 'red-joker', BJ: 'black-joker', RBJ: 'red-black-joker' };

// 'RJ 10h Kd' -> the Red Joker, the ten of hearts and the king of diamonds. RJ, BJ and
// RBJ are the three Jokers. W is any Joker that the text does not name.
export function cards(text) {
  const names = text.trim().split(/\s+/);
  const unnamed = Object.keys(JOKERS).filter(name => !names.includes(name));
  const parsed = names.map(name => {
    const joker = JOKERS[name === 'W' ? unnamed.shift() : name];
    if (joker) return { id: joker, suit: joker, rank: 'WILD', isWild: true };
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
