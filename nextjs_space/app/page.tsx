import { NameForm } from '@/components/name-form'
import { SiteHeader } from '@/components/site-header'
import { baseSummary, optionalSummaries } from '@/lib/cards'
import type { PackSummary } from '@/lib/cards/types'

const steps = [
  ['Read the incident', 'Each case opens with something ridiculous that has clearly gone wrong.'],
  ['Build your alibi', 'Everyone but the judge secretly pairs one excuse with one piece of evidence.'],
  ['Face the judge', 'Alibis are read without names. The judge picks the funniest and its author scores a point.'],
  ['Pass the gavel', 'The next player judges. First to the target score wins.'],
]

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16">
        <section className="grid items-center gap-8 py-6 lg:grid-cols-[1.25fr_1fr] lg:gap-14 lg:py-12">
          <div>
            <h1 className="text-5xl font-extrabold leading-[0.95] sm:text-7xl">It wasn&apos;t me. Here&apos;s proof.</h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Alibi Club is a party card game about talking your way out of trouble. Get 3 to 10 friends on their own phones or laptops and share a room code.
            </p>
            <div className="mt-8 max-w-xl" aria-label="Example case" role="group">
              <span className="folder-tab">Example case</span>
              <div className="folder">
                <p className="font-display text-2xl font-bold">The town fountain is full of soup.</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <p className="rounded-lg bg-excuse p-4 font-semibold text-excuse-foreground sm:-rotate-1">I was trying to impress a pigeon.</p>
                  <p className="rounded-lg bg-evidence p-4 font-semibold text-evidence-foreground sm:rotate-1">a receipt for forty-one spoons</p>
                </div>
              </div>
            </div>
          </div>
          <div className="panel order-first lg:order-none">
            <h2 className="mb-4 text-2xl font-bold">Take a seat</h2>
            <NameForm />
          </div>
        </section>

        <section className="border-t py-10">
          <h2 className="text-3xl font-bold">How to play</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([title, text]: string[], i: number) => (
              <li key={title}>
                <h3 className="text-lg font-bold">{i + 1}. {title}</h3>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t py-10">
          <h2 className="text-3xl font-bold">The card packs</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Every game uses the base deck of {baseSummary.incidents} incidents, {baseSummary.excuses} excuses and {baseSummary.evidence} pieces of evidence. The host can shuffle in any of these packs, each with 40 more cards.
          </p>
          <ul className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {optionalSummaries.map((p: PackSummary) => (
              <li key={p.id} className="border-t py-3">
                <h3 className="font-bold">{p.name}</h3>
                <p className="text-sm text-muted-foreground">{p.blurb}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  )
}
