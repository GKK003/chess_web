import type { Metadata } from "next";
import { LessonCard } from "@/components/chess/lesson-player";
import { lessons } from "@/data/lessons";

export const metadata: Metadata = {
  title: "Learn",
};

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight">
          Learn chess by moving the pieces
        </h1>
        <p className="mt-2 text-muted">
          Practice how each piece moves with short interactive lessons.
        </p>
      </div>

      <div className="space-y-3">
        {lessons.map((lesson, index) => (
          <LessonCard key={lesson.id} lesson={lesson} index={index} />
        ))}
      </div>
    </div>
  );
}
