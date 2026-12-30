import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  applyAction, createGame, GameError, HAND_SIZE, isPaused, joinGame, MAX_PLAYERS, viewFor,
} from '../lib/game'
import type { Action, Context, GameState, Player, Submission } from '../lib/game'

function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let ids = 0
const ctx: Context = { rng: seeded(7), newId: () => `sub${++ids}`, hostConnected: true }
const act = (s: GameState, who: string, action: Action, c: Context = ctx): GameState => applyAction(s, who, action, c)
const join = (s: GameState, id: string, name = id): GameState =>
  joinGame(s, { id, name, tokenHash: `hash-${id}` }, ctx.rng).state

function lobby(count: number): GameState {
  let s = createGame('p1', 'p1', 'hash-p1')
  for (let i = 2; i <= count; i++) s = join(s, `p${i}`)
  return s
}
const started = (count: number): GameState => act(lobby(count), 'p1', { type: 'start' })
const player = (s: GameState, id: string): Player => {
  const p = s.players.find((q: Player) => q.id === id)
  assert.ok(p, `player ${id}`)
  return p
}
const suspects = (s: GameState): Player[] => s.players.filter((p: Player) => p.active && p.id !== s.judgeId)
const judge = (s: GameState): string => {
  assert.ok(s.judgeId)
  return s.judgeId
}
const submit = (s: GameState, id: string): GameState =>
  act(s, id, { type: 'submit', round: s.round, excuseId: player(s, id).excuses[0], evidenceId: player(s, id).evidence[0] })
const submitAll = (s: GameState): GameState => suspects(s).reduce((acc: GameState, p: Player) => submit(acc, p.id), s)
const pickFor = (s: GameState, id: string): GameState => {
  const sub = s.submissions.find((x: Submission) => x.playerId === id)
  assert.ok(sub)
  return act(s, judge(s), { type: 'pick', round: s.round, submissionId: sub.id })
}
const view = (s: GameState, id: string) => viewFor(s, id, { code: 'ABCDE', version: 1, connected: new Set() })

/** Every excuse and evidence card must be in exactly one place. */
function assertCardsConserved(s: GameState, excuses = 80): void {
  const all = [
    ...s.piles.excuses.draw, ...s.piles.excuses.discard,
    ...s.players.flatMap((p: Player) => p.excuses),
    ...s.submissions.map((x: Submission) => x.excuseId),
  ]
  assert.equal(all.length, excuses)
  assert.equal(new Set(all).size, excuses)
}

describe('lobby', () => {
  test('nicknames are tidied, required, limited and unique', () => {
    assert.equal(createGame('a', '  Ann   Lee ', 'h').players[0].name, 'Ann Lee')
    assert.throws(() => createGame('a', '   ', 'h'), GameError)
    assert.throws(() => createGame('a', 'x'.repeat(17), 'h'), GameError)
    assert.throws(() => join(lobby(1), 'p9', 'P1'), /already has that nickname/)
  })
  test('the room holds at most the maximum number of players', () => {
    assert.throws(() => join(lobby(MAX_PLAYERS), 'extra'), /full/)
  })
  test('only the host changes settings, within limits', () => {
    const s = lobby(3)
    assert.throws(() => act(s, 'p2', { type: 'settings', target: 3, packs: [] }), /Only the host/)
    assert.throws(() => act(s, 'p1', { type: 'settings', target: 99, packs: [] }), GameError)
    assert.throws(() => act(s, 'p1', { type: 'settings', target: 3, packs: ['nope'] }), /Unknown/)
    const next = act(s, 'p1', { type: 'settings', target: 3, packs: ['orbit', 'orbit', 'office'] })
    assert.deepEqual([next.target, next.packs], [3, ['office', 'orbit']])
  })
  test('starting needs three players and the host', () => {
    assert.throws(() => started(2), /at least 3/)
    assert.throws(() => act(lobby(3), 'p2', { type: 'start' }), /Only the host/)
  })
  test('leaving the lobby frees the seat and passes host on', () => {
    const s = act(lobby(3), 'p1', { type: 'leave' })
    assert.deepEqual(s.players.map((p: Player) => p.id), ['p2', 'p3'])
    assert.equal(s.hostId, 'p2')
  })
})

