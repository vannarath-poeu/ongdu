'use client';

import Card from '@/components/Card';
import LanguageSwitch from '@/components/LanguageSwitch';
import { useLocale } from '@/lib/i18n/context';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { AIDifficulty } from '@/lib/types';
import { createDeck } from '@/lib/game-logic';
import { GAME_LENGTH_OPTIONS, getStartingCash, type GameLength } from '@/lib/game-setup';

interface GameLobbyProps {
  onStartGame: (playerCount: number, startingCash: number, aiDifficulty: AIDifficulty) => void;
}

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Easy', description: 'Makes its layers as strong as it can, without weighing the risks' },
  { value: 'medium', label: 'Medium', description: 'Weighs what each layer could win and lose, but expects careless opponents' },
  { value: 'hard', label: 'Hard', description: 'Weighs what each layer could win and lose against capable opponents' },
] as const;

const JOKER_CARDS = createDeck().filter(card => card.isWild);

function RuleItem({ marker = '•', children }: { marker?: string; children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className={marker === '⚠' ? 'text-rose-400' : 'text-amber-400'}>{marker}</span>
      <span>{children}</span>
    </li>
  );
}

// Example cards in the rules, such as '★ Q♥ K♥'. ★ is any Joker, as on the cards.
function ExampleCards({ cards }: { cards: string }) {
  return (
    <span className="whitespace-nowrap font-semibold">
      {cards.split(' ').map((card, i) => (
        <span key={i} className={`mr-1 ${card === '★' ? 'text-amber-400' : /[♥♦]/.test(card) ? 'text-rose-400' : 'text-slate-100'}`}>{card}</span>
      ))}
    </span>
  );
}

function SpecialHandTitle({ name, points }: { name: string; points: string }) {
  return <p className="flex justify-between gap-3"><strong>{name}</strong><span className="shrink-0 text-amber-400">{points}</span></p>;
}

