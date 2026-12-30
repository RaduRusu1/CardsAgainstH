import { cardText, deckFor, packIdsFor } from './cards'
import { promptRule } from './cards/cah'
import { GAMES } from './games'
import type { GameId, HandKind } from './games'
import { HAND_SIZE, MAX_PLAYERS, MAX_TARGET, MIN_PLAYERS, MIN_TARGET, NAME_MAX } from './limits'

export { HAND_SIZE, MAX_PLAYERS, MAX_TARGET, MIN_PLAYERS, MIN_TARGET, NAME_MAX }

/** Enough for a full table, even when a prompt deals everyone two more cards. */
export const MIN_CAH_ANSWERS = 120
export const MIN_CAH_PROMPTS = 20

export type Phase = 'lobby' | 'submitting' | 'judging' | 'reveal' | 'finished'
export type Rng = () => number

export interface Player {
  id: string
  name: string
  tokenHash: string
  active: boolean
  score: number
  excuses: string[]
  evidence: string[]
  answers: string[]
}

/** Alibi Club plays an excuse and evidence. CAH plays answers, in the order they fill the blanks. */
export interface Submission {
  id: string
  playerId: string
  excuseId?: string
  evidenceId?: string
  answerIds: string[]
}

interface Pile {
  draw: string[]
  discard: string[]
}

export interface GameState {
  game: GameId
  phase: Phase
  hostId: string
  target: number
  packs: string[]
  players: Player[]
  round: number
  judgeId: string | null
  /** The card everyone responds to: an incident in Alibi Club, a prompt in CAH. */
  incidentId: string | null
  submissions: Submission[]
  pickedId: string | null
  winnerId: string | null
  notice: string | null
  piles: { incidents: Pile } & Record<HandKind, Pile>
}

export type Action =
  | { type: 'settings'; target: number; packs: string[] }
  | { type: 'start' }
  | { type: 'submit'; round: number; excuseId: string; evidenceId: string }
  | { type: 'answer'; round: number; answerIds: string[] }
  | { type: 'close'; round: number }
  | { type: 'pick'; round: number; submissionId: string }
  | { type: 'next'; round: number }
  | { type: 'skip'; round: number }
  | { type: 'remove'; playerId: string }
  | { type: 'claimHost' }
  | { type: 'toLobby' }
  | { type: 'leave' }

export interface Context {
  rng: Rng
  newId: () => string
  hostConnected: boolean
}

/** A rule violation that is safe to show to the player. */
export class GameError extends Error {}

export interface CardView {
  id: string
  text: string
}

export interface PlayerView {
  id: string
  name: string
  score: number
  connected: boolean
  submitted: boolean
}

export interface SubmissionView {
  id: string
  excuse: string
  evidence: string
  answers: string[]
  mine: boolean
  author: string | null
  picked: boolean
}

export interface GameView {
  game: GameId
  code: string
  version: number
  phase: Phase
  paused: boolean
  hostId: string
  target: number
  packs: string[]
  round: number
  judgeId: string | null
  incident: string | null
  /** Answers to play this round. Always 1 in Alibi Club, where it is not used. */
  pick: number
  /** False in a lobby whose chosen sets are too small to start with. */
  deckReady: boolean
  players: PlayerView[]
  submissions: SubmissionView[]
  winner: { id: string; name: string } | null
  notice: string | null
  you: {
    id: string
    excuses: CardView[]
    evidence: CardView[]
    answers: CardView[]
    submitted: { excuse: string; evidence: string; answers: string[] } | null
  }
}

const emptyPile = (): Pile => ({ draw: [], discard: [] })

export function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

export function cleanName(raw: string): string {
  const name = raw.normalize('NFKC').replace(/[\p{C}\s]+/gu, ' ').trim()
  if (!name) throw new GameError('Enter a nickname first.')
  if ([...name].length > NAME_MAX) throw new GameError(`Nicknames can be up to ${NAME_MAX} characters.`)
  return name
}