describe('a round', () => {
  test('everyone is dealt a full, unique hand and selected packs are shuffled in', () => {
    const s = act(act(lobby(4), 'p1', { type: 'settings', target: 5, packs: ['manor'] }), 'p1', { type: 'start' })
    for (const p of s.players) assert.deepEqual([p.excuses.length, p.evidence.length], [HAND_SIZE, HAND_SIZE])
    assertCardsConserved(s, 96)
  })
  test('the judge cannot submit; others submit once, from their own hand', () => {
    const s = started(4)
    assert.throws(() => submit(s, judge(s)), /judge does not submit/)
    const [a, b] = suspects(s)
    assert.throws(
      () => act(s, a.id, { type: 'submit', round: s.round, excuseId: b.excuses[0], evidenceId: a.evidence[0] }),
      /your own hand/,
    )
    const once = submit(s, a.id)
    assert.equal(player(once, a.id).excuses.length, HAND_SIZE - 1)
    assert.throws(() => submit(once, a.id), /already in/)
  })
  test('judging starts only when every alibi is in', () => {
    const s = started(4)
    const [a, b, c] = suspects(s)
    const two = submit(submit(s, a.id), b.id)
    assert.equal(two.phase, 'submitting')
    assert.equal(submit(two, c.id).phase, 'judging')
  })
  test('only the judge picks, the author scores once, and a repeat pick is refused', () => {
    const s = submitAll(started(3))
    const [a] = suspects(s)
    const submissionId = s.submissions[0].id
    assert.throws(() => act(s, a.id, { type: 'pick', round: s.round, submissionId }), /Only the judge/)
    const done = pickFor(s, a.id)
    assert.equal(done.phase, 'reveal')
    assert.equal(player(done, a.id).score, 1)
    assert.throws(() => pickFor(done, a.id), /moved on/)
  })
  test('judge rotates through every seat and hands refill', () => {
    let s = started(4)
    const seen: string[] = []
    for (let i = 0; i < 4; i++) {
      seen.push(judge(s))
      s = submitAll(s)
      s = act(pickFor(s, suspects(s)[0].id), 'p2', { type: 'next', round: s.round })
      for (const p of s.players) assert.equal(p.excuses.length, HAND_SIZE)
      assertCardsConserved(s)
    }
    assert.equal(new Set(seen).size, 4)
    assert.equal(s.judgeId, seen[0])
  })
  test('a double-clicked next only advances one case', () => {
    const s = submitAll(started(3))
    const shown = pickFor(s, suspects(s)[0].id)
    const next = act(shown, 'p1', { type: 'next', round: shown.round })
    assert.throws(() => act(next, 'p1', { type: 'next', round: shown.round }), GameError)
  })
  test('host can close submissions early or skip; skipping returns cards', () => {
    const s = started(4)
    assert.throws(() => act(s, 'p1', { type: 'close', round: s.round }), /Nobody/)
    const [a] = suspects(s)
    const one = submit(s, a.id)
    assert.throws(() => act(one, 'p2', { type: 'close', round: s.round }), /Only the host/)
    assert.equal(act(one, 'p1', { type: 'close', round: s.round }).phase, 'judging')
    const skipped = act(one, 'p1', { type: 'skip', round: s.round })
    assert.deepEqual([...player(skipped, a.id).excuses].sort(), [...a.excuses].sort())
    assert.notEqual(skipped.judgeId, s.judgeId)
    assert.equal(skipped.round, s.round + 1)
    assertCardsConserved(skipped)
  })
  test('applying an action does not change the previous state', () => {
    const s = started(3)
    const before = JSON.stringify(s)
    submitAll(s)
    assert.equal(JSON.stringify(s), before)
  })
})

describe('winning and replay', () => {
  test('reaching the target ends the game, and replay resets everything', () => {
    let s = act(act(lobby(3), 'p1', { type: 'settings', target: 2, packs: [] }), 'p1', { type: 'start' })
    const hero = suspects(s)[0].id
    for (let i = 0; i < 6 && s.phase !== 'finished'; i++) {
      s = submitAll(s)
      s = pickFor(s, judge(s) === hero ? suspects(s)[0].id : hero)
      if (s.phase === 'reveal') s = act(s, 'p1', { type: 'next', round: s.round })
    }
    assert.equal(s.phase, 'finished')
    assert.equal(player(s, s.winnerId ?? '').score, 2)
    const again = act(s, 'p1', { type: 'start' })
    assert.deepEqual([again.phase, again.round, again.winnerId, again.target], ['submitting', 1, null, 2])
    assert.ok(again.players.every((p: Player) => p.score === 0))
    assertCardsConserved(again)
    assert.equal(act(s, 'p1', { type: 'toLobby' }).phase, 'lobby')
  })
  test('a long game at a full table never runs out of cards', () => {
    let s = started(MAX_PLAYERS)
    s.target = 999
    for (let i = 0; i < 60; i++) {
      s = submitAll(s)
      s = act(pickFor(s, suspects(s)[0].id), 'p1', { type: 'next', round: s.round })
      assert.ok(s.incidentId)
      assertCardsConserved(s)
    }
  })
})

