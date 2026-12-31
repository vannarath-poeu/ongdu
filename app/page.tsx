'use client';

import { useState, useCallback, useEffect, useEffectEvent } from 'react';
import {
  GameState,
  Player,
  PlayerArrangement,
  Card,
  AIDifficulty,
} from '@/lib/types';
import {
  createDeck,
  dealCards,
} from '@/lib/game-logic';
import { getAIDelay, AIContext } from '@/lib/ai';
import { getFallbackDiscard } from '@/lib/ai-fallback';
import { finishRound, isRoundReady, RESULTS_DELAY_MS, setPlayerReady, startAIArrangements } from '@/lib/round';
import { useAIWorker } from '@/lib/use-ai-worker';
import { getStartingCash } from '@/lib/game-setup';
import { getFaceUpDiscard } from '@/lib/discard';
import GameLobby from '@/components/GameLobby';
import GameTable from '@/components/GameTable';
import ScoreDisplay from '@/components/ScoreDisplay';

const AI_NAMES = ['Dragon', 'Phoenix', 'Tiger', 'Turtle', 'Serpent'];

export default function Home() {
  const [gameState, setGameState] = useState<GameState>({
    phase: 'lobby',
    players: [],
    deck: [],
    discardPile: [],
    startingPlayerIndex: 0,
    currentRound: 1,
    roundScores: null,
    aiDifficulty: 'easy',
  });

  // Track starting cash for risk calculations (Hard mode)
  const [startingCash, setStartingCash] = useState(getStartingCash(4, 'standard'));
  const waitingForAI = gameState.phase === 'arrangement'
    && gameState.players.some(player => player.isHuman && player.isReady)
    && gameState.players.some(player => !player.isHuman && !player.isReady);

  // AI Worker for off-main-thread calculations
  const { getArrangement, getDiscard, cancel: cancelAIRequests } = useAIWorker();

  // Initialize a new game
  const initializeGame = useCallback((playerCount: number, cash: number, aiDifficulty: AIDifficulty) => {
    const players: Player[] = [];

    // Store starting cash for risk calculations
    setStartingCash(cash);

    // Human player
    players.push({
      id: 'human',
      name: 'You',
      isHuman: true,
      cash: cash,
      hand: [],
      arrangement: null,
      isReady: false,
      isBankrupt: false,
    });

    // AI players
    for (let i = 0; i < playerCount - 1; i++) {
      players.push({
        id: `ai-${i}`,
        name: AI_NAMES[i],
        isHuman: false,
        cash: cash,
        hand: [],
        arrangement: null,
        isReady: false,
        isBankrupt: false,
      });
    }

    // Randomly select starting player BEFORE dealing (affects who gets 10 cards in 6-player)
    const startingPlayerIndex = Math.floor(Math.random() * playerCount);

    // Create and deal cards (starting player gets 10 cards in 6-player game)
    const deck = createDeck();
    const { hands, remainingDeck } = dealCards(deck, playerCount, startingPlayerIndex);

    // Assign hands to players
    const playersWithHands = players.map((player, idx) => ({
      ...player,
      hand: hands[idx],
    }));

    setGameState({
      phase: playerCount === 6 ? 'discard' : 'arrangement',
      players: playersWithHands,
      deck: remainingDeck,
      discardPile: [],
      startingPlayerIndex,
      currentRound: 1,
      roundScores: null,
      aiDifficulty,
    });
  }, []);

  // Handle 6-player discard phase
  const handleDiscard = useCallback((cardToDiscard: Card) => {
    setGameState(prev => {
      const startingPlayer = prev.players[prev.startingPlayerIndex];
      
      const updatedPlayers = prev.players.map(player => {
        if (player.id === startingPlayer.id) {
          return {
            ...player,
            hand: player.hand.filter(c => c.id !== cardToDiscard.id),
          };
        }
        return player;
      });
      
      return {
        ...prev,
        phase: 'arrangement',
        players: updatedPlayers,
        discardPile: [...prev.discardPile, cardToDiscard],
      };
    });
  }, []);

  // Helper to create AI context for difficulty-aware decisions
  const createAIContext = useCallback((aiPlayer: Player): AIContext => {
    const opponentCashes = gameState.players
      .filter(p => p.id !== aiPlayer.id)
      .map(p => p.cash);

    return {
      difficulty: gameState.aiDifficulty,
      myCash: aiPlayer.cash,
      opponentCashes,
      startingCash,
      numOpponents: gameState.players.length - 1,
    };
  }, [gameState.players, gameState.aiDifficulty, startingCash]);

  // Handle AI discard in 6-player game when starting player is AI
  useEffect(() => {
    if (gameState.phase !== 'discard') return;

    const startingPlayer = gameState.players[gameState.startingPlayerIndex];
    if (!startingPlayer || startingPlayer.isHuman) return;

    let cancelled = false;

    // AI needs to discard (using Web Worker)
    const processDiscard = async () => {
      await new Promise(resolve => setTimeout(resolve, getAIDelay()));
      if (cancelled) return;

      const context = createAIContext(startingPlayer);
      let cardToDiscard: Card;
      try {
        cardToDiscard = await getDiscard(startingPlayer.hand, context);
      } catch (error) {
        if (cancelled) return;
        console.error('AI discard failed, using a fallback:', error);
        cardToDiscard = getFallbackDiscard(startingPlayer.hand);
      }
      if (!cancelled) handleDiscard(cardToDiscard);
    };

    processDiscard();

    return () => {
      cancelled = true;
      cancelAIRequests();
    };
  }, [gameState.phase, gameState.players, gameState.startingPlayerIndex, handleDiscard, createAIContext, getDiscard, cancelAIRequests]);

  // Handle player arrangement confirmation
  const handleArrangementConfirm = useCallback((arrangement: PlayerArrangement) => {
    setGameState(prev => setPlayerReady(prev, 'human', arrangement));
  }, []);

  // An effect event, so that reading the players does not restart the effect below
  // each time one of them becomes ready.
  const getUnreadyAI = useEffectEvent(() =>
    gameState.players
      .filter(p => !p.isHuman && !p.isReady)
      .map(aiPlayer => ({ aiPlayer, context: createAIContext(aiPlayer) }))
  );

  // AI players think while the human arranges, from their own cards only. This runs
  // once per round: the arrangement phase starts after any discard, and leaving it by
  // finishing or quitting stops whatever is still running.
  const isArranging = gameState.phase === 'arrangement';
  useEffect(() => {
    if (!isArranging) return;

    const stop = startAIArrangements(getUnreadyAI(), getArrangement, (playerId, arrangement) =>
      setGameState(prev => setPlayerReady(prev, playerId, arrangement)));

    return () => {
      stop();
      cancelAIRequests();
    };
  }, [isArranging, getArrangement, cancelAIRequests]);

  // Once every player is ready, show the results.
  const roundReady = isRoundReady(gameState);
  useEffect(() => {
    if (!roundReady) return;
    const timer = setTimeout(() => setGameState(finishRound), RESULTS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [roundReady]);

  // Handle continuing after scoring
  const handleScoreContinue = useCallback(() => {
    // Start next round
    const playerCount = gameState.players.length;
    
    // Rotate starting player anti-clockwise BEFORE dealing (affects who gets 10 cards)
    const newStartingPlayerIndex = (gameState.startingPlayerIndex + playerCount - 1) % playerCount;
    
    const deck = createDeck();
    const { hands, remainingDeck } = dealCards(deck, playerCount, newStartingPlayerIndex);
    
    // Reset players for new round
    const resetPlayers = gameState.players.map((player, idx) => ({
      ...player,
      hand: hands[idx],
      arrangement: null,
      isReady: false,
    }));
    
    setGameState(prev => ({
      ...prev,
      phase: playerCount === 6 ? 'discard' : 'arrangement',
      players: resetPlayers,
      deck: remainingDeck,
      discardPile: [],
      startingPlayerIndex: newStartingPlayerIndex,
      currentRound: prev.currentRound + 1,
      roundScores: null,
    }));
  }, [gameState.players, gameState.startingPlayerIndex]);

  // Handle game over -> return to lobby
  const handleGameOver = useCallback(() => {
    setGameState({
      phase: 'lobby',
      players: [],
      deck: [],
      discardPile: [],
      startingPlayerIndex: 0,
      currentRound: 1,
      roundScores: null,
      aiDifficulty: 'easy',
    });
  }, []);

  // Render based on game phase
  if (gameState.phase === 'lobby') {
    return <GameLobby onStartGame={initializeGame} />;
  }

  if (gameState.phase === 'scoring' || gameState.phase === 'gameOver') {
    return (
      <ScoreDisplay
        players={gameState.players}
        roundScores={gameState.roundScores || []}
        currentRound={gameState.currentRound}
        onContinue={gameState.phase === 'gameOver' ? handleGameOver : handleScoreContinue}
        isGameOver={gameState.phase === 'gameOver'}
      />
    );
  }

  // Game table for dealing, discard, arrangement phases
  
  return (
    <GameTable
      players={gameState.players}
      phase={gameState.phase}
      currentRound={gameState.currentRound}
      startingPlayerIndex={gameState.startingPlayerIndex}
      faceUpDiscard={getFaceUpDiscard(gameState)}
      onArrangementConfirm={handleArrangementConfirm}
      onDiscard={handleDiscard}
      onQuit={handleGameOver}
      waitingForAI={waitingForAI}
    />
  );
}
