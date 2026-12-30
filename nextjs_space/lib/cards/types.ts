export type CardKind = 'incidents' | 'excuses' | 'evidence'

export interface Pack {
  id: string
  name: string
  blurb: string
  incidents: string[]
  excuses: string[]
  evidence: string[]
}

export interface PackSummary {
  id: string
  name: string
  blurb: string
  incidents: number
  excuses: number
  evidence: number
  answers: number
}