export const activePlayers = (s: GameState): Player[] => s.players.filter((p: Player) => p.active)
const inPlay = (s: GameState): boolean => s.phase === 'submitting' || s.phase === 'judging' || s.phase === 'reveal'
export const isPaused = (s: GameState): boolean => inPlay(s) && activePlayers(s).length < MIN_PLAYERS

function newPlayer(id: string, name: string, tokenHash: string): Player {
  return { id, name, tokenHash, active: true, score: 0, excuses: [], evidence: [], answers: [] }
}

/** Rooms opened before CAH was added lack the newer fields. They are all Alibi Club rooms. */
export function upgradeState(s: GameState): GameState {
  if (s.game) return s
  return {
    ...s,
    game: 'alibi',
    players: s.players.map((p: Player) => ({ ...p, answers: p.answers ?? [] })),
    submissions: s.submissions.map((sub: Submission) => ({ ...sub, answerIds: sub.answerIds ?? [] })),
    piles: { ...s.piles, answers: s.piles.answers ?? emptyPile() },
  }
}

export function createGame(id: string, name: string, tokenHash: string, game: GameId = 'alibi'): GameState {
  return {
    game,
    phase: 'lobby',
    hostId: id,
    target: 5,
    packs: [...GAMES[game].defaultPacks],
    players: [newPlayer(id, cleanName(name), tokenHash)],
    round: 0,
    judgeId: null,
    incidentId: null,
    submissions: [],
    pickedId: null,
    winnerId: null,
    notice: null,
    piles: { incidents: emptyPile(), excuses: emptyPile(), evidence: emptyPile(), answers: emptyPile() },
  }
}

function deckReady(s: GameState): boolean {
  if (s.game !== 'cah') return true
  const deck = deckFor(s.game, s.packs)
  return deck.answers.length >= MIN_CAH_ANSWERS && deck.incidents.length >= MIN_CAH_PROMPTS
}

function draw(pile: Pile, rng: Rng): string | null {
  if (pile.draw.length === 0) {
    pile.draw = shuffle(pile.discard, rng)
    pile.discard = []
  }
  return pile.draw.pop() ?? null
}

/** Fills a hand to its size, plus any extra the prompt deals. Extra cards left from a past prompt go back. */
function topUp(s: GameState, p: Player, rng: Rng): void {
  const extra = s.game === 'cah' && p.id !== s.judgeId ? promptRule(s.incidentId).draw : 0
  const size = GAMES[s.game].handSize + extra
  for (const kind of GAMES[s.game].hand) {
    s.piles[kind].discard.push(...p[kind].splice(size))
    while (p[kind].length < size) {
      const card = draw(s.piles[kind], rng)
      if (!card) break
      p[kind].push(card)
    }
  }
}

function discardHand(s: GameState, p: Player): void {
  for (const kind of GAMES[s.game].hand) s.piles[kind].discard.push(...p[kind].splice(0))
}

function playedCards(sub: Submission): [HandKind, string][] {
  const cards: [HandKind, string][] = sub.answerIds.map((id: string) => ['answers', id])
  if (sub.excuseId) cards.push(['excuses', sub.excuseId])
  if (sub.evidenceId) cards.push(['evidence', sub.evidenceId])
  return cards
}

function discardSubmission(s: GameState, sub: Submission): void {
  for (const [kind, id] of playedCards(sub)) s.piles[kind].discard.push(id)
}

/** Next active player in seat order after the given seat, wrapping round. */
function seatAfter(s: GameState, id: string | null): string | null {
  const from = s.players.findIndex((p: Player) => p.id === id)
  for (let step = 1; step <= s.players.length; step++) {
    const p = s.players[(from + step) % s.players.length]
    if (p?.active) return p.id
  }
  return null
}

function beginRound(s: GameState, rng: Rng): void {
  s.submissions.forEach((sub: Submission) => discardSubmission(s, sub))
  if (s.incidentId) s.piles.incidents.discard.push(s.incidentId)
  s.submissions = []
  s.pickedId = null
  s.round += 1
  s.judgeId = seatAfter(s, s.judgeId)
  s.incidentId = draw(s.piles.incidents, rng)
  s.phase = 'submitting'
  activePlayers(s).forEach((p: Player) => topUp(s, p, rng))
}

