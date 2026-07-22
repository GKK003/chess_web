"use client";

import { Button } from "@/components/ui/button";
import {
  formatEvaluation,
  type GameMoveRecord,
  type GameReview,
  type MoveClassification,
} from "@/lib/chess-analysis";
import { cn } from "@/lib/utils";

export type ReviewState = {
  status: "idle" | "analyzing" | "ready" | "error";
  progress: number;
  review?: GameReview;
  error?: string;
};

type GameReviewModalProps = {
  isOpen: boolean;
  result: string;
  moves: GameMoveRecord[];
  reviewState: ReviewState;
  selectedPly: number;
  onSelectPly: (ply: number) => void;
  onClose: () => void;
  onNewGame: () => void;
  onRunReview: () => void;
};

const classificationStyles: Record<MoveClassification, string> = {
  Best: "bg-emerald-100 text-emerald-800",
  Excellent: "bg-green-100 text-green-800",
  Good: "bg-sky-100 text-sky-800",
  Inaccuracy: "bg-yellow-100 text-yellow-800",
  Mistake: "bg-orange-100 text-orange-800",
  Blunder: "bg-red-100 text-red-800",
};

const classificationBars: Record<MoveClassification, string> = {
  Best: "bg-emerald-500",
  Excellent: "bg-green-500",
  Good: "bg-sky-500",
  Inaccuracy: "bg-yellow-500",
  Mistake: "bg-orange-500",
  Blunder: "bg-red-500",
};

const classificationSurfaces: Record<MoveClassification, string> = {
  Best: "border-emerald-200 bg-emerald-50",
  Excellent: "border-green-200 bg-green-50",
  Good: "border-sky-200 bg-sky-50",
  Inaccuracy: "border-yellow-200 bg-yellow-50",
  Mistake: "border-orange-200 bg-orange-50",
  Blunder: "border-red-200 bg-red-50",
};

const qualityOrder: MoveClassification[] = [
  "Best",
  "Excellent",
  "Good",
  "Inaccuracy",
  "Mistake",
  "Blunder",
];

function accuracyRingStyle(accuracy: number, color: string) {
  return {
    background: `conic-gradient(${color} ${accuracy * 3.6}deg, rgba(148, 163, 184, 0.22) 0deg)`,
  };
}

function timelineHeight(loss?: number) {
  if (loss === undefined) return 18;
  return Math.max(18, Math.min(70, 18 + Math.round(loss / 7)));
}

function lossText(loss?: number) {
  if (loss === undefined) return "Pending";
  return `${loss} cp`;
}

