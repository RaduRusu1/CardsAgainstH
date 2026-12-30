# Card Table: planning and architecture

Card Table is a website for multiplayer comedy card games, for 3 to 10 players per room. The person opening a room picks the game on the home page:

- **Alibi Club** is an original game. Its name, rules and card text were made for this project, and none of it comes from another game.
- **CAH** (adults only) plays like Cards Against Humanity. Its cards are the `white_cards` and `black_cards` collected by Pretend You're Xyzzy, used under CC BY-NC-SA 3.0. See [Card licence](#card-licence) before changing how the site is run or paid for.

The code was written for this project. No code or visual assets were taken from Pretend You're Xyzzy.

All paths below are relative to `nextjs_space/`.

## Status

| Item | State |
| --- | --- |
| Automated tests | 50/50 passing (46 logic, 4 HTTP-level), see [Tests](#tests) |
| TypeScript check | `tsc --noEmit` is clean |
| Production build | `next build` succeeds (note that `next.config.js` sets `typescript.ignoreBuildErrors: true`, so the build does not enforce types; run `tsc` separately) |
| Browser check of 1.1.0 | One CAH game was tried in a desktop browser: choosing the game, lobby, judging, reveal, and a two-card answer. Phone sizes and the dark theme were not checked |
| Independent browser QA | A 9-case plan was written for 1.0.0. **It has not been run yet** |
| Deployment | 1.0.0 is live at [cardsagainsth.abacusai.app](https://cardsagainsth.abacusai.app). 1.1.0 (two games) is awaiting review |

## Games

A room plays one game, chosen when it is opened. To change game, open a new room. Both games share rooms, seats, judging, scoring and host controls. They differ in the cards and in what a player hands to the judge:

| | Alibi Club | CAH |
| --- | --- | --- |
| Audience | Most ages | Adults only, 18+ (a label, with no age check) |
| Shown to everyone | An incident | A prompt with blanks |
| Hand | 5 excuses and 5 evidence | 10 answers |
| Each player plays | 1 excuse and 1 evidence | 1, 2 or 3 answers, in order, as the prompt asks |
| Cards | Base deck always in, plus 12 optional packs | Any mix of 42 sets. Base Game (US) is chosen by default |
| One turn is called | Case | Round |

### Adding another game

1. Add its id, name, hand and wording to `lib/games.ts`. The home page and the API's list of games read from there.
2. Add its cards to `lib/cards/` and return them from `lib/cards/index.ts`.
3. If players hand in something new, add the action to `lib/game.ts` and the action route, and a hand component beside `answer-hand.tsx`.
4. Add tests, then update this file and `RELEASES.md`.

## CAH rules

1. Each round shows a prompt, such as "For my next trick, I will pull ____ out of ____."
2. Everyone except the judge privately plays as many answers as the prompt has picks. Order matters: the first answer fills the first blank.
3. Prompts marked "draw 2" deal each player two extra cards for that round. Hands go back to 10 for the next one.
4. Judging, scoring and the change of judge work as in Alibi Club.
5. If the host skips a round, played cards go back to their owners.

Decks combine the chosen sets, and a card that appears in several sets is dealt once. The game will not start with fewer than 120 answers or 20 prompts. Any base game or box expansion is enough by itself.

### CAH card sets (`lib/cards/cah.json`)

541 different prompts (470 need one answer, 67 need two, 4 need three) and 2,039 different answers, in 42 sets. Numbers are prompts/answers.

- **Base games:** US, Canada, UK and Australia (100/500 each), International (90/510)
- **Box expansions:** Red (70/230), Blue (70/220), Green (55/245)
- **Small packs (34):** 90s Nostalgia, House of Cards, College, Fantasy, NASA, Food, Geek, Jew, Period, Reject, Retail, Sci-Fi, Reject 2, Science, Weed, Retail Product, World Wide Web, Box Expansion, Hidden Compartment, Vote for Hillary, Vote for Trump, Post-Trump, Holiday 2012, Holiday 2013, Holiday 2014, Season's Greetings, Tabletop, Mass Effect, PAX East 2013 A, B and C, PAX Prime 2013, PAX East 2014, PAX Prime 2014

Card and set ids come from the source database (`b…`, `w…`, `cah-…`), so importing the same file again does not change them. To rebuild the file, follow the comment at the top of `scripts/import-cah-cards.mjs`.

### Card licence

The CAH card text is CC BY-NC-SA 3.0. Details are in `lib/cards/CAH-LICENSE.md`. In practice:

- **Credit:** keep the credit line on the home page (when CAH is chosen) and in CAH rooms.
- **Non-commercial:** no adverts, paid access or other commercial use while these cards are on the site.
- **Share alike:** anything adapted from `cah.json` keeps the same licence.
- **Name:** the licence covers the text, not the "Cards Against Humanity" trademark. The game is called CAH here and says it is not affiliated, but the site address and repository name still resemble the trademark. That is a risk for the owner to weigh.

## Alibi Club rules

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

This applies to both games. In CAH, read "round" for "case" and "answer" for "alibi".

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
- `lib/games.ts`: the list of games with their names, hands and wording. Holds no card text, so the browser can load it.
- `lib/cards/`: the card text and pack lists. Alibi Club is in `base.ts`, `packs-one.ts` and `packs-two.ts`; CAH is in `cah.json` and `cah.ts`. Only the server loads them.
- `lib/sentence.ts`: puts answers into a prompt's blanks.
- `lib/limits.ts`: limits shared with the browser, without the card text.
- `lib/rooms.ts`: room storage, room codes, player tokens, presence, optimistic concurrency and error mapping.
- `lib/client.ts`: browser helpers (API calls, `localStorage` access).
- `app/api/rooms/`: a thin HTTP layer that validates input with zod.
- `app/page.tsx` and `components/game-picker.tsx`: home page (pick a game, create or join a room).
- `app/room/[code]/`: room page with the lobby, table, player list and each game's hand (`_components/`).
- `components/cah-credit.tsx`: the licence credit line.

### Data model (`prisma/schema.prisma`)

| Model | Fields | Notes |
| --- | --- | --- |
| `Room` | `code` (PK, 5 chars), `state` (JSON `GameState`), `version` (int, default 1), `updatedAt` | Index on `updatedAt` for expiry |
| `Presence` | `roomCode` + `playerId` (composite PK), `lastSeen` | Cascades on room delete |

The whole game, including which game it is, hands and draw piles, lives in `Room.state`. Adding CAH needed no schema change. Rooms saved by 1.0.0 have no `game` field; they are read as Alibi Club and carry on (`upgradeState`). There are no migrations in the repo: the schema is applied with `prisma db push`.

### Decisions

**One engine for both games.** Seats, judging, scoring and host controls are shared, and only dealing and playing cards depend on the game. A fix to room behaviour therefore reaches both.

**CAH uses the published card sets.** The first release avoided them. The owner asked for them, and the source file carries a licence that allows non-commercial use with credit, so they are included on those terms.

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
| `POST /api/rooms` | `{ name, game? }` | Open a room. `game` is `alibi` (default) or `cah`. Returns `{ token, view }` |
| `POST /api/rooms/:code/join` | `{ name }` | Join, or return to a seat if `x-player-token` matches. Returns `{ token, view }` |
| `GET /api/rooms/:code` | | Read your view of the room. Returns `{ view }` |
| `POST /api/rooms/:code/action` | One action (below) | Play, judge or use a host control. Returns `{ view }` (`null` after `leave`) |

Actions: `settings {target, packs}`, `start`, `submit {round, excuseId, evidenceId}` (Alibi Club only), `answer {round, answerIds}` (CAH only), `close {round}`, `pick {round, submissionId}`, `next {round}`, `skip {round}`, `remove {playerId}`, `claimHost`, `toLobby`, `leave`.

The player token goes in the `x-player-token` header. Errors are JSON `{ error }`: 400 invalid request, 401 not seated, 404 no such room, 409 against the rules, 503 busy, 500 unexpected.

## Tests

Run from `nextjs_space/` with the Node test runner through `tsx`:

```
npx tsx --test __tests__/cards.test.ts __tests__/game.test.ts __tests__/cah.test.ts
BASE_URL=http://localhost:3000 npx tsx --test __tests__/*.test.ts
```

| File | Tests | Needs |
| --- | --- | --- |
| `__tests__/cards.test.ts` | 5 | Nothing |
| `__tests__/game.test.ts` | 25 | Nothing |
| `__tests__/cah.test.ts` | 16 | Nothing |
| `__tests__/api.test.ts` | 4 | A running server and its database. Skipped when `BASE_URL` is not set |

The HTTP tests play complete games of both kinds, including simultaneous joins and submissions, leave and rejoin, and bad requests. They create real rooms in that server's database, which expire as described above.

Results recorded for 1.1.0 on 2026-12-29: 50/50 passed with `BASE_URL=http://localhost:3000` (46 of them need no server), `tsc --noEmit` clean.

Not yet done: the independent multi-browser QA pass (9 planned cases covering validation, lobby sync, round flow, judging, scoring, leave/rejoin, host controls, responsive layout and theme).

## Release and rollback

Release:

1. Merge the pull request into `main` once it has been reviewed.
2. Set `DATABASE_URL` (and optionally `NEXTAUTH_URL`) in the hosting environment.
3. Apply the schema: `npx prisma db push`. It only creates the two tables and is safe on an empty database.
4. Build and start: `yarn build && yarn start`, or deploy through the hosting platform.
5. Smoke test each game: open a room, join from two more browsers, play one turn to reveal.

Upgrading from 1.0.0 to 1.1.0 needs no schema or environment change.

Rollback:

- Code: redeploy the previous build, or revert the merge commit on `main` and deploy again.
- From 1.1.0 back to 1.0.0: the old code cannot read CAH rooms. Delete rooms whose `state.game` is `cah`, or let them expire. Alibi Club rooms were not tested in that direction, so expect players to open new ones.
- Data: the only data is short-lived rooms. If a schema change ever breaks old rooms, deleting rows from `Room` (cascades to `Presence`) is safe; players just open a new room.
- Card changes: because card ids depend on position, reorder or remove cards only when no games are running, or rooms in progress will show "This card was lost in evidence storage."

## Known limits

- Independent browser QA has not been run.
- CAH cards are crude and often offensive by design. They were imported as they are and not reviewed one by one. The 18+ label is only a notice.
- A room cannot switch games.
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
