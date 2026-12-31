// Expected Value calculation for card arrangement optimization

import {
  Card,
  PlayerArrangement,
  HandEvaluation,
  SpecialHand,
} from './types';
import {
  createDeck,
  shuffleDeck,
  evaluateHand,
  compareHands,
  getHandPoints,
  validateArrangement,
  getDealtSpecialHand,
  getBoom,
  compareSpecialHands,
} from './game-logic';

// Expected value result for an arrangement
export interface ExpectedValueResult {
  topEV: number;
  middleEV: number;
  bottomEV: number;
  totalEV: number;
  winRates: {
    top: number;
    middle: number;
    bottom: number;
  };
}

// Arrangement ranked by EV
export interface EVRankedArrangement {
  arrangement: PlayerArrangement;
  evaluations: {
    top: HandEvaluation;
    middle: HandEvaluation;
    bottom: HandEvaluation;
  };
  ev: ExpectedValueResult;
  discardedCard?: Card;
}

// Get remaining deck after removing player's cards
export function getRemainingDeck(playerCards: Card[]): Card[] {
  const cardKey = (card: Card) => `${card.rank}-${card.suit}`;
  const heldCards = new Set(playerCards.filter(c => !c.isWild).map(cardKey));
  // Wildcards are interchangeable, so count them. Typed and scanned cards have
  // IDs that do not say which of the deck's wildcards they are.
  let wildcardsToRemove = playerCards.filter(c => c.isWild).length;

  return createDeck().filter(card =>
    card.isWild ? wildcardsToRemove-- <= 0 : !heldCards.has(cardKey(card))
  );
}

// Sample random opponent hands from remaining deck
export function sampleOpponentHands(
  remainingDeck: Card[],
  numSamples: number
): Card[][] {
  const samples: Card[][] = [];

  for (let i = 0; i < numSamples; i++) {
    const shuffled = shuffleDeck([...remainingDeck]);
    // Take 9 cards for one opponent hand
    samples.push(shuffled.slice(0, 9));
  }

  return samples;
}

// Generate all combinations of k elements from array
function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];

  const result: T[][] = [];
  const [first, ...rest] = arr;

  for (const combo of combinations(rest, k - 1)) {
    result.push([first, ...combo]);
  }
  for (const combo of combinations(rest, k)) {
    result.push(combo);
  }

  return result;
}

// Fast card value for sorting (used in greedy arrangement)
function getCardValue(card: Card): number {
  if (card.isWild) return 15; // Wildcards are valuable
  const values: Record<string, number> = {
    'A': 14, 'K': 13, 'Q': 12, 'J': 11,
    '10': 10, '9': 9, '8': 8, '7': 7,
    '6': 6, '5': 5, '4': 4, '3': 3, '2': 2,
  };
  return values[card.rank] || 0;
}

