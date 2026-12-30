'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { CahCredit } from '@/components/cah-credit'
import { NameForm } from '@/components/name-form'
import { Sentence } from '@/components/sentence'
import { GAME_IDS, GAMES } from '@/lib/games'
import type { GameId } from '@/lib/games'
import type { PackSummary } from '@/lib/cards/types'
import { cn } from '@/lib/utils'

const steps: Record<GameId, [string, string][]> = {
  alibi: [
    ['Read the incident', 'Each case opens with something ridiculous that has clearly gone wrong.'],
    ['Build your alibi', 'Everyone but the judge secretly pairs one excuse with one piece of evidence.'],
    ['Face the judge', 'Alibis are read without names. The judge picks the funniest and its author scores a point.'],
    ['Pass the gavel', 'The next player judges. First to the target score wins.'],
  ],
  cah: [
    ['Read the prompt', 'Each round opens with a question or a sentence with something missing.'],
    ['Play your answer', 'Everyone but the judge secretly plays from a hand of ten. Some prompts need two or three cards.'],
    ['Face the judge', 'Answers are read without names. The judge picks a favourite and its author scores a point.'],
    ['Pass the gavel', 'The next player judges. First to the target score wins.'],
  ],
}

interface Props {
  packs: Record<GameId, PackSummary[]>
  base: PackSummary
}

export function GamePicker({ packs, base }: Props) {
  const [game, setGame] = useState<GameId>('alibi')

  return (
    <>
      <div className="grid items-start gap-8 py-6 lg:grid-cols-[1.4fr_1fr] lg:gap-x-14 lg:py-12">
        <div>
          <h1 className="text-5xl font-extrabold leading-[0.95] sm:text-7xl">What are we playing tonight?</h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Get 3 to 10 friends on their own phones or laptops, pick a game and share the room code.
          </p>
          <fieldset className="mt-8">
            <legend className="sr-only">Choose a game</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {GAME_IDS.map((id: GameId) => {
                const info = GAMES[id]
                const on = id === game
                return (
                  <label key={id} className="group flex cursor-pointer flex-col items-start">
                    <input type="radio" name="game" value={id} checked={on} onChange={() => setGame(id)} className="peer sr-only" />
                    <span className="folder-tab">{info.adult ? 'Adults only, 18+' : 'For most ages'}</span>
                    <span
                      className={cn(
                        'folder relative block w-full flex-1 peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-ring',
                        on && 'ring-4 ring-inset ring-evidence',
                      )}
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-display text-3xl font-extrabold">{info.name}</span>
                        <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-evidence bg-evidence text-evidence-foreground' : 'border-current opacity-60')}>
                          {on && <Check className="h-5 w-5" strokeWidth={3} aria-hidden />}
                        </span>
                      </span>
                      <span className="mt-2 block">{info.tagline}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>

        <div className="panel lg:sticky lg:top-4 lg:row-span-2">
          <h2 className="mb-4 text-2xl font-bold">Take a seat</h2>
          <NameForm game={game} />
        </div>

        <section aria-label={`Example from ${GAMES[game].name}`} className="max-w-xl">
          <h2 className="mb-3 text-xl font-bold">
            {game === 'alibi' ? 'It wasn\'t me. Here\'s proof.' : 'There are no right answers.'}
          </h2>
          {game === 'alibi' ? (
            <div className="rounded-lg bg-desk p-5 text-desk-foreground">
              <p className="font-display text-2xl font-bold">The town fountain is full of soup.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <p className="rounded-lg bg-excuse p-4 font-semibold text-excuse-foreground sm:-rotate-1">I was trying to impress a pigeon.</p>
                <p className="rounded-lg bg-evidence p-4 font-semibold text-evidence-foreground sm:rotate-1">a receipt for forty-one spoons</p>
              </div>
            </div>
          ) : (
            <Sentence prompt="Why can't I sleep at night?" answers={['A windmill full of corpses.']} />
          )}
        </section>
      </div>

      <section className="border-t py-10">
        <h2 className="text-3xl font-bold">How to play {GAMES[game].name}</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps[game].map(([title, text]: [string, string], i: number) => (
            <li key={title}>
              <h3 className="text-lg font-bold">{i + 1}. {title}</h3>
              <p className="mt-1 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t py-10">
        <h2 className="text-3xl font-bold">The {GAMES[game].packs}</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          {game === 'alibi'
            ? `Every game uses the base deck of ${base.incidents} incidents, ${base.excuses} excuses and ${base.evidence} pieces of evidence. The host can shuffle in any of these packs, each with 40 more cards.`
            : `Rooms start with the US base game. The host can mix any of these ${packs.cah.length} sets, and cards that appear in more than one set are only dealt once.`}
        </p>
        <ul className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {packs[game].map((p: PackSummary) => (
            <li key={p.id} className="border-t py-3">
              <h3 className="font-bold">{p.name}</h3>
              <p className="text-sm text-muted-foreground">{p.blurb}</p>
            </li>
          ))}
        </ul>
        {game === 'cah' && <div className="mt-8 border-t pt-6"><CahCredit /></div>}
      </section>
    </>
  )
}
