'use client';

import { useLocale } from '@/lib/i18n/context';

import { Card as CardType } from '@/lib/types';

interface CardProps {
  card: CardType | null;
  onClick?: () => void;
  isSelected?: boolean;
  isDisabled?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'fit';
}

const suitSymbols: Record<string, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
  wild: '★',
};

const suitColors: Record<string, string> = {
  hearts: 'text-rose-600',
  diamonds: 'text-rose-600',
  clubs: 'text-slate-900',
  spades: 'text-slate-900',
  wild: 'text-amber-500',
};

const sizeClasses = {
  xs: 'w-8 h-11 text-[8px]',
  sm: 'w-12 h-16 text-xs',
  md: 'w-16 h-24 text-sm',
  // Sized by .arrange-board in globals.css from the space on the screen.
  fit: 'w-(--card-w) h-(--card-h)',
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

  const suitSymbol = suitSymbols[card.suit];
  const colorClass = suitColors[card.suit];
  const displayRank = card.isWild ? 'W' : card.rank;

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
        ${card.isWild ? 'bg-gradient-to-br from-amber-50 to-amber-100 border-amber-300' : ''}
      `}
    >
      {/* Top left rank/suit */}
      <div className={`flex flex-col items-start leading-none ${colorClass}`}>
        <span className={`font-bold ${size === 'fit' ? 'text-[length:calc(var(--card-h)*0.32)]' : ''}`}>{displayRank}</span>
        <span className={size === 'fit' ? 'text-[length:calc(var(--card-h)*0.4)]' : 'text-lg -mt-1'}>{suitSymbol}</span>
      </div>
      
      {/* Faint suit: centered, or in the corner clear of the large print */}
      <div className={`absolute inset-0 flex ${size === 'fit' ? 'items-end justify-end px-1 leading-none' : 'items-center justify-center'} ${colorClass} opacity-20`}>
        <span className={size === 'fit' ? 'text-[length:calc(var(--card-h)*0.36)]' : 'text-4xl'}>{suitSymbol}</span>
      </div>
      
      {/* Bottom right rank/suit (inverted). The other sizes have no room for it. */}
      {size === 'md' && (
        <div className={`flex flex-col items-end leading-none rotate-180 ${colorClass}`}>
          <span className="font-bold">{displayRank}</span>
          <span className="text-lg -mt-1">{suitSymbol}</span>
        </div>
      )}

      {/* Wild card glow effect */}
      {card.isWild && (
        <div className="absolute inset-0 bg-gradient-to-br from-amber-400/10 to-orange-400/10 pointer-events-none" />
      )}
    </div>
  );
}

