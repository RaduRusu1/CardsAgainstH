import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { deckFor, packIdsFor } from '../lib/cards'
import { cahCardIds, cahSetIds, cahSummaries, cahText, promptRule } from '../lib/cards/cah'
import {
  applyAction, createGame, joinGame, MAX_PLAYERS, MIN_CAH_ANSWERS, MIN_CAH_PROMPTS, upgradeState, viewFor,
} from '../lib/game'
import type { Action, Context, GameState, Player, Submission } from '../lib/game'
import { fillBlanks } from '../lib/sentence'

function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0
    return a / 4294967296
  }
}
let ids = 0
const ctx: Context = { rng: seeded(11), newId: () => `sub${++ids}`, hostConnected: true }
const act = (s: GameState, who: string, action: Action): GameState => applyAction(s, who, action, ctx)
const join = (s: GameState, id: string): GameState => joinGame(s, { id, name: id, tokenHash: `hash-${id}` }, ctx.rng).state

function lobby(count: number, game: 'cah' | 'alibi' = 'cah'): GameState {
  let s = createGame('p1', 'p1', 'hash-p1', game)
  for (let i = 2; i <= count; i++) s = join(s, `p${i}`)
  return s
}
const started = (count: number): GameState => act(lobby(count), 'p1', { type: 'start' })
const others = (s: GameState): Player[] => s.players.filter((p: Player) => p.active && p.id !== s.judgeId)
const answer = (s: GameState, p: Player): GameState =>
  act(s, p.id, { type: 'answer', round: s.round, answerIds: p.answers.slice(0, promptRule(s.incidentId).pick) })
const answerAll = (s: GameState): GameState => others(s).reduce(answer, s)
function pickFirst(s: GameState): GameState {
  assert.ok(s.judgeId)
  return act(s, s.judgeId, { type: 'pick', round: s.round, submissionId: s.submissions[0].id })
}
const promptWhere = (pick: number, draw: number): string => {
  const id = cahCardIds('prompts', cahSetIds).find((x: string) => promptRule(x).pick === pick && promptRule(x).draw === draw)
  assert.ok(id, `a prompt with pick ${pick} and draw ${draw}`)
  return id
}
/** Makes this the prompt for the next round. */
function stack(s: GameState, id: string): GameState {
  const next = structuredClone(s)
  next.piles.incidents.draw = [...next.piles.incidents.draw.filter((x: string) => x !== id), id]
  return next
}
function assertConserved(s: GameState): void {
  const answers = [
    ...s.piles.answers.draw, ...s.piles.answers.discard,
    ...s.players.flatMap((p: Player) => p.answers),
    ...s.submissions.flatMap((x: Submission) => x.answerIds),
  ].sort()
  assert.deepEqual(answers, [...deckFor('cah', s.packs).answers].sort())
}

