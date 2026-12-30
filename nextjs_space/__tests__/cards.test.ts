import assert from 'node:assert/strict'
import { test } from 'node:test'
import { baseSummary, cardIds, cardText, optionalPackIds, optionalSummaries } from '../lib/cards'
import type { CardKind, PackSummary } from '../lib/cards/types'
import { HAND_SIZE, MAX_PLAYERS } from '../lib/game'

const kinds: CardKind[] = ['incidents', 'excuses', 'evidence']

test('there are exactly 12 optional packs with distinct ids and names', () => {
  assert.equal(optionalPackIds.length, 12)
  assert.equal(new Set(optionalPackIds).size, 12)
  assert.equal(new Set(optionalSummaries.map((p: PackSummary) => p.name)).size, 12)
})

test('the base deck is 40/80/80 and each pack is 8/16/16', () => {
  assert.deepEqual([baseSummary.incidents, baseSummary.excuses, baseSummary.evidence], [40, 80, 80])
  for (const p of optionalSummaries) assert.deepEqual([p.incidents, p.excuses, p.evidence], [8, 16, 16], p.name)
})

test('no card text is blank or repeated within its kind', () => {
  for (const kind of kinds) {
    const texts = cardIds(kind, optionalPackIds).map((id: string) => cardText(id).trim().toLowerCase())
    assert.ok(texts.every((t: string) => t.length > 0))
    const repeats = texts.filter((t: string, i: number) => texts.indexOf(t) !== i)
    assert.deepEqual(repeats, [], `repeated ${kind}`)
  }
})

test('only the base deck and the selected packs are dealt', () => {
  assert.equal(cardIds('excuses', []).length, 80)
  const ids = cardIds('excuses', ['orbit'])
  assert.equal(ids.length, 96)
  assert.ok(ids.every((id: string) => id.startsWith('base-') || id.startsWith('orbit-')))
})

test('the base deck alone can fill every hand at a full table', () => {
  assert.ok(baseSummary.excuses >= MAX_PLAYERS * HAND_SIZE)
  assert.ok(baseSummary.evidence >= MAX_PLAYERS * HAND_SIZE)
})