// Fast greedy arrangement for opponent simulation
// Instead of checking all 1680 combinations, use a heuristic O(n log n) approach
function findBestArrangementForHand(hand: Card[]): PlayerArrangement | null {
  if (hand.length !== 9) return null;

  // Sort cards by value (descending)
  const sorted = [...hand].sort((a, b) => getCardValue(b) - getCardValue(a));

  // Greedy assignment: best 3 to bottom, next 3 to middle, rest to top
  const arrangement: PlayerArrangement = {
    bottom: { cards: [sorted[0], sorted[1], sorted[2]] },
    middle: { cards: [sorted[3], sorted[4], sorted[5]] },
    top: { cards: [sorted[6], sorted[7], sorted[8]] },
  };

  // Check if valid, if not try swapping layers
  if (validateArrangement(arrangement)) {
    return arrangement;
  }

  // Try middle-bottom swap
  const swap1: PlayerArrangement = {
    bottom: { cards: [sorted[3], sorted[4], sorted[5]] },
    middle: { cards: [sorted[0], sorted[1], sorted[2]] },
    top: { cards: [sorted[6], sorted[7], sorted[8]] },
  };
  if (validateArrangement(swap1)) {
    return swap1;
  }

  // Try top-middle swap
  const swap2: PlayerArrangement = {
    bottom: { cards: [sorted[0], sorted[1], sorted[2]] },
    middle: { cards: [sorted[6], sorted[7], sorted[8]] },
    top: { cards: [sorted[3], sorted[4], sorted[5]] },
  };
  if (validateArrangement(swap2)) {
    return swap2;
  }

  // Fallback: reverse order
  const reversed: PlayerArrangement = {
    bottom: { cards: [sorted[6], sorted[7], sorted[8]] },
    middle: { cards: [sorted[3], sorted[4], sorted[5]] },
    top: { cards: [sorted[0], sorted[1], sorted[2]] },
  };
  if (validateArrangement(reversed)) {
    return reversed;
  }

  // Last resort: just return something valid by trying a few more permutations
  const groups = [
    [sorted[0], sorted[1], sorted[2]],
    [sorted[3], sorted[4], sorted[5]],
    [sorted[6], sorted[7], sorted[8]],
  ];

  for (const [t, m, b] of [[0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]]) {
    const arr: PlayerArrangement = {
      top: { cards: groups[t] },
      middle: { cards: groups[m] },
      bottom: { cards: groups[b] },
    };
    if (validateArrangement(arr)) {
      return arr;
    }
  }

  return null;
}

// Calculate win rate for a single layer against opponent samples
export function calculateLayerWinRate(
  myLayerCards: Card[],
  opponentArrangements: PlayerArrangement[],
  layer: 'top' | 'middle' | 'bottom'
): number {
  if (opponentArrangements.length === 0) return 0.5;

  const myEval = evaluateHand(myLayerCards);
  let wins = 0;
  let ties = 0;

  for (const oppArrangement of opponentArrangements) {
    const oppCards = oppArrangement[layer].cards.filter(c => c !== null) as Card[];
    const oppEval = evaluateHand(oppCards);

    const result = compareHands(myEval, oppEval);
    if (result > 0) wins++;
    else if (result === 0) ties++;
  }

  // Ties count as 0.5 wins
  return (wins + ties * 0.5) / opponentArrangements.length;
}

// Three of the nine cards, with what the net-point search needs to know about them
interface CardGroup {
  cards: Card[];
  evaluation: HandEvaluation;
  strength: number; // Orders groups exactly like compareHands; equal means a tie
  points: number;
}

// All 280 ways to split nine cards into three groups, weakest group first
function splitIntoGroups(hand: Card[]): CardGroup[][] {
  const groups = new Map<number, CardGroup>();
  const indexCombos = combinations([0, 1, 2, 3, 4, 5, 6, 7, 8], 3);
  const maskOf = (indices: number[]) => indices.reduce((mask, i) => mask | (1 << i), 0);
  for (const indices of indexCombos) {
    const cards = indices.map(i => hand[i]);
    const evaluation = evaluateHand(cards);
    groups.set(maskOf(indices), {
      cards,
      evaluation,
      strength: (7 - evaluation.type) * 100 + evaluation.value,
      points: getHandPoints(evaluation),
    });
  }

  const splits: CardGroup[][] = [];
  const masks = [...groups.keys()];
  const all = (1 << 9) - 1;
  for (const first of masks) {
    if (!(first & 1)) continue; // The first group is the one with the first card
    const rest = all & ~first;
    const lowest = rest & -rest;
    for (const second of masks) {
      if (second & first || !(second & lowest)) continue;
      splits.push([first, second, rest & ~second]
        .map(mask => groups.get(mask)!)
        .sort((a, b) => a.strength - b.strength));
    }
  }
  return splits;
}

// The special hand each split makes, if any
function findSpecialHands(hand: Card[]): { groups: CardGroup[]; specialHand: SpecialHand | null }[] {
  const dealtSpecialHand = getDealtSpecialHand(hand);
  const hasWildcard = hand.some(card => card.isWild);
  return splitIntoGroups(hand).map(groups => ({
    groups,
    specialHand: dealtSpecialHand ?? getBoom(groups.map(group => group.evaluation), hasWildcard),
  }));
}