/** Abandon the round: played cards go back to their owners and the next judge takes over. */
function voidRound(s: GameState, rng: Rng, notice: string): void {
  for (const sub of s.submissions) {
    const owner = s.players.find((p: Player) => p.id === sub.playerId && p.active)
    if (owner) {
      // To the front: topUp trims an oversized hand from the end.
      for (const [kind, id] of playedCards(sub)) owner[kind].unshift(id)
    } else {
      discardSubmission(s, sub)
    }
  }
  s.submissions = []
  beginRound(s, rng)
  s.notice = notice
}

function toJudging(s: GameState, rng: Rng): void {
  s.submissions = shuffle(s.submissions, rng)
  s.phase = 'judging'
}

function everyoneSubmitted(s: GameState): boolean {
  return activePlayers(s).every(
    (p: Player) => p.id === s.judgeId || s.submissions.some((sub: Submission) => sub.playerId === p.id),
  )
}

/** Restores the game's invariants after anyone joins or leaves. */
function settle(s: GameState, rng: Rng): void {
  const active = activePlayers(s)
  if (active.length === 0) return
  if (!active.some((p: Player) => p.id === s.hostId)) s.hostId = seatAfter(s, s.hostId) ?? active[0].id
  if (s.phase !== 'submitting' && s.phase !== 'judging') return
  const { round, play } = GAMES[s.game]
  if (!active.some((p: Player) => p.id === s.judgeId)) {
    voidRound(s, rng, `The judge left, so that ${round} was dismissed. Played cards went back to hands.`)
  } else if (s.phase === 'judging' && s.submissions.length === 0) {
    voidRound(s, rng, `Every ${play} was withdrawn, so that ${round} was dismissed.`)
  } else if (s.phase === 'submitting' && active.length >= MIN_PLAYERS && everyoneSubmitted(s)) {
    toJudging(s, rng)
  }
}

function dropPlayer(s: GameState, id: string, rng: Rng, forget: boolean): void {
  const p = s.players.find((q: Player) => q.id === id && q.active)
  if (!p) throw new GameError('That player has already left.')
  p.active = false
  if (forget) p.tokenHash = ''
  discardHand(s, p)
  if (s.phase === 'submitting' || s.phase === 'judging') {
    s.submissions.filter((sub: Submission) => sub.playerId === id).forEach((sub: Submission) => discardSubmission(s, sub))
    s.submissions = s.submissions.filter((sub: Submission) => sub.playerId !== id)
  }
  s.notice = `${p.name} left the room.`
  settle(s, rng)
  if (s.phase === 'lobby') s.players = s.players.filter((q: Player) => q.id !== id)
}

function seat(s: GameState, p: Player, rng: Rng): void {
  if (inPlay(s)) topUp(s, p, rng)
  s.notice = `${p.name} joined the room.`
  settle(s, rng)
}

/** Adds a player, or brings back one whose token matches. Returns the seated player's id. */
export function joinGame(
  state: GameState,
  input: { id: string; name: string; tokenHash: string },
  rng: Rng,
): { state: GameState; playerId: string } {
  const s = structuredClone(state)
  const known = s.players.find((p: Player) => p.tokenHash !== '' && p.tokenHash === input.tokenHash)
  if (known?.active) return { state: s, playerId: known.id }
  if (activePlayers(s).length >= MAX_PLAYERS) throw new GameError(`This room is full (${MAX_PLAYERS} players).`)
  if (known) {
    known.active = true
    seat(s, known, rng)
    return { state: s, playerId: known.id }
  }
  const name = cleanName(input.name)
  if (s.players.some((p: Player) => p.tokenHash !== '' && p.name.toLowerCase() === name.toLowerCase())) {
    throw new GameError('Someone in this room already has that nickname.')
  }
  const player = newPlayer(input.id, name, input.tokenHash)
  s.players.push(player)
  seat(s, player, rng)
  return { state: s, playerId: player.id }
}

function resetToLobby(s: GameState): void {
  s.phase = 'lobby'
  s.players = activePlayers(s)
  s.players.forEach((p: Player) => Object.assign(p, { score: 0, excuses: [], evidence: [], answers: [] }))
  s.round = 0
  s.judgeId = null
  s.incidentId = null
  s.submissions = []
  s.pickedId = null
  s.winnerId = null
}

