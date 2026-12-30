# Card Table

Multiplayer comedy card games for 3 to 10 players, played in the browser. Pick a game on the home page:

- **Alibi Club**: an original game. Defend yourself against an absurd incident with one excuse and one piece of evidence.
- **CAH** (adults only, 18+): plays like Cards Against Humanity. Fill in the blanks with the worst cards in your hand, from 42 card sets.

This project is not affiliated with or endorsed by Cards Against Humanity LLC or Pretend You're Xyzzy.

> **Status:** version 1.0.0 (Alibi Club only) is live at [cardsagainsth.abacusai.app](https://cardsagainsth.abacusai.app). Version 1.1.0, which adds CAH, is awaiting review. Automated tests pass, but the planned independent browser QA has **not** been run yet.

## How to play

Open the site, **choose a game**, enter a nickname and open a room. Share the 5-character code or link. When at least 3 players are in, the host picks a target score (2 to 10) and the card packs, then starts.

### CAH

1. Each round shows a **prompt**. Everyone except the judge plays one, two or three **answers** from a hand of 10, in the order of the blanks.
2. The answers are shown anonymously. The judge picks the funniest, and its author scores a point.
3. The judge role moves on. First to the target score wins.

The host can mix any of the 42 sets. Any base game or box expansion is enough by itself; the small packs are meant as extras.

### Alibi Club

1. Each case shows an **incident**. Everyone except the judge pairs one **excuse** with one piece of **evidence** from their hand (5 of each).
2. The alibis are shown anonymously. The judge picks the best one, and its author scores a point.
3. The judge role moves to the next player. First to the target score wins.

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
  lib/games.ts    the list of games
  lib/game.ts     the rules engine for both games (pure functions)
  lib/rooms.ts    storage, tokens, presence, concurrency
  lib/cards/      card text for both games, and the CAH card licence
  scripts/        includes the CAH card importer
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
# Rules and card tests (46), no server or database needed
npx tsx --test __tests__/cards.test.ts __tests__/game.test.ts __tests__/cah.test.ts

# Everything (50), including 4 tests that play real games over HTTP.
# Needs the app running (yarn dev) against a database. Creates real rooms, which expire after 24 hours.
BASE_URL=http://localhost:3000 npx tsx --test __tests__/*.test.ts

# Type check (the build itself does not enforce types)
npx tsc --noEmit
```

Last recorded results: 50/50 tests passing, type check clean, production build succeeds. `yarn lint` reports 7 errors and 9 warnings in template files; see PLANNING.md → Known limits.

## Card licence

The CAH card text (`nextjs_space/lib/cards/cah.json`) comes from [Pretend You're Xyzzy](https://github.com/ajanata/PretendYoureXyzzy) and is licensed [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Keep the credit, share adaptations of the cards under the same licence, and do not use them commercially, which rules out adverts and paid access. See `nextjs_space/lib/cards/CAH-LICENSE.md`. Alibi Club's cards are original to this project.

## Notes

- `next.config.js` contains `allowedDevOrigins` entries for the Abacus.AI preview host. They only matter for `next dev` and can be adjusted for your own environment.
- See `PLANNING.md` for the full design and the list of known limitations.
