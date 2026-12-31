# Ongdu Game Specification

## 1. Game Overview

Ongdu is a 2-6 player card game based off chinese poker, where you rearrange a hand of 9 cards into 3 layers of 3 cards. The scoring is based on comparison to all other players individually.

**Genre:** Card Game, Strategy  
**Players:** 2-6  
**Platform:** Mobile  
**Play Style:** All reveal at the same time and 1 round calculation.

## 2. Deck Composition

The deck consists of the standard 2 to Ace (4 suits) plus 3 Jokers. The total number of cards is hence 55.

**Standard Cards:** 52 (2-Ace, 4 suits: Hearts, Diamonds, Clubs, Spades)  
**Jokers:** 3, all different: the Red Joker, the Black Joker and the Red & Black Joker  
**Total Cards:** 55

### 2.1 Joker Rules
- Can Jokers substitute for any card? Yes, within a layer, as described below. All three are equal there: any Joker can stand for any card, whatever its color. The Red Joker with the 2 and 5 of spades gets the same-suit bonus
- When does the color of a Joker matter? Only for Single Color (see 6.2). The Red Joker is red, the Black Joker is black, and the Red & Black Joker counts as either
- Do Jokers have special properties or restrictions? Yes. They do not count towards 4 of a kind, a hand with a Joker cannot be a Boom, and holding all three is a special hand (see 6.2)
- Are there visual distinctions for Jokers? Yes. Each has its own colors and suit symbols (hearts and diamonds, spades and clubs, or both) and its own name, so that they can be told apart without seeing color
- One Joker in a layer makes the best hand it can with the other two cards:
  - Two cards of the same rank: three of a kind with Jokers.
  - Two different face cards of the same suit: J-Q-K of one suit with a Joker.
  - Two different face cards of different suits: three face cards.
  - Any other two cards: a sum of 9. If those two cards share a suit, it gets the same-suit bonus.
- Two Jokers and any card are always three of a kind of that card's rank, face cards included: two Jokers and a King are three Kings, not J-Q-K.

## 3. Game Setup

### 3.1 Initial Cash Pool
- Starting amount per player: $1,000
- $1 per point against

### 3.2 Card Distribution

Card distribution by the number of players:
- 2 to 5 players: 9 cards each and remaining are left in the pile.
- 6 players: 9 cards each, with the starting player receiving 10 cards (to discard one before comparison).

### 3.3 Starting Player
- First game: Random
- Subsequent games: Rotates anti-clockwise after each hand comparison

## 4. Hand Rankings

Each player needs to stack up 3 layers of 3 cards. Once done, they take turn to compare against another player, layer by layer. The points scored will be used to settle the payment. Repeat until finish comparison.

### 4.1 Three-Card Hand Types (Ranked from highest to lowest)
1. Three of a kind without Jokers (Card number rank for tiebreaker)
2. Straight Flush: Jack, Queen and King of one suit, without Jokers. All of these tie, whatever the suit
3. Three of a kind with one or two Jokers (Card number rank for tiebreaker, the same rank ties)
4. Straight Flush completed by one Joker: a Joker and two different face cards of one suit. All of these tie
5. Three face cards: any other mix of Jacks, Queens and Kings, including J-Q-K of mixed suits. All of these tie
6. Sum of three cards modulo 10 i.e. 0-9, where 9 is best and 0 is the smallest (Jack, Queen and King are valued at 10, Ace at 1). The same number ties, whatever the suits

For three of a kind, Ace is the highest rank and 2 the lowest.

### 4.2 Layer Requirements/Restrictions
- Top layer cannot be better than middle or bottom layers.
- Middle layer cannot be better than bottom layer. 
- What happens if player violates layer ordering? Invalid hand and automatic 10 points against another player.
- Exception: special hands (see 6.2) are never an invalid hand, whatever the order of the layers. Single Color, three Jokers and 4 of a kind need no arranging at all.

## 5. Gameplay Flow

