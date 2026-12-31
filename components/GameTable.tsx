'use client';

import LanguageSwitch from '@/components/LanguageSwitch';
import { phaseLabels } from '@/lib/i18n/core';
import { useLocale } from '@/lib/i18n/context';

import { useState } from 'react';
import { Player, GamePhase, PlayerArrangement, Card as CardType } from '@/lib/types';
import type { FaceUpDiscard } from '@/lib/discard';
import Card from './Card';
import HandArrangement from './HandArrangement';

interface GameTableProps {
  players: Player[];
  phase: GamePhase;
  currentRound: number;
  startingPlayerIndex: number;
  faceUpDiscard: FaceUpDiscard | null;
  onArrangementConfirm: (arrangement: PlayerArrangement) => void;
  onDiscard?: (card: CardType) => void;
  onQuit: () => void;
  waitingForAI: boolean;
}

export default function GameTable({
  players,
  phase,
  currentRound,
  startingPlayerIndex,
  faceUpDiscard,
  onArrangementConfirm,
  onDiscard,
  onQuit,
  waitingForAI,
}: GameTableProps) {
  const { t, cardLabel, playerLabel, number } = useLocale();
  const [selectedDiscardCard, setSelectedDiscardCard] = useState<CardType | null>(null);
  const [showQuitDialog, setShowQuitDialog] = useState(false);
  const humanPlayer = players.find(p => p.isHuman);
  const aiPlayers = players.filter(p => !p.isHuman);
  const startingPlayer = players[startingPlayerIndex];
  const isHumanStartingPlayer = startingPlayer?.isHuman;

  const isArranging = phase === 'arrangement' && humanPlayer?.isReady === false;

  return (
    <div className={`${isArranging
      // The board sizes its cards from its own height, so it needs a fixed one here.
      // 546px holds the tallest case with the smallest cards; less than that scrolls.
      ? 'h-dvh min-h-[546px]'
      : 'min-h-dvh'} flex flex-col pt-[env(safe-area-inset-top)] bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative`}>
      {/* Ambient background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl" />
        
        {/* Table felt pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(16,185,129,0.05)_0%,_transparent_70%)]" />
      </div>

      {/* Quit Confirmation Dialog */}
      {showQuitDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setShowQuitDialog(false)}
          />
          
          {/* Dialog */}
          <div className="relative bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm mx-4 shadow-2xl">
            <h3 className="text-xl font-bold text-slate-100 mb-2">{t("Quit Game?")}</h3>
            <p className="text-slate-400 mb-6">{t("Are you sure you want to quit? Your current game progress will be lost.")}</p>
            
            <div className="flex gap-3">
              <button
                onClick={() => setShowQuitDialog(false)}
                className="flex-1 py-2.5 px-4 rounded-lg font-medium
                  bg-slate-700 text-slate-300 
                  hover:bg-slate-600 transition-colors"
              >{t("Cancel")}</button>
              <button
                onClick={() => {
                  setShowQuitDialog(false);
                  onQuit();
                }}
                className="flex-1 py-2.5 px-4 rounded-lg font-medium
                  bg-gradient-to-r from-rose-500 to-red-500 text-white
                  hover:from-rose-400 hover:to-red-400 transition-colors"
              >{t("Quit Game")}</button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Header: one row, plus a row of opponents */}
      <div className="relative z-10 border-b border-slate-800/50 px-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowQuitDialog(true)}
              className="brand-wordmark min-h-11 min-w-11 text-lg font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent hover:from-amber-300 hover:to-orange-300 transition-all"
            >
              ONGDU
            </button>
            <span className="whitespace-nowrap text-slate-400 text-xs">{t('roundNumber', { count: currentRound })}</span>
            <span className="hidden sm:inline text-emerald-400 text-xs font-medium capitalize">
              {t(phaseLabels[phase])}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {humanPlayer && (
              <span className="text-emerald-400 font-mono text-sm font-bold">${number(humanPlayer.cash)}</span>
            )}
            <LanguageSwitch compact />
          </div>
        </div>

        <div className="flex h-6 items-center justify-center gap-1 pb-1">
          {aiPlayers.map((player) => (
            <div
              key={player.id}
              className={`flex h-5 items-center gap-1 whitespace-nowrap rounded-full border px-1.5 text-[12px] leading-none ${player.isReady
                ? 'bg-emerald-900/40 border-emerald-600/40'
                : 'bg-slate-800/50 border-slate-700/40'
              }`}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${player.isReady ? 'bg-emerald-400' : 'bg-slate-500'}`} />
              <span className="text-slate-300">{playerLabel(player)}</span>
              {startingPlayerIndex === players.indexOf(player) && (
                <span className="text-[10px] text-amber-400">⭐</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Game Table Area */}
      <div className="relative z-10 flex flex-1 flex-col">
        {/* Center Area - shows current phase info */}
        {waitingForAI && (
          <div className="flex-shrink-0 flex items-center justify-center py-2">
            <div className="bg-slate-800/70 backdrop-blur-sm px-4 py-2 rounded-full border border-slate-700/50">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                <span className="text-slate-300 text-sm">{t("AI arranging cards...")}</span>
              </div>
            </div>
          </div>
        )}

        {/* Human Player Area */}
        <div className={`flex flex-1 flex-col ${isArranging ? 'px-2 pb-[max(8px,env(safe-area-inset-bottom))]' : 'px-4 pb-4'}`}>
          {humanPlayer && (
            <div className="flex w-full max-w-2xl flex-1 flex-col mx-auto">

              {/* Discard phase - 6 player only, starting player discards 1 card */}
              {phase === 'discard' && isHumanStartingPlayer && (
                <div className="bg-slate-800/40 rounded-xl p-6 border border-slate-700/30">
                  <h3 className="text-lg font-bold text-amber-400 mb-2">{t("Discard Phase")}</h3>
                  <p className="text-slate-400 mb-4">{t("As the starting player, you must discard 1 card from your hand of 10.")}</p>
                  
                  {/* Show all 10 cards */}
                  <div className="flex flex-wrap gap-2 justify-center mb-4">
                    {humanPlayer.hand.map((card) => (
                      <div
                        key={card.id}
                        onClick={() => setSelectedDiscardCard(card)}
                        className={`cursor-pointer transition-all duration-150 ${
                          selectedDiscardCard?.id === card.id 
                            ? 'ring-2 ring-rose-500 ring-offset-2 ring-offset-slate-900 scale-105' 
                            : 'hover:scale-105'
                        }`}
                      >
                        <Card card={card} size="md" />
                      </div>
                    ))}
                  </div>
                  
                  {/* Confirm discard button */}
                  <button
                    onClick={() => {
                      if (selectedDiscardCard && onDiscard) {
                        onDiscard(selectedDiscardCard);
                        setSelectedDiscardCard(null);
                      }
                    }}
                    disabled={!selectedDiscardCard}
                    className={`
                      w-full py-3 rounded-lg font-bold transition-all
                      ${selectedDiscardCard
                        ? 'bg-gradient-to-r from-rose-500 to-red-500 text-white hover:from-rose-400 hover:to-red-400'
                        : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                      }
                    `}
                  >
                    {selectedDiscardCard 
                      ? t('discardCard', { card: cardLabel(selectedDiscardCard) })
                      : t("Select a card to discard")
                    }
                  </button>
                </div>
              )}
              
              {/* Waiting for AI to discard (6-player, AI is starting player) */}
              {phase === 'discard' && !isHumanStartingPlayer && (
                <div className="bg-slate-800/40 rounded-xl p-8 border border-slate-700/30 text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-500/20 flex items-center justify-center">
                    <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                  </div>
                  <h3 className="text-xl font-bold text-amber-400 mb-2">{t("Discard Phase")}</h3>
                  <p className="text-slate-400">{t('discarding', { name: startingPlayer ? playerLabel(startingPlayer) : '' })}</p>
                </div>
              )}

              {/* Face-up discard (6-player) */}
              {faceUpDiscard && (
                <div className="flex h-6 items-center justify-center">
                  <p className="text-[13px] leading-6 text-slate-300">
                    {t('discarded', { name: playerLabel(faceUpDiscard.player), card: cardLabel(faceUpDiscard.card) })}
                  </p>
                </div>
              )}

              {/* Card arrangement interface */}
              {phase === 'arrangement' && !humanPlayer.isReady && (
                <HandArrangement
                  hand={humanPlayer.hand}
                  onConfirm={onArrangementConfirm}
                  numOpponents={aiPlayers.length}
                />
              )}

              {/* Waiting state */}
              {phase === 'arrangement' && humanPlayer.isReady && (
                <div className="bg-slate-800/40 rounded-xl p-8 border border-slate-700/30 text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-500/20 flex items-center justify-center">
                    <span className="text-3xl">✓</span>
                  </div>
                  <h3 className="text-xl font-bold text-emerald-400 mb-2">{t("Ready!")}</h3>
                  <p className="text-slate-400">{t("Waiting for other players to finish...")}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