function canBeSpecialHand(hand: Card[]): boolean {
  return findSpecialHands(hand).some(({ specialHand }) => specialHand);
}

interface OpponentLayout {
  specialHand: SpecialHand | null;
  layers: CardGroup[]; // Top, middle, bottom
}

// How a capable opponent plays: the best special hand, otherwise the strongest
// layers. The quick guess in findBestArrangementForHand is too weak for weighing a
// special hand against ordinary layers, because it makes those layers look better.
function getCapableOpponentLayout(hand: Card[]): OpponentLayout {
  const strengthOf = (layers: CardGroup[]) => layers.reduce((sum, layer) => sum + layer.strength, 0);
  const layouts = findSpecialHands(hand).map(({ groups, specialHand }) => ({ layers: groups, specialHand }));
  return layouts.reduce((best, layout) => {
    const difference = compareSpecialHands(layout.specialHand, best.specialHand)
      || strengthOf(layout.layers) - strengthOf(best.layers);
    return difference > 0 ? layout : best;
  });
}

// Rank every layout of every given hand by the points it wins minus the points it
// loses. A special hand can only be compared with ordinary layers this way: it
// loses nothing to them, while the other estimates here count only points won.
// More than one hand means a choice of discard.
function rankByNetPoints(
  hands: { discardedCard?: Card; kept: Card[] }[],
  numOpponents: number,
  sampleSize: number
): EVRankedArrangement[] {
  const seenCards = [...new Set(hands.flatMap(({ kept }) => kept))];
  const opponents = sampleOpponentHands(getRemainingDeck(seenCards), sampleSize).map(getCapableOpponentLayout);
  const ordinaryOpponents = opponents.filter(opponent => !opponent.specialHand);
  const specialOpponents = opponents.flatMap(({ specialHand }) => specialHand ?? []);
  const lostToSpecialHands = specialOpponents.reduce((sum, { points }) => sum + points, 0);
  const perSample = numOpponents / opponents.length;

  // Net points and win rate of one group played in one layer (0 = top)
  const playLayer = (group: CardGroup, layer: number) => {
    let net = 0;
    let wins = 0;
    for (const { layers } of ordinaryOpponents) {
      const difference = group.strength - layers[layer].strength;
      if (difference > 0) {
        net += group.points;
        wins++;
      } else if (difference < 0) {
        net -= layers[layer].points;
      } else {
        wins += 0.5;
      }
    }
    return { ev: (net - lostToSpecialHands / 3) * perSample, winRate: wins / opponents.length };
  };

  const playSpecialHand = (specialHand: SpecialHand): ExpectedValueResult => {
    let net = ordinaryOpponents.length * specialHand.points;
    let wins = ordinaryOpponents.length;
    for (const opponent of specialOpponents) {
      const comparison = compareSpecialHands(specialHand, opponent);
      if (comparison > 0) {
        net += specialHand.points;
        wins++;
      } else if (comparison < 0) {
        net -= opponent.points;
      } else {
        wins += 0.5;
      }
    }
    // The layers are not compared, so each one carries the chance of winning the
    // whole matchup and a third of the points.
    const totalEV = net * perSample;
    const winRate = wins / opponents.length;
    return {
      topEV: totalEV / 3,
      middleEV: totalEV / 3,
      bottomEV: totalEV / 3,
      totalEV,
      winRates: { top: winRate, middle: winRate, bottom: winRate },
    };
  };

  const ranked: (EVRankedArrangement & { layersEV: number; specialHand: SpecialHand | null })[] = [];
  for (const { discardedCard, kept } of hands) {
    const played = new Map<CardGroup, ReturnType<typeof playLayer>[]>();
    const playAllLayers = (group: CardGroup) => {
      let results = played.get(group);
      if (!results) {
        results = [0, 1, 2].map(layer => playLayer(group, layer));
        played.set(group, results);
      }
      return results;
    };

    for (const { groups: split, specialHand } of findSpecialHands(kept)) {
      // Groups that tie can trade places. That matters only when layers are compared.
      const [a, b, c] = split;
      const orders = specialHand ? [split] : [split, [b, a, c], [a, c, b], [c, b, a], [b, c, a], [c, a, b]]
        .filter(([top, middle, bottom]) => top.strength <= middle.strength && middle.strength <= bottom.strength);

      for (const [top, middle, bottom] of orders) {
        const topResult = playAllLayers(top)[0];
        const middleResult = playAllLayers(middle)[1];
        const bottomResult = playAllLayers(bottom)[2];
        const layersEV = topResult.ev + middleResult.ev + bottomResult.ev;
        ranked.push({
          arrangement: { top: { cards: top.cards }, middle: { cards: middle.cards }, bottom: { cards: bottom.cards } },
          evaluations: { top: top.evaluation, middle: middle.evaluation, bottom: bottom.evaluation },
          ev: specialHand ? playSpecialHand(specialHand) : {
            topEV: topResult.ev,
            middleEV: middleResult.ev,
            bottomEV: bottomResult.ev,
            totalEV: layersEV,
            winRates: { top: topResult.winRate, middle: middleResult.winRate, bottom: bottomResult.winRate },
          },
          ...(discardedCard && { discardedCard }),
          layersEV,
          specialHand,
        });
      }
    }
  }

  // Between Booms worth the same, take the one that wins ties. Every layout of a hand
  // that wins as dealt is worth the same: the value of its layers decides then, so
  // that the suggestion still looks like a sensible layout.
  ranked.sort((a, b) => b.ev.totalEV - a.ev.totalEV
    || compareSpecialHands(b.specialHand, a.specialHand)
    || b.layersEV - a.layersEV);
  return ranked.map(({ arrangement, evaluations, ev, discardedCard }) => ({
    arrangement, evaluations, ev, ...(discardedCard && { discardedCard }),
  }));
}

