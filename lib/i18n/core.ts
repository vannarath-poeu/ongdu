import { HandType, type Card, type HandEvaluation, type Player, type Suit } from '../types';
import { translate, type Locale } from './message';
export { msg, translate, formatMessage } from './message';
export type { Locale, Message, TranslationArgs, Params } from './message';

export function formatCard(locale: Locale, card: Card): string {
  const suit = translate(locale, `suit.${card.suit}`);
  return card.isWild ? suit : translate(locale, 'cardName', { rank: card.rank, suit });
}

export function formatHand(locale: Locale, evaluation: HandEvaluation, cards: readonly (Card | null)[]): string {
  const hand = cards.filter((card): card is Card => card !== null);
  if (hand.length !== 3) return translate(locale, 'hand.invalid');
  switch (evaluation.type) {
    case HandType.THREE_OF_KIND_PURE: return translate(locale, 'hand.triple', { rank: hand[0].rank });
    case HandType.THREE_OF_KIND_WILD: {
      const ordinary = hand.find(card => !card.isWild);
      return ordinary ? translate(locale, 'hand.wildTriple', { rank: ordinary.rank }) : translate(locale, 'hand.threeWildcards');
    }
    case HandType.STRAIGHT_FLUSH_JQK: return translate(locale, 'hand.straightFlush');
    case HandType.STRAIGHT_FLUSH_JQK_WILD: return translate(locale, 'hand.wildStraightFlush');
    case HandType.THREE_FACE_CARDS: return translate(locale, 'hand.faces');
    default: {
      const details = [hand.some(card => card.isWild) ? translate(locale, 'hand.wild') : '', evaluation.isSameSuit ? translate(locale, 'hand.sameSuit') : ''].filter(Boolean);
      return translate(locale, 'hand.sum', { value: evaluation.value }) + (details.length ? ` (${details.join(', ')})` : '');
    }
  }
}

export const suitSymbols: Record<Suit, string> = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };

// Fits under three small cards: "8-8-8", "J-Q-K ♥", "3 faces", "Sum 9 ♠".
export function formatShortHand(locale: Locale, evaluation: HandEvaluation, cards: readonly Card[]): string {
  const ordinary = cards.find(card => !card.isWild);
  if (!ordinary) return translate(locale, 'hand.short.threeJokers');
  // The extra character asks phones for a plain symbol instead of a color emoji.
  const suit = `${suitSymbols[ordinary.suit as Suit]}\uFE0E`;
  switch (evaluation.type) {
    case HandType.THREE_OF_KIND_PURE:
    case HandType.THREE_OF_KIND_WILD: return Array(3).fill(ordinary.rank).join('-');
    case HandType.STRAIGHT_FLUSH_JQK:
    case HandType.STRAIGHT_FLUSH_JQK_WILD: return `J-Q-K ${suit}`;
    case HandType.THREE_FACE_CARDS: return translate(locale, 'hand.short.faces');
    default: return translate(locale, 'hand.short.sum', { value: evaluation.value }) + (evaluation.isSameSuit ? ` ${suit}` : '');
  }
}

const playerNames = ['Dragon', 'Phoenix', 'Tiger', 'Turtle', 'Serpent'] as const;
export function formatPlayer(locale: Locale, player: Pick<Player, 'id' | 'name' | 'isHuman'>): string {
  if (player.id === 'human') return translate(locale, 'You');
  const match = /^ai-([0-4])$/.exec(player.id);
  return match ? translate(locale, playerNames[Number(match[1])]) : player.name;
}

export function formatNumber(locale: Locale, value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(locale === 'km' ? 'km-KH' : 'en-US', { numberingSystem: 'latn', maximumFractionDigits }).format(value);
}

// "−$11", not "$-11"
export function formatMoney(locale: Locale, value: number): string {
  return `${value < 0 ? '−' : ''}$${formatNumber(locale, Math.abs(value))}`;
}

export function formatSigned(locale: Locale, value: number, maximumFractionDigits = 0): string {
  const rounded = Number(value.toFixed(maximumFractionDigits)); // So that −0.04 is "0", not "−0"
  return (rounded > 0 ? '+' : rounded < 0 ? '−' : '') + formatNumber(locale, Math.abs(rounded), maximumFractionDigits);
}

export function formatPlace(locale: Locale, place: number): string {
  const ending = ['st', 'nd', 'rd'][place - 1] ?? 'th'; // At most six players
  return translate(locale, 'place', { place: locale === 'en' ? `${place}${ending}` : place });
}

// "Dragon, Tiger and Turtle". Not Intl.ListFormat, which has no Khmer in some browsers.
export function formatList(locale: Locale, items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${translate(locale, 'and')} ${items[items.length - 1]}`;
}

export const layerLabels = { top: 'Top', middle: 'Middle', bottom: 'Bottom' } as const;
export const specialHandLabels = { 'single-color': 'Single Color', 'three-wildcards': 'Three Jokers', 'four-of-a-kind': 'Four of a Kind', boom: 'Boom' } as const;
export const phaseLabels = { lobby: 'Players', dealing: 'Deal Cards', discard: 'Discard Phase', arrangement: 'Arrange', scoring: 'Results from this round', gameOver: 'Game Over!' } as const;
