// What the score screen shows: the round from the human player's side. Every
// number comes from the scoring in game-logic.ts.

import type { Player, RoundScore } from './types';
import { compareArrangements } from './game-logic';

export interface OpponentSummary {
  player: Player;
  cashChange: number;       // The opponent's own result, against the whole table
  net: number;              // Your points against this opponent
  layers: number[] | null;  // Your points for top, middle and bottom. Null when a
                            // special hand or a foul decided it instead.
}

export interface ScoreSummary {
  you: Player;
  cashChange: number;
  layerTotals: number[] | null;  // Null when no opponent's layers were compared
  opponents: OpponentSummary[];  // In seat order, or by cash at game over
}

export function summarizeRound(players: Player[], roundScores: RoundScore[], isGameOver: boolean): ScoreSummary {
  const you = players.find(p => p.isHuman)!;
  const scoreOf = (player: Player) => roundScores.find(score => score.playerId === player.id)!;

  const opponents = players.filter(p => p !== you).map(player => {
    const { layerComparisons } = compareArrangements(you, player);
    return {
      player,
      cashChange: scoreOf(player).cashChange,
      net: scoreOf(you).pointsAgainst[player.id],
      layers: layerComparisons.length > 0
        ? layerComparisons.map(({ winner, points }) => (winner === player.id ? -points : points))
        : null,
    };
  });
  if (isGameOver) opponents.sort((a, b) => b.player.cash - a.player.cash);

  const compared = opponents.flatMap(({ layers }) => (layers ? [layers] : []));
  return {
    you,
    cashChange: scoreOf(you).cashChange,
    layerTotals: compared.length > 0
      ? [0, 1, 2].map(i => compared.reduce((sum, layers) => sum + layers[i], 0))
      : null,
    opponents,
  };
}
