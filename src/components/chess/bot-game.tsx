"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Chess, type Move } from "chess.js";
import { ChessBoard } from "@/components/chess/chess-board";
import {
  GameReviewModal,
  type ReviewState,
} from "@/components/chess/game-review-modal";
import { Button } from "@/components/ui/button";
import {
  buildGameReview,
  createMoveRecord,
  describeGameResult,
  formatEvaluation,
  uciToMove,
  type EngineAnalysis,
  type GameMoveRecord,
  type MoveClassification,
} from "@/lib/chess-analysis";
import { botLevels, getBotMove } from "@/lib/chess-bot";
import { StockfishClient } from "@/lib/stockfish-client";
import { cn } from "@/lib/utils";

const BOT_DELAY_MS = 350;
const LIVE_ANALYSIS_DEPTH = 9;
const REVIEW_DEPTH = 8;
const EXPERT_BOT_DEPTH = 10;
const STARTING_FEN = new Chess().fen();
const BOARD_REVIEW_QUALITIES: MoveClassification[] = [
  "Best",
  "Excellent",
  "Good",
  "Inaccuracy",
  "Mistake",
  "Blunder",
];
const REVIEW_BAD_QUALITIES: MoveClassification[] = [
  "Inaccuracy",
  "Mistake",
  "Blunder",
];
const classificationBadgeStyles: Record<MoveClassification, string> = {
  Best: "bg-emerald-100 text-emerald-800",
  Excellent: "bg-green-100 text-green-800",
  Good: "bg-sky-100 text-sky-800",
  Inaccuracy: "bg-yellow-100 text-yellow-800",
  Mistake: "bg-orange-100 text-orange-800",
  Blunder: "bg-red-100 text-red-800",
};
const classificationDotStyles: Record<MoveClassification, string> = {
  Best: "bg-emerald-500",
  Excellent: "bg-green-500",
  Good: "bg-sky-500",
  Inaccuracy: "bg-yellow-500",
  Mistake: "bg-orange-500",
  Blunder: "bg-red-500",
};
const classificationArrowColors: Record<MoveClassification, string> = {
  Best: "rgba(16, 185, 129, 0.9)",
  Excellent: "rgba(34, 197, 94, 0.9)",
  Good: "rgba(14, 165, 233, 0.9)",
  Inaccuracy: "rgba(234, 179, 8, 0.95)",
  Mistake: "rgba(249, 115, 22, 0.95)",
  Blunder: "rgba(220, 38, 38, 0.95)",
};
const PLAYED_SQUARE_STYLE: CSSProperties = {
  background: "rgba(250, 204, 21, 0.42)",
  boxShadow: "inset 0 0 0 3px rgba(202, 138, 4, 0.4)",
};
const BEST_SQUARE_STYLE: CSSProperties = {
  background: "rgba(16, 185, 129, 0.28)",
  boxShadow: "inset 0 0 0 3px rgba(5, 150, 105, 0.55)",
};

function playMove(chess: Chess, move: Move) {
  return chess.move({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
  });
}

function uciArrow(uci: string | undefined, color: string) {
  if (!uci || uci.length < 4) return undefined;

  return {
    startSquare: uci.slice(0, 2),
    endSquare: uci.slice(2, 4),
    color,
  };
}

function shouldShowBestMove(classification?: MoveClassification) {
  return Boolean(
    classification && REVIEW_BAD_QUALITIES.includes(classification),
  );
}