export default function GameLobby({ onStartGame }: GameLobbyProps) {
  const { t, cardLabel, number } = useLocale();
  const [playerCount, setPlayerCount] = useState(4);
  const [gameLength, setGameLength] = useState<GameLength>('standard');
  const startingCash = getStartingCash(playerCount, gameLength);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('easy');
  const [showRules, setShowRules] = useState(false);

  const handleStart = () => {
    onStartGame(playerCount, startingCash, aiDifficulty);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-4">
      {/* Ambient background effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl" />
      </div>

      <div 
        className={`
          relative z-10 w-full max-w-lg
          bg-slate-900/80 backdrop-blur-xl
          border border-slate-700/50
          rounded-2xl shadow-2xl shadow-black/50
          p-6 sm:p-8 space-y-6
        `}
      >
        <div className="flex justify-end"><LanguageSwitch /></div>
        {/* Logo/Title */}
        <div className="text-center space-y-3">
          <h1 className="brand-wordmark text-5xl font-black tracking-tighter bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 bg-clip-text text-transparent">
            ONGDU
          </h1>
          <p className="text-slate-400 text-sm tracking-wide uppercase">{t("Casual Poker • 3-Layer Strategy")}</p>
        </div>

        {/* Player Count Selector */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-300">{t("Players")}</label>
          <div className="grid grid-cols-5 gap-2">
            {[2, 3, 4, 5, 6].map((count) => (
              <button
                key={count}
                aria-pressed={playerCount === count}
                onClick={() => setPlayerCount(count)}
                className={`
                  py-3 rounded-lg font-bold text-lg
                  transition-all duration-200
                  ${playerCount === count
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 shadow-lg shadow-amber-500/30'
                    : 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-slate-300 border border-slate-600/30'
                  }
                `}
              >
                {count}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            {t('opponents', { count: playerCount - 1 })}
          </p>
        </div>

        {/* AI Difficulty Selector */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-300">{t("Difficulty")}</label>
          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTY_OPTIONS.map((option) => (
              <button
                key={option.value}
                aria-pressed={aiDifficulty === option.value}
                onClick={() => setAiDifficulty(option.value)}
                className={`
                  py-3 rounded-lg font-bold text-sm
                  transition-all duration-200
                  ${aiDifficulty === option.value
                    ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg shadow-purple-500/30'
                    : 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-slate-300 border border-slate-600/30'
                  }
                `}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            {t(DIFFICULTY_OPTIONS.find(o => o.value === aiDifficulty)!.description)}
          </p>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-slate-300">{t("Game length")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {GAME_LENGTH_OPTIONS.map(option => (
              <button
                key={option.value}
                type="button"
                aria-pressed={gameLength === option.value}
                onClick={() => setGameLength(option.value)}
                className={`rounded-lg border px-2 py-3 text-sm transition-colors ${gameLength === option.value
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-slate-600/30 bg-slate-800/50 text-slate-400 hover:bg-slate-700/50'}`}
              >
                <span className="block font-medium">{t(option.label)}</span>
                <span className="mt-1 block text-xs opacity-80">{t('rounds', { count: option.rounds })}</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-400">{t('bankroll', { cash: number(startingCash) })}</p>
          <p className="text-xs text-slate-500">{t("Estimated length. Ends when anyone runs out of cash.")}</p>
        </fieldset>

        {/* Start Button */}
        <button
          onClick={handleStart}
          className="
            w-full py-4 rounded-xl
            bg-gradient-to-r from-emerald-500 to-teal-500
            text-white font-bold text-lg
            shadow-lg shadow-emerald-500/30
            transition-all duration-200
            hover:from-emerald-400 hover:to-teal-400
            hover:shadow-xl hover:shadow-emerald-500/40
            hover:-translate-y-0.5
          "
        >{t("Deal Cards")}</button>

        <div className="flex items-center justify-center gap-6">
          <button
            onClick={() => setShowRules(true)}
            className="py-2 text-slate-400 hover:text-amber-400 transition-colors text-sm"
          >
            <span>{t("How to Play")}</span>
          </button>

          {/* Card Helper Button */}
          <Link
            href="/helper"
            className="py-2 text-slate-400 hover:text-indigo-400 transition-colors text-sm"
          >
            <span>{t("Card Helper")}</span>
          </Link>
        </div>
      </div>

      {/* Rules Popup */}
      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setShowRules(false)}
          />
          
          {/* Rules Modal */}
          <div className="relative bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl">
            {/* Header */}
            <div className="sticky top-0 bg-slate-900 border-b border-slate-700 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-amber-400">{t("How to Play Ongdu")}</h2><LanguageSwitch />
              <button
                onClick={() => setShowRules(false)}
                aria-label={t("Close")}
                className="text-slate-400 hover:text-white transition-colors text-2xl leading-none"
              >
                ×
              </button>
            </div>
            
            {/* Content */}
            <div className="px-6 py-5 space-y-5">
              {/* Overview */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("🎯 Goal")}</h3>
                <p className="text-slate-300 text-sm leading-relaxed">{t("Arrange 9 cards into 3 layers (3 cards each). Beat opponents layer-by-layer to win points and cash!")}</p>
              </section>

              {/* A round */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("help.round")}</h3>
                <ol className="list-inside list-decimal text-slate-300 text-sm space-y-1.5 marker:text-amber-400">
                  <li>{t("help.round.deal")}</li>
                  <li>{t("help.round.arrange")}</li>
                  <li>{t("help.round.score")}</li>
                </ol>
              </section>

              {/* Layer Rules */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("📚 Layer Rules")}</h3>
                <ul className="text-slate-300 text-sm space-y-1.5">
                  <RuleItem><strong>{t("Top")}</strong>{' '}{t("help.layers.top")}</RuleItem>
                  <RuleItem><strong>{t("Middle")}</strong>{' '}{t("help.layers.middle")}</RuleItem>
                  <RuleItem><strong>{t("Bottom")}</strong>{' '}{t("help.layers.bottom")}</RuleItem>
                  <RuleItem>{t("help.layers.equal")} {t("help.layers.exception")}</RuleItem>
                  <RuleItem marker="⚠">{t("help.layers.foul")}</RuleItem>
                </ul>
              </section>

              {/* Hand Rankings */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("🏆 Hand Rankings (Strongest → Weakest)")}</h3>
                <div className="bg-slate-800/50 rounded-lg p-3 space-y-2 text-sm text-slate-300">
                  {([
                    ["Three of a Kind", '7♠ 7♥ 7♦', t("help.pts", { points: 5 })],
                    ["help.rank.flush", 'J♥ Q♥ K♥', t("help.pts", { points: 5 })],
                    ["help.rank.wildTriple", '★ 7♠ 7♥', t("help.pts", { points: 5 })],
                    ["help.rank.wildFlush", '★ Q♥ K♥', t("help.pts", { points: 5 })],
                    ["help.rank.faces", 'J♠ J♥ Q♦', t("help.pts", { points: 3 })],
                    ["help.rank.sum", '2♠ 3♥ 4♦', t("help.pts.sum")],
                  ] as const).map(([name, example, points]) => (
                    <div key={name} className="flex items-start justify-between gap-3">
                      <span>{t(name)} <ExampleCards cards={example} /></span>
                      <span className="max-w-24 shrink-0 text-right text-amber-400">{points}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-slate-400 text-sm">{t("help.rank.ties")}</p>
              </section>

              {/* Card Values */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("🃏 Card Values (for Sum)")}</h3>
                <p className="text-slate-300 text-sm">{t("help.values")}</p>
                <p className="mt-1 text-slate-300 text-sm"><ExampleCards cards="8♠ 7♥ K♦" /> = 25 → <strong>5</strong></p>
              </section>

              {/* Jokers */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("help.wilds")}</h3>
                <ul className="mb-2 grid grid-cols-3 gap-2 text-center text-sm text-slate-300">
                  {JOKER_CARDS.map(card => (
                    <li key={card.id} className="flex flex-col items-center gap-1">
                      <span aria-hidden="true"><Card card={card} size="sm" /></span>
                      {cardLabel(card)}
                    </li>
                  ))}
                </ul>
                <p className="mb-2 text-slate-300 text-sm">{t("help.wilds.intro")}</p>
                <ul className="text-slate-300 text-sm space-y-1.5">
                  <RuleItem><ExampleCards cards="★ 7♠ 7♥" /> {t("help.wilds.pair")}</RuleItem>
                  <RuleItem><ExampleCards cards="★ Q♥ K♥" /> {t("help.wilds.flush")}</RuleItem>
                  <RuleItem><ExampleCards cards="★ Q♥ K♠" /> {t("help.wilds.faces")}</RuleItem>
                  <RuleItem><ExampleCards cards="★ 2♠ 5♦" /> {t("help.wilds.nine")}</RuleItem>
                  <RuleItem><ExampleCards cards="★ ★ K♣" /> {t("help.wilds.two")}</RuleItem>
                </ul>
              </section>

              {/* Scoring */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("💰 Scoring")}</h3>
                <ul className="text-slate-300 text-sm space-y-1.5">
                  <RuleItem>{t("help.scoring.layers")}</RuleItem>
                  <RuleItem>{t("help.scoring.screen")}</RuleItem>
                  <RuleItem><strong>{t("$1 per point")}</strong>{' '}{t("- loser pays winner")}</RuleItem>
                </ul>
              </section>

              {/* Special Hands */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("help.special")}</h3>
                <p className="mb-2 text-slate-300 text-sm">{t("help.special.intro")}</p>
                <ol className="space-y-2 text-sm text-slate-300">
                  <li className="space-y-1.5 rounded-lg bg-slate-800/50 p-3">
                    <SpecialHandTitle name={t("Single Color")} points={t("help.pts", { points: 10 })} />
                    <p>{t("help.special.singleColor")}</p>
                    <ul className="space-y-1.5">
                      <RuleItem>{t("help.special.singleColor.red")}</RuleItem>
                      <RuleItem>{t("help.special.singleColor.black")}</RuleItem>
                    </ul>
                    <p>{t("help.special.singleColor.either")}</p>
                    <p>{t("help.special.noArranging")} {t("help.special.singleColor.best")}</p>
                  </li>
                  <li className="rounded-lg bg-slate-800/50 p-3">
                    <SpecialHandTitle name={t("Three Jokers")} points={t("help.pts", { points: 10 })} />
                    <ExampleCards cards="★ ★ ★" /> {t("help.special.noArranging")}
                  </li>
                  <li className="rounded-lg bg-slate-800/50 p-3">
                    <SpecialHandTitle name={t("Four of a Kind")} points={t("help.pts", { points: 10 })} />
                    <ExampleCards cards="9♠ 9♥ 9♦ 9♣" /> {t("help.special.noArranging")} {t("help.special.four")}
                  </li>
                  <li className="space-y-1.5 rounded-lg bg-slate-800/50 p-3">
                    <SpecialHandTitle name={t("Boom")} points={t("help.pts", { points: '3–15' })} />
                    <p>{t("help.special.boom")}</p>
                    <p><ExampleCards cards="2♠ 3♥ 4♦" /> + <ExampleCards cards="J♠ J♥ Q♦" /> + <ExampleCards cards="7♠ 7♥ 7♦" /> = 1 + 3 + 5 = <strong>9</strong></p>
                    <p>{t("help.special.boomOrder")} {t("help.special.boomTie")}</p>
                    <p>{t("help.special.discard")}</p>
                  </li>
                </ol>
                <p className="mt-2 text-slate-300 text-sm">{t("help.special.foul")}</p>
              </section>

              {/* Game End */}
              <section>
                <h3 className="text-emerald-400 font-semibold mb-2">{t("🏁 Game End")}</h3>
                <p className="text-slate-300 text-sm">{t("Game ends when any player goes bankrupt. Richest player wins!")}</p>
              </section>
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-slate-900 border-t border-slate-700 px-6 py-4">
              <button
                onClick={() => setShowRules(false)}
                aria-label={t("Close")}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 font-bold transition-all hover:from-amber-400 hover:to-orange-400"
              >{t("Got it!")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