/** Applies one player action and returns the next state. Never mutates its input. */
export function applyAction(state: GameState, actorId: string, action: Action, ctx: Context): GameState {
  const s = structuredClone(state)
  const actor = s.players.find((p: Player) => p.id === actorId && p.active)
  if (!actor) throw new GameError('You are not in this room.')

  const words = GAMES[s.game]
  const needHost = (): void => {
    if (s.hostId !== actorId) throw new GameError('Only the host can do that.')
  }
  const needPhase = (...phases: Phase[]): void => {
    if (!phases.includes(s.phase)) throw new GameError('The game has moved on from that step.')
  }
  const needRound = (round: number): void => {
    if (round !== s.round) throw new GameError(`That ${words.round} is already closed.`)
    if (isPaused(s)) throw new GameError(`The game is paused until there are ${MIN_PLAYERS} players.`)
  }

  const submit = (cards: { excuseId?: string; evidenceId?: string; answerIds: string[] }): void => {
    const sub: Submission = { id: ctx.newId(), playerId: actorId, ...cards }
    for (const [kind, id] of playedCards(sub)) actor[kind] = actor[kind].filter((held: string) => held !== id)
    s.submissions.push(sub)
    if (everyoneSubmitted(s)) toJudging(s, ctx.rng)
  }
  const needTurn = (game: GameId, round: number): void => {
    if (s.game !== game) throw new GameError(`That move is not part of ${words.name}.`)
    needPhase('submitting')
    needRound(round)
    if (s.judgeId === actorId) throw new GameError(`The judge does not submit an ${words.play}.`)
    if (s.submissions.some((sub: Submission) => sub.playerId === actorId)) {
      throw new GameError(`Your ${words.play} is already in.`)
    }
  }

  if (action.type !== 'leave' && action.type !== 'remove') s.notice = null

  switch (action.type) {
    case 'settings': {
      needHost()
      needPhase('lobby')
      if (!Number.isInteger(action.target) || action.target < MIN_TARGET || action.target > MAX_TARGET) {
        throw new GameError(`Target score must be ${MIN_TARGET} to ${MAX_TARGET}.`)
      }
      const known = packIdsFor[s.game]
      if (action.packs.some((id: string) => !known.includes(id))) throw new GameError('Unknown card pack.')
      s.target = action.target
      s.packs = known.filter((id: string) => action.packs.includes(id))
      break
    }
    case 'start': {
      needHost()
      needPhase('lobby', 'finished')
      if (activePlayers(s).length < MIN_PLAYERS) throw new GameError(`You need at least ${MIN_PLAYERS} players.`)
      if (!deckReady(s)) throw new GameError('Those sets are too small. Add at least one base game or box expansion.')
      resetToLobby(s)
      const deck = deckFor(s.game, s.packs)
      for (const kind of ['incidents', 'excuses', 'evidence', 'answers'] as const) {
        s.piles[kind] = { draw: shuffle(deck[kind], ctx.rng), discard: [] }
      }
      s.judgeId = s.players[Math.floor(ctx.rng() * s.players.length)]?.id ?? null
      beginRound(s, ctx.rng)
      break
    }
    case 'submit': {
      needTurn('alibi', action.round)
      if (!actor.excuses.includes(action.excuseId) || !actor.evidence.includes(action.evidenceId)) {
        throw new GameError('Play one excuse and one piece of evidence from your own hand.')
      }
      submit({ excuseId: action.excuseId, evidenceId: action.evidenceId, answerIds: [] })
      break
    }
    case 'answer': {
      needTurn('cah', action.round)
      const { pick } = promptRule(s.incidentId)
      const chosen = [...new Set(action.answerIds)]
      if (chosen.length !== pick || action.answerIds.length !== pick) {
        throw new GameError(`This prompt needs ${pick} ${pick === 1 ? 'answer' : 'different answers'}.`)
      }
      if (!chosen.every((id: string) => actor.answers.includes(id))) {
        throw new GameError('Play answers from your own hand.')
      }
      submit({ answerIds: chosen })
      break
    }
    case 'close': {
      needHost()
      needPhase('submitting')
      needRound(action.round)
      if (s.submissions.length === 0) throw new GameError(`Nobody has submitted an ${words.play} yet.`)
      toJudging(s, ctx.rng)
      break
    }
    case 'pick': {
      needPhase('judging')
      needRound(action.round)
      if (s.judgeId !== actorId) throw new GameError('Only the judge can choose.')
      const picked = s.submissions.find((sub: Submission) => sub.id === action.submissionId)
      const author = s.players.find((p: Player) => p.id === picked?.playerId)
      if (!picked || !author) throw new GameError(`That ${words.play} is not on the table.`)
      s.pickedId = picked.id
      author.score += 1
      s.phase = 'reveal'
      if (author.score >= s.target) {
        s.phase = 'finished'
        s.winnerId = author.id
      }
      break
    }
    case 'next':
      needPhase('reveal')
      needRound(action.round)
      beginRound(s, ctx.rng)
      break
    case 'skip':
      needHost()
      needPhase('submitting', 'judging')
      needRound(action.round)
      voidRound(s, ctx.rng, `The host skipped that ${words.round}. Played cards went back to hands.`)
      break
    case 'remove':
      needHost()
      if (action.playerId === actorId) throw new GameError('Use Leave to exit the room yourself.')
      dropPlayer(s, action.playerId, ctx.rng, true)
      break
    case 'claimHost':
      if (ctx.hostConnected) throw new GameError('The host is still here.')
      s.hostId = actorId
      s.notice = `${actor.name} is now the host.`
      break
    case 'toLobby':
      needHost()
      resetToLobby(s)
      break
    case 'leave':
      dropPlayer(s, actorId, ctx.rng, false)
      break
  }
  return s
}

