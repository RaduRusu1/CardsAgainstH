'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { CardView, GameView } from '@/lib/game'
import type { Send } from './room-client'

interface Props {
  view: GameView
  busy: boolean
  send: Send
}

/** A CAH hand. Cards fill the blanks in the order they are picked. */
export function AnswerHand({ view, busy, send }: Props) {
  const [picked, setPicked] = useState<string[]>([])
  const left = view.pick - picked.length

  function toggle(id: string) {
    if (picked.includes(id)) setPicked(picked.filter((p: string) => p !== id))
    else setPicked([...picked.slice(0, view.pick - 1), id])
  }

  let label = 'Submit this answer'
  if (left > 0) label = left === view.pick ? `Pick ${view.pick === 1 ? 'an answer' : `${view.pick} answers, in order`}` : `Pick ${left} more`
  else if (view.pick > 1) label = 'Submit these answers'

  return (
    <>
      <section aria-label="Your hand" className="min-w-0">
        <h3 className="mb-2 text-lg font-bold">Your hand</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {view.you.answers.map((c: CardView) => {
            const place = picked.indexOf(c.id) + 1
            const on = place > 0
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c.id)}
                className={cn(
                  'flex min-h-14 items-start justify-between gap-3 rounded-lg border px-4 py-3 text-left font-semibold transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-24',
                  on ? 'border-evidence bg-evidence text-evidence-foreground' : 'bg-card text-card-foreground hover:-translate-y-0.5',
                )}
              >
                <span className="min-w-0 whitespace-pre-line break-words">{c.text}</span>
                {on && (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-evidence-foreground text-sm text-evidence">
                    <span className="sr-only">Answer </span>{place}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </section>
      <div className="sticky bottom-3 z-10 rounded-lg border bg-card p-3 shadow-lg">
        <Button size="lg" className="w-full" disabled={left > 0 || busy || view.paused} onClick={() => void send({ type: 'answer', round: view.round, answerIds: picked })}>
          {label}
        </Button>
      </div>
    </>
  )
}