// Every AI level and the helper come here first. Ranks the layouts of a nine-card
// hand that can be played as a special hand, or returns null for any other hand.
export function rankSpecialHandLayouts(cards: Card[], numOpponents: number, sampleSize: number): EVRankedArrangement[] | null {
  return canBeSpecialHand(cards) ? rankByNetPoints([{ kept: cards }], numOpponents, sampleSize) : null;
}

// The same for ten cards, where the discard may leave a special hand. Four of a kind
// and three wildcards are kept, unless a Boom is worth more.
export function rankSpecialHandDiscards(cards: Card[], numOpponents: number, sampleSize: number): EVRankedArrangement[] | null {
  const options = getDiscardOptions(cards);
  const special = options.filter(({ kept }) => canBeSpecialHand(kept));
  if (special.length === 0) return null;
  const keepsDealtSpecialHand = special.some(({ kept }) => getDealtSpecialHand(kept));
  return rankByNetPoints(keepsDealtSpecialHand ? special : options, numOpponents, sampleSize);
}

// Find top N arrangements ranked by expected value
export function findBestArrangementsByEV(
  cards: Card[],
  numOpponents: number = 1,
  topN: number = 4,
  sampleSize: number = 50 // Reduced for performance with multiple arrangements
): EVRankedArrangement[] {
  if (cards.length !== 9) return [];
  const special = rankSpecialHandLayouts(cards, numOpponents, sampleSize);
  if (special) return special.slice(0, topN);

  // First, find all valid arrangements
  const validArrangements: {
    arrangement: PlayerArrangement;
    evaluations: {
      top: HandEvaluation;
      middle: HandEvaluation;
      bottom: HandEvaluation;
    };
  }[] = [];

  const firstGroupCombos = combinations(cards, 3);
  const seen = new Set<string>();

  for (const group1 of firstGroupCombos) {
    const remaining1 = cards.filter(c => !group1.includes(c));
    const secondGroupCombos = combinations(remaining1, 3);

    for (const group2 of secondGroupCombos) {
      const group3 = remaining1.filter(c => !group2.includes(c));

      const groups = [group1, group2, group3];
      const permutations = [
        [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]
      ];

      for (const perm of permutations) {
        const arrangement: PlayerArrangement = {
          top: { cards: [...groups[perm[0]]] },
          middle: { cards: [...groups[perm[1]]] },
          bottom: { cards: [...groups[perm[2]]] },
        };

        // Deduplicate
        const key = [
          arrangement.top.cards.map(c => c?.id).sort().join(','),
          arrangement.middle.cards.map(c => c?.id).sort().join(','),
          arrangement.bottom.cards.map(c => c?.id).sort().join(','),
        ].join('|');

        if (seen.has(key)) continue;
        seen.add(key);

        if (validateArrangement(arrangement)) {
          const topCards = arrangement.top.cards as Card[];
          const middleCards = arrangement.middle.cards as Card[];
          const bottomCards = arrangement.bottom.cards as Card[];

          validArrangements.push({
            arrangement,
            evaluations: {
              top: evaluateHand(topCards),
              middle: evaluateHand(middleCards),
              bottom: evaluateHand(bottomCards),
            },
          });
        }
      }
    }
  }

  // Pre-compute opponent samples once for all arrangements
  const remainingDeck = getRemainingDeck(cards);
  const opponentHands = sampleOpponentHands(remainingDeck, sampleSize);

  // Find best arrangements for opponents
  const opponentArrangements: PlayerArrangement[] = [];
  for (const hand of opponentHands) {
    const bestArrangement = findBestArrangementForHand(hand);
    if (bestArrangement) {
      opponentArrangements.push(bestArrangement);
    }
  }

  // Calculate EV for each valid arrangement
  const rankedArrangements: EVRankedArrangement[] = [];

  for (const { arrangement, evaluations } of validArrangements) {
    const topCards = arrangement.top.cards as Card[];
    const middleCards = arrangement.middle.cards as Card[];
    const bottomCards = arrangement.bottom.cards as Card[];

    const topWinRate = calculateLayerWinRate(topCards, opponentArrangements, 'top');
    const middleWinRate = calculateLayerWinRate(middleCards, opponentArrangements, 'middle');
    const bottomWinRate = calculateLayerWinRate(bottomCards, opponentArrangements, 'bottom');

    const topPoints = getHandPoints(evaluations.top);
    const middlePoints = getHandPoints(evaluations.middle);
    const bottomPoints = getHandPoints(evaluations.bottom);

    const topEV = topPoints * topWinRate * numOpponents;
    const middleEV = middlePoints * middleWinRate * numOpponents;
    const bottomEV = bottomPoints * bottomWinRate * numOpponents;

    rankedArrangements.push({
      arrangement,
      evaluations,
      ev: {
        topEV,
        middleEV,
        bottomEV,
        totalEV: topEV + middleEV + bottomEV,
        winRates: {
          top: topWinRate,
          middle: middleWinRate,
          bottom: bottomWinRate,
        },
      },
    });
  }

  // Sort by total EV descending
  rankedArrangements.sort((a, b) => b.ev.totalEV - a.ev.totalEV);

  return rankedArrangements.slice(0, topN);
}

