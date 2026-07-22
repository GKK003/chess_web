import type { Metadata } from "next";
import { BotGame } from "@/components/chess/bot-game";

export const metadata: Metadata = {
  title: "Play",
};

export default function PlayPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Play the bot</h1>
        <p className="mt-2 text-muted">
          Choose a level and play as White.
        </p>
      </div>
      <BotGame />
    </div>
  );
}
