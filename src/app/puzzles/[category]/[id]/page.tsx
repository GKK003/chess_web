import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PuzzleSolver } from "@/components/chess/puzzle-solver";
import { getCategoryById, getPuzzleById } from "@/data/puzzles";

type Props = {
  params: Promise<{ category: string; id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, id } = await params;
  const puzzle = getPuzzleById(category, id);
  return { title: puzzle ? "Puzzle" : "Not found" };
}

export default async function PuzzlePage({ params }: Props) {
  const { category: categoryId, id: puzzleId } = await params;
  const category = getCategoryById(categoryId);
  const puzzle = getPuzzleById(categoryId, puzzleId);

  if (!category || !puzzle) notFound();

  const puzzleIndex = category.puzzles.findIndex((item) => item.id === puzzleId);
  const nextPuzzle = category.puzzles[puzzleIndex + 1];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <PuzzleSolver
        puzzle={puzzle}
        categoryId={categoryId}
        categoryName={category.name}
        nextPuzzleId={nextPuzzle?.id}
      />
    </div>
  );
}
