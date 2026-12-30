import data from './cah.json'
import type { PackSummary } from './types'

interface CahSet {
  id: string
  name: string
  prompts: string[]
  answers: string[]
}
interface Prompt {
  text: string
  pick: number
  draw: number
}

const sets: CahSet[] = data.sets
const prompts = new Map<string, Prompt>(Object.entries(data.prompts))
const answers = new Map<string, string>(Object.entries(data.answers))

export const cahSetIds: string[] = sets.map((s: CahSet) => s.id)

/** Sets share cards, so a deck is a union: choosing two base games never deals a card twice. */
export function cahCardIds(kind: 'prompts' | 'answers', setIds: string[]): string[] {
  return [...new Set(sets.filter((s: CahSet) => setIds.includes(s.id)).flatMap((s: CahSet) => s[kind]))]
}

export const cahText = (id: string): string | undefined => prompts.get(id)?.text ?? answers.get(id)
export const promptRule = (id: string | null): { pick: number; draw: number } => {
  const prompt = id ? prompts.get(id) : undefined
  return { pick: prompt?.pick ?? 1, draw: prompt?.draw ?? 0 }
}

const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

export const cahSummaries: PackSummary[] = sets.map((s: CahSet) => ({
  id: s.id,
  name: s.name,
  blurb: [s.prompts.length && count(s.prompts.length, 'prompt'), s.answers.length && count(s.answers.length, 'answer')]
    .filter(Boolean)
    .join(', '),
  incidents: s.prompts.length,
  excuses: 0,
  evidence: 0,
  answers: s.answers.length,
}))
