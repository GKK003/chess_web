import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategoryById } from "@/data/puzzles";

type Props = {
  params: Promise<{ category: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: categoryId } = await params;
  const category = getCategoryById(categoryId);
  return { title: category?.name ?? "Puzzles" };
}

export default async function PuzzleCategoryPage({ params }: Props) {
  const { category: categoryId } = await params;
  const category = getCategoryById(categoryId);

  if (!category) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link
        href="/puzzles"
        className="text-sm text-muted transition-colors hover:text-accent"
      >
        &lt;- All categories
      </Link>

      <div className="mt-4 mb-8">
        <span className="text-sm font-bold text-accent" aria-hidden>
          {category.icon}
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          {category.name}
        </h1>
        <p className="mt-2 text-muted">{category.description}</p>
      </div>

      <div className="grid gap-3">
        {category.puzzles.map((puzzle, index) => (
          <Link
            key={puzzle.id}
            href={`/puzzles/${categoryId}/${puzzle.id}`}
            className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated px-5 py-4 shadow-sm transition-all hover:border-accent/50 hover:shadow-md"
          >
            <div>
              <p className="font-medium">Puzzle {index + 1}</p>
              {puzzle.rating && (
                <p className="text-sm text-muted">Rating: {puzzle.rating}</p>
              )}
            </div>
            <span className="text-accent">-&gt;</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
