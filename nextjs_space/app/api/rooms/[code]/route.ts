import { readRoom, respond, tokenFrom } from '@/lib/rooms'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return respond(async () => ({ view: await readRoom(code, tokenFrom(request)) }))
}