describe('CAH cards', () => {
  test('the import holds all 42 sets, with distinct names', () => {
    assert.equal(cahSetIds.length, 42)
    assert.equal(new Set(cahSetIds).size, 42)
    assert.equal(cahCardIds('prompts', cahSetIds).length, 541)
    assert.equal(cahCardIds('answers', cahSetIds).length, 2039)
    assert.deepEqual(packIdsFor.cah, cahSetIds)
    assert.equal(new Set(cahSummaries.map((s: { name: string }) => s.name)).size, 42)
  })
  test('cards shared between sets are dealt once', () => {
    const sets = ['cah-2', 'cah-103']
    for (const kind of ['prompts', 'answers'] as const) {
      const union = cahCardIds(kind, sets)
      assert.equal(new Set(union).size, union.length)
      assert.ok(union.length < cahCardIds(kind, [sets[0]]).length + cahCardIds(kind, [sets[1]]).length)
    }
  })
  test('no card is blank, and no HTML is left in the text', () => {
    for (const id of [...cahCardIds('prompts', cahSetIds), ...cahCardIds('answers', cahSetIds)]) {
      const text = cahText(id) ?? ''
      assert.ok(text.trim(), id)
      assert.doesNotMatch(text, /<\/?[a-z][^>]*>|&(?:[a-z]+|#\d+);/i, id)
    }
  })
  test('no prompt has more blanks than answers to fill them', () => {
    for (const id of cahCardIds('prompts', cahSetIds)) {
      const blanks = (cahText(id) ?? '').split('____').length - 1
      assert.ok(blanks <= promptRule(id).pick, cahText(id))
    }
  })
})

describe('filling blanks', () => {
  const text = (prompt: string, answers: string[]): string =>
    fillBlanks(prompt, answers).segments.map((s: { text: string }) => s.text).join('')
  test('answers go in order and lose their final full stop', () => {
    assert.equal(text('First ____, then ____.', ['Tea.', 'Toast.']), 'First Tea, then Toast.')
  })
  test('answers with no blank are returned separately', () => {
    const filled = fillBlanks('What is that smell?', ['Toast.'])
    assert.deepEqual(filled.rest, ['Toast.'])
  })
})

describe('CAH play', () => {
  test('everyone starts with ten answers and no Alibi Club cards', () => {
    const s = started(4)
    const extra = promptRule(s.incidentId).draw
    for (const p of s.players) {
      assert.equal(p.answers.length, 10 + (p.id === s.judgeId ? 0 : extra))
      assert.deepEqual([p.excuses, p.evidence], [[], []])
    }
    assertConserved(s)
  })
  test('moves from the other game are refused', () => {
    const cah = started(3)
    const alibi = act(lobby(3, 'alibi'), 'p1', { type: 'start' })
    assert.throws(() => act(cah, others(cah)[0].id, { type: 'submit', round: 1, excuseId: 'a', evidenceId: 'b' }), /not part of CAH/)
    assert.throws(() => act(alibi, others(alibi)[0].id, { type: 'answer', round: 1, answerIds: ['w1'] }), /not part of Alibi Club/)
    assert.throws(() => act(lobby(3), 'p1', { type: 'settings', target: 3, packs: ['orbit'] }), /Unknown/)
    assert.throws(() => act(lobby(3, 'alibi'), 'p1', { type: 'settings', target: 3, packs: ['cah-2'] }), /Unknown/)
  })
  test('a two-answer prompt needs two different cards from your hand, kept in order', () => {
    const s = structuredClone(started(3))
    s.incidentId = promptWhere(2, 0)
    const [a, b] = others(s)
    const play = (answerIds: string[]) => act(s, a.id, { type: 'answer', round: s.round, answerIds })
    assert.throws(() => play([a.answers[0]]), /needs 2/)
    assert.throws(() => play([a.answers[0], a.answers[0]]), /needs 2/)
    assert.throws(() => play(a.answers.slice(0, 3)), /needs 2/)
    assert.throws(() => play([a.answers[0], b.answers[0]]), /your own hand/)
    const once = play([a.answers[3], a.answers[1]])
    assert.deepEqual(once.submissions[0].answerIds, [a.answers[3], a.answers[1]])
    assert.throws(() => answer(once, others(once)[0]), /already in/)
    const judge = s.players.find((p: Player) => p.id === s.judgeId)
    assert.ok(judge)
    assert.throws(() => answer(s, judge), /judge does not submit/)
  })
  test('a draw-two prompt deals two extra cards, and hands return to ten', () => {
    let s = stack(pickFirst(answerAll(started(4))), promptWhere(3, 2))
    s = act(s, 'p1', { type: 'next', round: s.round })
    for (const p of s.players) assert.equal(p.answers.length, p.id === s.judgeId ? 10 : 12)
    assertConserved(s)
    const [a] = others(s)
    const played = a.answers.slice(9)
    s = act(s, a.id, { type: 'answer', round: s.round, answerIds: played })
    s = act(stack(s, promptWhere(1, 0)), 'p1', { type: 'skip', round: s.round })
    for (const p of s.players) assert.equal(p.answers.length, 10)
    const hand = s.players.find((p: Player) => p.id === a.id)?.answers ?? []
    assert.ok(played.every((id: string) => hand.includes(id)), 'skipping gives the played cards back')
    assertConserved(s)
  })
  test('sets too small to deal are refused, and the lobby says so', () => {
    const small = act(lobby(3), 'p1', { type: 'settings', target: 5, packs: ['cah-494'] })
    assert.equal(viewFor(small, 'p1', { code: 'ABCDE', version: 1, connected: new Set() }).deckReady, false)
    assert.throws(() => act(small, 'p1', { type: 'start' }), /too small/)
    assert.throws(() => act(act(lobby(3), 'p1', { type: 'settings', target: 5, packs: [] }), 'p1', { type: 'start' }), /too small/)
  })
  test('each base game and box expansion is enough on its own', () => {
    for (const set of ['cah-2', 'cah-103', 'cah-134', 'cah-166', 'cah-191', 'cah-235', 'cah-271', 'cah-342']) {
      const deck = deckFor('cah', [set])
      assert.ok(deck.answers.length >= MIN_CAH_ANSWERS && deck.incidents.length >= MIN_CAH_PROMPTS, set)
    }
  })
  test('hands and authors stay private until the reveal', () => {
    const s = answerAll(started(4))
    const [a, b] = others(s)
    const see = (state: GameState) => viewFor(state, a.id, { code: 'ABCDE', version: 1, connected: new Set() })
    const json = JSON.stringify(see(s))
    assert.ok(b.answers.every((id: string) => !json.includes(`"${id}"`)))
    assert.ok(!json.includes('hash-'))
    assert.ok(see(s).submissions.every((x) => x.author === null))
    assert.ok(see(pickFirst(s)).submissions.every((x) => x.author !== null))
  })
  test('leaving during a round loses no cards', () => {
    const s = started(5)
    const [a, b] = others(s)
    let next = answer(s, a)
    next = act(next, a.id, { type: 'leave' })
    assertConserved(next)
    assert.ok(next.judgeId)
    next = act(answer(next, b), next.judgeId, { type: 'leave' })
    assert.match(next.notice ?? '', /judge left/)
    assertConserved(next)
  })
  test('a full table plays long games on the smallest allowed deck without losing cards', () => {
    let s = act(lobby(MAX_PLAYERS), 'p1', { type: 'settings', target: 10, packs: ['cah-271'] })
    s = act(s, 'p1', { type: 'start' })
    let rounds = 0
    while (s.phase !== 'finished' && rounds < 100) {
      s = pickFirst(answerAll(s))
      assertConserved(s)
      if (s.phase === 'reveal') s = act(s, 'p1', { type: 'next', round: s.round })
      rounds++
    }
    assert.equal(s.phase, 'finished')
    assert.ok(rounds > 20)
  })
})

test('a room saved before CAH existed still plays as Alibi Club', () => {
  const old = JSON.parse(JSON.stringify(act(lobby(3, 'alibi'), 'p1', { type: 'start' })))
  delete old.game
  delete old.piles.answers
  for (const p of old.players) delete p.answers
  let s = upgradeState(old)
  assert.equal(s.game, 'alibi')
  for (const p of others(s)) {
    s = act(s, p.id, { type: 'submit', round: s.round, excuseId: p.excuses[0], evidenceId: p.evidence[0] })
  }
  assert.equal(pickFirst(s).phase, 'reveal')
})
