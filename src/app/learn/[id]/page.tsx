import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/chess/lesson-player";
import { getLessonById, lessons } from "@/data/lessons";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const lesson = getLessonById(id);
  return { title: lesson?.title ?? "Lesson" };
}

export default async function LessonPage({ params }: Props) {
  const { id } = await params;
  const lesson = getLessonById(id);

  if (!lesson) notFound();

  const lessonIndex = lessons.findIndex((item) => item.id === id);
  const nextLesson = lessons[lessonIndex + 1];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <LessonPlayer lesson={lesson} nextLessonId={nextLesson?.id} />
    </div>
  );
}
