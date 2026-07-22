import { siteConfig } from "@/config/site";

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-surface-muted/40">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
        <p className="text-sm text-muted">
          Copyright {new Date().getFullYear()} {siteConfig.name}. Built with Next.js.
        </p>
        <p className="text-sm text-muted">Your chess training starts here.</p>
      </div>
    </footer>
  );
}
