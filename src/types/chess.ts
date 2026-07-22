export type Puzzle = {
  id: string;
  fen: string;
  solution: string[];
  hint?: string;
  rating?: number;
  source?: string;
  sourceId?: string;
  sourceUrl?: string;
  themes?: string[];
};

export type PuzzleCategory = {
  id: string;
  name: string;
  description: string;
  icon: string;
  puzzles: Puzzle[];
};

export type Lesson = {
  id: string;
  title: string;
  description: string;
  fen: string;
  piece: "pawn" | "rook" | "bishop" | "knight" | "queen" | "king";
  instructions: string[];
};
