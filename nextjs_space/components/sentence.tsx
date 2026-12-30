import { fillBlanks } from '@/lib/sentence'
import type { Segment } from '@/lib/sentence'

/** A CAH prompt with its answers written into the blanks. */
export function Sentence({ prompt, answers }: { prompt: string; answers: string[] }) {
  const { segments, rest } = fillBlanks(prompt, answers)
  return (
    <div className="flex-1 rounded-lg bg-desk p-4 text-lg font-semibold text-desk-foreground">
      <p className="whitespace-pre-line">
        {segments.map((s: Segment, i: number) =>
          s.answer
            ? <mark key={i} className="rounded bg-evidence box-decoration-clone px-1 text-evidence-foreground">{s.text}</mark>
            : <span key={i}>{s.text}</span>,
        )}
      </p>
      {rest.map((text: string, i: number) => (
        <p key={i} className="mt-2 rounded bg-evidence px-3 py-2 text-evidence-foreground">{text}</p>
      ))}
    </div>
  )
}
