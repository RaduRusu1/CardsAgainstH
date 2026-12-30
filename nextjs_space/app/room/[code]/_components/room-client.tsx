'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LogOut, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { CahCredit } from '@/components/cah-credit'
import { NameForm } from '@/components/name-form'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { getToken, request, RequestError, setLastRoom } from '@/lib/client'
import type { Seat } from '@/lib/client'
import type { PackSummary } from '@/lib/cards/types'
import type { Action, GameView } from '@/lib/game'
import { GAMES } from '@/lib/games'
import type { GameId } from '@/lib/games'
import { Lobby } from './lobby'
import { Table } from './table'
import { Roster } from './roster'

const POLL_MS = 1500
const HIDDEN_POLL_MS = 10_000

export interface Confirmation {
  title: string
  text: string
  label: string
  action: Action
}
export type Send = (action: Action) => Promise<boolean>

export function RoomClient({ code, packs }: { code: string; packs: Record<GameId, PackSummary[]> }) {
  const router = useRouter()
  const [view, setView] = useState<GameView | null>(null)
  const [status, setStatus] = useState<'loading' | 'join' | 'seated' | 'missing'>('loading')
  const [removed, setRemoved] = useState(false)
  const [offline, setOffline] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const leaving = useRef(false)

  /** Replies can arrive out of order, so an older version never replaces a newer one. */
  const accept = useCallback((next: GameView) => {
    setView((now: GameView | null) => (now && now.you.id === next.you.id && now.version > next.version ? now : next))
  }, [])

  const refresh = useCallback(async () => {
    const token = getToken(code)
    if (!token) return setStatus('join')
    try {
      const { view: next } = await request<{ view: GameView }>(`/${code}`, token)
      if (leaving.current) return
      accept(next)
      setOffline(false)
      setStatus('seated')
    } catch (e) {
      if (leaving.current) return
      const code401 = e instanceof RequestError && e.status === 401
      const gone = e instanceof RequestError && e.status === 404
      if (code401) {
        setRemoved(true)
        setView(null)
        setStatus('join')
      } else if (gone) {
        setLastRoom(null)
        setStatus('missing')
      } else {
        setOffline(true)
      }
    }
  }, [accept, code])

  useEffect(() => {
    if (status === 'join' || status === 'missing') return
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const loop = async () => {
      clearTimeout(timer)
      await refresh()
      clearTimeout(timer)
      if (!stopped) timer = setTimeout(loop, document.hidden ? HIDDEN_POLL_MS : POLL_MS)
    }
    const wake = () => {
      if (!document.hidden) void loop()
    }
    void loop()
    document.addEventListener('visibilitychange', wake)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [refresh, status])

  const send: Send = useCallback(async (action: Action) => {
    setBusy(true)
    if (action.type === 'leave') leaving.current = true
    try {
      const { view: next } = await request<{ view: GameView | null }>(`/${code}/action`, getToken(code), action)
      if (next) accept(next)
      else router.push('/')
      return true
    } catch (e) {
      leaving.current = false
      toast.error(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      void refresh()
      return false
    } finally {
      setBusy(false)
    }
  }, [accept, code, refresh, router])

  async function share() {
    const { name, adult } = GAMES[view?.game ?? 'alibi']
    const title = adult ? `${name} (18+)` : name
    const url = `${window.location.origin}/room/${code}`
    try {
      if (navigator.share) await navigator.share({ title, text: `Join my ${title} room: ${code}`, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.success('Invite link copied')
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return
      toast(`Share this room code: ${code}`, { description: url, duration: 15_000 })
    }
  }

  if (status === 'missing') {
    return (
      <Shell>
        <h1 className="text-3xl font-bold">Room {code} isn&apos;t open</h1>
        <p className="my-4 text-muted-foreground">Check the code, or open a new room. Rooms close after 24 hours without play.</p>
        <Button asChild><Link href="/">Go to the front desk</Link></Button>
      </Shell>
    )
  }
  if (status === 'join') {
    return (
      <Shell>
        <h1 className="mb-2 text-3xl font-bold">Join room {code}</h1>
        <p className="mb-5 text-muted-foreground">
          {removed ? 'You are no longer seated in this room. You can join again below.' : 'Pick a nickname and you\'re in.'}
        </p>
        <NameForm
          code={code}
          onSeated={(seat: Seat) => {
            setRemoved(false)
            setView(seat.view)
            setStatus('seated')
          }}
        />
      </Shell>
    )
  }
  if (!view) {
    return (
      <Shell>
        <p role="status">{offline ? 'Can\'t reach the room. Trying again…' : `Opening room ${code}…`}</p>
      </Shell>
    )
  }

  const inGame = view.phase !== 'lobby'
  return (
    <>
      <SiteHeader>
        <Button variant="outline" onClick={() => void share()} aria-label={`Share room ${code}`}>
          <Share2 aria-hidden /> <span className="font-mono">{code}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Leave room"
          onClick={() => setConfirmation({
            title: 'Leave this room?',
            text: inGame ? 'Your score is kept if you come back on this device before the game ends.' : 'You can join again with the room code.',
            label: 'Leave room',
            action: { type: 'leave' },
          })}
        >
          <LogOut aria-hidden />
        </Button>
      </SiteHeader>
      <main className="mx-auto w-full max-w-6xl px-4 pb-28">
        {offline && <p role="alert" className="mb-3 rounded-lg bg-evidence px-4 py-2 font-medium text-evidence-foreground">Connection lost. Trying to get back in…</p>}
        <p role="status" className={view.notice ? 'mb-3 text-sm text-muted-foreground' : 'sr-only'}>{view.notice ?? ''}</p>
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_17rem]">
          {inGame
            ? <Table key={`${view.phase}-${view.round}`} view={view} busy={busy} send={send} />
            : <Lobby view={view} packs={packs[view.game]} busy={busy} send={send} onShare={() => void share()} />}
          <Roster view={view} busy={busy} send={send} confirm={setConfirmation} />
        </div>
        {view.game === 'cah' && <div className="mt-10 border-t pt-6"><CahCredit /></div>}
      </main>
      <AlertDialog open={confirmation !== null} onOpenChange={(open: boolean) => !open && setConfirmation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirmation?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmation && void send(confirmation.action)}>{confirmation?.label}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-4 py-8"><div className="panel">{children}</div></main>
    </>
  )
}
