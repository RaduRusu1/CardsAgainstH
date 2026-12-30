import { GamePicker } from '@/components/game-picker'
import { SiteHeader } from '@/components/site-header'
import { baseSummary, summariesFor } from '@/lib/cards'

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16">
        <GamePicker packs={summariesFor} base={baseSummary} />
      </main>
    </>
  )
}
