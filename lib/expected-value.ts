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
  getHandPoints,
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
  // Not by ID: typed, picked and scanned cards have IDs of their own. For a Joker the
  // key says which one it is, which decides who else can make Single Color.
  const heldCards = new Set(playerCards.map(cardKey));
  return createDeck().filter(card => !heldCards.has(cardKey(card)));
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

// How highly a careless opponent rates a card
function getCardValue(card: Card): number {
  if (card.isWild) return 15; // Jokers are valuable
  const values: Record<string, number> = {
    'A': 14, 'K': 13, 'Q': 12, 'J': 11,
    '10': 10, '9': 9, '8': 8, '7': 7,
    '6': 6, '5': 5, '4': 4, '3': 3, '2': 2,
  };
  return values[card.rank] || 0;
}

// Three of the nine cards, with what the net-point search needs to know about them
interface CardGroup {
  cards: Card[];
  evaluation: HandEvaluation;
  strength: number; // Orders groups exactly like compareHands; equal means a tie
  points: number;
}

function toCardGroup(cards: Card[]): CardGroup {
  const evaluation = evaluateHand(cards);
  return {
    cards,
    evaluation,
    strength: (7 - evaluation.type) * 100 + evaluation.value,
    points: getHandPoints(evaluation),
  };
}

// All 280 ways to split nine cards into three groups, weakest group first
function splitIntoGroups(hand: Card[]): CardGroup[][] {
  const groups = new Map<number, CardGroup>();
  const indexCombos = combinations([0, 1, 2, 3, 4, 5, 6, 7, 8], 3);
  const maskOf = (indices: number[]) => indices.reduce((mask, i) => mask | (1 << i), 0);
  for (const indices of indexCombos) {
    groups.set(maskOf(indices), toCardGroup(indices.map(i => hand[i])));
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

// How a capable opponent plays: the best special hand, otherwise the strongest layers
function getCapableOpponentLayout(hand: Card[]): OpponentLayout {
  const strengthOf = (layers: CardGroup[]) => layers.reduce((sum, layer) => sum + layer.strength, 0);
  const layouts = findSpecialHands(hand).map(({ groups, specialHand }) => ({ layers: groups, specialHand }));
  return layouts.reduce((best, layout) => {
    const difference = compareSpecialHands(layout.specialHand, best.specialHand)
      || strengthOf(layout.layers) - strengthOf(best.layers);
    return difference > 0 ? layout : best;
  });
}

// How a careless opponent plays: the three highest cards together, then the next
// three, then the rest, without looking for better hands or special hands.
function getCarelessOpponentLayout(hand: Card[]): OpponentLayout {
  const sorted = [...hand].sort((a, b) => getCardValue(a) - getCardValue(b));
  const layers = [0, 3, 6].map(start => toCardGroup(sorted.slice(start, start + 3)));
  return { layers: layers.sort((a, b) => a.strength - b.strength), specialHand: null };
}

// How well a player reads the others. This, not the sample size, is what separates
// Medium (careless) from Hard, Best Hand and the helper (capable): even 25 samples
// play almost as well as 300.
export type OpponentModel = 'careless' | 'capable';

// Opponent hands sampled for each decision
const NET_POINTS_SAMPLES = 300;

// Rank every layout of every given hand by the points it wins minus the points it
// loses. More than one hand means a choice of discard.
function rankByNetPoints(
  hands: { discardedCard?: Card; kept: Card[] }[],
  numOpponents: number,
  sampleSize: number,
  opponentModel: OpponentModel
): EVRankedArrangement[] {
  const seenCards = [...new Set(hands.flatMap(({ kept }) => kept))];
  const opponents = sampleOpponentHands(getRemainingDeck(seenCards), sampleSize)
    .map(opponentModel === 'capable' ? getCapableOpponentLayout : getCarelessOpponentLayout);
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
// Always against capable opponents: careless ones make ordinary layers look better
// than they are, and the special hand would be passed over too often.
export function rankSpecialHandLayouts(cards: Card[], numOpponents: number, sampleSize: number): EVRankedArrangement[] | null {
  return canBeSpecialHand(cards) ? rankByNetPoints([{ kept: cards }], numOpponents, sampleSize, 'capable') : null;
}

// The same for ten cards, where the discard may leave a special hand. The discard that
// is worth more is chosen: a Boom that pays more is preferred to Single Color or four of
// a kind, although both would beat it if they met. Without such a Boom, Single Color,
// three Jokers and four of a kind are never broken up for ordinary layers.
export function rankSpecialHandDiscards(cards: Card[], numOpponents: number, sampleSize: number): EVRankedArrangement[] | null {
  const options = getDiscardOptions(cards);
  const special = options.filter(({ kept }) => canBeSpecialHand(kept));
  if (special.length === 0) return null;
  const keepsDealtSpecialHand = special.some(({ kept }) => getDealtSpecialHand(kept));
  return rankByNetPoints(keepsDealtSpecialHand ? special : options, numOpponents, sampleSize, 'capable');
}

function getDiscardOptions(cards: Card[]): { discardedCard: Card; kept: Card[] }[] {
  return cards.map((discardedCard, i) => ({ discardedCard, kept: cards.filter((_, idx) => idx !== i) }));
}

// All layouts of nine cards, best first
export function rankLayouts(
  cards: Card[],
  numOpponents: number,
  opponentModel: OpponentModel = 'capable'
): EVRankedArrangement[] {
  if (cards.length !== 9) return [];
  return rankSpecialHandLayouts(cards, numOpponents, NET_POINTS_SAMPLES)
    ?? rankByNetPoints([{ kept: cards }], numOpponents, NET_POINTS_SAMPLES, opponentModel);
}

// All discards from ten cards with all layouts of the other nine, best first
export function rankDiscards(
  cards: Card[],
  numOpponents: number,
  opponentModel: OpponentModel = 'capable'
): EVRankedArrangement[] {
  if (cards.length !== 10) return [];
  return rankSpecialHandDiscards(cards, numOpponents, NET_POINTS_SAMPLES)
    ?? rankByNetPoints(getDiscardOptions(cards), numOpponents, NET_POINTS_SAMPLES, opponentModel);
}
