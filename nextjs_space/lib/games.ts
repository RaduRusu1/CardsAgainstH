/** The games on offer. Safe for the browser: it holds no card text. */
export const GAME_IDS = ['alibi', 'cah'] as const
export type GameId = (typeof GAME_IDS)[number]
export type HandKind = 'excuses' | 'evidence' | 'answers'

export interface GameInfo {
  id: GameId
  name: string
  tagline: string
  adult: boolean
  /** What each player holds, and how many of each kind. */
  hand: HandKind[]
  handSize: number
  defaultPacks: string[]
  /** One turn of play, and what a player hands to the judge. */
  round: string
  play: string
  plays: string
  packs: string
}

export const GAMES: Record<GameId, GameInfo> = {
  alibi: {
    id: 'alibi',
    name: 'Alibi Club',
    tagline: 'Talk your way out of trouble with one excuse and one piece of evidence.',
    adult: false,
    hand: ['excuses', 'evidence'],
    handSize: 5,
    defaultPacks: [],
    round: 'case',
    play: 'alibi',
    plays: 'alibis',
    packs: 'card packs',
  },
  cah: {
    id: 'cah',
    name: 'CAH',
    tagline: 'Fill in the blank with the worst card in your hand.',
    adult: true,
    hand: ['answers'],
    handSize: 10,
    defaultPacks: ['cah-2'],
    round: 'round',
    play: 'answer',
    plays: 'answers',
    packs: 'card sets',
  },
}
