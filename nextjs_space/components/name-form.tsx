'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getLastRoom, getName, getToken, request, RequestError, setLastRoom, setName, setToken } from '@/lib/client'
import type { Seat } from '@/lib/client'
import { GAMES } from '@/lib/games'
import type { GameId } from '@/lib/games'

interface Props {
  /** When set, the form only joins this room. Otherwise it can open a room or join by code. */
  code?: string
  /** The game a new room will play. Joining by code works whatever the room is playing. */
  game?: GameId
  onSeated?: (seat: Seat) => void
}

export function NameForm({ code: fixedCode, game = 'alibi', onSeated }: Props) {
  const router = useRouter()
  const [name, setNameValue] = useState('')
  const [code, setCode] = useState('')
  const [lastRoom, setLast] = useState<string | null>(null)
  const [busy, setBusy] = useState<'create' | 'join' | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setNameValue(getName())
    setLast(getLastRoom())
  }, [])

  async function enter(kind: 'create' | 'join', returnTo?: string) {
    const target = (returnTo ?? fixedCode ?? code).trim().toUpperCase()
    if (!name.trim()) return setError('Enter a nickname first.')
    if (kind === 'join' && target.length !== 5) return setError('Room codes have 5 characters.')
    setBusy(kind)
    setError('')
    try {
      const seat =
        kind === 'create'
          ? await request<Seat>('', null, { name, game })
          : await request<Seat>(`/${encodeURIComponent(target)}/join`, getToken(target), { name })
      setName(name.trim())
      setToken(seat.view.code, seat.token)
      setLastRoom(seat.view.code)
      if (onSeated) onSeated(seat)
      else router.push(`/room/${seat.view.code}`)
    } catch (e) {
      if (returnTo && e instanceof RequestError && e.status === 404) {
        setLastRoom(null)
        setLast(null)
      }
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      setBusy(null)
    }
  }

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={(e: React.FormEvent) => {
        e.preventDefault()
        void enter(fixedCode || code.trim() ? 'join' : 'create')
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="nickname">Your nickname</Label>
        <Input
          id="nickname"
          value={name}
          maxLength={16}
          autoComplete="nickname"
          aria-describedby="form-error"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNameValue(e.target.value)}
        />
      </div>

      {fixedCode ? (
        <Button type="submit" size="lg" loading={busy === 'join'}>Join room {fixedCode}</Button>
      ) : (
        <>
          <Button type="button" size="lg" loading={busy === 'create'} disabled={busy !== null} onClick={() => void enter('create')}>
            Open {game === 'alibi' ? 'an' : 'a'} {GAMES[game].name} room
          </Button>
          <div className="grid gap-1.5 border-t pt-4">
            <Label htmlFor="room-code">Or enter a room code</Label>
            <div className="flex gap-2">
              <Input
                id="room-code"
                value={code}
                maxLength={5}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="font-mono uppercase"
                aria-describedby="form-error"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCode(e.target.value.toUpperCase())}
              />
              <Button type="button" variant="secondary" loading={busy === 'join'} disabled={busy !== null} onClick={() => void enter('join')}>
                Join room
              </Button>
            </div>
          </div>
          {lastRoom && (
            <Button type="button" variant="ghost" disabled={busy !== null} onClick={() => void enter('join', lastRoom)}>
              Return to room {lastRoom}
            </Button>
          )}
        </>
      )}
      <p id="form-error" role="alert" className="min-h-5 text-sm font-medium text-destructive dark:text-evidence">{error}</p>
    </form>
  )
}
