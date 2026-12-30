export interface Segment {
  text: string
  answer: boolean
}

const BLANK = /_{2,}/

/**
 * Puts answers into a prompt's blanks, in order. Answers that have no blank to go in come back
 * in `rest`. The full stop that ends most answer cards is dropped when it lands mid-sentence.
 */
export function fillBlanks(prompt: string, answers: string[]): { segments: Segment[]; rest: string[] } {
  const parts = prompt.split(BLANK)
  const segments: Segment[] = []
  parts.forEach((text: string, i: number) => {
    if (text) segments.push({ text, answer: false })
    if (i === parts.length - 1) return
    const answer = answers[i]
    segments.push(answer === undefined ? { text: '____', answer: false } : { text: answer.replace(/([^.])\.$/, '$1'), answer: true })
  })
  return { segments, rest: answers.slice(parts.length - 1) }
}
