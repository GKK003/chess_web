"use client";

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
  squareStyles?: Record<string, React.CSSProperties>;
};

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
  return (
    <div className={cn("w-full max-w-[min(100%,480px)]", className)}>
      <Chessboard
        options={{
          position,
          arrows,
          squareStyles,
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
