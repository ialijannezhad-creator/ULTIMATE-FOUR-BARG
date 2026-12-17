import {getConfig} from './constants';
import {CustomRulesConfig, Difficulty} from './storage';

export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export type ParticipantId = 'player' | 'cpu';

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  value: number; // A=1..10, J=11, Q=12, K=13
}

export interface CaptureOption {
  key: string;
  cards: Card[];
  isSoor: boolean;
  label: string;
}

export interface RoundScoreBreakdown {
  clubsCount: number;
  clubsMajorityPts: number;
  hasTenDiamonds: boolean;
  tenDiamondsPts: number;
  hasTwoClubs: boolean;
  twoClubsPts: number;
  acesCount: number;
  acesPts: number;
  jacksCount: number;
  jacksPts: number;
  soorCount: number;
  soorPts: number;
  roundTotal: number;
  capturedCount: number;
}

export interface RoundSummary {
  roundNumber: number;
  player: RoundScoreBreakdown;
  cpu: RoundScoreBreakdown;
  playerMatchTotal: number;
  cpuMatchTotal: number;
  lastSweepBy: ParticipantId;
  sweptCount: number;
}

export interface MatchState {
  mode: 'classic' | 'practice' | 'custom' | 'tutorial';
  rules: CustomRulesConfig;
  roundNumber: number;
  dealNumber: number;
  totalDealsInRound: number; // Strictly 6 deals per round in 1v1 (4 table + 6*8 = 52)
  activeTurn: ParticipantId;
  deck: Card[];
  table: Card[];
  hands: Record<ParticipantId, Card[]>;
  captured: Record<ParticipantId, Card[]>;
  soors: Record<ParticipantId, number>;
  playedInRound: Card[]; // Public cards already seen/played (fair CPU card counting)
  lastCapturingParticipant: ParticipantId | null;
  matchScores: Record<ParticipantId, number>;
  roundCapturesByPlayer: number;
  roundSoorsByPlayer: number;
  lastMoveSummary: string;
  logs: string[];
  tutorialStepIndex: number;
}

export const SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
export const RANKS: Rank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

export const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
};

export function rankToValue(rank: Rank): number {
  if (rank === 'A') return 1;
  if (rank === 'J') return 11;
  if (rank === 'Q') return 12;
  if (rank === 'K') return 13;
  return parseInt(rank, 10);
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        value: rankToValue(rank),
      });
    }
  }
  return deck;
}

export function shuffleCards<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function formatCardShort(card: Card): string {
  return `${card.rank}${SUIT_SYMBOLS[card.suit]}`;
}

export function isFinalTurnOfRound(state: MatchState): boolean {
  if (state.deck.length > 0) return false;
  return state.hands.player.length + state.hands.cpu.length === 1;
}

/**
 * Checks whether clearing the entire table with `playedCard` counts as a Soor.
 */
export function checkIsSoor(
  playedCard: Card,
  capturedCards: Card[],
  tableCards: Card[],
  isLastTurnOfRound: boolean,
  rules: CustomRulesConfig,
): boolean {
  if (capturedCards.length === 0) return false;
  if (capturedCards.length !== tableCards.length) return false;
  if (playedCard.rank === 'J') return false;
  if (isLastTurnOfRound && !rules.allowLastHandSoor) return false;
  return true;
}

export function cardStrategicWeight(card: Card): number {
  let w = 1.5;
  if (card.suit === 'diamonds' && card.rank === '10') w += 36;
  if (card.suit === 'clubs' && card.rank === '2') w += 25;
  if (card.rank === 'A') w += 14;
  if (card.rank === 'J') w += 13;
  if (card.suit === 'clubs') w += 10;
  return w;
}

function scoreCapturePreview(option: CaptureOption, playedCard: Card): number {
  let score = option.cards.length * 4;
  if (option.isSoor) score += 60;
  score += cardStrategicWeight(playedCard);
  for (const c of option.cards) {
    score += cardStrategicWeight(c);
  }
  return score;
}

/**
 * Computes all legal 1v1 Four Barg capture options for playing `playedCard`
 * against `tableCards`:
 * 1. Q captures Q; K captures K.
 * 2. J sweeps all number cards (A-10) and Jacks (or all cards if rules.jackTakesAll).
 * 3. A-10 capture 1+ table number cards summing to (11 - playedCard.value),
 *    including disjoint unions of multiple simultaneous 11-sums.
 */
