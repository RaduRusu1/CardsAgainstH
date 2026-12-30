import { z } from 'zod'
import { GAME_IDS } from '@/lib/games'
import { createRoom, respond } from '@/lib/rooms'

export const dynamic = 'force-dynamic'

const body = z.object({ name: z.string().max(100), game: z.enum(GAME_IDS).default('alibi') })

export async function POST(request: Request) {
  return respond(async () => {
    const { name, game } = body.parse(await request.json())
    return createRoom(name, game)
  })
}
