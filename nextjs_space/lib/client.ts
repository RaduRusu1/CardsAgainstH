import type { GameView } from '@/lib/game'

export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export interface Seat {
  token: string
  view: GameView
}

export async function request<T>(path: string, token: string | null, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/rooms${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'x-player-token': token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    throw new RequestError(0, 'No connection. Check your network and try again.')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new RequestError(response.status, data?.error ?? 'Something went wrong. Please try again.')
  return data as T
}

/** Storage can be blocked inside an iframe, so every access is allowed to fail. */
function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // The game still works; only rejoin after a reload is lost.
  }
}

const memory = new Map<string, string>()
export const getToken = (code: string): string | null => memory.get(code) ?? read(`alibi:token:${code}`)
export function setToken(code: string, token: string | null): void {
  if (token) memory.set(code, token)
  else memory.delete(code)
  write(`alibi:token:${code}`, token)
}
export const getName = (): string => read('alibi:name') ?? ''
export const setName = (name: string): void => write('alibi:name', name)
export const getLastRoom = (): string | null => read('alibi:last')
export const setLastRoom = (code: string | null): void => write('alibi:last', code)
