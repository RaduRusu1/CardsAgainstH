import { createHash, randomBytes, randomInt } from 'crypto'
import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { applyAction, createGame, GameError, joinGame, upgradeState, viewFor } from '@/lib/game'
import type { Action, GameState, GameView, Player } from '@/lib/game'
import type { GameId } from '@/lib/games'

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 5
const CONNECTED_MS = 40_000
const PRESENCE_WRITE_MS = 10_000
const ROOM_TTL_MS = 24 * 60 * 60 * 1000
const WRITE_ATTEMPTS = 12

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

const rng = (): number => randomInt(0, 2 ** 32) / 2 ** 32
const newId = (): string => randomBytes(9).toString('base64url')
const hash = (token: string): string => createHash('sha256').update(token).digest('hex')

type RoomRow = Prisma.RoomGetPayload<{ include: { presence: true } }>
type PresenceRow = RoomRow['presence'][number]

const stateOf = (room: RoomRow): GameState => upgradeState(room.state as unknown as GameState)
const toJson = (state: GameState): Prisma.InputJsonValue => state as unknown as Prisma.InputJsonValue

async function loadRoom(rawCode: string): Promise<RoomRow> {
  const code = rawCode.toUpperCase()
  const room = /^[A-Z0-9]{5}$/.test(code)
    ? await prisma.room.findUnique({ where: { code }, include: { presence: true } })
    : null
  if (!room) throw new HttpError(404, 'No room with that code. It may have expired.')
  return room
}

function playerFor(state: GameState, token: string | null): Player {
  const tokenHash = token ? hash(token) : null
  const player = state.players.find((p: Player) => p.active && p.tokenHash === tokenHash)
  if (!player) throw new HttpError(401, 'You are not in this room.')
  return player
}

function connectedIds(rows: PresenceRow[]): Set<string> {
  const cutoff = Date.now() - CONNECTED_MS
  return new Set(rows.filter((r: PresenceRow) => r.lastSeen.getTime() > cutoff).map((r: PresenceRow) => r.playerId))
}

async function touch(roomCode: string, playerId: string, rows: PresenceRow[]): Promise<Set<string>> {
  const seen = rows.find((r: PresenceRow) => r.playerId === playerId)?.lastSeen.getTime() ?? 0
  if (Date.now() - seen > PRESENCE_WRITE_MS) {
    const lastSeen = new Date()
    await prisma.presence.upsert({
      where: { roomCode_playerId: { roomCode, playerId } },
      create: { roomCode, playerId, lastSeen },
      update: { lastSeen },
    })
  }
  return connectedIds(rows).add(playerId)
}

/**
 * Read-modify-write guarded by the room version. If someone else saved first the change is
 * recomputed from their result, so simultaneous submissions are never lost.
 */
async function mutate<T>(
  code: string,
  change: (state: GameState, room: RoomRow) => { state: GameState; result: T },
): Promise<{ room: RoomRow; state: GameState; version: number; result: T }> {
  for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt++) {
    const room = await loadRoom(code)
    const { state, result } = change(stateOf(room), room)
    const saved = await prisma.room.updateMany({
      where: { code: room.code, version: room.version },
      data: { state: toJson(state), version: { increment: 1 } },
    })
    if (saved.count === 1) return { room, state, version: room.version + 1, result }
    await new Promise<void>((resolve) => setTimeout(resolve, 15 + Math.random() * 40 * (attempt + 1)))
  }
  throw new HttpError(503, 'The table is busy. Please try again.')
}

export async function createRoom(name: string, game: GameId): Promise<{ token: string; view: GameView }> {
  await prisma.room.deleteMany({ where: { updatedAt: { lt: new Date(Date.now() - ROOM_TTL_MS) } } })
  const token = randomBytes(24).toString('base64url')
  const playerId = newId()
  const state = createGame(playerId, name, hash(token), game)
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
    try {
      await prisma.room.create({
        data: { code, state: toJson(state), presence: { create: { playerId, lastSeen: new Date() } } },
      })
      return { token, view: viewFor(state, playerId, { code, version: 1, connected: new Set([playerId]) }) }
    } catch (error) {
      const collision = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
      if (!collision) throw error
    }
  }
  throw new HttpError(503, 'Could not open a room. Please try again.')
}

export async function joinRoom(
  code: string,
  name: string,
  existingToken: string | null,
): Promise<{ token: string; view: GameView }> {
  const token = existingToken ?? randomBytes(24).toString('base64url')
  const id = newId()
  const { room, state, version, result } = await mutate(code, (current: GameState) => {
    const joined = joinGame(current, { id, name, tokenHash: hash(token) }, rng)
    return { state: joined.state, result: joined.playerId }
  })
  const connected = await touch(room.code, result, room.presence)
  return { token, view: viewFor(state, result, { code: room.code, version, connected }) }
}

export async function readRoom(code: string, token: string | null): Promise<GameView> {
  const room = await loadRoom(code)
  const state = stateOf(room)
  const player = playerFor(state, token)
  const connected = await touch(room.code, player.id, room.presence)
  return viewFor(state, player.id, { code: room.code, version: room.version, connected })
}

export async function actInRoom(code: string, token: string | null, action: Action): Promise<GameView | null> {
  const { room, state, version, result } = await mutate(code, (current: GameState, row: RoomRow) => {
    const player = playerFor(current, token)
    const hostConnected = connectedIds(row.presence).has(current.hostId)
    return { state: applyAction(current, player.id, action, { rng, newId, hostConnected }), result: player.id }
  })
  if (action.type === 'leave') return null
  const connected = await touch(room.code, result, room.presence)
  return viewFor(state, result, { code: room.code, version, connected })
}

export const tokenFrom = (request: Request): string | null => request.headers.get('x-player-token')

/** Runs a route handler and turns known failures into readable JSON errors. */
export async function respond(work: () => Promise<unknown>): Promise<NextResponse> {
  const headers = { 'Cache-Control': 'no-store' }
  try {
    return NextResponse.json(await work(), { headers })
  } catch (error) {
    if (error instanceof GameError) return NextResponse.json({ error: error.message }, { status: 409, headers })
    if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status, headers })
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ error: 'That request was not valid.' }, { status: 400, headers })
    }
    console.error('Room request failed:', error)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500, headers })
  }
}