function getDiscardOptions(cards: Card[]): { discardedCard: Card; kept: Card[] }[] {
  return cards.map((discardedCard, i) => ({ discardedCard, kept: cards.filter((_, idx) => idx !== i) }));
}

// Find best arrangements for 10 cards (try removing each card)
export function findBestArrangementsByEVFor10(
  cards: Card[],
  numOpponents: number = 1,
  topN: number = 4,
  sampleSize: number = 80 // Reduced further for 10-card case
): EVRankedArrangement[] {
  if (cards.length !== 10) return [];

  const special = rankSpecialHandDiscards(cards, numOpponents, sampleSize);
  if (special) return special.slice(0, topN);

  const allArrangements: EVRankedArrangement[] = [];

  for (const { discardedCard, kept } of getDiscardOptions(cards)) {
    const arrangements = findBestArrangementsByEV(kept, numOpponents, 2, sampleSize);

    for (const arr of arrangements) {
      allArrangements.push({
        ...arr,
        discardedCard,
      });
    }
  }

  // Sort by EV and take top N
  allArrangements.sort((a, b) => b.ev.totalEV - a.ev.totalEV);
  return allArrangements.slice(0, topN);
}

// Extended result with variance for Hard mode
export interface EVWithVarianceResult extends ExpectedValueResult {
  variance: number;
  adjustedEV: number;
}

