"use client";

import { useCallback, useMemo, useState } from "react";
import { Chess } from "chess.js";
import Link from "next/link";
import { ChessBoard } from "@/components/chess/chess-board";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/types/chess";
import { cn } from "@/lib/utils";

type LessonPlayerProps = {
  lesson: Lesson;
  nextLessonId?: string;
};

const lessonPieceTypes: Record<Lesson["piece"], string> = {
  pawn: "p",
  rook: "r",
  bishop: "b",
  knight: "n",
  queen: "q",
  king: "k",
};

const lessonPieceLabels: Record<Lesson["piece"], string> = {
  pawn: "P",
  rook: "R",
  bishop: "B",
  knight: "N",
  queen: "Q",
  king: "K",
};

function keepWhiteToMove(fen: string) {
  const parts = fen.split(" ");
  parts[1] = "w";
  parts[2] = "-";
  parts[3] = "-";
  return parts.join(" ");
}

function getLessonPieceSquare(chess: Chess, piece: Lesson["piece"]) {
  const targetType = lessonPieceTypes[piece];

  for (const row of chess.board()) {
    for (const square of row) {
      if (square?.color === "w" && square.type === targetType) {
        return square.square;
      }
    }
  }

  return null;
}

export function LessonPlayer({ lesson, nextLessonId }: LessonPlayerProps) {
  const [fen, setFen] = useState(lesson.fen);
  const [moveCount, setMoveCount] = useState(0);
  const [feedback, setFeedback] = useState<"idle" | "legal" | "wrong">("idle");

  const lessonState = useMemo(() => {
    const chess = new Chess(fen);
    const pieceSquare = getLessonPieceSquare(chess, lesson.piece);
    const legalMoves = pieceSquare
      ? chess.moves({ square: pieceSquare, verbose: true })
      : [];

    return { chess, pieceSquare, legalMoves };
  }, [fen, lesson.piece]);

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (lessonState.pieceSquare) {
      styles[lessonState.pieceSquare] = {
        boxShadow: "inset 0 0 0 3px rgba(106, 171, 60, 0.7)",
      };
    }

    for (const move of lessonState.legalMoves) {
      styles[move.to] = {
        background:
          "radial-gradient(circle, rgba(106,171,60,0.5) 24%, transparent 26%)",
      };
    }

    return styles;
  }, [lessonState.legalMoves, lessonState.pieceSquare]);

  const statusMessage = useMemo(() => {
    if (!lessonState.pieceSquare) {
      return "Reset the lesson to keep practicing this piece.";
    }
    if (lessonState.legalMoves.length === 0) {
      return "No legal moves from this square. Reset and try another route.";
    }
    if (feedback === "legal") {
      return "Legal move. Keep exploring.";
    }
    if (feedback === "wrong") {
      return `That is not a legal ${lesson.title.toLowerCase()} move.`;
    }
    return `Move the ${lesson.title.toLowerCase()} to any highlighted square.`;
  }, [feedback, lesson.title, lessonState.legalMoves.length, lessonState.pieceSquare]);

  const onDrop = useCallback(
    (source: string, target: string) => {
      if (source !== lessonState.pieceSquare) {
        setFeedback("wrong");
        return false;
      }

      const preferredMove =
        lessonState.legalMoves.find(
          (move) => move.to === target && move.promotion === "q",
        ) ?? lessonState.legalMoves.find((move) => move.to === target);

      if (!preferredMove) {
        setFeedback("wrong");
        return false;
      }

      const chess = new Chess(fen);
      const move = chess.move({
        from: preferredMove.from,
        to: preferredMove.to,
        promotion: preferredMove.promotion,
      });

      if (!move) {
        setFeedback("wrong");
        return false;
      }

      setFen(keepWhiteToMove(chess.fen()));
      setMoveCount((count) => count + 1);
      setFeedback("legal");
      return true;
    },
    [fen, lessonState.legalMoves, lessonState.pieceSquare],
  );

  const canDragLessonPiece = useCallback(
    (square: string) => square === lessonState.pieceSquare,
    [lessonState.pieceSquare],
  );

  const resetLesson = () => {
    setFen(lesson.fen);
    setMoveCount(0);
    setFeedback("idle");
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col items-center gap-4">
        <ChessBoard
          position={fen}
          onPieceDrop={onDrop}
          canDragPiece={canDragLessonPiece}
          squareStyles={squareStyles}
        />
        <p
          className={cn(
            "rounded-lg px-4 py-2 text-sm font-medium",
            feedback === "legal" && "bg-accent/15 text-accent",
            feedback === "wrong" && "bg-red-100 text-red-700",
            feedback === "idle" && "bg-surface-muted text-muted",
          )}
        >
          {statusMessage}
        </p>
      </div>

      <aside className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-elevated p-5 shadow-sm">
          <h1 className="text-xl font-semibold">{lesson.title}</h1>
          <p className="mt-1 text-sm text-muted">{lesson.description}</p>

          <div className="mt-4 rounded-lg bg-surface-muted p-3 text-sm text-muted">
            <p>
              Legal moves now:{" "}
              <span className="font-medium text-foreground">
                {lessonState.legalMoves.length}
              </span>
            </p>
            <p>
              Moves tried:{" "}
              <span className="font-medium text-foreground">{moveCount}</span>
            </p>
          </div>

          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">
            {lesson.instructions.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={resetLesson}>
              Reset
            </Button>
            {nextLessonId && (
              <Button size="sm" href={`/learn/${nextLessonId}`}>
                Next -&gt;
              </Button>
            )}
            <Button variant="ghost" size="sm" href="/learn">
              &lt;- All lessons
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function LessonCard({
  lesson,
  index,
}: {
  lesson: Lesson;
  index: number;
}) {
  return (
    <Link
      href={`/learn/${lesson.id}`}
      className="group flex items-center gap-4 rounded-xl border border-border bg-surface-elevated p-4 shadow-sm transition-all hover:border-accent/50 hover:shadow-md"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent/10 text-xl font-bold text-accent">
        {lessonPieceLabels[lesson.piece]}
      </span>
      <div className="flex-1">
        <p className="text-xs font-medium text-muted">Lesson {index + 1}</p>
        <h2 className="font-semibold group-hover:text-accent">{lesson.title}</h2>
        <p className="text-sm text-muted">{lesson.description}</p>
      </div>
      <span className="text-muted group-hover:text-accent">-&gt;</span>
    </Link>
  );
}
