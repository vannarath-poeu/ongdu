// Game logic for Ongdu - deck creation, shuffling, hand evaluation, scoring

import {
  Card,
  Suit,
  Joker,
  Rank,
  Player,
  PlayerArrangement,
  Layer,
  HandType,
  HandEvaluation,
  MatchupResult,
  LayerComparison,
  RoundScore,
  SpecialHand,
} from './types';

const SUITS: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const JOKERS: Joker[] = ['red-joker', 'black-joker', 'red-black-joker'];

// Create a full deck of 55 cards (52 standard + 3 Jokers)
export function createDeck(): Card[] {
  const deck: Card[] = [];
  
  // Standard 52 cards
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${rank}-${suit}`,
        suit,
        rank,
        isWild: false,
      });
    }
  }
  
  // 3 different Jokers
  for (const joker of JOKERS) {
    deck.push({
      id: joker,
      suit: joker,
      rank: 'WILD',
      isWild: true,
    });
  }
  
  return deck;
}

// Cryptographically secure shuffle using Fisher-Yates algorithm
export function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  const array = new Uint32Array(shuffled.length);
  crypto.getRandomValues(array);
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = array[i] % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  return shuffled;
}

// Deal cards to players
// In 6-player games, startingPlayerIndex receives 10 cards (must discard 1)
export function dealCards(deck: Card[], numPlayers: number, startingPlayerIndex: number = 0): { hands: Card[][]; remainingDeck: Card[] } {
  const shuffled = shuffleDeck(deck);
  const hands: Card[][] = [];
  
  // In 6-player games, the starting player gets 10 cards
  const getCardCount = (playerIndex: number) => {
    if (numPlayers === 6 && playerIndex === startingPlayerIndex) {
      return 10;
    }
    return 9;
  };
  
  let cardIndex = 0;
  for (let i = 0; i < numPlayers; i++) {
    const hand: Card[] = [];
    const cardCount = getCardCount(i);
    for (let j = 0; j < cardCount; j++) {
      hand.push(shuffled[cardIndex++]);
    }
    hands.push(hand);
  }
  
  return {
    hands,
    remainingDeck: shuffled.slice(cardIndex),
  };
}

// Get numeric value for a rank (for scoring)
export function getRankValue(rank: Rank | 'WILD'): number {
  if (rank === 'WILD') return 0;
  const values: Record<Rank, number> = {
    '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
    'J': 10, 'Q': 10, 'K': 10, 'A': 1,
  };
  return values[rank];
}

// Get comparison rank value (for tiebreakers - Ace high)
export function getComparisonRankValue(rank: Rank | 'WILD'): number {
  if (rank === 'WILD') return 0;
  const values: Record<Rank, number> = {
    '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
    'J': 11, 'Q': 12, 'K': 13, 'A': 14,
  };
  return values[rank];
}

// Check if cards are all face cards (J, Q, K)
function isFaceCard(rank: Rank | 'WILD'): boolean {
  return rank === 'J' || rank === 'Q' || rank === 'K';
}

// Check if three cards form J-Q-K of one suit (any order). One wildcard may
// complete it. Two wildcards always make three of a kind instead.
function isJQKStraightFlush(cards: Card[]): boolean {
  const ordinary = cards.filter(c => !c.isWild);
  return ordinary.length >= 2
    && ordinary.every(c => isFaceCard(c.rank))
    && new Set(ordinary.map(c => c.rank)).size === ordinary.length
    && isSameSuit(cards);
}

// Check if all three cards are face cards
function isThreeFaceCards(cards: Card[]): boolean {
  return cards.every(c => c.isWild || isFaceCard(c.rank));
}

// Check if all cards are the same suit. A wildcard takes the suit of the others.
function isSameSuit(cards: Card[]): boolean {
  const ordinary = cards.filter(c => !c.isWild);
  return ordinary.every(c => c.suit === ordinary[0].suit);
}

// Check if three of a kind (with or without wildcards)
function isThreeOfKind(cards: Card[]): { isThreeOfKind: boolean; hasWild: boolean; rankValue: number } {
  const nonWildCards = cards.filter(c => !c.isWild);
  const wildCount = cards.filter(c => c.isWild).length;
  
  // Only possible in a special hand, where layers are not compared. Rank it as
  // the best three of a kind with wildcards: three aces.
  if (wildCount === 3) {
    return { isThreeOfKind: true, hasWild: true, rankValue: getComparisonRankValue('A') };
  }
  
  if (wildCount === 2) {
    return { 
      isThreeOfKind: true, 
      hasWild: true, 
      rankValue: getComparisonRankValue(nonWildCards[0].rank) 
    };
  }
  
  if (wildCount === 1) {
    if (nonWildCards[0].rank === nonWildCards[1].rank) {
      return { 
        isThreeOfKind: true, 
        hasWild: true, 
        rankValue: getComparisonRankValue(nonWildCards[0].rank) 
      };
    }
    return { isThreeOfKind: false, hasWild: false, rankValue: 0 };
  }
  
  // No wildcards
  if (nonWildCards[0].rank === nonWildCards[1].rank && 
      nonWildCards[1].rank === nonWildCards[2].rank) {
    return { 
      isThreeOfKind: true, 
      hasWild: false, 
      rankValue: getComparisonRankValue(nonWildCards[0].rank) 
    };
  }
  
  return { isThreeOfKind: false, hasWild: false, rankValue: 0 };
}

// Calculate sum modulo 10
function getSumModulo(cards: Card[]): number {
  const sum = cards.reduce((acc, card) => {
    if (card.isWild) return acc; // Wildcards count as 0 in sum
    return acc + getRankValue(card.rank);
  }, 0);
  return sum % 10;
}

// Memoization cache for hand evaluation
const handEvaluationCache = new Map<string, HandEvaluation>();

// Clear cache (useful for testing or memory management)
export function clearHandEvaluationCache(): void {
  handEvaluationCache.clear();
}

// Get cache stats for debugging
export function getHandEvaluationCacheStats(): { size: number } {
  return { size: handEvaluationCache.size };
}

// Core hand evaluation logic (unmemoized)
function evaluateHandCore(cards: Card[]): HandEvaluation {
  if (cards.length !== 3 || cards.some(c => c === null)) {
    return { type: HandType.SUM_MODULO, value: 0, description: 'Invalid hand' };
  }
  
  const threeOfKind = isThreeOfKind(cards);
  
  // Check for pure three of a kind (no wildcards)
  if (threeOfKind.isThreeOfKind && !threeOfKind.hasWild) {
    return {
      type: HandType.THREE_OF_KIND_PURE,
      value: threeOfKind.rankValue,
      description: `Three of a kind: ${cards[0].rank}s`,
    };
  }
  
  // Check for J-Q-K of one suit without wildcards. All of them tie, so they share
  // one value.
  const isStraightFlush = isJQKStraightFlush(cards);
  if (isStraightFlush && !cards.some(c => c.isWild)) {
    return {
      type: HandType.STRAIGHT_FLUSH_JQK,
      value: 100,
      description: 'Straight Flush J-Q-K',
    };
  }
  
  // Check for three of a kind with wildcards
  if (threeOfKind.isThreeOfKind && threeOfKind.hasWild) {
    const ordinary = cards.find(c => !c.isWild);
    return {
      type: HandType.THREE_OF_KIND_WILD,
      value: threeOfKind.rankValue,
      description: ordinary ? `Three of a kind (with Joker): ${ordinary.rank}s` : 'Three Jokers',
    };
  }
  
  // Check for J-Q-K of one suit completed by a wildcard. All of them tie too.
  if (isStraightFlush) {
    return {
      type: HandType.STRAIGHT_FLUSH_JQK_WILD,
      value: 0,
      description: 'Straight Flush J-Q-K (with Joker)',
    };
  }
  
  // Check for three face cards. All of them tie, so they share one value.
  if (isThreeFaceCards(cards)) {
    return {
      type: HandType.THREE_FACE_CARDS,
      value: 0,
      description: 'Three face cards',
    };
  }
  
  // Default to sum modulo 10 (0-9, where 9 is best, 0 is worst)
  // Rule: If wildcards are present, minimum sum value becomes 9 (wildcard can represent any card)
  const hasWildcard = cards.some(c => c.isWild);
  const sameSuit = isSameSuit(cards);
  
  if (hasWildcard) {
    return {
      type: HandType.SUM_MODULO,
      value: 9, // Wildcard guarantees minimum of 9 (best sum)
      description: sameSuit ? 'Sum: 9 (Joker, same suit)' : 'Sum: 9 (Joker)',
      isSameSuit: sameSuit,
    };
  }
  
  const sumMod = getSumModulo(cards);
  return {
    type: HandType.SUM_MODULO,
    value: sumMod, // 0-9, with 9 being best and 0 being worst
    description: sameSuit ? `Sum: ${sumMod} (same suit)` : `Sum: ${sumMod}`,
    isSameSuit: sameSuit,
  };
}

// Memoized hand evaluation - caches results by card IDs
export function evaluateHand(cards: Card[]): HandEvaluation {
  if (cards.length !== 3 || cards.some(c => c === null)) {
    return { type: HandType.SUM_MODULO, value: 0, description: 'Invalid hand' };
  }

  // Create cache key from sorted card IDs
  const key = cards.map(c => c.id).sort().join('|');

  const cached = handEvaluationCache.get(key);
  if (cached) {
    return cached;
  }

  const result = evaluateHandCore(cards);
  handEvaluationCache.set(key, result);
  return result;
}

// Get points awarded for winning with a specific hand type
// Per spec Section 6:
// - Three of a kind (pure or wild): 5 points
// - J-Q-K of one suit (with or without a wildcard): 5 points
// - Three face cards: 3 points
// - Sum modulo: 1 point (or 3 if same suit)
export function getHandPoints(hand: HandEvaluation): number {
  switch (hand.type) {
    case HandType.THREE_OF_KIND_PURE:
    case HandType.STRAIGHT_FLUSH_JQK:
    case HandType.THREE_OF_KIND_WILD:
    case HandType.STRAIGHT_FLUSH_JQK_WILD:
      return 5;
    case HandType.THREE_FACE_CARDS:
      return 3;
    case HandType.SUM_MODULO:
      // isSameSuit info is stored in the hand evaluation
      return hand.isSameSuit ? 3 : 1;
    default:
      return 1;
  }
}

// Compare two hand evaluations, returns 1 if hand1 wins, -1 if hand2 wins, 0 for tie
export function compareHands(hand1: HandEvaluation, hand2: HandEvaluation): number {
  // Lower hand type number = better hand
  if (hand1.type !== hand2.type) {
    return hand1.type < hand2.type ? 1 : -1;
  }
  
  // All hands of these types tie with each other
  if (hand1.type === HandType.STRAIGHT_FLUSH_JQK ||
      hand1.type === HandType.STRAIGHT_FLUSH_JQK_WILD ||
      hand1.type === HandType.THREE_FACE_CARDS) {
    return 0;
  }
  
  // For three of a kind, higher rank wins
  // For sum modulo, higher value wins (9 > 8 > 7 > ... > 1 > 0)
  if (hand1.value > hand2.value) return 1;
  if (hand1.value < hand2.value) return -1;
  return 0;
}

// Validate that layers are in correct order (top <= middle <= bottom)
export function validateArrangement(arrangement: PlayerArrangement): boolean {
  const topCards = arrangement.top.cards.filter(c => c !== null) as Card[];
  const middleCards = arrangement.middle.cards.filter(c => c !== null) as Card[];
  const bottomCards = arrangement.bottom.cards.filter(c => c !== null) as Card[];
  
  if (topCards.length !== 3 || middleCards.length !== 3 || bottomCards.length !== 3) {
    return false;
  }
  
  const topEval = evaluateHand(topCards);
  const middleEval = evaluateHand(middleCards);
  const bottomEval = evaluateHand(bottomCards);
  
  // Top cannot be better than middle
  if (compareHands(topEval, middleEval) > 0) return false;
  
  // Middle cannot be better than bottom
  if (compareHands(middleEval, bottomEval) > 0) return false;
  
  return true;
}

// A player fouls by breaking the layer order, or by having no arrangement.
// Special hands are never a foul, whatever the order of their layers.
export function isFoul(player: Pick<Player, 'arrangement'>): boolean {
  if (!player.arrangement) return true;
  return !validateArrangement(player.arrangement) && !getSpecialHand(player.arrangement);
}

// What a foul pays each opponent
const FOUL_POINTS = 10;

// Compare two players' arrangements
export function compareArrangements(
  player1: Player,
  player2: Player
): MatchupResult {
  const result: MatchupResult = {
    player1Id: player1.id,
    player2Id: player2.id,
    layerComparisons: [],
    player1TotalPoints: 0,
    player2TotalPoints: 0,
    player1Foul: isFoul(player1),
    player2Foul: isFoul(player2),
  };
  
  // The higher special hand wins and collects its own points. The layers are not
  // compared. A foul costs at least the usual penalty, however small the special hand.
  const p1SpecialHand = player1.arrangement && getSpecialHand(player1.arrangement);
  const p2SpecialHand = player2.arrangement && getSpecialHand(player2.arrangement);
  if (p1SpecialHand || p2SpecialHand) {
    const comparison = compareSpecialHands(p1SpecialHand, p2SpecialHand);
    if (comparison > 0) {
      result.player1TotalPoints = Math.max(p1SpecialHand!.points, result.player2Foul ? FOUL_POINTS : 0);
    } else if (comparison < 0) {
      result.player2TotalPoints = Math.max(p2SpecialHand!.points, result.player1Foul ? FOUL_POINTS : 0);
    }
    return result;
  }
  
  // If both foul, it's a draw
  if (result.player1Foul && result.player2Foul) {
    return result;
  }
  
  // If one player fouls, the other gets 10 points
  if (result.player1Foul) {
    result.player2TotalPoints = FOUL_POINTS;
    return result;
  }
  if (result.player2Foul) {
    result.player1TotalPoints = FOUL_POINTS;
    return result;
  }
  
  // Compare each layer
  const layers: Array<'top' | 'middle' | 'bottom'> = ['top', 'middle', 'bottom'];
  
  for (const layer of layers) {
    const p1Cards = player1.arrangement![layer].cards.filter(c => c !== null) as Card[];
    const p2Cards = player2.arrangement![layer].cards.filter(c => c !== null) as Card[];
    
    const p1Eval = evaluateHand(p1Cards);
    const p2Eval = evaluateHand(p2Cards);
    
    const comparison = compareHands(p1Eval, p2Eval);
    
    // Determine points based on winning hand type per spec Section 6:
    // - Three of a kind (pure/wild) and J-Q-K of one suit: 5 points
    // - Three face cards: 3 points
    // - Sum modulo: 1 point (or 3 if same suit)
    const winningEval = comparison > 0 ? p1Eval : comparison < 0 ? p2Eval : null;
    const pointsAwarded = winningEval ? getHandPoints(winningEval) : 0;
    
    const layerResult: LayerComparison = {
      layer,
      player1Score: p1Eval.value,
      player2Score: p2Eval.value,
      winner: comparison > 0 ? player1.id : comparison < 0 ? player2.id : null,
    };
    
    result.layerComparisons.push(layerResult);
    
    if (comparison > 0) {
      result.player1TotalPoints += pointsAwarded;
    } else if (comparison < 0) {
      result.player2TotalPoints += pointsAwarded;
    }
  }
  
  return result;
}

// Calculate all matchup results for a round
export function calculateRoundScores(players: Player[]): RoundScore[] {
  const activePlayers = players.filter(p => !p.isBankrupt);
  const scores: RoundScore[] = activePlayers.map(p => ({
    playerId: p.id,
    playerName: p.name,
    pointsAgainst: {},
    totalPoints: 0,
    cashChange: 0,
  }));
  
  // Compare each pair of players
  for (let i = 0; i < activePlayers.length; i++) {
    for (let j = i + 1; j < activePlayers.length; j++) {
      const result = compareArrangements(activePlayers[i], activePlayers[j]);
      
      const p1Score = scores.find(s => s.playerId === result.player1Id)!;
      const p2Score = scores.find(s => s.playerId === result.player2Id)!;
      
      // Net points between these two players
      const p1Net = result.player1TotalPoints - result.player2TotalPoints;
      
      p1Score.pointsAgainst[result.player2Id] = p1Net;
      p2Score.pointsAgainst[result.player1Id] = -p1Net;
      
      p1Score.totalPoints += p1Net;
      p2Score.totalPoints -= p1Net;
    }
  }
  
  // Convert points to cash ($1 per point)
  for (const score of scores) {
    score.cashChange = score.totalPoints;
  }
  
  return scores;
}

// Apply round scores to players
export function applyRoundScores(players: Player[], scores: RoundScore[]): Player[] {
  return players.map(player => {
    const score = scores.find(s => s.playerId === player.id);
    if (!score) return player;
    
    const newCash = player.cash + score.cashChange;
    return {
      ...player,
      cash: newCash,
      isBankrupt: newCash <= 0,
    };
  });
}

// Create empty player arrangement
export function createEmptyArrangement(): PlayerArrangement {
  return {
    top: { cards: [null, null, null] },
    middle: { cards: [null, null, null] },
    bottom: { cards: [null, null, null] },
  };
}

// Check if arrangement is complete (all 9 cards placed)
export function isArrangementComplete(arrangement: PlayerArrangement): boolean {
  const allCards = [
    ...arrangement.top.cards,
    ...arrangement.middle.cards,
    ...arrangement.bottom.cards,
  ];
  return allCards.every(c => c !== null);
}

// Get all cards from arrangement
export function getCardsFromArrangement(arrangement: PlayerArrangement): Card[] {
  const allCards = [
    ...arrangement.top.cards,
    ...arrangement.middle.cards,
    ...arrangement.bottom.cards,
  ];
  return allCards.filter(c => c !== null) as Card[];
}

// Put the cards of the hand that are not placed yet into the empty slots
export function fillArrangement(arrangement: PlayerArrangement, hand: Card[]): PlayerArrangement {
  const placedIds = new Set(getCardsFromArrangement(arrangement).map(c => c.id));
  const unplaced = hand.filter(c => !placedIds.has(c.id));
  const fillLayer = (layer: Layer): Layer => ({ cards: layer.cards.map(c => c ?? unplaced.shift() ?? null) });
  return {
    top: fillLayer(arrangement.top),
    middle: fillLayer(arrangement.middle),
    bottom: fillLayer(arrangement.bottom),
  };
}

// The Boom that three layers make, if any: each must be a nine or better without
// wildcards. It pays the total of their normal points, whatever their order.
export function getBoom(layers: HandEvaluation[], hasWildcard: boolean): SpecialHand | null {
  if (hasWildcard || layers.some(layer => layer.type === HandType.SUM_MODULO && layer.value < 9)) return null;
  const points = layers.reduce((sum, layer) => sum + getHandPoints(layer), 0);
  return { id: 'boom', points, value: points, layers: [...layers].sort((a, b) => compareHands(b, a)) };
}

// The highest rank of which the cards hold all four. Wildcards do not count.
// Returns its comparison value, or 0 without four of a kind.
export function getFourOfAKindRank(cards: Card[]): number {
  const rankCounts: Record<string, number> = {};
  for (const card of cards) {
    if (!card.isWild) {
      rankCounts[card.rank] = (rankCounts[card.rank] || 0) + 1;
    }
  }
  
  const ranks = Object.keys(rankCounts).filter(rank => rankCounts[rank] >= 4) as Rank[];
  return Math.max(0, ...ranks.map(getComparisonRankValue));
}

// The color each suit and Joker has. The Red & Black Joker counts as either one.
const CARD_COLORS: Record<Card['suit'], 'red' | 'black' | 'either'> = {
  'hearts': 'red',
  'diamonds': 'red',
  'red-joker': 'red',
  'clubs': 'black',
  'spades': 'black',
  'black-joker': 'black',
  'red-black-joker': 'either',
};

// Nine cards of one color. Fewer cards, as in an unfinished arrangement, do not count.
function isSingleColor(cards: Card[]): boolean {
  const colors = new Set(cards.map(card => CARD_COLORS[card.suit]));
  return cards.length === 9 && !(colors.has('red') && colors.has('black'));
}

// The special hand that wins as dealt, without arranging the cards, if there is one
export function getDealtSpecialHand(cards: Card[]): SpecialHand | null {
  if (isSingleColor(cards)) return { id: 'single-color', points: 10, value: 0 };
  if (cards.filter(c => c.isWild).length === 3) return { id: 'three-wildcards', points: 10, value: 0 };
  const rank = getFourOfAKindRank(cards);
  return rank > 0 ? { id: 'four-of-a-kind', points: 10, value: rank } : null;
}

// The highest special hand that wins as dealt and can be kept by discarding one card
export function getBestDealtSpecialHand(tenCards: Card[]): SpecialHand | null {
  return tenCards
    .map((_, i) => getDealtSpecialHand(tenCards.filter((_, idx) => idx !== i)))
    .reduce((best, hand) => (compareSpecialHands(hand, best) > 0 ? hand : best), null);
}

// The special hand an arrangement makes, if any. Hands that win as dealt come
// first: they rank above a Boom, even when their layers would make one too.
export function getSpecialHand(arrangement: PlayerArrangement): SpecialHand | null {
  const cards = getCardsFromArrangement(arrangement);
  const dealtSpecialHand = getDealtSpecialHand(cards);
  if (dealtSpecialHand || cards.length !== 9) return dealtSpecialHand;

  const layers = [arrangement.top, arrangement.middle, arrangement.bottom];
  return getBoom(layers.map(layer => evaluateHand(layer.cards as Card[])), cards.some(c => c.isWild));
}

const SPECIAL_HAND_STRENGTH: Record<SpecialHand['id'], number> = {
  'single-color': 4,
  'three-wildcards': 3,
  'four-of-a-kind': 2,
  'boom': 1,
};

// Returns 1 if the first hand wins, -1 if the second wins, 0 for a tie. Any
// special hand beats null, a hand that is not special. Booms with equal totals
// compare their layers from strongest to weakest, wherever they were placed.
export function compareSpecialHands(hand1: SpecialHand | null, hand2: SpecialHand | null): number {
  const strength = (hand: SpecialHand | null) => (hand ? SPECIAL_HAND_STRENGTH[hand.id] : 0);
  const difference = strength(hand1) - strength(hand2) || (hand1?.value ?? 0) - (hand2?.value ?? 0);
  if (difference !== 0) return Math.sign(difference);
  for (const [i, layer] of (hand1?.layers ?? []).entries()) {
    const comparison = compareHands(layer, hand2!.layers![i]);
    if (comparison !== 0) return comparison;
  }
  return 0;
}

// Everyone who shares the highest cash: more than one player when they tie
export function findWinners(players: Player[]): Player[] {
  const highestCash = Math.max(...players.map(p => p.cash));
  return players.filter(p => p.cash === highestCash);
}

// Order the score cards and decide who gets the crown. A round is won by its
// biggest gain, but the game is won by the most cash.
export function rankResults(
  players: Player[],
  roundScores: RoundScore[],
  isGameOver: boolean
): { scores: RoundScore[]; winnerIds: string[] } {
  if (isGameOver) {
    const cashOf = (score: RoundScore) => players.find(p => p.id === score.playerId)?.cash ?? -Infinity;
    return {
      scores: [...roundScores].sort((a, b) => cashOf(b) - cashOf(a)),
      winnerIds: findWinners(players).map(p => p.id),
    };
  }

  const scores = [...roundScores].sort((a, b) => b.cashChange - a.cashChange);
  return { scores, winnerIds: scores.length > 0 && scores[0].cashChange > 0 ? [scores[0].playerId] : [] };
}

// Check if game should end (any player bankrupt)
export function shouldGameEnd(players: Player[]): boolean {
  return players.some(p => p.isBankrupt);
}
