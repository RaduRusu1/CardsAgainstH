import { z } from 'zod'
import { actInRoom, respond, tokenFrom } from '@/lib/rooms'

export const dynamic = 'force-dynamic'

const id = z.string().min(1).max(40)
const round = z.number().int()
const body = z.discriminatedUnion('type', [
  z.object({ type: z.literal('settings'), target: z.number().int(), packs: z.array(id).max(50) }),
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('submit'), round, excuseId: id, evidenceId: id }),
  z.object({ type: z.literal('answer'), round, answerIds: z.array(id).min(1).max(3) }),
  z.object({ type: z.literal('close'), round }),
  z.object({ type: z.literal('pick'), round, submissionId: id }),
  z.object({ type: z.literal('next'), round }),
  z.object({ type: z.literal('skip'), round }),
  z.object({ type: z.literal('remove'), playerId: id }),
  z.object({ type: z.literal('claimHost') }),
  z.object({ type: z.literal('toLobby') }),
  z.object({ type: z.literal('leave') }),
])

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return respond(async () => ({ view: await actInRoom(code, tokenFrom(request), body.parse(await request.json())) }))
}
