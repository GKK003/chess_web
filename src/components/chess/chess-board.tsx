"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { Chessboard } from "react-chessboard";
import { boardStyles } from "@/config/site";
import { cn } from "@/lib/utils";

type ChessBoardProps = {
  position: string;
  onPieceDrop?: (source: string, target: string) => boolean;
  canDragPiece?: (square: string, piece: string) => boolean;
  arrows?: { startSquare: string; endSquare: string; color: string }[];
  boardOrientation?: "white" | "black";
  arePiecesDraggable?: boolean;
  className?: string;
  showCoordinates?: boolean;
  squareStyles?: Record<string, CSSProperties>;
};

const selectedSquareStyle: CSSProperties = {
  boxShadow: "inset 0 0 0 4px rgba(34, 197, 94, 0.8)",
};

function mergeSquareStyles(
  base: CSSProperties | undefined,
  next: CSSProperties,
) {
  return {
    ...base,
    ...next,
    boxShadow: [base?.boxShadow, next.boxShadow].filter(Boolean).join(", "),
  };
}

export function ChessBoard({
  position,
  onPieceDrop,
  canDragPiece,
  arrows,
  boardOrientation = "white",
  arePiecesDraggable = true,
  className,
  showCoordinates = true,
  squareStyles,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSquare(null);
  }, [position, arePiecesDraggable]);

  const canSelectSquare = useCallback(
    (square: string, pieceType: string | undefined) => {
      if (!arePiecesDraggable || !pieceType) return false;
      return canDragPiece ? canDragPiece(square, pieceType) : true;
    },
    [arePiecesDraggable, canDragPiece],
  );

  const handleSquareClick = useCallback(
    ({ piece, square }: { piece: { pieceType: string } | null; square: string }) => {
      if (!onPieceDrop || !arePiecesDraggable) return;

      if (!selectedSquare) {
        if (canSelectSquare(square, piece?.pieceType)) {
          setSelectedSquare(square);
        }
        return;
      }

      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }

      if (canSelectSquare(square, piece?.pieceType)) {
        setSelectedSquare(square);
        return;
      }

      const moved = onPieceDrop(selectedSquare, square);
      if (moved) {
        setSelectedSquare(null);
      }
    },
    [arePiecesDraggable, canSelectSquare, onPieceDrop, selectedSquare],
  );

  const mergedSquareStyles = useMemo(() => {
    if (!selectedSquare) return squareStyles;

    return {
      ...squareStyles,
      [selectedSquare]: mergeSquareStyles(
        squareStyles?.[selectedSquare],
        selectedSquareStyle,
      ),
    };
  }, [selectedSquare, squareStyles]);

  return (
    <div className={cn("w-full max-w-[min(100%,480px)]", className)}>
      <Chessboard
        options={{
          position,
          arrows,
          squareStyles: mergedSquareStyles,
          onSquareClick: handleSquareClick,
          onPieceDrop: onPieceDrop
            ? ({ sourceSquare, targetSquare }) => {
                if (!sourceSquare || !targetSquare) return false;
                return onPieceDrop(sourceSquare, targetSquare);
              }
            : undefined,
          canDragPiece: canDragPiece
            ? ({ square, piece }) => {
                if (!square) return false;
                return canDragPiece(square, piece.pieceType);
              }
            : undefined,
          boardOrientation,
          allowDragging: arePiecesDraggable,
          showNotation: showCoordinates,
          darkSquareStyle: boardStyles.dark,
          lightSquareStyle: boardStyles.light,
          boardStyle: {
            borderRadius: "8px",
            boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
          },
        }}
      />
    </div>
  );
}
