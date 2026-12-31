'use client';

import { useLocale } from '@/lib/i18n/context';

import { useState, useEffect, useCallback } from 'react';
import { Card as CardType, PlayerArrangement, Layer } from '@/lib/types';
import { createEmptyArrangement, fillArrangement, getDealtSpecialHand, getSpecialHand, isArrangementComplete, isFoul, evaluateHand } from '@/lib/game-logic';
import { useAIWorker } from '@/lib/use-ai-worker';
import Card from './Card';

interface HandArrangementProps {
  hand: CardType[];
  onConfirm: (arrangement: PlayerArrangement) => void;
  onArrangementChange?: (arrangement: PlayerArrangement) => void;
  numOpponents?: number;
}

type LayerName = 'top' | 'middle' | 'bottom';

export default function HandArrangement({ hand, onConfirm, onArrangementChange, numOpponents = 3 }: HandArrangementProps) {
  const { t, handLabel } = useLocale();
  const [arrangement, setArrangement] = useState<PlayerArrangement>(createEmptyArrangement);
  const [unplacedCards, setUnplacedCards] = useState<CardType[]>(hand);
  const [selectedCard, setSelectedCard] = useState<CardType | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<{ layer: LayerName; index: number } | null>(null);
  const [analysisFailed, setAnalysisFailed] = useState(false);
  const [isCalculatingBest, setIsCalculatingBest] = useState(false);

  // Use Web Worker for off-main-thread calculation
  const { getArrangement } = useAIWorker();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a newly dealt hand resets the board
    setUnplacedCards(hand);
    setArrangement(createEmptyArrangement());
    setSelectedCard(null);
    setSelectedSlot(null);
  }, [hand]);

  useEffect(() => {
    onArrangementChange?.(arrangement);
  }, [arrangement, onArrangementChange]);

  const isComplete = isArrangementComplete(arrangement);
  // Single Color, three Jokers and four of a kind win as dealt, so they can be
  // confirmed without placing any cards.
  const dealtSpecialHand = hand.length === 9 ? getDealtSpecialHand(hand) : null;
  const needsNoArranging = dealtSpecialHand !== null;
  // A Boom has to be built, but its layers may be in any order.
  const boom = isComplete && !needsNoArranging ? getSpecialHand(arrangement) : null;
  const canConfirm = needsNoArranging || (isComplete && !isFoul({ arrangement }));

  const handleCardClick = (card: CardType) => {
    if (selectedSlot) {
      // Place card in selected slot
      placeCard(card, selectedSlot.layer, selectedSlot.index);
      setSelectedSlot(null);
      setSelectedCard(null);
    } else if (selectedCard?.id === card.id) {
      // Deselect
      setSelectedCard(null);
    } else {
      // Select card
      setSelectedCard(card);
    }
  };

  const handleSlotClick = (layer: LayerName, index: number) => {
    const currentCard = arrangement[layer].cards[index];

    if (selectedCard) {
      // Place selected card in this slot
      placeCard(selectedCard, layer, index);
      setSelectedCard(null);
    } else if (currentCard) {
      // Card in slot - either select it or swap if another slot is selected
      if (selectedSlot) {
        // Swap cards between slots
        swapSlots(selectedSlot, { layer, index });
        setSelectedSlot(null);
      } else {
        // Return card to hand
        returnCardToHand(layer, index);
      }
    } else if (selectedSlot) {
      // Move card from one empty slot to another (shouldn't happen)
      setSelectedSlot(null);
    } else {
      // Select empty slot
      setSelectedSlot({ layer, index });
    }
  };

  const placeCard = (card: CardType, layer: LayerName, index: number) => {
    const newArrangement = { ...arrangement };
    const existingCard = newArrangement[layer].cards[index];

    // If there's already a card in this slot, return it to hand
    if (existingCard) {
      setUnplacedCards(prev => [...prev, existingCard]);
    }

    // Place the new card
    newArrangement[layer] = {
      cards: [...newArrangement[layer].cards]
    };
    newArrangement[layer].cards[index] = card;

    // Remove from unplaced cards
    setUnplacedCards(prev => prev.filter(c => c.id !== card.id));
    setArrangement(newArrangement);
  };

  const returnCardToHand = (layer: LayerName, index: number) => {
    const card = arrangement[layer].cards[index];
    if (!card) return;

    const newArrangement = { ...arrangement };
    newArrangement[layer] = {
      cards: [...newArrangement[layer].cards]
    };
    newArrangement[layer].cards[index] = null;

    setUnplacedCards(prev => [...prev, card]);
    setArrangement(newArrangement);
  };

  const swapSlots = (
    slot1: { layer: LayerName; index: number },
    slot2: { layer: LayerName; index: number }
  ) => {
    const newArrangement = { ...arrangement };
    
    const card1 = arrangement[slot1.layer].cards[slot1.index];
    const card2 = arrangement[slot2.layer].cards[slot2.index];

    newArrangement[slot1.layer] = { cards: [...newArrangement[slot1.layer].cards] };
    newArrangement[slot2.layer] = { cards: [...newArrangement[slot2.layer].cards] };

    newArrangement[slot1.layer].cards[slot1.index] = card2;
    newArrangement[slot2.layer].cards[slot2.index] = card1;

    setArrangement(newArrangement);
  };

  const clearAll = () => {
    setUnplacedCards(hand);
    setArrangement(createEmptyArrangement());
    setSelectedCard(null);
    setSelectedSlot(null);
  };

  const autoBestHand = useCallback(async () => {
    if (isCalculatingBest) return;

    setIsCalculatingBest(true);
    setAnalysisFailed(false);

    try {
      // Use Web Worker for off-main-thread EV calculation
      // This keeps UI responsive during calculation
      const bestArrangement = await getArrangement(hand, {
        difficulty: 'medium', // Uses EV-based strategy with 50 samples
        myCash: 1000,
        opponentCashes: [],
        startingCash: 1000,
        numOpponents,
      });

      if (bestArrangement) {
        setArrangement(bestArrangement);
        setUnplacedCards([]);
        setSelectedCard(null);
        setSelectedSlot(null);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('Failed to calculate best hand:', error);
      setAnalysisFailed(true);
    } finally {
      setIsCalculatingBest(false);
    }
  }, [hand, numOpponents, isCalculatingBest, getArrangement]);

  const getLayerEvaluation = (layer: Layer) => {
    const cards = layer.cards.filter(c => c !== null) as CardType[];
    if (cards.length !== 3) return null;
    return evaluateHand(cards);
  };

  const renderLayer = (layer: LayerName, label: string, hint: string) => {
    const layerData = arrangement[layer];
    const evaluation = getLayerEvaluation(layerData);

    return (
      <div className="flex h-(--card-h) items-center gap-2">
        <div className="min-w-0 flex-1 arrange-text">
          <p className="font-medium text-slate-300">
            {label} <span className="font-normal text-slate-500">({hint})</span>
          </p>
          {evaluation && (
            <p className={`font-medium ${
              layer === 'bottom' ? 'text-emerald-400' :
              layer === 'middle' ? 'text-blue-400' :
              'text-slate-400'
            }`}>
              {handLabel(evaluation, layerData.cards)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1.5">
          {layerData.cards.map((card, idx) => (
            <Card
              key={`${layer}-${idx}`}
              card={card}
              onClick={() => handleSlotClick(layer, idx)}
              isSelected={selectedSlot?.layer === layer && selectedSlot?.index === idx}
              size="fit"
            />
          ))}
        </div>
      </div>
    );
  };

  // Each card keeps its place in the hand, so the others stay put when it is played.
  const renderUnplacedRow = (cards: CardType[]) => (
    <div className="flex h-(--card-h) justify-center gap-1.5">
      {cards.map(card => unplacedCards.some(c => c.id === card.id) ? (
        <Card
          key={card.id}
          card={card}
          onClick={() => handleCardClick(card)}
          isSelected={selectedCard?.id === card.id}
          size="fit"
        />
      ) : (
        <div key={card.id} className="w-(--card-w) rounded-lg bg-slate-800/30" />
      ))}
    </div>
  );

  return (
    <div className="flex flex-1 flex-col gap-1.5 pt-1.5">
      {/* A special hand is known from the deal, so this strip never appears mid-round. */}
      {needsNoArranging && (
        <div role="status" className="rounded-lg border border-emerald-700/50 bg-emerald-900/30 px-2 text-center text-[13px] leading-[1.35] [:lang(km)_&]:leading-[1.55] text-emerald-300">{dealtSpecialHand.id === 'single-color'
          ? t("Single Color! This special hand needs no arranging. You can confirm now.")
          : dealtSpecialHand.id === 'three-wildcards'
          ? t("Three Jokers! This special hand needs no arranging. You can confirm now.")
          : t("Four of a kind! This special hand needs no arranging. You can confirm now.")}</div>
      )}

      <div className="arrange-board flex flex-1 flex-col">
        <div className="flex flex-1 flex-col justify-center gap-(--gap)">
          <section aria-label={t("Your Arrangement")} className="flex flex-col gap-(--gap)">
            {renderLayer('top', t("Top Layer"), t("weakest"))}
            {renderLayer('middle', t("Middle Layer"), t('Medium'))}
            {renderLayer('bottom', t("Bottom Layer"), t("strongest"))}
          </section>

          <div className="flex h-(--toolbar) items-center gap-2">
            <div className="min-w-0 flex-1 arrange-text">
              {analysisFailed ? (
                <p role="alert" className="text-rose-300">{t("bestHandFailed")}</p>
              ) : unplacedCards.length > 0 && (
                <p className="text-slate-400">
                  {unplacedCards.length === hand.length ? t("tapToPlace") : t('cardsLeft', { count: unplacedCards.length })}
                </p>
              )}
            </div>
            <button
              onClick={autoBestHand}
              disabled={isCalculatingBest}
              className={`h-11 whitespace-nowrap text-[13px] px-2.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-400 border border-amber-500/30 hover:from-amber-500/30 hover:to-orange-500/30 hover:border-amber-400/50 transition-all duration-200 flex items-center gap-1.5 ${isCalculatingBest ? 'opacity-70 cursor-wait' : ''}`}
              title={t("Auto-arrange cards using EV-optimized strategy")}
            >
              {isCalculatingBest ? (
                <div className="w-3.5 h-3.5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
                </svg>
              )}
              {isCalculatingBest ? t("Calculating...") : t("Best Hand")}
            </button>
            <button
              onClick={clearAll}
              className="h-11 whitespace-nowrap rounded-lg border border-slate-700 px-2.5 text-[13px] text-slate-300 hover:bg-slate-800 transition-colors"
            >{t("Clear All")}</button>
          </div>

          {/* Unplaced cards. Once all are placed, messages use the same space. */}
          <section aria-label={t('remaining', { count: unplacedCards.length })} className="flex h-[calc(2*var(--card-h)+var(--gap))] flex-col justify-center gap-(--gap)">
            {unplacedCards.length > 0 ? (
              <>
                {renderUnplacedRow(hand.slice(0, 5))}
                {renderUnplacedRow(hand.slice(5))}
              </>
            ) : isComplete && !canConfirm ? (
              <p className="rounded-lg border border-rose-700/50 bg-rose-900/30 p-2 text-center text-sm text-rose-300">{t("⚠️ Invalid arrangement! Top layer cannot be stronger than middle, and middle cannot be stronger than bottom.")}</p>
            ) : (
              <div className="text-center text-sm text-slate-400">
                {boom
                  ? <p role="status" className="mb-1 rounded-lg border border-emerald-700/50 bg-emerald-900/30 p-2 text-emerald-300">{t("boom.ready", { points: boom.points })}</p>
                  : <p>{t("All cards placed!")}</p>}
                <p>{t("Tap a placed card to return it to your hand")}</p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Confirm Button */}
      <button
        onClick={() => onConfirm(needsNoArranging ? fillArrangement(arrangement, hand) : arrangement)}
        disabled={!canConfirm}
        className={`
          h-12 w-full shrink-0 rounded-xl font-bold
          transition-colors duration-200
          ${canConfirm
            ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30 hover:from-emerald-400 hover:to-teal-400'
            : 'bg-slate-700 text-slate-400 cursor-not-allowed'
          }
        `}
      >
        {canConfirm ? t("confirmArrangement") : isComplete ? t("Fix Invalid Arrangement") : t("Place All Cards to Continue")}
      </button>
    </div>
  );
}
