export const siteConfig = {
  name: "Chess Web",
  description: "Play, learn, and sharpen your chess.",
  url: "https://chess-web.vercel.app",
  nav: [
    { label: "Play", href: "/play" },
    { label: "Puzzles", href: "/puzzles" },
    { label: "Learn", href: "/learn" },
  ],
} as const;

export const boardStyles = {
  light: { backgroundColor: "#f0f0d0" },
  dark: { backgroundColor: "#86a856" },
} as const;