export function findLegalCaptureOptions(
  playedCard: Card,
  tableCards: Card[],
  rules: CustomRulesConfig,
  isLastTurnOfRound = false,
): CaptureOption[] {
  if (tableCards.length === 0) return [];

  const optionsMap = new Map<string, CaptureOption>();

  const registerOption = (cards: Card[]) => {
    if (cards.length === 0) return;
    const sorted = [...cards].sort((a, b) => a.id.localeCompare(b.id));
    const key = sorted.map((c) => c.id).join('|');
    if (optionsMap.has(key)) return;
    const isSoor = checkIsSoor(
      playedCard,
      sorted,
      tableCards,
      isLastTurnOfRound,
      rules,
    );
    optionsMap.set(key, {
      key,
      cards: sorted,
      isSoor,
      label: sorted.map(formatCardShort).join(' + '),
    });
  };

  if (playedCard.rank === 'Q' || playedCard.rank === 'K') {
    for (const tc of tableCards) {
      if (tc.rank === playedCard.rank) {
        registerOption([tc]);
      }
    }
  } else if (playedCard.rank === 'J') {
    const swept = rules.jackTakesAll
      ? [...tableCards]
      : tableCards.filter((tc) => tc.value <= 10 || tc.rank === 'J');
    if (swept.length > 0) {
      registerOption(swept);
    }
  } else {
    const target = 11 - playedCard.value;
    const numCards = tableCards.filter((tc) => tc.value <= 10);
    const exactSubsets: Card[][] = [];

    const backtrack = (start: number, acc: Card[], sum: number) => {
      if (sum === target && acc.length > 0) {
        exactSubsets.push([...acc]);
        return;
      }
      if (sum > target || exactSubsets.length >= 40) return;
      for (let i = start; i < numCards.length; i++) {
        const c = numCards[i];
        if (sum + c.value <= target) {
          acc.push(c);
          backtrack(i + 1, acc, sum + c.value);
          acc.pop();
        }
      }
    };

    backtrack(0, [], 0);

    for (const sub of exactSubsets) {
      registerOption(sub);
    }

    // Disjoint unions of multiple simultaneous 11-sums (e.g. 4 takes 7 AND 5+2)
    if (exactSubsets.length > 1) {
      const unionSearch = (
        startIdx: number,
        usedIds: Set<string>,
        chosen: Card[],
        groupCount: number,
      ) => {
        if (groupCount >= 2) {
          registerOption(chosen);
        }
        if (optionsMap.size >= 24) return;
        for (let i = startIdx; i < exactSubsets.length; i++) {
          const sub = exactSubsets[i];
          let conflict = false;
          for (const c of sub) {
            if (usedIds.has(c.id)) {
              conflict = true;
              break;
            }
          }
          if (!conflict) {
            for (const c of sub) usedIds.add(c.id);
            chosen.push(...sub);
            unionSearch(i + 1, usedIds, chosen, groupCount + 1);
            chosen.splice(chosen.length - sub.length, sub.length);
            for (const c of sub) usedIds.delete(c.id);
          }
        }
      };
      unionSearch(0, new Set<string>(), [], 0);
    }
  }

  const list = Array.from(optionsMap.values());
  list.sort(
    (a, b) =>
      scoreCapturePreview(b, playedCard) - scoreCapturePreview(a, playedCard),
  );
  return list;
}

/**
 * Validates whether a user-tapped custom set of table card IDs matches a legal capture.
 */
export function matchSelectedTableIds(
  selectedIds: string[],
  legalOptions: CaptureOption[],
): CaptureOption | null {
  if (selectedIds.length === 0) return null;
  const sig = [...selectedIds].sort().join('|');
  return legalOptions.find((opt) => opt.key === sig) ?? null;
}

/**
 * Creates a fresh authentic 1v1 Four Barg round:
 * 52 cards -> 4 initial table cards (no Jacks) + 4 cards to Player + 4 cards to CPU.
 * 40 cards remain in deck for 5 more deals (6 deals total per round).
 */