// Calculate variance of outcomes for an arrangement
// Variance = sum of (points × winRate × (1 - winRate)) for each layer
export function calculateVariance(ev: ExpectedValueResult): number {
  const topVariance = ev.topEV * ev.winRates.top * (1 - ev.winRates.top);
  const middleVariance = ev.middleEV * ev.winRates.middle * (1 - ev.winRates.middle);
  const bottomVariance = ev.bottomEV * ev.winRates.bottom * (1 - ev.winRates.bottom);
  return topVariance + middleVariance + bottomVariance;
}

// Calculate risk factor based on bankroll position
// riskFactor > 0.2: ahead, prefer conservative
// riskFactor -0.2 to 0.2: even, play standard
// riskFactor < -0.2: behind, accept higher variance
export function calculateRiskFactor(
  myCash: number,
  opponentCashes: number[],
  startingCash: number
): number {
  if (opponentCashes.length === 0) return 0;
  const avgOpponentCash = opponentCashes.reduce((a, b) => a + b, 0) / opponentCashes.length;
  return (myCash - avgOpponentCash) / startingCash;
}

// Get risk aversion multiplier based on risk factor
// Ahead: higher aversion (penalize variance more)
// Behind: lower aversion (accept variance for comeback)
function getRiskAversion(riskFactor: number): number {
  if (riskFactor > 0.2) {
    // Ahead - be conservative, penalize variance
    return 0.5 + riskFactor;
  } else if (riskFactor < -0.2) {
    // Behind - accept variance for comeback potential
    return Math.max(0, 0.3 + riskFactor);
  }
  // Even - moderate variance penalty
  return 0.3;
}

