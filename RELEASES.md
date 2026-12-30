# Releases

## 1.0.0 (2026-12-29)

First version of Alibi Club, an original party card game. It does not use any Cards Against Humanity content or branding.

**Status:** merged in [#1](https://github.com/RaduRusu1/CardsAgainstH/pull/1) and live at [cardsagainsth.abacusai.app](https://cardsagainsth.abacusai.app). Independent browser QA was planned (9 cases) but has not been run.

### Game

- Original rules: pair an excuse with evidence to explain an incident
- Rotating judge (random first judge), anonymous alibis, scoring, target score 2 to 10, winner and replay
- Original base deck of 200 cards (40 incidents, 80 excuses, 80 evidence)
- 12 optional packs of 40 cards each (8 / 16 / 16): Office Hours, Lost in Orbit, Haunted Manor, Medieval Mishaps, Kitchen Nightshift, Barnyard Business, Holiday Hazards, Detention Hall, Wellness Retreat, Small Town Council, Deep Sea Drama, Time Travel Tangles. 680 cards in total

### Rooms

- No accounts: nickname only, with a 5-character room code and a share button
- 3 to 10 players per room
- Host controls for packs, target score, skipping, early judging, removing players, ending the game and playing again
- Return to the same seat and score after a reload, disconnect or leaving, on the same browser
- Host and judge handover when players leave, host takeover after 40 seconds away, and a pause below three players
- Live updates by polling every 1.5 seconds (10 seconds in a hidden tab)

### Interface

- Layouts for phones and desktops, with light and dark themes
- Keyboard operation, visible focus, screen reader status messages and reduced motion support
- Can be installed from the browser (web app manifest). Play needs a connection

### Tests

- 30 rules and card tests (no server needed): passing
- 3 tests that play over HTTP, including simultaneous joins and submissions: passing against a local server
- TypeScript check clean, production build succeeds

### Known limitations

See `PLANNING.md` → Known limits. In short: no turn timers, no rate limiting, seat recovery depends on browser storage, English only, template lint errors outstanding.

### Release steps

1. Review and merge the pull request.
2. Set `DATABASE_URL` in the hosting environment.
3. Run `npx prisma db push`.
4. Deploy, then smoke test one full case with three browsers.

### Rollback

Redeploy the previous build or revert the merge commit. Room data is temporary and can be deleted safely.
