'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Gavel, Trophy } from 'lucide-react'
import { Sentence } from '@/components/sentence'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MIN_PLAYERS } from '@/lib/limits'
import type { CardView, GameView, PlayerView, SubmissionView } from '@/lib/game'
import { GAMES } from '@/lib/games'
import { AnswerHand } from './answer-hand'
import type { Send } from './room-client'

interface Props {
  view: GameView
  busy: boolean
  send: Send
}

export function Table({ view, busy, send }: Props) {
  const cah = view.game === 'cah'
  const { play, plays, round } = GAMES[view.game]
  const isJudge = view.judgeId === view.you.id
  const isHost = view.hostId === view.you.id
  const nameOf = (id: string | null): string => view.players.find((p: PlayerView) => p.id === id)?.name ?? 'The judge'
  const judgeName = nameOf(view.judgeId)
  const waiting = view.players.filter((p: PlayerView) => p.id !== view.judgeId && !p.submitted)
  const picked = view.submissions.find((s: SubmissionView) => s.picked)

  let status: string
  if (view.paused) status = `Paused. The game needs ${MIN_PLAYERS} players, so share the room code to fill the empty seat.`
  else if (view.phase === 'submitting') {
    if (isJudge) status = cah ? 'You\'re the judge. Sit tight while everyone answers.' : 'You\'re the judge. Sit tight while the suspects get their stories straight.'
    else if (view.you.submitted) status = `Your ${play} is in. Waiting for ${waiting.map((p: PlayerView) => p.name).join(', ')}.`
    else if (cah) status = `${view.pick === 1 ? 'Pick your answer' : `Pick ${view.pick} answers in order`}. ${judgeName} is judging.`
    else status = `Pick one excuse and one piece of evidence. ${judgeName} is judging.`
  } else if (view.phase === 'judging') status = isJudge ? `Choose the funniest ${play}.` : `${judgeName} is weighing the ${plays}.`
  else if (view.phase === 'reveal') status = `${picked?.author ?? 'Someone'} takes the point.`
  else status = `${view.winner?.name ?? 'Someone'} wins the game!`

  return (
    <div className="grid min-w-0 gap-6">
      {view.phase === 'finished' && (
        <motion.section initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-lg bg-evidence p-6 text-center text-evidence-foreground">
          <Trophy className="mx-auto h-10 w-10" aria-hidden />
          <h1 className="mt-2 text-4xl font-extrabold">{view.winner?.id === view.you.id ? 'You' : view.winner?.name} {cah ? 'won the game!' : 'got away with it!'}</h1>
          {isHost ? (
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button size="lg" disabled={busy || view.players.length < MIN_PLAYERS} onClick={() => void send({ type: 'start' })}>Play again</Button>
              <Button size="lg" variant="secondary" disabled={busy} onClick={() => void send({ type: 'toLobby' })}>Change {cah ? 'sets' : 'packs'}</Button>
            </div>
          ) : (
            <p className="mt-3 font-medium">{nameOf(view.hostId)} can start another game.</p>
          )}
        </motion.section>
      )}

      <section>
        <span className="folder-tab">{cah ? 'Round' : 'Case'} {view.round}{view.pick > 1 && `, pick ${view.pick}`}</span>
        <div className="folder">
          <h2 className="whitespace-pre-line text-2xl font-bold leading-tight sm:text-4xl">{view.incident}</h2>
        </div>
      </section>

      <p role="status" className="flex items-start gap-2 text-lg font-semibold">
        {isJudge && view.phase !== 'finished' && <Gavel className="mt-1 h-5 w-5 shrink-0" aria-hidden />}
        {status}
      </p>

      {view.phase === 'submitting' && !isJudge && !view.you.submitted && (
        cah ? <AnswerHand view={view} busy={busy} send={send} /> : <Hand view={view} busy={busy} send={send} />
      )}
      {view.phase === 'submitting' && view.you.submitted && (
        <div className="max-w-md"><Play view={view} play={view.you.submitted} /></div>
      )}

      {view.submissions.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {view.submissions.map((s: SubmissionView, i: number) => (
            <motion.li
              key={s.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              className={cn('flex flex-col gap-2 rounded-lg', s.picked && 'ring-4 ring-evidence ring-offset-4 ring-offset-background')}
            >
              <Play view={view} play={s} />
              {view.phase === 'judging' && isJudge && (
                <Button variant="secondary" disabled={busy || view.paused} aria-label={`Choose ${play} ${i + 1}`} onClick={() => void send({ type: 'pick', round: view.round, submissionId: s.id })}>
                  Choose this {play}
                </Button>
              )}
              {(s.author || s.mine) && (
                <p className="px-1 pb-1 font-semibold">
                  {s.author ? `${s.author}${s.mine ? ' (you)' : ''}` : `Your ${play}`}
                  {s.picked && ', judge\'s choice'}
                </p>
              )}
            </motion.li>
          ))}
        </ul>
      )}

      {view.phase === 'reveal' && (
        <Button size="lg" disabled={busy || view.paused} onClick={() => void send({ type: 'next', round: view.round })}>Open the next {round}</Button>
      )}
    </div>
  )
}