/** What one player may see. Other hands, tokens, piles and unrevealed authors never leave the server. */
export function viewFor(
  s: GameState,
  playerId: string,
  meta: { code: string; version: number; connected: Set<string> },
): GameView {
  const me = s.players.find((p: Player) => p.id === playerId)
  const nameOf = (id: string): string => s.players.find((p: Player) => p.id === id)?.name ?? 'Someone'
  const cards = (ids: string[]): CardView[] => ids.map((id: string) => ({ id, text: cardText(id) }))
  const textOf = (id?: string): string => (id ? cardText(id) : '')
  const contents = (sub: Submission) => ({
    excuse: textOf(sub.excuseId),
    evidence: textOf(sub.evidenceId),
    answers: sub.answerIds.map(cardText),
  })
  const revealed = s.phase === 'reveal' || s.phase === 'finished'
  const mine = s.submissions.find((sub: Submission) => sub.playerId === playerId)
  return {
    game: s.game,
    code: meta.code,
    version: meta.version,
    phase: s.phase,
    paused: isPaused(s),
    hostId: s.hostId,
    target: s.target,
    packs: s.packs,
    round: s.round,
    judgeId: s.judgeId,
    incident: s.incidentId ? cardText(s.incidentId) : null,
    pick: promptRule(s.incidentId).pick,
    deckReady: s.phase !== 'lobby' || deckReady(s),
    players: activePlayers(s).map((p: Player) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      connected: meta.connected.has(p.id),
      submitted: s.submissions.some((sub: Submission) => sub.playerId === p.id),
    })),
    submissions:
      s.phase === 'judging' || revealed
        ? s.submissions.map((sub: Submission) => ({
            id: sub.id,
            ...contents(sub),
            mine: sub.playerId === playerId,
            author: revealed ? nameOf(sub.playerId) : null,
            picked: revealed && sub.id === s.pickedId,
          }))
        : [],
    winner: s.winnerId ? { id: s.winnerId, name: nameOf(s.winnerId) } : null,
    notice: s.notice,
    you: {
      id: playerId,
      excuses: cards(me?.excuses ?? []),
      evidence: cards(me?.evidence ?? []),
      answers: cards(me?.answers ?? []),
      submitted: mine ? contents(mine) : null,
    },
  }
}
