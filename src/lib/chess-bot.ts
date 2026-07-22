import { Chess, type Move } from "chess.js";

const CHECKMATE_SCORE = 100000;

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PIECE_SQUARE_TABLES: Record<string, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 5, 5, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

export type BotLevel = {
  id: number;
  name: string;
  description: string;
  depth: number;
  candidateCount: number;
  randomness: number;
};

export const botLevels: BotLevel[] = [
  {
    id: 1,
    name: "Beginner",
    description: "Checks captures and basic tactics, with a little looseness",
    depth: 1,
    candidateCount: 4,
    randomness: 0.32,
  },
  {
    id: 2,
    name: "Casual",
    description: "One-move tactics with fewer easy mistakes",
    depth: 1,
    candidateCount: 3,
    randomness: 0.2,
  },
  {
    id: 3,
    name: "Club",
    description: "Looks ahead through your reply",
    depth: 2,
    candidateCount: 2,
    randomness: 0.1,
  },
  {
    id: 4,
    name: "Advanced",
    description: "Deeper search with positional scoring",
    depth: 3,
    candidateCount: 2,
    randomness: 0.04,
  },
  {
    id: 5,
    name: "Expert",
    description: "Stockfish-backed play with the sharpest candidate moves",
    depth: 4,
    candidateCount: 1,
    randomness: 0,
  },
];

function squareTableIndex(square: string, color: "w" | "b") {
  const file = square.charCodeAt(0) - "a".charCodeAt(0);
  const rank = Number(square[1]);
  const row = color === "w" ? 8 - rank : rank - 1;
  return row * 8 + file;
}

function evaluateMaterialAndPosition(chess: Chess): number {
  const board = chess.board();
  let score = 0;
  const bishops = { w: 0, b: 0 };

  for (const row of board) {
    for (const piece of row) {
      if (!piece) continue;

      const baseValue = PIECE_VALUES[piece.type];
      const table = PIECE_SQUARE_TABLES[piece.type];
      const positionalValue = table[squareTableIndex(piece.square, piece.color)];
      const value = baseValue + positionalValue;

      score += piece.color === "w" ? value : -value;
      if (piece.type === "b") bishops[piece.color] += 1;
    }
  }

  if (bishops.w >= 2) score += 35;
  if (bishops.b >= 2) score -= 35;

  const mobility = chess.moves().length * 2;
  score += chess.turn() === "w" ? mobility : -mobility;

  if (chess.isCheck()) {
    score += chess.turn() === "w" ? -35 : 35;
  }

  return score;
}

function evaluatePosition(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === "w" ? -CHECKMATE_SCORE : CHECKMATE_SCORE;
  }
  if (chess.isDraw() || chess.isStalemate()) return 0;
  return evaluateMaterialAndPosition(chess);
}

function moveOrderingScore(move: Move) {
  let score = 0;

  if (move.captured) {
    score += (PIECE_VALUES[move.captured] ?? 0) * 10;
    score -= PIECE_VALUES[move.piece] ?? 0;
  }

  if (move.promotion) score += PIECE_VALUES[move.promotion] ?? 0;
  if (move.san.includes("#")) score += CHECKMATE_SCORE;
  else if (move.san.includes("+")) score += 500;

  if (move.flags.includes("k") || move.flags.includes("q")) score += 80;

  return score;
}

function orderedMoves(chess: Chess) {
  return chess
    .moves({ verbose: true })
    .sort((a, b) => moveOrderingScore(b) - moveOrderingScore(a));
}

function minimax(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (depth === 0 || chess.isGameOver()) {
    return evaluatePosition(chess);
  }

  const moves = orderedMoves(chess);
  const maximizing = chess.turn() === "w";

  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      maxEval = Math.max(maxEval, minimax(chess, depth - 1, alpha, beta));
      chess.undo();
      alpha = Math.max(alpha, maxEval);
      if (beta <= alpha) break;
    }
    return maxEval;
  }

  let minEval = Infinity;
  for (const move of moves) {
    chess.move(move);
    minEval = Math.min(minEval, minimax(chess, depth - 1, alpha, beta));
    chess.undo();
    beta = Math.min(beta, minEval);
    if (beta <= alpha) break;
  }
  return minEval;
}

function rankMoves(chess: Chess, depth: number) {
  const maximizing = chess.turn() === "w";

  return orderedMoves(chess)
    .map((move) => {
      chess.move(move);
      const score = minimax(chess, Math.max(0, depth - 1), -Infinity, Infinity);
      chess.undo();
      return { move, score };
    })
    .sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
}

function weightedChoice<T>(items: T[]) {
  const weights = items.map((_, index) => (items.length - index) ** 2);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = Math.random() * total;

  for (let index = 0; index < items.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) return items[index];
  }

  return items[0];
}

export function getBotMove(chess: Chess, levelId: number): Move | null {
  const level = botLevels.find((item) => item.id === levelId) ?? botLevels[0];
  const ranked = rankMoves(chess, level.depth);
  if (ranked.length === 0) return null;

  const poolSize = Math.min(level.candidateCount, ranked.length);
  const pool = ranked.slice(0, poolSize);

  if (level.randomness === 0 || Math.random() > level.randomness) {
    return pool[0].move;
  }

  return weightedChoice(pool).move;
}