function Play({ view, play }: { view: GameView; play: { excuse: string; evidence: string; answers: string[] } }) {
  if (view.game === 'cah') return <Sentence prompt={view.incident ?? ''} answers={play.answers} />
  return <Alibi excuse={play.excuse} evidence={play.evidence} />
}

function Alibi({ excuse, evidence }: { excuse: string; evidence: string }) {
  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-lg">
      <p className="flex-1 bg-excuse p-4 text-lg font-semibold text-excuse-foreground"><span className="sr-only">Excuse: </span>{excuse}</p>
      <p className="bg-evidence p-4 text-lg font-semibold text-evidence-foreground"><span className="sr-only">Evidence: </span>{evidence}</p>
    </div>
  )
}

function Hand({ view, busy, send }: Props) {
  const [excuseId, setExcuse] = useState<string | null>(null)
  const [evidenceId, setEvidence] = useState<string | null>(null)
  const ready = excuseId !== null && evidenceId !== null
  let label = 'Submit this alibi'
  if (!excuseId && !evidenceId) label = 'Pick an excuse and evidence'
  else if (!excuseId) label = 'Now pick an excuse'
  else if (!evidenceId) label = 'Now pick some evidence'

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2">
        <Row title="Your excuses" cards={view.you.excuses} selected={excuseId} onSelect={setExcuse} tone="bg-excuse text-excuse-foreground" />
        <Row title="Your evidence" cards={view.you.evidence} selected={evidenceId} onSelect={setEvidence} tone="bg-evidence text-evidence-foreground" />
      </div>
      <div className="sticky bottom-3 z-10 rounded-lg border bg-card p-3 shadow-lg">
        <Button
          size="lg"
          className="w-full"
          disabled={!ready || busy || view.paused}
          onClick={() => ready && void send({ type: 'submit', round: view.round, excuseId, evidenceId })}
        >
          {label}
        </Button>
      </div>
    </>
  )
}

interface RowProps {
  title: string
  cards: CardView[]
  selected: string | null
  onSelect: (id: string) => void
  tone: string
}

function Row({ title, cards, selected, onSelect, tone }: RowProps) {
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="mb-2 text-lg font-bold">{title}</h3>
      <div className="grid gap-2">
        {cards.map((c: CardView) => {
          const on = c.id === selected
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(c.id)}
              className={cn(
                'flex min-h-14 items-center justify-between gap-3 rounded-lg px-4 py-3 text-left font-semibold transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                tone,
                on ? 'ring-4 ring-foreground' : 'hover:-translate-y-0.5',
              )}
            >
              {c.text}
              {on && <Check className="h-5 w-5 shrink-0" strokeWidth={3} aria-hidden />}
            </button>
          )
        })}
      </div>
    </section>
  )
}
