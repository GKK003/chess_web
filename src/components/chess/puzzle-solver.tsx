"use client";

import { useCallback, useMemo, useState } from "react";
import { Chess } from "chess.js";
import Link from "next/link";
import { ChessBoard } from "@/components/chess/chess-board";
import { Button } from "@/components/ui/button";
import type { Puzzle } from "@/types/chess";
import { cn } from "@/lib/utils";

type PuzzleSolverProps = {
  puzzle: Puzzle;
  categoryId: string;
  categoryName: string;
  nextPuzzleId?: string;
};

function moveToKey(from: string, to: string, promotion?: string) {
  return `${from}${to}${promotion ?? ""}`;
}

function uciToMove(uci: string) {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? (uci[4] as "q") : undefined,
  };
}

export function PuzzleSolver({
  puzzle,
  categoryId,
  categoryName,
  nextPuzzleId,
}: PuzzleSolverProps) {
  const startTurn = useMemo(() => new Chess(puzzle.fen).turn(), [puzzle.fen]);
  const [fen, setFen] = useState(puzzle.fen);
  const [moveIndex, setMoveIndex] = useState(0);
  const [feedback, setFeedback] = useState<
    "idle" | "correct" | "wrong" | "done"
  >("idle");
  const [showHint, setShowHint] = useState(false);

  const isPlayerTurn = moveIndex % 2 === 0;
  const isComplete = moveIndex >= puzzle.solution.length;

  const statusMessage = useMemo(() => {
    if (feedback === "done") return "Correct. Puzzle solved.";
    if (feedback === "wrong") return "Wrong move. Try again.";
    if (feedback === "correct") return "Correct. Keep going.";
    if (!isPlayerTurn) return "Opponent reply...";
    return "Find the best move.";
  }, [feedback, isPlayerTurn]);

  const applySolutionMove = useCallback(
    (index: number, currentFen: string) => {
      const uci = puzzle.solution[index];
      if (!uci) return currentFen;

      try {
        const copy = new Chess(currentFen);
        const move = copy.move(uciToMove(uci));
        return move ? copy.fen() : currentFen;
      } catch {
        return currentFen;
      }
    },
    [puzzle.solution],
  );

  const onDrop = useCallback(
    (source: string, target: string) => {
      if (!isPlayerTurn || isComplete || feedback === "done") return false;

      const expected = puzzle.solution[moveIndex];
      const played =
        expected.length > 4
          ? moveToKey(source, target, "q")
          : moveToKey(source, target);

      if (played !== expected) {
        setFeedback("wrong");
        return false;
      }

      const nextFen = applySolutionMove(moveIndex, fen);
      setFen(nextFen);
      const nextIndex = moveIndex + 1;
      setMoveIndex(nextIndex);
      setFeedback("correct");

      if (nextIndex >= puzzle.solution.length) {
        setFeedback("done");
        return true;
      }

      setTimeout(() => {
        const afterOpponent = applySolutionMove(nextIndex, nextFen);
        setFen(afterOpponent);
        setMoveIndex(nextIndex + 1);
        setFeedback("idle");

        if (nextIndex + 1 >= puzzle.solution.length) {
          setFeedback("done");
        }
      }, 600);

      return true;
    },
    [
      applySolutionMove,
      fen,
      feedback,
      isComplete,
      isPlayerTurn,
      moveIndex,
      puzzle.solution,
    ],
  );

  const resetPuzzle = () => {
    setFen(new Chess(puzzle.fen).fen());
    setMoveIndex(0);
    setFeedback("idle");
    setShowHint(false);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col items-center gap-4">
        <ChessBoard
          position={fen}
          onPieceDrop={onDrop}
          arePiecesDraggable={isPlayerTurn && feedback !== "done"}
          boardOrientation={startTurn === "w" ? "white" : "black"}
        />
        <p
          className={cn(
            "rounded-lg px-4 py-2 text-sm font-medium",
            feedback === "done" && "bg-accent/15 text-accent",
            feedback === "wrong" && "bg-red-100 text-red-700",
            feedback === "correct" && "bg-accent/10 text-accent",
            feedback === "idle" && "bg-surface-muted text-muted",
          )}
        >
          {statusMessage}
        </p>
      </div>

      <aside className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-elevated p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-accent">
            {categoryName}
          </p>
          <h1 className="mt-1 text-xl font-semibold">Puzzle</h1>
          {puzzle.rating && (
            <p className="mt-1 text-sm text-muted">Rating: {puzzle.rating}</p>
          )}
          {puzzle.source && puzzle.sourceId && (
            <p className="mt-1 text-sm text-muted">
              Source:{" "}
              {puzzle.sourceUrl ? (
                <a
                  href={puzzle.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent hover:underline"
                >
                  {puzzle.source} {puzzle.sourceId}
                </a>
              ) : (
                `${puzzle.source} ${puzzle.sourceId}`
              )}
            </p>
          )}

          {puzzle.hint && (
            <div className="mt-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowHint(!showHint)}
              >
                {showHint ? "Hide hint" : "Show hint"}
              </Button>
              {showHint && (
                <p className="mt-2 rounded-lg bg-surface-muted p-3 text-sm text-muted">
                  {puzzle.hint}
                </p>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={resetPuzzle}>
              Reset
            </Button>
            {feedback === "done" && nextPuzzleId && (
              <Button size="sm" href={`/puzzles/${categoryId}/${nextPuzzleId}`}>
                Next -&gt;
              </Button>
            )}
            <Button variant="ghost" size="sm" href={`/puzzles/${categoryId}`}>
              &lt;- Category
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function PuzzleCategoryCard({
  id,
  name,
  description,
  icon,
  count,
}: {
  id: string;
  name: string;
  description: string;
  icon: string;
  count: number;
}) {
  return (
    <Link
      href={`/puzzles/${id}`}
      className="group rounded-xl border border-border bg-surface-elevated p-5 shadow-sm transition-all hover:border-accent/50 hover:shadow-md"
    >
      <span className="text-sm font-bold text-accent" aria-hidden>
        {icon}
      </span>
      <h2 className="mt-3 text-lg font-semibold group-hover:text-accent">
        {name}
      </h2>
      <p className="mt-1 text-sm text-muted">{description}</p>
      <p className="mt-3 text-xs font-medium text-accent">
        {count} {count === 1 ? "puzzle" : "puzzles"}
      </p>
    </Link>
  );
}
