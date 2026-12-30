import { z } from 'zod'
import { createRoom, respond } from '@/lib/rooms'

export const dynamic = 'force-dynamic'

const body = z.object({ name: z.string().max(100) })

export async function POST(request: Request) {
  return respond(async () => createRoom(body.parse(await request.json()).name))
}
