# Alibi Club: planning and architecture

Alibi Club is an original multiplayer comedy card game for 3 to 10 players. Its name, rules, card text and visual design were made for this project. It is **not** a copy of Cards Against Humanity: none of that game's cards, wording, name or branding are used. The PretendYoureXyzzy project (an archived web clone of that game) was used only as a reference for the general idea of a lobby with a shareable room. No code, cards, branding or assets were taken from it or from any other game.

All paths below are relative to `nextjs_space/`.

## Status

| Item | State |
| --- | --- |
| Automated tests | 33/33 passing (30 logic, 3 HTTP-level), see [Tests](#tests) |
| TypeScript check | `tsc --noEmit` is clean |
| Production build | `next build` succeeds (note that `next.config.js` sets `typescript.ignoreBuildErrors: true`, so the build does not enforce types; run `tsc` separately) |
| Independent browser QA | A 9-case plan was written. **It has not been run yet** |
| Deployment | **Not deployed yet.** The target is `cardsagainsth.abacusai.app`, which returns 404 until the first deploy |

## Rules

1. Each case shows an incident, such as "The town fountain is full of soup."
2. Everyone except the judge privately pairs one excuse with one piece of evidence from a hand of five of each.
3. When every alibi is in, they are shuffled and shown without names. The host can also start judging early with the alibis submitted so far.
4. The judge picks the funniest. Its author scores one point and all names are revealed.
5. The next active player in seat order judges. The first judge of a game is picked at random. The first player to reach the target score wins, and the host can then play again or return to the lobby.

Hands are refilled to five of each at the start of every case. A pile that runs out is refilled by shuffling its discards.

| Setting | Value (`lib/limits.ts`) |
| --- | --- |
| Players | 3 to 10 |
| Hand | 5 excuses and 5 evidence cards |
| Target score | 2 to 10, default 5 |
| Nickname | 1 to 16 characters after Unicode NFKC normalisation and whitespace collapsing. Must be unique in the room (case-insensitive) |
| Base deck ("The Base File") | 40 incidents, 80 excuses, 80 evidence. Always in play |
| Optional packs | 12, each with 8 incidents, 16 excuses, 16 evidence |
| Whole collection | 680 cards (200 base + 12 × 40) |

### Optional packs (`lib/cards/packs-one.ts`, `lib/cards/packs-two.ts`)

| id | Name |
| --- | --- |
| `office` | Office Hours |
| `orbit` | Lost in Orbit |
| `manor` | Haunted Manor |
| `realm` | Medieval Mishaps |
| `kitchen` | Kitchen Nightshift |
| `barnyard` | Barnyard Business |
| `holiday` | Holiday Hazards |
| `detention` | Detention Hall |
| `wellness` | Wellness Retreat |
| `council` | Small Town Council |
| `deepsea` | Deep Sea Drama |
| `timetravel` | Time Travel Tangles |

Card ids are generated as `<packId>-<i|x|e><index>`, for example `office-x3` is excuse 3 of Office Hours. Changing the order of cards in a pack changes their ids, which affects any game in progress.

## What happens when people come and go

| Event | Result |
| --- | --- |
| Reload, or a brief disconnect | The seat, hand and score are kept (the token is in `localStorage`) |
| Leave during a game | The hand is discarded. The score is kept for a return on the same browser |
| Leave in the lobby | The seat is removed |
| Judge leaves mid-case | The case is dismissed, played cards return to hands, the next player judges |
| Last undecided player leaves | Judging starts with the alibis already in |
| All alibis withdrawn during judging | The case is dismissed and a new one starts |
| Fewer than 3 players | Play pauses until someone joins or returns |
| Host leaves | The next player in seat order becomes host |
| Host not seen for 40 seconds | Any player can take over as host |
| Someone joins mid-game | They are dealt in at once. They submit from the next case if judging is under way |
| Host removes a player | The seat and score are lost. They can join again as a new player with the code |
| Room is full | Joining is refused at 10 active players |

Host controls: target score, packs, start, judge with alibis so far, skip a case, remove a player, end the game (back to lobby), play again.

## Architecture

```
Browser (React, polling)  ──HTTP/JSON──>  Next.js route handlers (app/api/rooms)
                                                │  zod validation
                                                ▼
                                       lib/rooms.ts  (tokens, presence, versioned writes)
                                                │
                              ┌─────────────────┴──────────────┐
                              ▼                                ▼
                    lib/game.ts (pure rules)          Prisma → PostgreSQL
                    lib/cards/ (card text)            (Room, Presence)
```

- `lib/game.ts`: all rules, as functions that take a state and return a new one (`createGame`, `joinGame`, `applyAction`, `viewFor`). No database, clock or global randomness: the random source and id generator are passed in, so tests are repeatable.
- `lib/cards/`: the card text and pack list (`base.ts`, `packs-one.ts`, `packs-two.ts`, `index.ts`).
- `lib/limits.ts`: limits shared with the browser, without the card text.
- `lib/rooms.ts`: room storage, room codes, player tokens, presence, optimistic concurrency and error mapping.
- `lib/client.ts`: browser helpers (API calls, `localStorage` access).
- `app/api/rooms/`: a thin HTTP layer that validates input with zod.
- `app/page.tsx`: home page (create or join a room).
- `app/room/[code]/`: room page with the lobby, table and player list (`_components/`).

### Data model (`prisma/schema.prisma`)

| Model | Fields | Notes |
| --- | --- | --- |
| `Room` | `code` (PK, 5 chars), `state` (JSON `GameState`), `version` (int, default 1), `updatedAt` | Index on `updatedAt` for expiry |
| `Presence` | `roomCode` + `playerId` (composite PK), `lastSeen` | Cascades on room delete |

The whole game, including hands and draw piles, lives in `Room.state`. There are no migrations in the repo: the schema is applied with `prisma db push`.

### Decisions

**One versioned record per room.** Each write succeeds only if `version` has not changed (`updateMany ... where version = n`). Otherwise the action is recalculated from the newer state, with backoff, up to 12 attempts before returning 503. Simultaneous submissions are therefore not lost.

**Polling for live updates.** Browsers ask for the room every 1.5 seconds, or every 10 seconds in a hidden tab, and at once when the tab becomes visible again. This avoids long-lived connections and recovers by itself after sleep or signal loss. The cost is up to about 1.5 seconds before others see a move, and steady database reads while rooms are open.

**Presence.** A player counts as connected if seen in the last 40 seconds. To limit writes, `lastSeen` is written at most every 10 seconds per player.

**Cards live in code.** They are versioned with the rules, so no seeding step is needed.

**Room codes.** 5 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no `I`, `L`, `O`, `0`, `1`), generated with `crypto.randomInt`, with retry on collision.

