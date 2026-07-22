import { Chess, type Color, type Move } from "chess.js";

export type EngineScore = {
  type: "cp" | "mate";
  value: number;
};

export type EngineAnalysis = {
  fen: string;
  depth: number;
  bestMove?: string;
  ponder?: string;
  pv: string[];
  score?: EngineScore;
  whiteScore: number;
};

export type GameMoveRecord = {
  id: string;
  moveNumber: number;
  ply: number;
  color: Color;
  player: "You" | "Bot";
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
};

export type MoveClassification =
  | "Best"
  | "Excellent"
  | "Good"
  | "Inaccuracy"
  | "Mistake"
  | "Blunder";

export type ReviewedMove = GameMoveRecord & {
  bestMove?: string;
  bestMoveSan?: string;
  classification: MoveClassification;
  loss: number;
  evalBefore: number;
  evalAfter: number;
};

export type GameReview = {
  moves: ReviewedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  counts: Record<MoveClassification, number>;
};

const MATE_SCORE = 100000;

export function moveToUci(move: Move) {
  return `${move.from}${move.to}${move.promotion ?? ""}`;
}

export function uciToMove(uci: string) {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  };
}

export function createMoveRecord({
  move,
  fenBefore,
  fenAfter,
  ply,
  player,
}: {
  move: Move;
  fenBefore: string;
  fenAfter: string;
  ply: number;
  player: "You" | "Bot";
}): GameMoveRecord {
  return {
    id: `${ply}-${moveToUci(move)}`,
    moveNumber: Math.ceil(ply / 2),
    ply,
    color: move.color,
    player,
    san: move.san,
    uci: moveToUci(move),
    fenBefore,
    fenAfter,
  };
}

export function scoreToWhiteCentipawns(score: EngineScore | undefined, fen: string) {
  if (!score) return 0;

  const raw =
    score.type === "mate"
      ? Math.sign(score.value) * (MATE_SCORE - Math.abs(score.value) * 1000)
      : score.value;
  const turn = new Chess(fen).turn();

  return turn === "w" ? raw : -raw;
}

export function formatEvaluation(whiteScore: number) {
  if (Math.abs(whiteScore) > 90000) {
    return whiteScore > 0 ? "White has mate" : "Black has mate";
  }

  const pawns = whiteScore / 100;
  return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

export function uciToSan(fen: string, uci?: string) {
  if (!uci) return undefined;

  try {
    const chess = new Chess(fen);
    const move = chess.move(uciToMove(uci));
    return move?.san ?? uci;
  } catch {
    return uci;
  }
}

export function pvToSan(fen: string, pv: string[]) {
  const chess = new Chess(fen);
  const sanMoves: string[] = [];

  for (const uci of pv) {
    try {
      const move = chess.move(uciToMove(uci));
      if (!move) break;
      sanMoves.push(move.san);
    } catch {
      break;
    }
  }

  return sanMoves;
}

export function describeGameResult(chess: Chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === "w" ? "0-1 - Bot wins by checkmate" : "1-0 - You win by checkmate";
  }
  if (chess.isStalemate()) return "1/2-1/2 - Stalemate";
  if (chess.isInsufficientMaterial()) return "1/2-1/2 - Insufficient material";
  if (chess.isThreefoldRepetition()) return "1/2-1/2 - Threefold repetition";
  if (chess.isDraw()) return "1/2-1/2 - Draw";
  return "Game in progress";
}

function classifyLoss(loss: number, isBestMove: boolean): MoveClassification {
  if (isBestMove || loss <= 15) return "Best";
  if (loss <= 45) return "Excellent";
  if (loss <= 100) return "Good";
  if (loss <= 200) return "Inaccuracy";
  if (loss <= 450) return "Mistake";
  return "Blunder";
}

function sideLoss(color: Color, evalBefore: number, evalAfter: number) {
  const loss = color === "w" ? evalBefore - evalAfter : evalAfter - evalBefore;
  return Math.max(0, Math.round(loss));
}

function accuracyFromLosses(losses: number[]) {
  if (losses.length === 0) return 100;

  const averageLoss =
    losses.reduce((sum, loss) => sum + Math.min(loss, 1000), 0) / losses.length;
  const accuracy = 103 * Math.exp(-averageLoss / 260) - 3;

  return Math.max(0, Math.min(100, Math.round(accuracy)));
}

export function buildGameReview(
  moves: GameMoveRecord[],
  analyses: EngineAnalysis[],
): GameReview {
  const reviewedMoves: ReviewedMove[] = [];
  const whiteLosses: number[] = [];
  const blackLosses: number[] = [];
  const counts: Record<MoveClassification, number> = {
    Best: 0,
    Excellent: 0,
    Good: 0,
    Inaccuracy: 0,
    Mistake: 0,
    Blunder: 0,
  };

  moves.forEach((move, index) => {
    const before = analyses[index];
    const after = analyses[index + 1];
    const evalBefore = before?.whiteScore ?? 0;
    const evalAfter = after?.whiteScore ?? evalBefore;
    const loss = sideLoss(move.color, evalBefore, evalAfter);
    const isBestMove = before?.bestMove === move.uci;
    const classification = classifyLoss(loss, isBestMove);

    counts[classification] += 1;
    if (move.color === "w") whiteLosses.push(loss);
    else blackLosses.push(loss);

    reviewedMoves.push({
      ...move,
      bestMove: before?.bestMove,
      bestMoveSan: uciToSan(move.fenBefore, before?.bestMove),
      classification,
      loss,
      evalBefore,
      evalAfter,
    });
  });

  return {
    moves: reviewedMoves,
    whiteAccuracy: accuracyFromLosses(whiteLosses),
    blackAccuracy: accuracyFromLosses(blackLosses),
    counts,
  };
}
