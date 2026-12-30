import type { GameId } from '../games'
import { basePack } from './base'
import { cahCardIds, cahSetIds, cahSummaries, cahText } from './cah'
import { packsOne } from './packs-one'
import { packsTwo } from './packs-two'
import type { CardKind, Pack, PackSummary } from './types'

export const optionalPacks: Pack[] = [...packsOne, ...packsTwo]
export const optionalPackIds: string[] = optionalPacks.map((p: Pack) => p.id)
export const BASE_PACK_ID = basePack.id

const allPacks: Pack[] = [basePack, ...optionalPacks]
const prefix: Record<CardKind, string> = { incidents: 'i', excuses: 'x', evidence: 'e' }
const textById = new Map<string, string>()

for (const pack of allPacks) {
  for (const kind of Object.keys(prefix) as CardKind[]) {
    pack[kind].forEach((text: string, i: number) => textById.set(`${pack.id}-${prefix[kind]}${i}`, text))
  }
}

/** Card ids for the base deck plus the chosen optional packs. */
export function cardIds(kind: CardKind, packIds: string[]): string[] {
  return allPacks
    .filter((p: Pack) => p.id === BASE_PACK_ID || packIds.includes(p.id))
    .flatMap((p: Pack) => p[kind].map((_: string, i: number) => `${p.id}-${prefix[kind]}${i}`))
}

export function cardText(id: string): string {
  return textById.get(id) ?? cahText(id) ?? 'This card was lost in evidence storage.'
}

export function summarise(pack: Pack): PackSummary {
  return {
    id: pack.id,
    name: pack.name,
    blurb: pack.blurb,
    incidents: pack.incidents.length,
    excuses: pack.excuses.length,
    evidence: pack.evidence.length,
    answers: 0,
  }
}

export const baseSummary: PackSummary = summarise(basePack)
export const optionalSummaries: PackSummary[] = optionalPacks.map(summarise)

export const packIdsFor: Record<GameId, string[]> = { alibi: optionalPackIds, cah: cahSetIds }
export const summariesFor: Record<GameId, PackSummary[]> = { alibi: optionalSummaries, cah: cahSummaries }

export interface Deck {
  incidents: string[]
  excuses: string[]
  evidence: string[]
  answers: string[]
}

/** Every card in play for a game. `incidents` holds the prompt cards of either game. */
export function deckFor(game: GameId, packIds: string[]): Deck {
  if (game === 'cah') {
    return { incidents: cahCardIds('prompts', packIds), excuses: [], evidence: [], answers: cahCardIds('answers', packIds) }
  }
  return {
    incidents: cardIds('incidents', packIds),
    excuses: cardIds('excuses', packIds),
    evidence: cardIds('evidence', packIds),
    answers: [],
  }
}