export function createInitialRoundState(
  mode: MatchState['mode'],
  rules: CustomRulesConfig,
  roundNumber = 1,
  existingScores: Record<ParticipantId, number> = {player: 0, cpu: 0},
): MatchState {
  let deck = shuffleCards(createDeck());

  const table: Card[] = [];
  while (table.length < 4 && deck.length > 0) {
    const candidate = deck.pop()!;
    if (candidate.rank === 'J') {
      deck.unshift(candidate);
      deck = shuffleCards(deck);
    } else {
      table.push(candidate);
    }
  }

  const hands: Record<ParticipantId, Card[]> = {
    player: [],
    cpu: [],
  };

  for (let i = 0; i < 4; i++) {
    const pCard = deck.pop();
    if (pCard) hands.player.push(pCard);
    const cCard = deck.pop();
    if (cCard) hands.cpu.push(cCard);
  }

  // Alternate starting player on even rounds (round 1 always Player starts)
  const startingTurn: ParticipantId = roundNumber % 2 === 1 ? 'player' : 'cpu';

  return {
    mode,
    rules,
    roundNumber,
    dealNumber: 1,
    totalDealsInRound: 6,
    activeTurn: startingTurn,
    deck,
    table,
    hands,
    captured: {player: [], cpu: []},
    soors: {player: 0, cpu: 0},
    playedInRound: [...table],
    lastCapturingParticipant: null,
    matchScores: {...existingScores},
    roundCapturesByPlayer: 0,
    roundSoorsByPlayer: 0,
    lastMoveSummary: '',
    logs: [],
    tutorialStepIndex: 0,
  };
}

/**
 * When both Player and CPU hands are empty, deals 4 cards to each (up to Deal 6).
 * When both hands and deck are empty, signals roundOver = true.
 */
export function dealNextHandIfNeeded(state: MatchState): {
  nextState: MatchState;
  dealt: boolean;
  roundOver: boolean;
} {
  if (state.hands.player.length > 0 || state.hands.cpu.length > 0) {
    return {nextState: state, dealt: false, roundOver: false};
  }
  if (state.deck.length === 0) {
    return {nextState: state, dealt: false, roundOver: true};
  }

  const nextDeck = [...state.deck];
  const nextHands: Record<ParticipantId, Card[]> = {player: [], cpu: []};
  for (let i = 0; i < 4; i++) {
    const pCard = nextDeck.pop();
    if (pCard) nextHands.player.push(pCard);
    const cCard = nextDeck.pop();
    if (cCard) nextHands.cpu.push(cCard);
  }

  return {
    nextState: {
      ...state,
      deck: nextDeck,
      hands: nextHands,
      dealNumber: state.dealNumber + 1,
    },
    dealt: true,
    roundOver: false,
  };
}

/**
 * Deterministic 2-player round scoring:
 * Clubs Majority (>=7 of 13) = 7 pts, 10♦ = 3 pts, 2♣ = 2 pts,
 * Each Ace = 1 pt (4 pts), Each Jack = 1 pt (4 pts), plus Soor points.
 * Remaining table cards go to whichever participant captured last.
 */
