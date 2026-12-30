/**
 * Plays real games over HTTP. Needs a running server:
 *   BASE_URL=http://localhost:3000 npx tsx --test __tests__/api.test.ts
 * Skipped when BASE_URL is not set. Rooms it opens expire after 24 hours.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Action, GameView, PlayerView, SubmissionView } from '../lib/game'

const base = process.env.BASE_URL
const options = { skip: base ? false : 'BASE_URL not set' }

interface Reply { status: number; body: { token?: string; view?: GameView; error?: string } }
interface Client { token: string; id: string }

async function call(path: string, token?: string, body?: unknown): Promise<Reply> {
  const response = await fetch(`${base}/api/rooms${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-player-token': token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: response.status, body: (await response.json()) as Reply['body'] }
}
function seated(reply: Reply): Client & { code: string } {
  assert.equal(reply.status, 200, reply.body.error)
  assert.ok(reply.body.token && reply.body.view)
  return { token: reply.body.token, id: reply.body.view.you.id, code: reply.body.view.code }
}
async function look(code: string, c: Client): Promise<GameView> {
  const reply = await call(`/${code}`, c.token)
  assert.equal(reply.status, 200, reply.body.error)
  assert.ok(reply.body.view)
  return reply.body.view
}
const act = (code: string, c: Client, action: Action): Promise<Reply> => call(`/${code}/action`, c.token, action)

async function table(size: number, game?: 'alibi' | 'cah'): Promise<{ code: string; clients: Client[] }> {
  const host = seated(await call('', undefined, { name: 'Player 1', game }))
  const rest = await Promise.all(
    Array.from({ length: size - 1 }, (_, i: number) => call(`/${host.code}/join`, undefined, { name: `Player ${i + 2}` })),
  )
  return { code: host.code, clients: [host, ...rest.map(seated)] }
}

test('five players join and submit at the same moment, play to a winner, then replay', options, async () => {
  const { code, clients } = await table(5)
  const [host] = clients
  assert.equal((await look(code, host)).players.length, 5)
  assert.equal((await act(code, host, { type: 'settings', target: 2, packs: ['orbit', 'manor'] })).status, 200)
  assert.equal((await act(code, clients[1], { type: 'start' })).status, 409)
  assert.equal((await act(code, host, { type: 'start' })).status, 200)

  let view = await look(code, host)
  for (let i = 0; i < 12 && view.phase !== 'finished'; i++) {
    const round = view.round
    const submitting = clients.filter((c: Client) => c.id !== view.judgeId)
    const replies = await Promise.all(
      submitting.map(async (c: Client) => {
        const { you } = await look(code, c)
        return act(code, c, { type: 'submit', round, excuseId: you.excuses[0].id, evidenceId: you.evidence[0].id })
      }),
    )
    replies.forEach((r: Reply) => assert.equal(r.status, 200, r.body.error))
    const judge = clients.find((c: Client) => c.id === view.judgeId)
    assert.ok(judge)
    const bench = await look(code, judge)
    assert.equal(bench.phase, 'judging')
    assert.equal(bench.submissions.length, 4)
    assert.ok(bench.submissions.every((s: SubmissionView) => s.author === null))
    const picked = await act(code, judge, { type: 'pick', round, submissionId: bench.submissions[0].id })
    assert.equal(picked.status, 200)
    if (picked.body.view?.phase === 'reveal') {
      const clicks = await Promise.all(clients.map((c: Client) => act(code, c, { type: 'next', round })))
      assert.equal(clicks.filter((r: Reply) => r.status === 200).length, 1)
    }
    view = await look(code, host)
  }
  assert.equal(view.phase, 'finished')
  assert.equal(view.players.find((p: PlayerView) => p.id === view.winner?.id)?.score, 2)
  assert.equal((await act(code, host, { type: 'start' })).body.view?.round, 1)
})

test('four players finish a game of CAH', options, async () => {
  const { code, clients } = await table(4, 'cah')
  const [host] = clients
  assert.equal((await look(code, clients[2])).game, 'cah')
  assert.equal((await act(code, host, { type: 'settings', target: 2, packs: ['cah-494'] })).status, 200)
  assert.equal((await act(code, host, { type: 'start' })).status, 409)
  assert.equal((await act(code, host, { type: 'settings', target: 2, packs: ['cah-2', 'cah-235'] })).status, 200)
  assert.equal((await act(code, host, { type: 'start' })).status, 200)
  let view = await look(code, host)
  for (let i = 0; i < 12 && view.phase !== 'finished'; i++) {
    const { round, pick, judgeId } = view
    const replies = await Promise.all(
      clients.filter((c: Client) => c.id !== judgeId).map(async (c: Client) => {
        const { you } = await look(code, c)
        return act(code, c, { type: 'answer', round, answerIds: you.answers.slice(0, pick).map((card) => card.id) })
      }),
    )
    replies.forEach((r: Reply) => assert.equal(r.status, 200, r.body.error))
    const judge = clients.find((c: Client) => c.id === judgeId)
    assert.ok(judge)
    const bench = await look(code, judge)
    assert.ok(bench.submissions.every((s: SubmissionView) => s.author === null && s.answers.length === pick))
    assert.equal((await act(code, judge, { type: 'pick', round, submissionId: bench.submissions[0].id })).status, 200)
    await act(code, host, { type: 'next', round })
    view = await look(code, host)
  }
  assert.equal(view.phase, 'finished')
  assert.ok(view.winner)
})

test('leave and rejoin keep the same seat', options, async () => {
  const { code, clients } = await table(4)
  await act(code, clients[0], { type: 'start' })
  const leaver = clients[3]
  assert.equal((await act(code, leaver, { type: 'leave' })).status, 200)
  assert.equal((await call(`/${code}`, leaver.token)).status, 401)
  assert.equal((await look(code, clients[0])).players.length, 3)
  const back = seated(await call(`/${code.toLowerCase()}/join`, leaver.token, { name: 'Player 4' }))
  assert.equal(back.id, leaver.id)
})

test('bad requests get clear errors', options, async () => {
  assert.equal((await call('/ZZZZZ')).status, 404)
  assert.equal((await call('', undefined, { name: '  ' })).status, 409)
  assert.equal((await call('', undefined, {})).status, 400)
  assert.equal((await call('', undefined, { name: 'Ann', game: 'poker' })).status, 400)
  const { code, clients } = await table(1)
  assert.equal((await call(`/${code}`, 'wrong-token')).status, 401)
  assert.equal((await call(`/${code}/action`, clients[0].token, { type: 'cheat' })).status, 400)
  assert.equal((await call(`/${code}/join`, undefined, { name: 'player 1' })).status, 409)
})