### 5.1 Phase 1: Dealing
1. Provide each card one by one
2. Starting player receives cards
3. [For 6 players: Starting player receives 10 cards]

### 5.2 Phase 2: Discard (6-player games only)
1. Starting player must discard 1 card from their 10 cards
2. Discard face-up and other players can see

### 5.3 Phase 3: Arrangement
1. Each player arranges their 9 cards into 3 layers of 3 cards each
2. No time limit
3. Cannot rearrange when everyone is ready and reveal simultaneously


### 5.4 Phase 4: Comparison & Scoring
1. All players reveal their arrangements
2. Each player's hand is compared against every other player individually
3. Scoring is calculated (see Section 6)
4. Cash is exchanged based on scores

### 5.5 Phase 5: Next Round
1. Check for bankruptcy (see Section 7)
2. Rotate starting player anti-clockwise
3. If game continues, return to Phase 1

## 6. Scoring System

The scoring system allocates points as follow:
1. Three of a kind without Jokers - 5 points
2. Straight Flush (Jack, Queen and King of one suit) without Jokers - 5 points
3. Three of a kind with Jokers - 5 points
4. Straight Flush completed by one Joker - 5 points
5. Three face cards - 3 points
6. Sum of three cards modulo 10 - 1 point (or 3 if they are of the same suit; a Joker takes the suit of the other two cards)

In short, when comparing a layer and player A beats player B, they get the total points of the layers defined above.
For 1 and 3, the higher rank wins. Two hands of type 3 with the same rank tie, for example 7-7-Joker and 7-Joker-Joker. A tied layer scores no points for either player.

### 6.1 Layer-by-Layer Comparison
For each pair of players (Player A vs Player B):
- Compare top layer: Use scoring above
- Compare middle layer: Use scoring above
- Compare bottom layer: Use scoring above

### 6.2 Special Hands
From highest to lowest:

1. **Single Color**: all 9 cards are one color. 10 points per opponent. Red is hearts, diamonds, the Red Joker and the Red & Black Joker. Black is clubs, spades, the Black Joker and the Red & Black Joker. Eight red cards with the Black Joker are not Single Color. Nothing beats it, and two players who both have it draw, whatever their cards.
2. **Three Jokers**: all three Jokers are among the player's 9 cards. 10 points per opponent. Only one player can hold it.
3. **4 of a kind**: four cards of one rank among the player's 9 cards, not counting Jokers. 10 points per opponent. Between two of them the higher rank wins, with Ace highest.
4. **Boom**: no Joker anywhere in the 9 cards, and each of the three layers is one of the hands below. It pays the total of its three layers' normal points, so 3 to 15 and always odd:
   - a sum of 9: 1 point, or 3 if the cards share a suit
   - three face cards: 3 points
   - Jack, Queen and King of one suit: 5 points
   - three of a kind: 5 points

Between two Booms the higher total wins. If the totals are equal, compare the strongest layer of each Boom using the normal ranking (see 4.1), then the second strongest, then the weakest. It is a draw only if all three tie. Layers are compared by strength, not by where the player put them. For example:
- 2-3-4 / J-J-Q / 7-7-7 (9 points) beats three layers of three face cards (9 points).
- 2-3-4 / J-J-Q / 8-8-8 beats 2-3-4 / J-J-Q / 7-7-7.
- Two Booms of 3 points always draw, because every layer is a 9.

What a special hand collects:
- Against another special hand, the higher one wins and collects its own points. A Boom never ranks above Single Color, three Jokers or 4 of a kind, whatever its total: 4 of a kind against a 13-point Boom wins 10.
- Against an ordinary hand, it collects its own points. The layers are not compared.
- Against an invalid hand, it collects its own points, but at least 10.

