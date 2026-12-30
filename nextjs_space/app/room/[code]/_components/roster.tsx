'use client'

import { UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { GameView, PlayerView } from '@/lib/game'
import { GAMES } from '@/lib/games'
import type { Confirmation, Send } from './room-client'

interface Props {
  view: GameView
  busy: boolean
  send: Send
  confirm: (c: Confirmation) => void
}

export function Roster({ view, busy, send, confirm }: Props) {
  const { play, plays, round } = GAMES[view.game]
  const isHost = view.hostId === view.you.id
  const host = view.players.find((p: PlayerView) => p.id === view.hostId)
  const inGame = view.phase !== 'lobby'
  const live = view.phase === 'submitting' || view.phase === 'judging'
  const anySubmitted = view.players.some((p: PlayerView) => p.submitted)

  function describe(p: PlayerView): string {
    const parts: string[] = []
    if (p.id === view.hostId) parts.push('Host')
    if (live && p.id === view.judgeId) parts.push('Judge')
    if (view.phase === 'submitting' && p.id !== view.judgeId) parts.push(p.submitted ? `${play === 'alibi' ? 'Alibi' : 'Answer'} in` : 'Thinking')
    if (!p.connected) parts.push('Away')
    return parts.join(', ')
  }

  return (
    <aside className="panel lg:sticky lg:top-4" aria-label="Players">
      <h2 className="text-xl font-bold">{inGame ? `First to ${view.target}` : `Players (${view.players.length} of 10)`}</h2>
      <ul className="mt-2 divide-y">
        {view.players.map((p: PlayerView) => (
          <li key={p.id} className="flex min-h-14 items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{p.name}{p.id === view.you.id && ' (you)'}</p>
              <p className="text-sm text-muted-foreground">{describe(p)}</p>
            </div>
            {inGame && <p className="font-display text-2xl font-extrabold"><span className="sr-only">Score: </span>{p.score}</p>}
            {isHost && p.id !== view.you.id && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${p.name}`}
                disabled={busy}
                onClick={() => confirm({
                  title: `Remove ${p.name}?`,
                  text: 'They lose their seat and score. They can still join again as a new player if they have the code.',
                  label: 'Remove player',
                  action: { type: 'remove', playerId: p.id },
                })}
              >
                <UserX aria-hidden />
              </Button>
            )}
          </li>
        ))}
      </ul>

      {!isHost && host && !host.connected && (
        <Button className="mt-3 w-full" variant="secondary" disabled={busy} onClick={() => void send({ type: 'claimHost' })}>
          {host.name} is away. Take over as host
        </Button>
      )}

      {isHost && inGame && view.phase !== 'finished' && (
        <div className="mt-3 grid gap-2 border-t pt-3">
          <h3 className="font-bold">Host controls</h3>
          {view.phase === 'submitting' && (
            <Button variant="outline" disabled={busy || view.paused || !anySubmitted} onClick={() => void send({ type: 'close', round: view.round })}>
              Judge with {plays} so far
            </Button>
          )}
          {live && (
            <Button
              variant="outline"
              disabled={busy || view.paused}
              onClick={() => confirm({
                title: `Skip this ${round}?`,
                text: 'Played cards go back to hands, nobody scores and the next player becomes judge.',
                label: `Skip ${round}`,
                action: { type: 'skip', round: view.round },
              })}
            >
              Skip this {round}
            </Button>
          )}
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => confirm({
              title: 'End this game?',
              text: 'Everyone goes back to the lobby and scores reset to zero.',
              label: 'End game',
              action: { type: 'toLobby' },
            })}
          >
            End game
          </Button>
        </div>
      )}
    </aside>
  )
}
