import type { Metadata } from "next";
import { PuzzleCategoryCard } from "@/components/chess/puzzle-solver";
import { getTotalPuzzleCount, puzzleCategories } from "@/data/puzzles";

export const metadata: Metadata = {
  title: "Puzzles",
};

export default function PuzzlesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight">Puzzles</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Choose a category and practice tactics. This offline pack includes{" "}
          {getTotalPuzzleCount()} validated puzzles sourced from the CC0 Lichess
          puzzle database.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {puzzleCategories.map((category) => (
          <PuzzleCategoryCard
            key={category.id}
            id={category.id}
            name={category.name}
            description={category.description}
            icon={category.icon}
            count={category.puzzles.length}
          />
        ))}
      </div>
    </div>
  );
}