export function GameReviewModal({
  isOpen,
  result,
  moves,
  reviewState,
  selectedPly,
  onSelectPly,
  onClose,
  onNewGame,
  onRunReview,
}: GameReviewModalProps) {
  if (!isOpen) return null;

  const review = reviewState.review;
  const reviewedMoves = review?.moves ?? [];
  const reviewedById = new Map(
    reviewedMoves.map((move) => [move.id, move] as const),
  );
  const selectedBaseMove =
    moves.find((move) => move.ply === selectedPly) ??
    moves[moves.length - 1] ??
    reviewedMoves[reviewedMoves.length - 1];
  const selectedReviewed = selectedBaseMove
    ? reviewedById.get(selectedBaseMove.id)
    : undefined;
  const selectedMove = selectedReviewed ?? selectedBaseMove;
  const selectedClassification = selectedReviewed?.classification;
  const selectedSurface = selectedClassification
    ? classificationSurfaces[selectedClassification]
    : "border-border bg-surface-muted/60";
  const maxCount = review
    ? Math.max(1, ...qualityOrder.map((quality) => review.counts[quality]))
    : 1;
  const criticalMoves =
    review?.moves
      .filter((move) =>
        ["Blunder", "Mistake", "Inaccuracy"].includes(move.classification),
      )
      .slice(0, 6) ?? [];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[92vh] w-full max-w-6xl overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-accent">
              Game over
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">{result}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-muted hover:bg-surface-muted hover:text-foreground"
          >
            Close
          </button>
        </div>

        <div className="grid max-h-[calc(92vh-82px)] overflow-y-auto lg:grid-cols-[310px_1fr]">
          <aside className="border-b border-border p-5 lg:border-r lg:border-b-0">
            {reviewState.status === "analyzing" && (
              <div>
                <p className="font-semibold">Stockfish review running</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full bg-accent transition-all"
                    style={{ width: `${Math.round(reviewState.progress * 100)}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-muted">
                  {Math.round(reviewState.progress * 100)}% complete
                </p>
              </div>
            )}

            {reviewState.status === "error" && (
              <div>
                <p className="font-semibold text-red-700">Review failed</p>
                <p className="mt-1 text-sm text-muted">{reviewState.error}</p>
                <Button className="mt-4 w-full" onClick={onRunReview}>
                  Try again
                </Button>
              </div>
            )}

            {reviewState.status === "idle" && (
              <div>
                <p className="font-semibold">Review is ready to run.</p>
                <p className="mt-1 text-sm text-muted">
                  Stockfish will score each position and classify the moves.
                </p>
                <Button className="mt-4 w-full" onClick={onRunReview}>
                  Run review
                </Button>
              </div>
            )}

            {review && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-surface-muted/50 p-3 text-center">
                    <div
                      className="mx-auto flex h-20 w-20 items-center justify-center rounded-full p-1"
                      style={accuracyRingStyle(review.whiteAccuracy, "#2563eb")}
                    >
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-surface-elevated text-lg font-bold">
                        {review.whiteAccuracy}%
                      </div>
                    </div>
                    <p className="mt-2 text-xs font-medium uppercase text-muted">
                      You
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface-muted/50 p-3 text-center">
                    <div
                      className="mx-auto flex h-20 w-20 items-center justify-center rounded-full p-1"
                      style={accuracyRingStyle(review.blackAccuracy, "#7c3aed")}
                    >
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-surface-elevated text-lg font-bold">
                        {review.blackAccuracy}%
                      </div>
                    </div>
                    <p className="mt-2 text-xs font-medium uppercase text-muted">
                      Bot
                    </p>
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-semibold">Move quality</h3>
                    <span className="text-sm text-muted">{moves.length} moves</span>
                  </div>
                  <div className="space-y-3">
                    {qualityOrder.map((quality) => (
                      <div key={quality}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span>{quality}</span>
                          <span className="font-semibold">
                            {review.counts[quality]}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              classificationBars[quality],
                            )}
                            style={{
                              width: `${(review.counts[quality] / maxCount) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {!review && reviewState.status === "analyzing" && (
              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold">Move quality</h3>
                  <span className="text-sm text-muted">{moves.length} moves</span>
                </div>
                <div className="grid grid-cols-8 items-end gap-1 rounded-lg bg-surface-muted/60 p-3">
                  {moves.map((move, index) => (
                    <span
                      key={move.id}
                      className="block rounded-sm bg-border"
                      style={{ height: `${18 + (index % 5) * 8}px` }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={onNewGame}>
                New game
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Board
              </Button>
            </div>
          </aside>

          <div className="space-y-5 p-5">
            {selectedMove && (
              <section className={cn("rounded-xl border p-5", selectedSurface)}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase text-muted">
                      Selected move
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <h3 className="text-2xl font-bold">
                        {selectedMove.color === "w"
                          ? `${selectedMove.moveNumber}.`
                          : `${selectedMove.moveNumber}...`}{" "}
                        {selectedMove.san}
                      </h3>
                      <span className="text-sm font-medium text-muted">
                        {selectedMove.player}
                      </span>
                    </div>
                  </div>
                  {selectedClassification ? (
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-sm font-semibold",
                        classificationStyles[selectedClassification],
                      )}
                    >
                      {selectedClassification}
                    </span>
                  ) : (
                    <span className="rounded-full bg-surface-elevated px-3 py-1 text-sm font-semibold text-muted">
                      Analyzing
                    </span>
                  )}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg bg-white/70 p-3">
                    <p className="text-xs font-medium uppercase text-muted">
                      Played
                    </p>
                    <p className="mt-1 text-lg font-semibold">{selectedMove.san}</p>
                  </div>
                  <div className="rounded-lg bg-white/70 p-3">
                    <p className="text-xs font-medium uppercase text-muted">Best</p>
                    <p className="mt-1 text-lg font-semibold">
                      {selectedReviewed?.bestMoveSan ??
                        selectedReviewed?.bestMove ??
                        "-"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/70 p-3">
                    <p className="text-xs font-medium uppercase text-muted">
                      Eval after
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      {selectedReviewed
                        ? formatEvaluation(selectedReviewed.evalAfter)
                        : "-"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/70 p-3">
                    <p className="text-xs font-medium uppercase text-muted">Loss</p>
                    <p className="mt-1 text-lg font-semibold">
                      {lossText(selectedReviewed?.loss)}
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="rounded-xl border border-border bg-surface-muted/30 p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="font-semibold">Move timeline</h3>
                <p className="text-sm text-muted">{moves.length} moves</p>
              </div>

              {moves.length === 0 ? (
                <p className="text-sm text-muted">No moves were played.</p>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(58px,1fr))] gap-2">
                  {moves.map((move) => {
                    const reviewed = reviewedById.get(move.id);
                    const classification = reviewed?.classification;
                    const barClass = classification
                      ? classificationBars[classification]
                      : "bg-border";

                    return (
                      <button
                        type="button"
                        key={move.id}
                        onClick={() => onSelectPly(move.ply)}
                        className={cn(
                          "rounded-lg border border-border bg-surface-elevated p-2 text-left transition hover:border-accent/50 hover:bg-white",
                          selectedPly === move.ply &&
                            "border-accent ring-2 ring-accent/20",
                        )}
                      >
                        <span className="flex h-20 items-end justify-center rounded-md bg-surface-muted/70 px-1 py-1">
                          <span
                            className={cn(
                              "block w-full max-w-6 rounded-sm",
                              barClass,
                            )}
                            style={{
                              height: `${timelineHeight(reviewed?.loss)}px`,
                            }}
                          />
                        </span>
                        <span className="mt-2 block truncate font-mono text-xs text-muted">
                          {move.color === "w"
                            ? `${move.moveNumber}.`
                            : `${move.moveNumber}...`}
                        </span>
                        <span className="block truncate text-sm font-semibold">
                          {move.san}
                        </span>
                        <span className="mt-1 block truncate text-[11px] text-muted">
                          {classification ?? "Pending"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {review && (
              <section className="rounded-xl border border-border bg-surface-muted/30 p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Critical moves</h3>
                  <p className="text-sm text-muted">Largest swings</p>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  {criticalMoves.map((move) => (
                    <button
                      type="button"
                      key={move.id}
                      onClick={() => onSelectPly(move.ply)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg border border-border bg-surface-elevated p-3 text-left hover:border-accent/50",
                        selectedPly === move.ply && "border-accent",
                      )}
                    >
                      <span
                        className={cn(
                          "h-10 w-2 rounded-full",
                          classificationBars[move.classification],
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted">
                            {move.color === "w"
                              ? `${move.moveNumber}.`
                              : `${move.moveNumber}...`}
                          </span>
                          <span className="truncate font-semibold">{move.san}</span>
                        </span>
                        <span className="mt-1 block truncate text-xs text-muted">
                          Best {move.bestMoveSan ?? move.bestMove ?? "-"} | Loss{" "}
                          {lossText(move.loss)}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
                          classificationStyles[move.classification],
                        )}
                      >
                        {move.classification}
                      </span>
                    </button>
                  ))}

                  {criticalMoves.length === 0 && (
                    <div className="rounded-lg border border-border bg-surface-elevated p-4 text-sm text-muted">
                      No major mistakes found.
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
