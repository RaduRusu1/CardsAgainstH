'use client'

import { useRef, useState } from 'react'
import { Check, Minus, Plus, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MAX_TARGET, MIN_PLAYERS, MIN_TARGET } from '@/lib/limits'
import type { PackSummary } from '@/lib/cards/types'
import type { GameView, PlayerView } from '@/lib/game'
import { GAMES } from '@/lib/games'
import type { Send } from './room-client'

interface Settings {
  target: number
  packs: string[]
}

interface Props {
  view: GameView
  packs: PackSummary[]
  busy: boolean
  send: Send
  onShare: () => void
}

export function Lobby({ view, packs, busy, send, onShare }: Props) {
  const isHost = view.hostId === view.you.id
  const hostName = view.players.find((p: PlayerView) => p.id === view.hostId)?.name ?? 'the host'
  const game = GAMES[view.game]
  const missing = MIN_PLAYERS - view.players.length

  // Quick taps are shown at once and saved in order, so no toggle is lost to a slow reply.
  const [draft, setDraft] = useState<Settings | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const pending = useRef(0)
  const settings: Settings = draft ?? { target: view.target, packs: view.packs }

  function save(next: Settings) {
    setDraft(next)
    pending.current += 1
    queue.current = queue.current
      .then(() => send({ type: 'settings', ...next }))
      .finally(() => {
        pending.current -= 1
        if (pending.current === 0) setDraft(null)
      })
  }
  const toggle = (id: string) =>
    save({
      ...settings,
      packs: settings.packs.includes(id) ? settings.packs.filter((p: string) => p !== id) : [...settings.packs, id],
    })

  return (
    <div className="grid gap-6">
      <section>
        <span className="folder-tab">Room code</span>
        <div className="folder flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-mono text-5xl font-bold sm:text-6xl">{view.code}</h1>
            <p className="mt-2 font-semibold">Playing {game.name}{game.adult && ', adults only (18+)'}</p>
          </div>
          <Button size="lg" onClick={onShare}><Share2 aria-hidden /> Invite players</Button>
        </div>
      </section>

      <section className="panel flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Target score</h2>
          <p className="text-sm text-muted-foreground">First to this many points wins.</p>
        </div>
        <div className="flex items-center gap-3">
          {isHost && (
            <Button variant="outline" size="icon" aria-label="Lower target score" disabled={settings.target <= MIN_TARGET} onClick={() => save({ ...settings, target: settings.target - 1 })}>
              <Minus aria-hidden />
            </Button>
          )}
          <output className="w-10 text-center font-display text-3xl font-extrabold" aria-live="polite">{settings.target}</output>
          {isHost && (
            <Button variant="outline" size="icon" aria-label="Raise target score" disabled={settings.target >= MAX_TARGET} onClick={() => save({ ...settings, target: settings.target + 1 })}>
              <Plus aria-hidden />
            </Button>
          )}
        </div>
      </section>

      <section className="panel">
        <h2 className="text-xl font-bold">{game.id === 'cah' ? 'Card sets' : 'Card packs'}</h2>
        <p className="text-sm text-muted-foreground">
          {game.id === 'cah' && `${settings.packs.length} of ${packs.length} sets chosen.`}
          {game.id === 'alibi' && `The base deck is always in. ${settings.packs.length === 0 ? 'No extra packs yet.' : `${settings.packs.length} of ${packs.length} extra packs added.`}`}
          {!isHost && ` ${hostName} chooses the ${game.packs}.`}
        </p>
        {!view.deckReady && (
          <p role="status" className="mt-3 rounded-lg bg-evidence px-3 py-2 font-medium text-evidence-foreground">
            Not enough cards to play. Add at least one base game or box expansion.
          </p>
        )}
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {packs.map((p: PackSummary) => {
            const on = settings.packs.includes(p.id)
            return (
              <li key={p.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={!isHost}
                  onClick={() => toggle(p.id)}
                  className={cn(
                    'flex h-full w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? 'border-evidence bg-evidence text-evidence-foreground' : 'bg-background',
                    isHost && !on && 'hover:bg-accent',
                  )}
                >
                  <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 border-current')}>
                    {on && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}
                  </span>
                  <span>
                    <span className="block font-bold">{p.name}</span>
                    <span className="block text-sm">{p.blurb}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="sticky bottom-3 z-10 rounded-lg border bg-card p-3 text-center shadow-lg">
        {isHost ? (
          <Button size="lg" className="w-full" disabled={missing > 0 || !view.deckReady || draft !== null || busy} onClick={() => void send({ type: 'start' })}>
            {missing > 0 ? `Waiting for ${missing} more ${missing === 1 ? 'player' : 'players'}` : 'Start the game'}
          </Button>
        ) : (
          <p className="py-2 font-medium">{missing > 0 ? `Waiting for ${missing} more ${missing === 1 ? 'player' : 'players'}` : `Waiting for ${hostName} to start`}</p>
        )}
      </div>
    </div>
  )
}
