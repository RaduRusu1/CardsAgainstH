import type { Metadata } from 'next'
import { optionalSummaries } from '@/lib/cards'
import { RoomClient } from './_components/room-client'

interface Props {
  params: Promise<{ code: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  return { title: `Room ${code.toUpperCase()} | Alibi Club`, robots: { index: false } }
}

export default async function RoomPage({ params }: Props) {
  const { code } = await params
  return <RoomClient code={code.toUpperCase()} packs={optionalSummaries} />
}
