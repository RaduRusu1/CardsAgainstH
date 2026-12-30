# Alibi Club

An original multiplayer comedy card game for 3 to 10 players, played in the browser. Someone reads an absurd incident, everyone else defends themselves with one excuse and one piece of evidence, and a rotating judge picks the funniest alibi.

Alibi Club has its own name, rules and card text. It is **not** a Cards Against Humanity clone and contains none of that game's cards or branding. The general idea of a browser lobby with a shareable room was inspired by PretendYoureXyzzy; no code or content was taken from it.

> **Status:** not deployed yet. The planned address is `cardsagainsth.abacusai.app`, which returns 404 until the first deploy. Automated tests pass, but the planned independent browser QA has **not** been run yet.

## How to play

1. Open the site, enter a nickname and **create a room**. Share the 5-character code or link.
2. When at least 3 players are in, the host picks a target score (2 to 10) and any of the 12 optional packs, then starts.
3. Each case shows an **incident**. Everyone except the judge pairs one **excuse** with one piece of **evidence** from their hand (5 of each).
4. The alibis are shown anonymously. The judge picks the best one, and its author scores a point.
5. The judge role moves to the next player. First to the target score wins.

The base deck has 200 cards. The 12 optional packs add 40 cards each: Office Hours, Lost in Orbit, Haunted Manor, Medieval Mishaps, Kitchen Nightshift, Barnyard Business, Holiday Hazards, Detention Hall, Wellness Retreat, Small Town Council, Deep Sea Drama and Time Travel Tangles.

## Tech stack

- Next.js 16 (App Router) and React 19, TypeScript, Tailwind CSS
- PostgreSQL through Prisma 6
- No accounts: a random token stored in the browser identifies each seat
- Live updates by polling every 1.5 seconds

## Repository layout

```
README.md         this file
PLANNING.md       rules, architecture, data model, API, tests, release and rollback
RELEASES.md       changelog
nextjs_space/     the Next.js app
  app/            pages and API routes (app/api/rooms)
  lib/game.ts     the rules engine (pure functions)
  lib/rooms.ts    storage, tokens, presence, concurrency
  lib/cards/      card text for the base deck and the 12 packs
  prisma/         database schema
  __tests__/      automated tests
```

## Setup

Requirements: Node.js 20.9 or newer, Yarn 4 (`corepack enable`), and a PostgreSQL database.

```bash
cd nextjs_space
cp .env.example .env          # then fill in DATABASE_URL
yarn install
npx prisma generate
npx prisma db push            # creates the Room and Presence tables
yarn dev                      # http://localhost:3000
```

Production: `yarn build && yarn start`.

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string for Prisma |
| `NEXTAUTH_URL` | No | Public base URL, used for absolute metadata and social preview links. Defaults to `http://localhost:3000` |

Never commit a real `.env` file. `.env.example` contains placeholders only.

## Tests

From `nextjs_space/`:

```bash
# Rules and card tests (30), no server or database needed
npx tsx --test __tests__/cards.test.ts __tests__/game.test.ts

# Everything (33), including 3 tests that play real games over HTTP.
# Needs the app running (yarn dev) against a database. Creates real rooms, which expire after 24 hours.
BASE_URL=http://localhost:3000 npx tsx --test __tests__/*.test.ts

# Type check (the build itself does not enforce types)
npx tsc --noEmit
```

Last recorded results: 33/33 tests passing, type check clean, production build succeeds. `yarn lint` reports 7 errors and 9 warnings in template files; see PLANNING.md → Known limits.

## Notes

- `next.config.js` contains `allowedDevOrigins` entries for the Abacus.AI preview host. They only matter for `next dev` and can be adjusted for your own environment.
- See `PLANNING.md` for the full design and the list of known limitations.
