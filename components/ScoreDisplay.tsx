'use client';

import type { CSSProperties } from 'react';
import { layerLabels, specialHandLabels } from '@/lib/i18n/core';
import { useLocale } from '@/lib/i18n/context';
import type { Card as CardType, Player, RoundScore } from '@/lib/types';
import { evaluateHand, findWinners, getFinalIcon, getPlace, getSpecialHand, isFoul } from '@/lib/game-logic';
import { summarizeRound, type ScoreSummary } from '@/lib/score-summary';
import Card from './Card';

interface ScoreDisplayProps {
  players: Player[];
  roundScores: RoundScore[];
  currentRound: number;
  onContinue: () => void;
  isGameOver: boolean;
}

const LAYERS = ['top', 'middle', 'bottom'] as const;
type LayerName = (typeof LAYERS)[number];

const pointsColor = (points: number) =>
  points > 0 ? 'text-emerald-300' : points < 0 ? 'text-rose-300' : 'text-slate-200';
const badgeColor = (points: number) =>
  points > 0 ? 'bg-emerald-500/20 text-emerald-300' : points < 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-600/40 text-slate-200';

const layerCards = (player: Player, layer: LayerName) =>
  (player.arrangement?.[layer].cards ?? []).filter((card): card is CardType => card !== null);

export default function ScoreDisplay({ players, roundScores, currentRound, onContinue, isGameOver }: ScoreDisplayProps) {
  const { t, money, placeLabel, playerLabel, list } = useLocale();
  const summary = summarizeRound(players, roundScores, isGameOver);
  const { you, cashChange, opponents } = summary;

  const roundResult = cashChange > 0 ? t('score.won', { amount: money(cashChange) })
    : cashChange < 0 ? t('score.lost', { amount: money(-cashChange) })
    : t('score.even');

  const winners = findWinners(players);
  const gameResult = winners.length > 1 ? t('score.over.tied', { names: list(winners.map(playerLabel)) })
    : winners[0] === you ? t('score.over.you')
    : t('score.over.one', { name: playerLabel(winners[0]) });

  return (
    <main className="mx-auto flex h-dvh max-w-xl flex-col gap-1 bg-slate-950 px-2 pt-[max(6px,env(safe-area-inset-top))] pb-[max(6px,env(safe-area-inset-bottom))] text-slate-100">
      <header className="flex min-h-11 shrink-0 items-center justify-between gap-3 px-1 leading-[1.4]">
        <h1 className={`text-[20px] font-bold ${isGameOver ? 'text-amber-300' : pointsColor(cashChange)}`}>
          {isGameOver ? gameResult : roundResult}
        </h1>
        <div className="shrink-0 text-right text-[13px]">
          <p className="text-slate-300">{t('roundNumber', { count: currentRound })}</p>
          {isGameOver
            ? <p className={`font-bold ${pointsColor(cashChange)}`}>{roundResult}</p>
            : <p className="font-bold">{money(you.cash)} · {placeLabel(getPlace(players, you))}</p>}
        </div>
      </header>

      {/* The cards are sized to fit this area. If they would get too small, it scrolls. */}
      <div className="score-board min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {opponents.length === 1
          ? <Duel players={players} summary={summary} isGameOver={isGameOver} />
          : <Table players={players} summary={summary} isGameOver={isGameOver} />}
      </div>

      <button
        onClick={onContinue}
        className="h-12 w-full shrink-0 rounded-xl bg-emerald-500 text-[16px] font-bold text-slate-950 transition-colors hover:bg-emerald-400"
      >
        {isGameOver ? t('Return to Lobby') : t('Next Round')}
      </button>
    </main>
  );
}

interface BoardProps {
  players: Player[];
  summary: ScoreSummary;
  isGameOver: boolean;
}