describe('privacy', () => {
  test('a view holds only your own hand and no tokens', () => {
    const s = started(3)
    const [a, b] = suspects(s)
    const json = JSON.stringify(view(s, a.id))
    assert.ok(a.excuses.every((id: string) => json.includes(`"${id}"`)))
    assert.ok(b.excuses.every((id: string) => !json.includes(`"${id}"`)))
    assert.ok(!json.includes('hash-'))
  })
  test('alibis are hidden while submitting and anonymous while judging', () => {
    const s = started(3)
    const [a] = suspects(s)
    assert.equal(view(submit(s, a.id), judge(s)).submissions.length, 0)
    const judging = submitAll(s)
    const seen = view(judging, judge(judging)).submissions
    assert.equal(seen.length, 2)
    assert.ok(seen.every((x) => x.author === null && !x.mine))
    assert.equal(view(judging, a.id).submissions.filter((x) => x.mine).length, 1)
    assert.ok(view(pickFor(judging, a.id), judge(judging)).submissions.every((x) => x.author !== null))
  })
})

describe('leaving and rejoining', () => {
  test('a leaver can return with their token and keeps their score', () => {
    let s = submitAll(started(4))
    const hero = suspects(s)[0].id
    s = act(pickFor(s, hero), hero, { type: 'leave' })
    assertCardsConserved(s)
    const back = joinGame(s, { id: 'new', name: 'ignored', tokenHash: `hash-${hero}` }, ctx.rng)
    assert.equal(back.playerId, hero)
    assert.equal(player(back.state, hero).score, 1)
    assert.equal(player(back.state, hero).excuses.length, HAND_SIZE)
    assertCardsConserved(back.state)
  })
  test('rejoining while still seated changes nothing', () => {
    const s = started(3)
    assert.deepEqual(joinGame(s, { id: 'x', name: 'x', tokenHash: 'hash-p2' }, ctx.rng), { state: s, playerId: 'p2' })
  })
  test('when the last missing player leaves, judging begins', () => {
    const s = started(5)
    const [a, b, c, d] = suspects(s)
    const three = submit(submit(submit(s, a.id), b.id), c.id)
    assert.equal(act(three, d.id, { type: 'leave' }).phase, 'judging')
  })
  test('when the judge leaves, the case is voided and cards return', () => {
    const s = started(4)
    const [a] = suspects(s)
    const after = act(submit(s, a.id), judge(s), { type: 'leave' })
    assert.equal(after.phase, 'submitting')
    assert.equal(after.submissions.length, 0)
    assert.ok(after.players.some((p: Player) => p.active && p.id === after.judgeId))
    assertCardsConserved(after)
  })
  test('dropping below three pauses play until someone joins', () => {
    const s = started(3)
    const [a, b] = suspects(s)
    const two = act(s, a.id, { type: 'leave' })
    assert.ok(isPaused(two))
    assert.throws(() => submit(two, b.id), /paused/)
    const three = join(two, 'late')
    assert.ok(!isPaused(three))
    assert.equal(submit(submit(three, b.id), 'late').phase, 'judging')
  })
  test('an emptied room recovers when a player comes back', () => {
    let s = started(3)
    for (const id of ['p1', 'p2', 'p3']) s = act(s, id, { type: 'leave' })
    s = joinGame(s, { id: 'x', name: 'x', tokenHash: 'hash-p2' }, ctx.rng).state
    assert.deepEqual([s.hostId, s.judgeId], ['p2', 'p2'])
    assertCardsConserved(s)
  })
  test('a removed player loses their seat for good, but can join as someone new', () => {
    const s = started(4)
    assert.throws(() => act(s, 'p2', { type: 'remove', playerId: 'p3' }), /Only the host/)
    const without = act(s, 'p1', { type: 'remove', playerId: 'p3' })
    assert.throws(() => act(without, 'p3', { type: 'leave' }), /not in this room/)
    const back = joinGame(without, { id: 'fresh', name: 'p3', tokenHash: 'hash-p3' }, ctx.rng)
    assert.equal(back.playerId, 'fresh')
  })
  test('host can be claimed only when the host is away', () => {
    const s = lobby(3)
    assert.throws(() => act(s, 'p2', { type: 'claimHost' }), /still here/)
    assert.equal(act(s, 'p2', { type: 'claimHost' }, { ...ctx, hostConnected: false }).hostId, 'p2')
  })
})
