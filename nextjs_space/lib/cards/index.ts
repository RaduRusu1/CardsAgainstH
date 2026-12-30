import { basePack } from './base'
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
  return textById.get(id) ?? 'This card was lost in evidence storage.'
}

export function summarise(pack: Pack): PackSummary {
  return {
    id: pack.id,
    name: pack.name,
    blurb: pack.blurb,
    incidents: pack.incidents.length,
    excuses: pack.excuses.length,
    evidence: pack.evidence.length,
  }
}

export const baseSummary: PackSummary = summarise(basePack)
export const optionalSummaries: PackSummary[] = optionalPacks.map(summarise)
