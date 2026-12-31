// Card types and game state definitions for Ongdu

export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

// The three Jokers, one of each. In a layer they are all the same wildcard. Their
// color matters only for Single Color.
export type Joker = 'red-joker' | 'black-joker' | 'red-black-joker';

export interface Card {
  id: string;
  suit: Suit | Joker;         // Rank and suit together identify every card of the deck
  rank: Rank | 'WILD';
  isWild: boolean;
}

export interface Layer {
  cards: (Card | null)[];
}

export interface PlayerArrangement {
  top: Layer;
  middle: Layer;
  bottom: Layer;
}

export interface Player {
  id: string;
  name: string;
  isHuman: boolean;
  cash: number;
  hand: Card[];
  arrangement: PlayerArrangement | null;
  isReady: boolean;
  isBankrupt: boolean;
}

export type GamePhase =
  | 'lobby'
  | 'dealing'
  | 'discard'      // 6-player only
  | 'arrangement'
  | 'scoring'
  | 'gameOver';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export interface GameState {
  phase: GamePhase;
  players: Player[];
  deck: Card[];
  discardPile: Card[];
  startingPlayerIndex: number;
  currentRound: number;
  roundScores: RoundScore[] | null;
  aiDifficulty: AIDifficulty;
}

export interface RoundScore {
  playerId: string;
  playerName: string;
  pointsAgainst: Record<string, number>; // playerId -> points won/lost
  totalPoints: number;
  cashChange: number;
}

// Hand types ranked from highest (1) to lowest
export enum HandType {
  THREE_OF_KIND_PURE = 1,      // Three of a kind without wildcards
  STRAIGHT_FLUSH_JQK = 2,      // J-Q-K same suit without wildcards
  THREE_OF_KIND_WILD = 3,      // Three of a kind with wildcards
  STRAIGHT_FLUSH_JQK_WILD = 4, // J-Q-K same suit completed by one wildcard
  THREE_FACE_CARDS = 5,        // Any other J, Q, K combination
  SUM_MODULO = 6,              // Sum mod 10 (0-9)
}

export interface HandEvaluation {
  type: HandType;
  value: number;              // For tiebreakers (rank value or sum)
  description: string;
  isSameSuit?: boolean;       // For sum modulo: true if all cards same suit (scores 3 instead of 1)
}

export interface LayerComparison {
  layer: 'top' | 'middle' | 'bottom';
  player1Score: number;       // Strength of the hand, not points
  player2Score: number;
  winner: string | null;      // Player ID or null for tie
  points: number;             // What the winner gets, 0 for a tie
}

export interface MatchupResult {
  player1Id: string;
  player2Id: string;
  layerComparisons: LayerComparison[];
  player1TotalPoints: number;
  player2TotalPoints: number;
  player1Foul: boolean;
  player2Foul: boolean;
}


export interface SpecialHand {
  id: 'single-color' | 'three-wildcards' | 'four-of-a-kind' | 'boom';
  points: number;             // Won from each opponent
  value: number;              // Decides between two of the same kind: rank or Boom total
  layers?: HandEvaluation[];  // Boom only, strongest first: decides between equal totals
}
