import { Button } from "@/components/ui/button";

const features = [
  {
    title: "Play the bot",
    description: "Five stronger levels, from guided beginner play to deeper tactical search.",
    icon: "VS",
    href: "/play",
  },
  {
    title: "Solve puzzles",
    description: "Checkmates, forks, pins, endgames, sacrifices, and more tactical themes.",
    icon: "PX",
    href: "/puzzles",
  },
  {
    title: "Learn the pieces",
    description: "Interactive lessons for every piece movement pattern.",
    icon: "LN",
    href: "/learn",
  },
];

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(106,171,60,0.15)_0%,_transparent_55%)]"
      />

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-8">
            <div className="inline-flex items-center rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-muted">
              Next.js - TypeScript - Tailwind CSS
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Play better chess.
                <span className="block text-accent">Train. Learn. Improve.</span>
              </h1>
              <p className="max-w-lg text-lg leading-relaxed text-muted">
                Play against a stronger bot, solve tactical puzzles, and learn the
                movement rules in one clean chess trainer.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button href="/play" size="lg">
                Start playing
              </Button>
              <Button href="/puzzles" variant="secondary" size="lg">
                Open puzzles
              </Button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="aspect-square overflow-hidden rounded-2xl border border-border bg-surface-elevated p-4 shadow-xl shadow-accent/10">
              <ChessBoardPreview />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-surface-muted/50">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:grid-cols-3 sm:px-6">
          {features.map((feature) => (
            <a
              key={feature.title}
              href={feature.href}
              className="group rounded-xl border border-border bg-surface-elevated p-6 shadow-sm transition-all hover:border-accent/50 hover:shadow-md"
            >
              <span className="text-sm font-bold text-accent" aria-hidden>
                {feature.icon}
              </span>
              <h2 className="mt-4 text-lg font-semibold group-hover:text-accent">
                {feature.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {feature.description}
              </p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

function ChessBoardPreview() {
  const light = "bg-board-light";
  const dark = "bg-board-dark";

  return (
    <div className="grid h-full w-full grid-cols-8 grid-rows-8 gap-0 overflow-hidden rounded-lg">
      {Array.from({ length: 64 }).map((_, index) => {
        const row = Math.floor(index / 8);
        const col = index % 8;
        const isLight = (row + col) % 2 === 0;

        return (
          <div key={index} className={isLight ? light : dark} aria-hidden />
        );
      })}
    </div>
  );
}