Arranging a special hand:
- With Single Color, three Jokers or 4 of a kind, the player does not have to arrange the cards: the hand can be confirmed as dealt, and cards that are not placed fill the empty slots automatically.
- A Boom has to be built by the player, but its three layers may be in any order. Cards that could make a Boom but are arranged as something else are an ordinary hand, and can be invalid.
- A hand with 4 of a kind that also makes three Boom layers counts as 4 of a kind and pays 10. A hand with three Jokers and 4 of a kind counts as three Jokers. A hand of one color that also makes three Boom layers counts as Single Color and pays 10, even if the Boom would pay more.
- With 6 players, the starting player may discard one of 10 cards to reach a special hand.
- When different discards leave different special hands, the best discard is the one that leaves the hand worth more. A 15-point Boom is chosen over Single Color, which pays 10. The computer players and the card helper choose this way. This is only about the discard: Single Color still beats every Boom when the two meet.

### 6.3 Invalid Hand (Foul)
Fixed penalty amount of 10 points per opponent, or the points of the opponent's special hand if that is more. Two invalid hands draw. A special hand is never a foul.

### 6.4 Cash Conversion
- 1 point = $1$
- Payment direction: Loser pays winner

## 7. Win/Loss Conditions

### 7.1 Bankruptcy
- A player reaches $0 (or below)
- Game ends immediately when any player goes bankrupt

### 7.2 Game End
- Richest player wins

### 7.3 Alternative End Conditions
No.

## 8. Special Rules & Edge Cases

### 8.1 Joker Interaction
- Can multiple Jokers be in the same layer? Yes
- Joker value in tiebreakers? None. A three of a kind with Jokers is compared by its rank, however many Jokers it has. It always loses to a three of a kind without Jokers
- Three Jokers in one layer? Only possible in a special hand, so the layer is never compared
- Visual representation of Joker substitution? None: the Joker itself is shown


## 9. User Interface Requirements

### 9.1 Game Lobby
- Create/join game options
- Player count selection (2-6) Basically 1 person versus computers
- Starting cash configuration
- Player names/avatars

### 9.2 Game Table View
- Card display for current player
- Opponent displays (hidden/revealed)
- Current scores/cash for all players
- Starting player indicator
- Phase indicator

### 9.3 Card Arrangement Interface
- Tap a card to select it, then tap a slot to place it. Will swap if existing. Tap a placed card to return it to the hand.
- When the layers make a Boom, say so and show what it is worth
- Confirmation button. The scores appear once everyone is ready

- Best Hand arranges the cards for the most expected points: points won minus points lost, against capable opponents

### 9.4 Scoring Display
- One screen without scrolling on a normal phone. On a shorter one only the players scroll; the result and the button stay in view.
- Top: what you won or lost, the round number, your cash and your place
- You first, then a row for each opponent in seat order, with everyone's cards. Two players get one large board instead.
- Under each opponent's layer: the hand, and your result there (✓ +3, ✗ −1 or tie). Under your own layers: your total for that layer. Each opponent also shows your total against them, their cash and their result for the round. Results between two opponents are not shown.
- A special hand shows its name and points, and a foul says so. Layers are not compared then, so they have no marks.
- The last round and the end of the game are one screen: the winner, places and final cash, with opponents sorted by cash. Everyone who ties for first wins and gets a crown. Bankrupt players get a trash can and the word BANKRUPT.

### 9.5 Game History
No

### 9.6 Computer Players
- Easy makes its layers as strong as it can, without weighing what they could lose
- Medium weighs what each layer could win and lose, but expects careless opponents
- Hard weighs what each layer could win and lose against capable opponents
- No level looks at anyone's cash

### 9.7 Card Helper
- Suggests an arrangement for 9 cards, or a discard and an arrangement for 10, in the same way as Best Hand
- Shows the expected points per round: points won minus points lost, added up over all opponents. A weak hand shows a negative number
- When it suggests a Boom over a higher special hand that pays less, it says why

## 10. Technical Considerations

### 10.2 Card Shuffling & Dealing
- Use cryptographically secure random number generator
- Client-side

### 10.3 Data Persistence
No