// Find best arrangement with risk adjustment for Hard mode
export function findBestArrangementWithRisk(
  cards: Card[],
  myCash: number,
  opponentCashes: number[],
  startingCash: number,
  numOpponents: number = 1,
  sampleSize: number = 200
): PlayerArrangement | null {
  if (cards.length !== 9) return null;
  const special = rankSpecialHandLayouts(cards, numOpponents, sampleSize);
  if (special) return special[0].arrangement;

  const riskFactor = calculateRiskFactor(myCash, opponentCashes, startingCash);
  const riskAversion = getRiskAversion(riskFactor);

  // First, find all valid arrangements
  const validArrangements: {
    arrangement: PlayerArrangement;
    evaluations: {
      top: HandEvaluation;
      middle: HandEvaluation;
      bottom: HandEvaluation;
    };
  }[] = [];

  const firstGroupCombos = combinations(cards, 3);
  const seen = new Set<string>();

  for (const group1 of firstGroupCombos) {
    const remaining1 = cards.filter(c => !group1.includes(c));
    const secondGroupCombos = combinations(remaining1, 3);

    for (const group2 of secondGroupCombos) {
      const group3 = remaining1.filter(c => !group2.includes(c));

      const groups = [group1, group2, group3];
      const permutations = [
        [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]
      ];

      for (const perm of permutations) {
        const arrangement: PlayerArrangement = {
          top: { cards: [...groups[perm[0]]] },
          middle: { cards: [...groups[perm[1]]] },
          bottom: { cards: [...groups[perm[2]]] },
        };

        // Deduplicate
        const key = [
          arrangement.top.cards.map(c => c?.id).sort().join(','),
          arrangement.middle.cards.map(c => c?.id).sort().join(','),
          arrangement.bottom.cards.map(c => c?.id).sort().join(','),
        ].join('|');

        if (seen.has(key)) continue;
        seen.add(key);

        if (validateArrangement(arrangement)) {
          const topCards = arrangement.top.cards as Card[];
          const middleCards = arrangement.middle.cards as Card[];
          const bottomCards = arrangement.bottom.cards as Card[];

          validArrangements.push({
            arrangement,
            evaluations: {
              top: evaluateHand(topCards),
              middle: evaluateHand(middleCards),
              bottom: evaluateHand(bottomCards),
            },
          });
        }
      }
    }
  }

  if (validArrangements.length === 0) return null;

  // Pre-compute opponent samples once for all arrangements
  const remainingDeck = getRemainingDeck(cards);
  const opponentHands = sampleOpponentHands(remainingDeck, sampleSize);

  // Find best arrangements for opponents
  const opponentArrangements: PlayerArrangement[] = [];
  for (const hand of opponentHands) {
    const bestArrangement = findBestArrangementForHand(hand);
    if (bestArrangement) {
      opponentArrangements.push(bestArrangement);
    }
  }

  // Calculate adjusted EV for each valid arrangement
  let bestArrangement: PlayerArrangement | null = null;
  let bestAdjustedEV = -Infinity;

  for (const { arrangement, evaluations } of validArrangements) {
    const topCards = arrangement.top.cards as Card[];
    const middleCards = arrangement.middle.cards as Card[];
    const bottomCards = arrangement.bottom.cards as Card[];

    const topWinRate = calculateLayerWinRate(topCards, opponentArrangements, 'top');
    const middleWinRate = calculateLayerWinRate(middleCards, opponentArrangements, 'middle');
    const bottomWinRate = calculateLayerWinRate(bottomCards, opponentArrangements, 'bottom');

    const topPoints = getHandPoints(evaluations.top);
    const middlePoints = getHandPoints(evaluations.middle);
    const bottomPoints = getHandPoints(evaluations.bottom);

    const topEV = topPoints * topWinRate * numOpponents;
    const middleEV = middlePoints * middleWinRate * numOpponents;
    const bottomEV = bottomPoints * bottomWinRate * numOpponents;
    const totalEV = topEV + middleEV + bottomEV;

    const ev: ExpectedValueResult = {
      topEV,
      middleEV,
      bottomEV,
      totalEV,
      winRates: { top: topWinRate, middle: middleWinRate, bottom: bottomWinRate },
    };

    const variance = calculateVariance(ev);
    const adjustedEV = totalEV - (variance * riskAversion);

    if (adjustedEV > bestAdjustedEV) {
      bestAdjustedEV = adjustedEV;
      bestArrangement = arrangement;
    }
  }

  return bestArrangement;
}

// Choose best discard with risk adjustment for Hard mode (6-player)
export function chooseDiscardWithRisk(
  cards: Card[],
  myCash: number,
  opponentCashes: number[],
  startingCash: number,
  numOpponents: number = 1,
  sampleSize: number = 100
): Card | null {
  if (cards.length !== 10) return null;
  const special = rankSpecialHandDiscards(cards, numOpponents, sampleSize);
  if (special) return special[0].discardedCard ?? null;

  const riskFactor = calculateRiskFactor(myCash, opponentCashes, startingCash);
  const riskAversion = getRiskAversion(riskFactor);

  let bestCardToDiscard: Card | null = null;
  let bestAdjustedEV = -Infinity;

  for (const { discardedCard, kept } of getDiscardOptions(cards)) {
    // Get best arrangements for this discard option
    const arrangements = findBestArrangementsByEV(kept, numOpponents, 1, sampleSize);

    if (arrangements.length > 0) {
      const { ev } = arrangements[0];
      const variance = calculateVariance(ev);
      const adjustedEV = ev.totalEV - (variance * riskAversion);

      if (adjustedEV > bestAdjustedEV) {
        bestAdjustedEV = adjustedEV;
        bestCardToDiscard = discardedCard;
      }
    }
  }

  return bestCardToDiscard;
}