export function computeRoundSummary(state: MatchState): {
  summary: RoundSummary;
  finalPlayerScore: number;
  finalCpuScore: number;
} {
  const lastSweepBy: ParticipantId = state.lastCapturingParticipant ?? 'player';
  const sweptCount = state.table.length;

  const playerCards =
    lastSweepBy === 'player'
      ? [...state.captured.player, ...state.table]
      : [...state.captured.player];
  const cpuCards =
    lastSweepBy === 'cpu'
      ? [...state.captured.cpu, ...state.table]
      : [...state.captured.cpu];

  const clubsMajorityPtsConfig = getConfig('clubsMajorityPoints');
  const tenDiamondsPtsConfig = getConfig('tenDiamondsPoints');
  const twoClubsPtsConfig = getConfig('twoClubsPoints');
  const soorPtsConfig = state.rules.soorPoints;

  const tally = (cards: Card[], soorCount: number): RoundScoreBreakdown => {
    const clubsCount = cards.filter((c) => c.suit === 'clubs').length;
    const clubsMajorityPts = clubsCount >= 7 ? clubsMajorityPtsConfig : 0;
    const hasTenDiamonds = cards.some(
      (c) => c.suit === 'diamonds' && c.rank === '10',
    );
    const tenDiamondsPts = hasTenDiamonds ? tenDiamondsPtsConfig : 0;
    const hasTwoClubs = cards.some(
      (c) => c.suit === 'clubs' && c.rank === '2',
    );
    const twoClubsPts = hasTwoClubs ? twoClubsPtsConfig : 0;
    const acesCount = cards.filter((c) => c.rank === 'A').length;
    const acesPts = acesCount;
    const jacksCount = cards.filter((c) => c.rank === 'J').length;
    const jacksPts = jacksCount;
    const soorPts = soorCount * soorPtsConfig;

    const roundTotal =
      clubsMajorityPts +
      tenDiamondsPts +
      twoClubsPts +
      acesPts +
      jacksPts +
      soorPts;

    return {
      clubsCount,
      clubsMajorityPts,
      hasTenDiamonds,
      tenDiamondsPts,
      hasTwoClubs,
      twoClubsPts,
      acesCount,
      acesPts,
      jacksCount,
      jacksPts,
      soorCount,
      soorPts,
      roundTotal,
      capturedCount: cards.length,
    };
  };

  const player = tally(playerCards, state.soors.player);
  const cpu = tally(cpuCards, state.soors.cpu);

  const finalPlayerScore = state.matchScores.player + player.roundTotal;
  const finalCpuScore = state.matchScores.cpu + cpu.roundTotal;

  return {
    summary: {
      roundNumber: state.roundNumber,
      player,
      cpu,
      playerMatchTotal: finalPlayerScore,
      cpuMatchTotal: finalCpuScore,
      lastSweepBy,
      sweptCount,
    },
    finalPlayerScore,
    finalCpuScore,
  };
}

/**
 * Applies a single legal 1v1 move and flips activeTurn ('player' <-> 'cpu').
 */
export function applyCardMove(
  state: MatchState,
  actor: ParticipantId,
  playedCard: Card,
  captureOption: CaptureOption | null,
  actorDisplayName: string,
): {
  nextState: MatchState;
  wasCapture: boolean;
  wasSoor: boolean;
  capturedCards: Card[];
} {
  const nextHand = state.hands[actor].filter((c) => c.id !== playedCard.id);
  const nextHands: Record<ParticipantId, Card[]> = {
    ...state.hands,
    [actor]: nextHand,
  };

  let nextTable: Card[];
  const nextCaptured: Record<ParticipantId, Card[]> = {
    player: [...state.captured.player],
    cpu: [...state.captured.cpu],
  };
  const nextSoors: Record<ParticipantId, number> = {...state.soors};
  let lastCapturingParticipant = state.lastCapturingParticipant;
  let wasCapture = false;
  let wasSoor = false;
  let capturedCards: Card[] = [];
  let logEntry = '';

  if (captureOption && captureOption.cards.length > 0) {
    wasCapture = true;
    capturedCards = captureOption.cards;
    const capturedIds = new Set(captureOption.cards.map((c) => c.id));
    nextTable = state.table.filter((c) => !capturedIds.has(c.id));
    nextCaptured[actor] = [
      ...nextCaptured[actor],
      playedCard,
      ...captureOption.cards,
    ];
    lastCapturingParticipant = actor;

    wasSoor = checkIsSoor(
      playedCard,
      captureOption.cards,
      state.table,
      isFinalTurnOfRound(state),
      state.rules,
    );
    if (wasSoor) {
      nextSoors[actor] += 1;
    }

    logEntry = wasSoor
      ? `${actorDisplayName}: ${formatCardShort(playedCard)} ★ SOOR (${captureOption.label})`
      : `${actorDisplayName}: ${formatCardShort(playedCard)} → ${captureOption.label}`;
  } else {
    nextTable = [...state.table, playedCard];
    logEntry = `${actorDisplayName}: ${formatCardShort(playedCard)} → table`;
  }

  const nextPlayedInRound = state.playedInRound.some(
    (c) => c.id === playedCard.id,
  )
    ? state.playedInRound
    : [...state.playedInRound, playedCard];

  const nextTurn: ParticipantId = actor === 'player' ? 'cpu' : 'player';

  const nextState: MatchState = {
    ...state,
    table: nextTable,
    hands: nextHands,
    captured: nextCaptured,
    soors: nextSoors,
    playedInRound: nextPlayedInRound,
    lastCapturingParticipant,
    activeTurn: nextTurn,
    roundCapturesByPlayer:
      state.roundCapturesByPlayer + (actor === 'player' && wasCapture ? 1 : 0),
    roundSoorsByPlayer:
      state.roundSoorsByPlayer + (actor === 'player' && wasSoor ? 1 : 0),
    lastMoveSummary: logEntry,
    logs: [logEntry, ...state.logs].slice(0, 10),
  };

  return {nextState, wasCapture, wasSoor, capturedCards};
}

