import type { Lesson } from "@/types/chess";

export const lessons: Lesson[] = [
  {
    id: "pawn",
    title: "Pawn",
    description: "Move the pawn to any legal square",
    piece: "pawn",
    fen: "4k3/8/8/8/8/3p1p2/4P3/4K3 w - - 0 1",
    instructions: [
      "Move one square forward when the square is empty.",
      "Move two squares forward from the starting rank if both squares are empty.",
      "Capture one square diagonally forward.",
    ],
  },
  {
    id: "rook",
    title: "Rook",
    description: "Move the rook to any legal square",
    piece: "rook",
    fen: "k7/8/8/8/8/8/8/4R1K1 w - - 0 1",
    instructions: [
      "Move horizontally or vertically.",
      "Move any number of open squares.",
      "Stop before your own piece or capture the first enemy piece on the line.",
    ],
  },
  {
    id: "bishop",
    title: "Bishop",
    description: "Move the bishop to any legal square",
    piece: "bishop",
    fen: "k7/8/8/8/8/8/8/4KB2 w - - 0 1",
    instructions: [
      "Move diagonally.",
      "Stay on the same color for the whole game.",
      "Move any number of open diagonal squares.",
    ],
  },
  {
    id: "knight",
    title: "Knight",
    description: "Move the knight to any legal square",
    piece: "knight",
    fen: "k7/8/8/8/8/8/8/4KN2 w - - 0 1",
    instructions: [
      "Move in an L shape.",
      "Move two squares one way and one square at a right angle.",
      "Jump over any pieces between the start and destination squares.",
    ],
  },
  {
    id: "queen",
    title: "Queen",
    description: "Move the queen to any legal square",
    piece: "queen",
    fen: "k7/8/8/8/8/8/8/4Q1K1 w - - 0 1",
    instructions: [
      "Move like a rook or bishop.",
      "Use ranks, files, and diagonals.",
      "Move any number of open squares in one straight line.",
    ],
  },
  {
    id: "king",
    title: "King",
    description: "Move the king to any legal square",
    piece: "king",
    fen: "k7/8/8/8/8/8/8/4K3 w - - 0 1",
    instructions: [
      "Move one square in any direction.",
      "Never move onto a square attacked by the opponent.",
      "Keep the kings at least one square apart.",
    ],
  },
];

export function getLessonById(id: string) {
  return lessons.find((lesson) => lesson.id === id);
}
