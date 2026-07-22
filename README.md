# Chess Web

A modern chess website built with **Next.js**, **TypeScript**, and **Tailwind CSS**.

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router)
- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS 4](https://tailwindcss.com/)

## Project structure

```
src/
├── app/              # Routes and pages (App Router)
├── components/
│   ├── layout/       # Header, Footer
│   └── ui/           # Reusable UI components
├── config/           # Site-wide configuration
├── lib/              # Utilities (e.g. cn helper)
└── types/            # Shared TypeScript types
```

## Getting started

```bash
cd chess-web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Command        | Description              |
| -------------- | ------------------------ |
| `npm run dev`  | Start development server |
| `npm run build`| Production build         |
| `npm run start`| Start production server  |
| `npm run lint` | Run ESLint               |

## Next steps

Share your feature requirements (online play, AI opponent, puzzles, accounts, etc.) and we'll build them out.
