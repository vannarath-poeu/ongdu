'use client';

import { suitSymbols } from '@/lib/i18n/core';
import { useLocale } from '@/lib/i18n/context';

import { Card as CardType, Joker, Suit } from '@/lib/types';
import JokerFace from './JokerFace';

interface CardProps {
  card: CardType | null;
  onClick?: () => void;
  isSelected?: boolean;
  isDisabled?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'fit' | 'score' | 'score-lg';
}

const suitColors: Record<Suit, string> = {
  hearts: 'text-rose-600',
  diamonds: 'text-rose-600',
  clubs: 'text-slate-900',
  spades: 'text-slate-900',
};

// The small print on the score board needs a darker red to stand out from the card.
const scoreSuitColors: Record<Suit, string> = { ...suitColors, hearts: 'text-rose-700', diamonds: 'text-rose-700' };

const sizeClasses = {
  xs: 'w-8 h-11 text-[8px]',
  sm: 'w-12 h-16 text-xs',
  md: 'w-16 h-24 text-sm',
  // Sized by .arrange-board in globals.css from the space on the screen.
  fit: 'w-(--card-w) h-(--card-h)',
  // Sized by .score-board. The large one is for the two-player board.
  score: 'w-(--card-w) h-(--card-h)',
  'score-lg': 'w-(--card-w) h-(--card-h)',
};

export default function Card({ 
  card, 
  onClick, 
  isSelected = false, 
  isDisabled = false,
  size = 'md',
}: CardProps) {
  const { t, cardLabel } = useLocale();
  if (!card) {
    // Empty slot
    return (
      <div
        onClick={isDisabled ? undefined : onClick}
        role={onClick ? "button" : undefined}
        tabIndex={onClick && !isDisabled ? 0 : undefined}
        aria-disabled={onClick ? isDisabled : undefined}
        aria-label={t("emptySlot")}
        onKeyDown={event => { if (!isDisabled && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onClick?.(); } }}
        className={`
          card-face ${sizeClasses[size]}
          rounded-lg border-2 border-dashed border-slate-400/50
          bg-slate-800/30 backdrop-blur-sm
          flex items-center justify-center
          transition-all duration-200
          ${onClick && !isDisabled ? 'cursor-pointer hover:border-amber-400/70 hover:bg-slate-700/40' : ''}
        `}
      >
        <span className="text-slate-500 text-lg">+</span>
      </div>
    );
  }

  if (size === 'score' || size === 'score-lg') {
    return (
      <div
        role="img"
        aria-label={cardLabel(card)}
        className={`card-face ${sizeClasses[size]} relative flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-[5px] border border-slate-300 bg-slate-50 text-[length:min(var(--card-w)*0.47,var(--card-h)*0.4)] ${card.isWild ? '' : scoreSuitColors[card.suit as Suit]}`}
      >
        {card.isWild ? <JokerFace joker={card.suit as Joker} compact={size === 'score'} /> : (
          <>
            <span className="font-bold leading-none">{card.rank}</span>
            <span className="leading-none">{suitSymbols[card.suit as Suit]}</span>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={isDisabled ? undefined : onClick}
      role={onClick ? "button" : "img"}
      tabIndex={onClick && !isDisabled ? 0 : undefined}
      aria-disabled={onClick ? isDisabled : undefined}
      aria-label={cardLabel(card)}
      onKeyDown={event => { if (!isDisabled && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onClick?.(); } }}
      className={`
        card-face ${sizeClasses[size]}
        rounded-lg
        bg-gradient-to-br from-slate-50 to-slate-100
        border-2 transition-all duration-200
        shadow-md
        flex flex-col justify-between ${size === 'fit' ? 'p-1' : 'p-1.5'}
        relative overflow-hidden
        ${isSelected 
          ? `border-amber-400 ring-amber-400/50 shadow-amber-400/30 shadow-lg ${size === 'fit' ? 'ring-4' : 'ring-2 scale-105 -translate-y-1'}` 
          : 'border-slate-300 hover:border-slate-400'
        }
        ${onClick && !isDisabled 
          ? 'cursor-pointer hover:shadow-lg hover:-translate-y-0.5' 
          : ''
        }
        ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      {card.isWild ? <JokerFace joker={card.suit as Joker} /> : <OrdinaryFace card={card} size={size} />}
    </div>
  );
}

function OrdinaryFace({ card, size }: { card: CardType; size: CardProps['size'] }) {
  const suitSymbol = suitSymbols[card.suit as Suit];
  const colorClass = suitColors[card.suit as Suit];

  return (
    <>
      {/* Top left rank/suit */}
      <div className={`flex flex-col items-start leading-none ${colorClass}`}>
        <span className={`font-bold ${size === 'fit' ? 'text-[length:calc(var(--card-h)*0.32)]' : ''}`}>{card.rank}</span>
        <span className={size === 'fit' ? 'text-[length:calc(var(--card-h)*0.4)]' : 'text-lg -mt-1'}>{suitSymbol}</span>
      </div>
      
      {/* Faint suit: centered, or in the corner clear of the large print */}
      <div className={`absolute inset-0 flex ${size === 'fit' ? 'items-end justify-end px-1 leading-none' : 'items-center justify-center'} ${colorClass} opacity-20`}>
        <span className={size === 'fit' ? 'text-[length:calc(var(--card-h)*0.36)]' : 'text-4xl'}>{suitSymbol}</span>
      </div>
      
      {/* Bottom right rank/suit (inverted). The other sizes have no room for it. */}
      {size === 'md' && (
        <div className={`flex flex-col items-end leading-none rotate-180 ${colorClass}`}>
          <span className="font-bold">{card.rank}</span>
          <span className="text-lg -mt-1">{suitSymbol}</span>
        </div>
      )}
    </>
  );
}
