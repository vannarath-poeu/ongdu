import { HandType, type Card, type HandEvaluation, type Player } from '../types';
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

const playerNames = ['Dragon', 'Phoenix', 'Tiger', 'Turtle', 'Serpent'] as const;
export function formatPlayer(locale: Locale, player: Pick<Player, 'id' | 'name' | 'isHuman'>): string {
  if (player.id === 'human') return translate(locale, 'You');
  const match = /^ai-([0-4])$/.exec(player.id);
  return match ? translate(locale, playerNames[Number(match[1])]) : player.name;
}

export function formatNumber(locale: Locale, value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(locale === 'km' ? 'km-KH' : 'en-US', { numberingSystem: 'latn', maximumFractionDigits }).format(value);
}

// Net points: a plus, or a real minus sign, so that a loss is clear without color
export function formatNetPoints(locale: Locale, value: number): string {
  return new Intl.NumberFormat(locale === 'km' ? 'km-KH' : 'en-US', {
    numberingSystem: 'latn', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero',
  }).format(value).replace('-', '−');
}

export const layerLabels = { top: 'Top', middle: 'Middle', bottom: 'Bottom' } as const;
export const specialHandLabels = { 'single-color': 'Single Color', 'three-wildcards': 'Three Jokers', 'four-of-a-kind': 'Four of a Kind', boom: 'Boom' } as const;
export const phaseLabels = { lobby: 'Players', dealing: 'Deal Cards', discard: 'Discard Phase', arrangement: 'Arrange', scoring: 'Results from this round', gameOver: 'Game Over!' } as const;