### Privacy and security

- There are no accounts. A random 24-byte token in the browser identifies a seat. The server stores only its SHA-256 hash.
- Each player receives only their own hand. Other hands, draw piles, tokens and unrevealed authors are never sent.
- While alibis are coming in, others see who has submitted but not what.
- The server checks every action against the rules and the case number, so late or repeated clicks do nothing.
- Rooms not updated for 24 hours are deleted, but only when someone opens a new room. There is no scheduled cleanup job.
- Responses are sent with `Cache-Control: no-store`.

### API

| Request | Body | Purpose |
| --- | --- | --- |
| `POST /api/rooms` | `{ name }` | Open a room. Returns `{ token, view }` |
| `POST /api/rooms/:code/join` | `{ name }` | Join, or return to a seat if `x-player-token` matches. Returns `{ token, view }` |
| `GET /api/rooms/:code` | | Read your view of the room. Returns `{ view }` |
| `POST /api/rooms/:code/action` | One action (below) | Play, judge or use a host control. Returns `{ view }` (`null` after `leave`) |

Actions: `settings {target, packs}`, `start`, `submit {round, excuseId, evidenceId}`, `close {round}`, `pick {round, submissionId}`, `next {round}`, `skip {round}`, `remove {playerId}`, `claimHost`, `toLobby`, `leave`.

The player token goes in the `x-player-token` header. Errors are JSON `{ error }`: 400 invalid request, 401 not seated, 404 no such room, 409 against the rules, 503 busy, 500 unexpected.

## Tests

Run from `nextjs_space/` with the Node test runner through `tsx`:

```
npx tsx --test __tests__/cards.test.ts __tests__/game.test.ts
BASE_URL=http://localhost:3000 npx tsx --test __tests__/*.test.ts
```

| File | Tests | Needs |
| --- | --- | --- |
| `__tests__/cards.test.ts` | 5 | Nothing |
| `__tests__/game.test.ts` | 25 | Nothing |
| `__tests__/api.test.ts` | 3 | A running server and its database. Skipped when `BASE_URL` is not set |

The HTTP tests play complete games, including simultaneous joins and submissions, leave and rejoin, and bad requests. They create real rooms in that server's database, which expire as described above.

Results recorded for this release (run from the repository copy on 2026-12-29): 30/30 offline tests passed, 33/33 with `BASE_URL=http://localhost:3000`, `tsc --noEmit` clean.

Not yet done: the independent multi-browser QA pass (9 planned cases covering validation, lobby sync, round flow, judging, scoring, leave/rejoin, host controls, responsive layout and theme).

## Release and rollback

Release:

1. Merge the pull request into `main` once it has been reviewed.
2. Set `DATABASE_URL` (and optionally `NEXTAUTH_URL`) in the hosting environment.
3. Apply the schema: `npx prisma db push`. It only creates the two tables and is safe on an empty database.
4. Build and start: `yarn build && yarn start`, or deploy through the hosting platform.
5. Smoke test: open a room, join from two more browsers, play one case to reveal.

Rollback:

- Code: redeploy the previous build, or revert the merge commit on `main` and deploy again.
- Data: the only data is short-lived rooms. If a schema change ever breaks old rooms, deleting rows from `Room` (cascades to `Presence`) is safe; players just open a new room.
- Card changes: because card ids depend on position, reorder or remove cards only when no games are running, or rooms in progress will show "This card was lost in evidence storage."

## Known limits

- The site is not deployed yet, and independent browser QA has not been run.
- Live updates use polling, so others see a move up to about 1.5 seconds later.
- Returning to a seat depends on browser storage. Another device, or cleared storage, means joining as a new player.
- There are no turn timers. The host handles idle players with the controls above.
- There is no rate limit on opening rooms or guessing codes.
- Expired rooms are only cleaned up when a new room is opened.
- Card text is in English only.
- `next.config.js` has `typescript.ignoreBuildErrors: true`, so run `tsc --noEmit` in CI.
- `yarn lint` currently reports 7 errors and 9 warnings, all in template files (`components/ui/*`, `components/client-only.tsx`, `components/name-form.tsx`, `next.config.js`, `tailwind.config.ts`, `types/next-auth.d.ts`). They do not affect tests or the build.
- `package.json` comes from the project template and lists libraries the game does not use (for example next-auth, AWS/Azure SDKs, chart libraries). They make installs bigger but are not loaded by the game.
- `prisma.seed` points at `scripts/safe-seed.ts`, which expects a `scripts/seed.ts` that does not exist. No seeding is needed.