// You on top, then a row for each opponent, with the three layers side by side.
function Table({ players, summary, isGameOver }: BoardProps) {
  const { t } = useLocale();
  const { you, cashChange, layerTotals, opponents } = summary;
  // The only title that can need a second line. The cards make room for it.
  const longTitles = isGameOver
    ? players.filter(p => p.isBankrupt && (isFoul(p) || getSpecialHand(p.arrangement!))).length
    : 0;

  return (
    <div className="score-table" style={{ '--rows': players.length, '--long-titles': longTitles } as CSSProperties}>
      <div aria-hidden="true" className="flex justify-between px-1.5 text-[12px] leading-4 text-slate-300">
        {LAYERS.map(layer => <span key={layer} className="w-(--layer-w)">{t(layerLabels[layer])}</span>)}
      </div>
      <ul className="flex flex-col gap-(--gap)">
        <li className="rounded-lg bg-amber-400/10 px-1.5 py-[3px] ring-1 ring-inset ring-amber-400/50">
          <div className="flex items-center justify-between gap-1 text-[13px] leading-5">
            <PlayerTitle players={players} player={you} cashChange={cashChange} isGameOver={isGameOver} />
            {layerTotals && <span className="shrink-0 text-[12px] text-slate-300">{t('score.legend')}</span>}
          </div>
          <LayerRow player={you} points={layerTotals} isTotal />
        </li>
        {opponents.map(({ player, cashChange, net, layers }) => (
          <li key={player.id} className="rounded-lg bg-slate-800/60 px-1.5 py-[3px]">
            <div className="flex items-center justify-between gap-1 text-[13px] leading-5">
              <PlayerTitle players={players} player={player} cashChange={cashChange} isGameOver={isGameOver} />
              <NetBadge player={player} net={net} />
            </div>
            <LayerRow player={player} points={layers} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function LayerRow({ player, points, isTotal = false }: { player: Player; points: number[] | null; isTotal?: boolean }) {
  const { t } = useLocale();
  return (
    <div className="flex justify-between">
      {LAYERS.map((layer, i) => (
        <div key={layer} role="group" aria-label={t(layerLabels[layer])} className="w-(--layer-w)">
          <LayerCards player={player} layer={layer} size="score" />
          <div className="flex justify-between whitespace-nowrap text-[12px] leading-[18px]">
            <HandName player={player} layer={layer} />
            {points && <LayerPoints points={points[i]} isTotal={isTotal} />}
          </div>
        </div>
      ))}
    </div>
  );
}

// Two players have room for large cards, side by side.
function Duel({ players, summary, isGameOver }: BoardProps) {
  const { t } = useLocale();
  const { you, cashChange, opponents: [opponent] } = summary;
  const { layers } = opponent;

  return (
    <div className="score-duel">
      <div className="flex justify-between gap-3 px-1 text-[14px] leading-[1.5]">
        <PlayerTitle players={players} player={you} cashChange={cashChange} isGameOver={isGameOver} />
        <div className="text-right">
          <PlayerTitle players={players} player={opponent.player} cashChange={opponent.cashChange} isGameOver={isGameOver} />
        </div>
      </div>
      {LAYERS.map((layer, i) => {
        const points = layers?.[i] ?? 0;
        return (
          <section key={layer} aria-label={t(layerLabels[layer])} className="rounded-xl bg-slate-800/60 p-1.5">
            <div className="mb-1 grid grid-cols-[1fr_auto_1fr] items-center text-[13px] leading-5">
              <HandName player={you} layer={layer} />
              <span className="flex items-center gap-1.5 text-slate-300">
                {t(layerLabels[layer])}
                {layers && <span className={`rounded px-1.5 ${badgeColor(points)}`}><LayerPoints points={points} /></span>}
              </span>
              <span className="text-right"><HandName player={opponent.player} layer={layer} /></span>
            </div>
            <div className="flex justify-between">
              <div className={points < 0 ? 'opacity-75' : ''}><LayerCards player={you} layer={layer} size="score-lg" /></div>
              <div className={points > 0 ? 'opacity-75' : ''}><LayerCards player={opponent.player} layer={layer} size="score-lg" /></div>
            </div>
          </section>
        );
      })}
      {!layers && <p className="text-center text-[13px] leading-[1.5] text-slate-300">{t('score.notCompared')}</p>}
    </div>
  );
}

// "1st Phoenix 👑 $129 (+17) ★ Boom 7"
function PlayerTitle({ players, player, cashChange, isGameOver }: {
  players: Player[]; player: Player; cashChange: number; isGameOver: boolean;
}) {
  const { t, money, signed, number, placeLabel, playerLabel } = useLocale();
  const specialHand = player.arrangement && getSpecialHand(player.arrangement);
  const icon = isGameOver ? getFinalIcon(players, player) : null;
  // Between rounds your own cash and result are in the header.
  const showCash = !player.isHuman || isGameOver;

  return (
    <span className="score-title">
      <strong className={player.isHuman ? 'text-amber-300' : ''}>
        {isGameOver && `${placeLabel(getPlace(players, player))} `}{playerLabel(player)}
      </strong>
      {icon === 'winner' && <span role="img" aria-label={t('score.winner')}>👑</span>}
      {icon === 'bankrupt' && <span aria-hidden="true">🗑️</span>}
      {isGameOver && player.isBankrupt && <strong className="text-rose-300">{t('BANKRUPT')}</strong>}
      {showCash && (
        <span className="text-slate-300">
          <span className={player.cash < 0 ? 'text-rose-300' : ''}>{money(player.cash)}</span> ({signed(cashChange)})
        </span>
      )}
      {specialHand && (
        <strong className="text-amber-200"><span aria-hidden="true">★</span> {t(specialHandLabels[specialHand.id])} {number(specialHand.points)}</strong>
      )}
      {isFoul(player) && <strong className="text-rose-300"><span aria-hidden="true">⚠{'\uFE0E'}</span> {t('FOUL')}</strong>}
    </span>
  );
}

function NetBadge({ player, net }: { player: Player; net: number }) {
  const { t, signed, playerLabel } = useLocale();
  return (
    <strong className={`relative shrink-0 rounded px-1.5 ${badgeColor(net)}`}>
      <span aria-hidden="true">{t('You')} {signed(net)}</span>
      <span className="sr-only">{t('score.against', { name: playerLabel(player), points: signed(net) })}</span>
    </strong>
  );
}

function LayerCards({ player, layer, size }: { player: Player; layer: LayerName; size: 'score' | 'score-lg' }) {
  return (
    <div className="flex gap-0.5">
      {layerCards(player, layer).map(card => <Card key={card.id} card={card} size={size} />)}
    </div>
  );
}

function HandName({ player, layer }: { player: Player; layer: LayerName }) {
  const { handLabel, shortHandLabel } = useLocale();
  const cards = layerCards(player, layer);
  if (cards.length !== 3) return <span />;
  const evaluation = evaluateHand(cards);
  return (
    <span className="relative text-slate-200">
      <span aria-hidden="true">{shortHandLabel(evaluation, cards)}</span>
      <span className="sr-only">{handLabel(evaluation, cards)}</span>
    </span>
  );
}

// Your points in one layer: against one opponent (✓ +3, ✗ −1 or "tie"), or in total.
function LayerPoints({ points, isTotal = false }: { points: number; isTotal?: boolean }) {
  const { t, signed } = useLocale();
  if (!isTotal && points === 0) return <strong className={pointsColor(0)}>{t('score.tie')}</strong>;
  const spoken = isTotal ? 'score.layer.total' : points > 0 ? 'score.layer.won' : 'score.layer.lost';
  return (
    <strong className={`relative ${pointsColor(points)}`}>
      <span aria-hidden="true">{!isTotal && (points > 0 ? '✓ ' : '✗ ')}{signed(points)}</span>
      <span className="sr-only">{t(spoken, { points: signed(points) })}</span>
    </strong>
  );
}