/**
 * Fair 1v1 Head-to-Head CPU AI.
 * Strictly inspects ONLY `state.hands[actor]`, `state.table`, `state.playedInRound`,
 * `state.captured`, and `state.rules`. NEVER peeks at the opposing participant's hand!
 */
export function chooseCpuMove(
  state: MatchState,
  actor: ParticipantId,
  difficulty: Difficulty,
  assistOn: boolean,
): {card: Card; capture: CaptureOption | null} {
  const hand = state.hands[actor];
  if (!hand.length) {
    throw new Error('Participant hand is empty');
  }

  const opponent: ParticipantId = actor === 'cpu' ? 'player' : 'cpu';
  const lastTurn = isFinalTurnOfRound(state);

  // Single-player Outcome Assist softens CPU slightly when enabled in Game Menu
  const effectiveDifficulty: Difficulty =
    assistOn && actor === 'cpu'
      ? difficulty === 'hard'
        ? 'normal'
        : 'easy'
      : difficulty;

  const ownClubs = state.captured[actor].filter((c) => c.suit === 'clubs').length;
  const oppClubs = state.captured[opponent].filter((c) => c.suit === 'clubs').length;
  // In 1v1, Clubs majority is a direct race to 7 (once either side hits 7, Clubs are worth 0 extra)
  const clubsRaceActive = ownClubs < 7 && oppClubs < 7;

  // Build unseen rank counts for Hard card-counting (strictly public playedInRound + own hand)
  const seenIds = new Set<string>();
  for (const c of state.playedInRound) seenIds.add(c.id);
  for (const c of hand) seenIds.add(c.id);

  const unseenRankCount: Record<number, number> = {};
  for (let v = 1; v <= 13; v++) unseenRankCount[v] = 4;
  for (const id of seenIds) {
    const rankStr = id.split('-')[1] as Rank;
    const val = rankToValue(rankStr);
    unseenRankCount[val] = Math.max(0, (unseenRankCount[val] ?? 0) - 1);
  }

  interface ScoredCandidate {
    card: Card;
    capture: CaptureOption | null;
    score: number;
  }

  const candidates: ScoredCandidate[] = [];

  for (const card of hand) {
    const options = findLegalCaptureOptions(
      card,
      state.table,
      state.rules,
      lastTurn,
    );

    if (options.length > 0) {
      for (const opt of options) {
        let score = 22 + opt.cards.length * 5;
        if (opt.isSoor) score += 70;

        const allTaken = [card, ...opt.cards];
        for (const c of allTaken) {
          if (c.suit === 'diamonds' && c.rank === '10') score += 42;
          if (c.suit === 'clubs' && c.rank === '2') score += 28;
          if (c.rank === 'A') score += 17;
          if (c.rank === 'J') score += 15;
          if (c.suit === 'clubs') score += clubsRaceActive ? 13 : 1;
        }

        // In 1v1 Hard mode, protect against leaving an easy Soor after partial capture
        if (effectiveDifficulty === 'hard') {
          const capturedIds = new Set(opt.cards.map((c) => c.id));
          const leftOver = state.table.filter((c) => !capturedIds.has(c.id));
          if (leftOver.length === 1) {
            const rem = leftOver[0];
            if (rem.value <= 10) {
              const comp = 11 - rem.value;
              score -= (unseenRankCount[comp] ?? 1) * 5;
            } else if (rem.rank === 'Q' || rem.rank === 'K') {
              score -= (unseenRankCount[rem.value] ?? 1) * 4;
            }
          }
        }

        // Conserve Jack if only grabbing 1 low-value non-scoring card early in hand
        if (card.rank === 'J' && opt.cards.length <= 1 && hand.length > 1) {
          const onlyVal = opt.cards[0] ? cardStrategicWeight(opt.cards[0]) : 0;
          if (onlyVal < 14) {
            score -= effectiveDifficulty === 'hard' ? 22 : 12;
          }
        }

        if (effectiveDifficulty === 'easy') {
          score += (Math.random() - 0.5) * 32;
        } else if (effectiveDifficulty === 'normal') {
          score += (Math.random() - 0.5) * 6;
        }

        candidates.push({card, capture: opt, score});
      }
    } else {
      // Discard evaluation (higher = safer discard in 1v1)
      let discardScore = 0;

      if (card.suit === 'diamonds' && card.rank === '10') discardScore -= 46;
      if (card.suit === 'clubs' && card.rank === '2') discardScore -= 32;
      if (card.rank === 'A') discardScore -= 20;
      if (card.rank === 'J') discardScore -= 28;
      if (card.suit === 'clubs') discardScore -= clubsRaceActive ? 13 : 2;

      const resultingTable = [...state.table, card];

      if (effectiveDifficulty !== 'easy') {
        if (resultingTable.length === 1) {
          // Dropping onto an empty table is highest Soor risk in 1v1!
          if (card.value <= 10) {
            const complement = 11 - card.value;
            const unseenComp = unseenRankCount[complement] ?? 2;
            discardScore -=
              effectiveDifficulty === 'hard' ? unseenComp * 11 : 16;
          } else if (card.rank === 'Q' || card.rank === 'K') {
            const unseenSame = unseenRankCount[card.value] ?? 2;
            // Face cards cannot be swept by Jack! Great defensive drop when few copies unseen
            discardScore +=
              effectiveDifficulty === 'hard' ? (3 - unseenSame) * 10 : 6;
          }
        } else if (effectiveDifficulty === 'hard') {
          const hasFace = resultingTable.some(
            (c) => c.rank === 'Q' || c.rank === 'K',
          );
          const numSum = resultingTable
            .filter((c) => c.value <= 10)
            .reduce((acc, c) => acc + c.value, 0);
          // Avoid leaving a table sum <= 10 that opponent can Soor-sweep with one number card
          if (!hasFace && numSum <= 10) {
            const needed = 11 - numSum;
            discardScore -= (unseenRankCount[needed] ?? 1) * 9;
          }
          // Prefer discarding a rank we already hold a pair of or whose matches are mostly played
          if (card.rank === 'Q' || card.rank === 'K') {
            discardScore += (3 - (unseenRankCount[card.value] ?? 2)) * 4;
          }
        }
      }

      if (effectiveDifficulty === 'easy') {
        discardScore += (Math.random() - 0.5) * 28;
      }

      candidates.push({card, capture: null, score: discardScore});
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return {card: candidates[0].card, capture: candidates[0].capture};
}

/**
 * Interactive 1v1 Tutorial Scenarios (5 deterministic hands).
 */
export interface TutorialStep {
  index: number;
  titleEn: string;
  titleFa: string;
  instructionEn: string;
  instructionFa: string;
  hand: Card[];
  table: Card[];
  requiredCardId: string;
  requiredCaptureIds: string[];
}

function makeCard(suit: Suit, rank: Rank): Card {
  return {id: `${suit}-${rank}`, suit, rank, value: rankToValue(rank)};
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    index: 0,
    titleEn: 'Lesson 1: Sum to 11',
    titleFa: 'درس ۱: جمع ۱۱',
    instructionEn:
      'Tap your 4♣ to capture the 7♦ on the table (4 + 7 = 11), then tap Capture!',
    instructionFa:
      'کارت ۴ خاج را انتخاب کنید تا ۷ خشت روی میز را بردارید (۴ + ۷ = ۱۱)، سپس برداشتن را بزنید!',
    hand: [makeCard('clubs', '4'), makeCard('spades', '9')],
    table: [makeCard('diamonds', '7'), makeCard('hearts', 'K')],
    requiredCardId: 'clubs-4',
    requiredCaptureIds: ['diamonds-7'],
  },
  {
    index: 1,
    titleEn: 'Lesson 2: Multi-Card Capture',
    titleFa: 'درس ۲: برداشت چند کارتی',
    instructionEn:
      'Play your 3♥ to capture BOTH 5♣ + 3♦ together (3 + 5 + 3 = 11)!',
    instructionFa:
      'کارت ۳ دل را بازی کنید تا هم‌زمان ۵ خاج و ۳ خشت را بردارید (۳ + ۵ + ۳ = ۱۱)!',
    hand: [makeCard('hearts', '3'), makeCard('spades', '8')],
    table: [
      makeCard('clubs', '5'),
      makeCard('diamonds', '3'),
      makeCard('spades', 'Q'),
    ],
    requiredCardId: 'hearts-3',
    requiredCaptureIds: ['clubs-5', 'diamonds-3'],
  },
  {
    index: 2,
    titleEn: 'Lesson 3: Royal Face Match',
    titleFa: 'درس ۳: تطابق شاه و بی‌بی',
    instructionEn:
      'Queens only capture Queens, and Kings only capture Kings. Play Q♠ to capture Q♥!',
    instructionFa:
      'بی‌بی فقط بی‌بی را می‌برد و شاه فقط شاه را. بی‌بی پیک را برای گرفتن بی‌بی دل بزنید!',
    hand: [makeCard('spades', 'Q'), makeCard('clubs', '6')],
    table: [makeCard('hearts', 'Q'), makeCard('diamonds', '9')],
    requiredCardId: 'spades-Q',
    requiredCaptureIds: ['hearts-Q'],
  },
  {
    index: 3,
    titleEn: 'Lesson 4: The Jack Sweep',
    titleFa: 'درس ۴: جارو با سرباز',
    instructionEn:
      'Play your J♣ to sweep all number cards (10♦, 2♣, A♥) at once! The King stays on the table.',
    instructionFa:
      'سرباز خاج را بزنید تا تمام کارت‌های عددی ارزشمند (۱۰ خشت، ۲ خاج، آس دل) را جمع کنید! شاه روی میز می‌ماند.',
    hand: [makeCard('clubs', 'J'), makeCard('hearts', '5')],
    table: [
      makeCard('diamonds', '10'),
      makeCard('clubs', '2'),
      makeCard('hearts', 'A'),
      makeCard('spades', 'K'),
    ],
    requiredCardId: 'clubs-J',
    requiredCaptureIds: ['clubs-2', 'diamonds-10', 'hearts-A'],
  },
  {
    index: 4,
    titleEn: 'Lesson 5: Soor Sweep (+5 Bonus!)',
    titleFa: 'درس ۵: سور (+۵ امتیاز ویژه!)',
    instructionEn:
      'Play A♠ to take the last card on the table (10♦). Clearing the whole table without a Jack awards a +5 SOOR!',
    instructionFa:
      'آس پیک را بزنید تا آخرین کارت میز (۱۰ خشت) را بردارید. خالی کردن کامل میز بدون سرباز ۵ امتیاز سور دارد!',
    hand: [makeCard('spades', 'A')],
    table: [makeCard('diamonds', '10')],
    requiredCardId: 'spades-A',
    requiredCaptureIds: ['diamonds-10'],
  },
];

export function createTutorialMatchState(
  rules: CustomRulesConfig,
  stepIndex = 0,
): MatchState {
  const step = TUTORIAL_STEPS[stepIndex] ?? TUTORIAL_STEPS[0];
  return {
    mode: 'tutorial',
    rules,
    roundNumber: 1,
    dealNumber: 1,
    totalDealsInRound: 1,
    activeTurn: 'player',
    deck: [],
    table: [...step.table],
    hands: {
      player: [...step.hand],
      cpu: [],
    },
    captured: {player: [], cpu: []},
    soors: {player: 0, cpu: 0},
    playedInRound: [...step.table],
    lastCapturingParticipant: null,
    matchScores: {player: 0, cpu: 0},
    roundCapturesByPlayer: 0,
    roundSoorsByPlayer: 0,
    lastMoveSummary: '',
    logs: [],
    tutorialStepIndex: stepIndex,
  };
}
