/**
 * Rebuilds lib/cards/cah.json from the Pretend You're Xyzzy card dump.
 *   curl -LO https://raw.githubusercontent.com/ajanata/PretendYoureXyzzy/10525012c69c76d902148828ff946545563faf80/cah_cards.sql
 *   node scripts/import-cah-cards.mjs cah_cards.sql
 * The card text is CC BY-NC-SA 3.0. See lib/cards/CAH-LICENSE.md.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const source = process.argv[2]
if (!source) throw new Error('Usage: node scripts/import-cah-cards.mjs <cah_cards.sql>')

const tables = {}
let rows = null
for (const line of readFileSync(source, 'utf8').split('\n')) {
  const start = /^COPY (\w+) \(/.exec(line)
  if (start) rows = tables[start[1]] = []
  else if (line === '\\.') rows = null
  else if (rows) rows.push(line.split('\t'))
}

const entities = {
  reg: '®', trade: '™', amp: '&', ntilde: 'ñ', eacute: 'é', darr: '↓', larr: '←', rarr: '→', lt: '<', gt: '>', pound: '£', quot: '"', nbsp: ' ',
}
function clean(raw) {
  const text = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(\w+);/g, (_, name) => {
      if (!(name in entities)) throw new Error(`Unknown entity &${name}; in: ${raw}`)
      return entities[name]
    })
    .replace(/[ \t]*\n\s*/g, '\n')
    .trim()
  if (!text || text.includes('\\')) throw new Error(`Unexpected card text: ${raw}`)
  return text
}

const members = (table, setId, prefix) =>
  tables[table].filter(([set]) => set === setId).map(([, card]) => Number(card)).sort((a, b) => a - b).map((id) => prefix + id)

const sets = tables.card_set
  .map(([id, , , , name, weight]) => ({ id, name: clean(name), weight: Number(weight) }))
  .sort((a, b) => a.weight - b.weight)
  .map(({ id, name }) => ({
    id: `cah-${id}`,
    name,
    prompts: members('card_set_black_card', id, 'b'),
    answers: members('card_set_white_card', id, 'w'),
  }))
const prompts = Object.fromEntries(
  tables.black_cards.map(([id, draw, pick, text]) => [`b${id}`, { text: clean(text), pick: Number(pick), draw: Number(draw) }]),
)
const answers = Object.fromEntries(tables.white_cards.map(([id, text]) => [`w${id}`, clean(text)]))

writeFileSync(new URL('../lib/cards/cah.json', import.meta.url), `${JSON.stringify({ sets, prompts, answers }, null, 1)}\n`)
console.log(`${sets.length} sets, ${Object.keys(prompts).length} prompts, ${Object.keys(answers).length} answers`)