export function BotGame() {
  const [levelId, setLevelId] = useState(1);
  const [game, setGame] = useState(() => new Chess());
  const [fen, setFen] = useState(game.fen());
  const [status, setStatus] = useState("Your move (White)");
  const [isThinking, setIsThinking] = useState(false);
  const [moveHistory, setMoveHistory] = useState<GameMoveRecord[]>([]);
  const [selectedPly, setSelectedPly] = useState(0);
  const [gameResult, setGameResult] = useState("");
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewState, setReviewState] = useState<ReviewState>({
    status: "idle",
    progress: 0,
  });
  const [liveAnalysis, setLiveAnalysis] = useState<EngineAnalysis | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);

  const botTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveHistoryRef = useRef<GameMoveRecord[]>([]);
  const analysisEngineRef = useRef<StockfishClient | null>(null);
  const botEngineRef = useRef<StockfishClient | null>(null);
  const gameVersionRef = useRef(0);

  const getAnalysisEngine = useCallback(() => {
    analysisEngineRef.current ??= new StockfishClient();
    return analysisEngineRef.current;
  }, []);

  const getBotEngine = useCallback(() => {
    botEngineRef.current ??= new StockfishClient();
    return botEngineRef.current;
  }, []);

  const clearBotTimeout = useCallback(() => {
    if (botTimeoutRef.current) {
      clearTimeout(botTimeoutRef.current);
      botTimeoutRef.current = null;
    }
  }, []);

  const updateStatus = useCallback((chess: Chess) => {
    if (chess.isCheckmate()) {
      setStatus(chess.turn() === "w" ? "The bot won." : "You won.");
      return;
    }
    if (chess.isDraw() || chess.isStalemate()) {
      setStatus("Draw.");
      return;
    }
    if (chess.isCheck()) {
      setStatus(
        chess.turn() === "w"
          ? "Your move. You are in check."
          : "Bot is thinking. Black is in check.",
      );
      return;
    }
    setStatus(chess.turn() === "w" ? "Your move (White)" : "Bot is thinking...");
  }, []);

  const syncGame = useCallback(
    (chess: Chess) => {
      const synced = new Chess(chess.fen());
      setGame(synced);
      setFen(synced.fen());
      updateStatus(synced);
    },
    [updateStatus],
  );

  const addMoveRecord = useCallback((record: GameMoveRecord) => {
    const nextHistory = [...moveHistoryRef.current, record];
    moveHistoryRef.current = nextHistory;
    setMoveHistory(nextHistory);
    setSelectedPly(nextHistory.length);
    return nextHistory;
  }, []);

  const runGameReview = useCallback(
    async (records = moveHistoryRef.current) => {
      if (records.length === 0) {
        setReviewState({ status: "ready", progress: 1, review: buildGameReview([], []) });
        return;
      }

      const engine = getAnalysisEngine();
      const positions = [STARTING_FEN, ...records.map((record) => record.fenAfter)];
      const analyses: EngineAnalysis[] = [];

      engine.clearPending();
      setReviewState({ status: "analyzing", progress: 0 });

      try {
        for (let index = 0; index < positions.length; index += 1) {
          const analysis = await engine.analyze(positions[index], REVIEW_DEPTH);
          analyses.push(analysis);
          setReviewState({
            status: "analyzing",
            progress: (index + 1) / positions.length,
          });
        }

        setReviewState({
          status: "ready",
          progress: 1,
          review: buildGameReview(records, analyses),
        });
      } catch (error) {
        setReviewState({
          status: "error",
          progress: 0,
          error: error instanceof Error ? error.message : "Unknown Stockfish error.",
        });
      }
    },
    [getAnalysisEngine],
  );

  const finishGame = useCallback(
    (chess: Chess, records: GameMoveRecord[], resultOverride?: string) => {
      const result = resultOverride ?? describeGameResult(chess);
      setGameResult(result);
      setStatus(result);
      setSelectedPly(0);
      setShowReviewModal(false);
      void runGameReview(records);
    },
    [runGameReview],
  );

  const makeBotMove = useCallback(
    (positionFen: string) => {
      clearBotTimeout();
      const requestVersion = gameVersionRef.current;
      setIsThinking(true);
      setStatus(
        levelId === 5 ? "Expert is calculating..." : "Bot is thinking...",
      );

      botTimeoutRef.current = setTimeout(() => {
        botTimeoutRef.current = null;

        void (async () => {
          const chess = new Chess(positionFen);
          const fenBefore = chess.fen();
          let playedMove: Move | null = null;
          let nextHistory = moveHistoryRef.current;
          let expertError: Error | null = null;

          try {
            if (levelId === 5) {
              try {
                const analysis = await getBotEngine().analyze(
                  fenBefore,
                  EXPERT_BOT_DEPTH,
                );
                if (requestVersion !== gameVersionRef.current) return;

                if (analysis.bestMove) {
                  try {
                    playedMove = chess.move(uciToMove(analysis.bestMove));
                  } catch {
                    playedMove = null;
                  }
                }
              } catch (error) {
                expertError =
                  error instanceof Error ? error : new Error(String(error));
              }
            }

            if (!playedMove) {
              const fallbackMove = getBotMove(chess, levelId === 5 ? 4 : levelId);
              playedMove = fallbackMove ? playMove(chess, fallbackMove) : null;
            }

            if (requestVersion !== gameVersionRef.current) return;

            if (playedMove) {
              nextHistory = addMoveRecord(
                createMoveRecord({
                  move: playedMove,
                  fenBefore,
                  fenAfter: chess.fen(),
                  ply: moveHistoryRef.current.length + 1,
                  player: "Bot",
                }),
              );
            }

            if (expertError && expertError.message !== "Analysis superseded.") {
              setEngineError(expertError.message);
            } else {
              setEngineError(null);
            }

            syncGame(chess);

            if (chess.isGameOver()) {
              finishGame(chess, nextHistory);
            }
          } catch (error) {
            if (
              requestVersion === gameVersionRef.current &&
              error instanceof Error &&
              error.message !== "Analysis superseded."
            ) {
              setEngineError(error.message);
              syncGame(chess);
            }
          } finally {
            if (requestVersion === gameVersionRef.current) {
              setIsThinking(false);
            }
          }
        })();
      }, BOT_DELAY_MS);
    },
    [
      addMoveRecord,
      clearBotTimeout,
      finishGame,
      getBotEngine,
      levelId,
      syncGame,
    ],
  );

  const onDrop = useCallback(
    (source: string, target: string) => {
      if (isThinking || gameResult || game.isGameOver() || game.turn() !== "w") {
        return false;
      }

      const chess = new Chess(game.fen());
      const fenBefore = chess.fen();

      try {
        const move = chess.move({
          from: source,
          to: target,
          promotion: "q",
        });
        if (!move) return false;

        const nextHistory = addMoveRecord(
          createMoveRecord({
            move,
            fenBefore,
            fenAfter: chess.fen(),
            ply: moveHistoryRef.current.length + 1,
            player: "You",
          }),
        );

        syncGame(chess);

        if (chess.isGameOver()) {
          finishGame(chess, nextHistory);
        } else {
          makeBotMove(chess.fen());
        }

        return true;
      } catch {
        return false;
      }
    },
    [addMoveRecord, finishGame, game, gameResult, isThinking, makeBotMove, syncGame],
  );

  const canMovePlayerPiece = useCallback(
    (_square: string, piece: string) =>
      !isThinking &&
      !gameResult &&
      !game.isGameOver() &&
      game.turn() === "w" &&
      piece.startsWith("w"),
    [game, gameResult, isThinking],
  );

  const resetGame = useCallback(() => {
    clearBotTimeout();
    gameVersionRef.current += 1;
    const chess = new Chess();
    moveHistoryRef.current = [];
    analysisEngineRef.current?.clearPending();
    botEngineRef.current?.clearPending();
    setGame(chess);
    setFen(chess.fen());
    setStatus("Your move (White)");
    setIsThinking(false);
    setMoveHistory([]);
    setSelectedPly(0);
    setGameResult("");
    setShowReviewModal(false);
    setReviewState({ status: "idle", progress: 0 });
    setLiveAnalysis(null);
    setEngineError(null);
  }, [clearBotTimeout]);

  useEffect(() => clearBotTimeout, [clearBotTimeout]);

  useEffect(() => {
    return () => {
      analysisEngineRef.current?.dispose();
      botEngineRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (gameResult) return;
    if (reviewState.status === "analyzing") return;

    let ignore = false;
    const engine = getAnalysisEngine();
    engine.clearPending();

    void engine
      .analyze(fen, LIVE_ANALYSIS_DEPTH)
      .then((analysis) => {
        if (!ignore && analysis.fen === fen) {
          setLiveAnalysis(analysis);
          setEngineError(null);
        }
      })
      .catch((error) => {
        if (!ignore && error instanceof Error && error.message !== "Analysis superseded.") {
          setEngineError(error.message);
        }
      });

    return () => {
      ignore = true;
    };
  }, [fen, gameResult, getAnalysisEngine, reviewState.status]);

  const selectedLevel = botLevels.find((level) => level.id === levelId)!;

  const selectLevel = (nextLevelId: number) => {
    setLevelId(nextLevelId);
    resetGame();
  };

  const resignGame = () => {
    clearBotTimeout();
    gameVersionRef.current += 1;
    botEngineRef.current?.clearPending();
    setIsThinking(false);
    finishGame(new Chess(fen), moveHistoryRef.current, "0-1 - You resigned");
  };

  const isGameFinished = Boolean(gameResult) || game.isGameOver();

  const boardFen = useMemo(() => {
    if (!isGameFinished) return fen;
    if (selectedPly === 0) return STARTING_FEN;
    return moveHistory[selectedPly - 1]?.fenAfter ?? fen;
  }, [fen, isGameFinished, moveHistory, selectedPly]);

  const review = reviewState.review;
  const reviewedMoveById = useMemo(
    () => new Map(review?.moves.map((move) => [move.id, move] as const) ?? []),
    [review],
  );
  const selectedMove =
    selectedPly > 0 ? moveHistory[selectedPly - 1] : undefined;
  const selectedReviewedMove = selectedMove
    ? reviewedMoveById.get(selectedMove.id)
    : undefined;
  const selectedClassification = selectedReviewedMove?.classification;
  const reviewBoardArrows = useMemo(() => {
    if (!isGameFinished || !selectedMove) return [];

    const arrows: { startSquare: string; endSquare: string; color: string }[] = [];
    const playedArrow = uciArrow(
      selectedMove.uci,
      selectedClassification
        ? classificationArrowColors[selectedClassification]
        : "rgba(37, 99, 235, 0.85)",
    );

    if (playedArrow) arrows.push(playedArrow);

    const bestArrow = uciArrow(
      shouldShowBestMove(selectedClassification) &&
        selectedReviewedMove?.bestMove !== selectedMove.uci
        ? selectedReviewedMove?.bestMove
        : undefined,
      "rgba(16, 185, 129, 0.95)",
    );

    if (bestArrow) arrows.push(bestArrow);

    return arrows;
  }, [
    isGameFinished,
    selectedClassification,
    selectedMove,
    selectedReviewedMove?.bestMove,
  ]);
  const reviewSquareStyles = useMemo(() => {
    if (!isGameFinished || !selectedMove) return undefined;

    const styles: Record<string, CSSProperties> = {};
    const playedFrom = selectedMove.uci.slice(0, 2);
    const playedTo = selectedMove.uci.slice(2, 4);
    styles[playedFrom] = PLAYED_SQUARE_STYLE;
    styles[playedTo] = PLAYED_SQUARE_STYLE;

    if (
      shouldShowBestMove(selectedClassification) &&
      selectedReviewedMove?.bestMove &&
      selectedReviewedMove.bestMove !== selectedMove.uci
    ) {
      const bestFrom = selectedReviewedMove.bestMove.slice(0, 2);
      const bestTo = selectedReviewedMove.bestMove.slice(2, 4);
      styles[bestFrom] = BEST_SQUARE_STYLE;
      styles[bestTo] = BEST_SQUARE_STYLE;
    }

    return styles;
  }, [isGameFinished, selectedClassification, selectedMove, selectedReviewedMove]);

  const currentAnalysis =
    !isGameFinished && liveAnalysis?.fen === fen ? liveAnalysis : null;
  const canBrowseReview = isGameFinished && moveHistory.length > 0;
  const reviewProgressText =
    reviewState.status === "analyzing"
      ? `${Math.round(reviewState.progress * 100)}%`
      : reviewState.status === "ready"
        ? "Ready"
        : reviewState.status === "error"
          ? "Needs retry"
          : "Queued";
  const canMoveBack = selectedPly > 0;
  const canMoveForward = selectedPly < moveHistory.length;
  const goToPreviousReviewMove = () => {
    setSelectedPly((current) => Math.max(0, current - 1));
  };
  const goToNextReviewMove = () => {
    setSelectedPly((current) => Math.min(moveHistory.length, current + 1));
  };

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col items-center gap-4">
          <ChessBoard
            position={boardFen}
            onPieceDrop={onDrop}
            canDragPiece={canMovePlayerPiece}
            arePiecesDraggable={!isThinking && !isGameFinished}
            arrows={isGameFinished ? reviewBoardArrows : []}
            squareStyles={reviewSquareStyles}
          />
          <p
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-medium",
              isGameFinished
                ? "bg-accent/15 text-accent"
                : "bg-surface-muted text-muted",
            )}
          >
            {status}
          </p>

          {canBrowseReview && (
            <div className="w-full max-w-[min(100%,520px)] rounded-xl border border-border bg-surface-elevated p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-accent">
                    Board review
                  </p>
                  <h2 className="mt-1 text-lg font-semibold">
                    {selectedMove
                      ? `${selectedMove.color === "w" ? `${selectedMove.moveNumber}.` : `${selectedMove.moveNumber}...`} ${selectedMove.san}`
                      : "Opening position"}
                  </h2>
                </div>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-sm font-semibold",
                    selectedClassification
                      ? classificationBadgeStyles[selectedClassification]
                      : "bg-surface-muted text-muted",
                  )}
                >
                  {selectedClassification ?? reviewProgressText}
                </span>
              </div>

              {reviewState.status === "analyzing" && (
                <div className="mt-4">
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full bg-accent transition-all"
                      style={{ width: `${Math.round(reviewState.progress * 100)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    Stockfish is reviewing every move.
                  </p>
                </div>
              )}

              {selectedMove && (
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-surface-muted/70 p-3">
                    <p className="text-xs font-medium uppercase text-muted">
                      Played
                    </p>
                    <p className="mt-1 font-semibold">{selectedMove.san}</p>
                  </div>
                  <div className="rounded-lg bg-surface-muted/70 p-3">
                    <p className="text-xs font-medium uppercase text-muted">
                      Best
                    </p>
                    <p className="mt-1 font-semibold">
                      {selectedReviewedMove?.bestMoveSan ??
                        selectedReviewedMove?.bestMove ??
                        "-"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface-muted/70 p-3">
                    <p className="text-xs font-medium uppercase text-muted">
                      Loss
                    </p>
                    <p className="mt-1 font-semibold">
                      {selectedReviewedMove
                        ? `${selectedReviewedMove.loss} cp`
                        : "-"}
                    </p>
                  </div>
                </div>
              )}

              {reviewState.status === "error" && (
                <p className="mt-3 text-sm text-red-700">{reviewState.error}</p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-muted">
                  Move {selectedPly} of {moveHistory.length}
                </span>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={goToPreviousReviewMove}
                    disabled={!canMoveBack}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    onClick={goToNextReviewMove}
                    disabled={!canMoveForward}
                  >
                    Next
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowReviewModal(true)}
                  >
                    Summary
                  </Button>
                  {reviewState.status === "error" && (
                    <Button size="sm" variant="ghost" onClick={() => void runGameReview()}>
                      Retry
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-6">
          <div className="rounded-xl border border-border bg-surface-elevated p-5 shadow-sm">
            {isGameFinished ? (
              <>
                <h2 className="text-lg font-semibold">Game review</h2>
                <p className="mt-1 text-sm text-muted">
                  Use Next to review each move directly on the board.
                </p>

                {review ? (
                  <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-surface-muted/70 p-3">
                        <p className="text-xs font-medium uppercase text-muted">
                          You
                        </p>
                        <p className="text-2xl font-bold">
                          {review.whiteAccuracy}%
                        </p>
                      </div>
                      <div className="rounded-lg bg-surface-muted/70 p-3">
                        <p className="text-xs font-medium uppercase text-muted">
                          Bot
                        </p>
                        <p className="text-2xl font-bold">
                          {review.blackAccuracy}%
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {BOARD_REVIEW_QUALITIES.map((quality) => (
                        <div
                          key={quality}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={cn(
                                "h-2.5 w-2.5 rounded-full",
                                classificationDotStyles[quality],
                              )}
                            />
                            {quality}
                          </span>
                          <span className="font-semibold">
                            {review.counts[quality]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : reviewState.status === "error" ? (
                  <div className="mt-4">
                    <p className="text-sm text-red-700">{reviewState.error}</p>
                    <Button
                      className="mt-3 w-full"
                      variant="secondary"
                      onClick={() => void runGameReview()}
                    >
                      Retry review
                    </Button>
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full bg-accent transition-all"
                        style={{
                          width: `${Math.round(reviewState.progress * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      Reviewing moves with Stockfish... {reviewProgressText}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Stockfish analysis</h2>
                {engineError ? (
                  <p className="mt-2 text-sm text-red-700">{engineError}</p>
                ) : currentAnalysis ? (
                  <div className="mt-4 space-y-3">
                    <div>
                      <p className="text-xs font-medium uppercase text-muted">
                        Evaluation
                      </p>
                      <p className="text-2xl font-bold">
                        {formatEvaluation(currentAnalysis.whiteScore)}
                      </p>
                    </div>
                    <p className="text-xs text-muted">
                      Depth {currentAnalysis.depth} - Stockfish 18 Lite
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted">Analyzing position...</p>
                )}
              </>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface-elevated p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Move list</h2>
            <div className="mt-4 max-h-48 space-y-1 overflow-y-auto text-sm">
              {moveHistory.length === 0 ? (
                <p className="text-muted">No moves yet.</p>
              ) : (
                moveHistory.map((move) => {
                  const reviewedMove = reviewedMoveById.get(move.id);

                  return (
                    <button
                      type="button"
                      key={move.id}
                      onClick={() => isGameFinished && setSelectedPly(move.ply)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-surface-muted",
                        selectedPly === move.ply &&
                          isGameFinished &&
                          "bg-accent/10",
                      )}
                    >
                      <span className="w-10 font-mono text-muted">
                        {move.color === "w"
                          ? `${move.moveNumber}.`
                          : `${move.moveNumber}...`}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {move.san}
                      </span>
                      {reviewedMove && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            classificationBadgeStyles[
                              reviewedMove.classification
                            ],
                          )}
                        >
                          {reviewedMove.classification}
                        </span>
                      )}
                      <span className="text-xs text-muted">{move.player}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-elevated p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Bot level</h2>
            <p className="mt-1 text-sm text-muted">Choose a difficulty.</p>
            <div className="mt-4 space-y-2">
              {botLevels.map((level) => (
                <button
                  key={level.id}
                  type="button"
                  onClick={() => selectLevel(level.id)}
                  className={cn(
                    "w-full rounded-lg border px-4 py-3 text-left transition-colors",
                    levelId === level.id
                      ? "border-accent bg-accent/10 text-foreground"
                      : "border-border bg-surface-muted/50 text-muted hover:border-accent/40 hover:text-foreground",
                  )}
                >
                  <span className="font-medium">
                    {level.id}. {level.name}
                  </span>
                  <span className="mt-0.5 block text-xs opacity-80">
                    {level.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-elevated p-5 shadow-sm">
            <h3 className="font-semibold">{selectedLevel.name}</h3>
            <p className="mt-1 text-sm text-muted">{selectedLevel.description}</p>
            {gameResult && (
              <p className="mt-3 rounded-lg bg-surface-muted p-3 text-sm text-muted">
                {gameResult}
              </p>
            )}
            <Button onClick={resetGame} variant="secondary" className="mt-4 w-full">
              New game
            </Button>
            {!isGameFinished && moveHistory.length > 0 && (
              <Button onClick={resignGame} variant="ghost" className="mt-2 w-full">
                Resign and review
              </Button>
            )}
          </div>
        </aside>
      </div>

      <GameReviewModal
        isOpen={showReviewModal}
        result={gameResult}
        moves={moveHistory}
        reviewState={reviewState}
        selectedPly={selectedPly}
        onSelectPly={setSelectedPly}
        onClose={() => setShowReviewModal(false)}
        onNewGame={resetGame}
        onRunReview={() => void runGameReview()}
      />
    </>
  );
}
