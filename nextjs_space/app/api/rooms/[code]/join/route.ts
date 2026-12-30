import { z } from 'zod'
import { joinRoom, respond, tokenFrom } from '@/lib/rooms'

export const dynamic = 'force-dynamic'

const body = z.object({ name: z.string().max(100) })

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return respond(async () => joinRoom(code, body.parse(await request.json()).name, tokenFrom(request)))
}
