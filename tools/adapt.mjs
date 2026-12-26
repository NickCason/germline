// Does the other line adapt to how one plays? The same player, with one organ only, many lines: which genes spread, compared with a line that is bred without selection.
import { Run, HATCH, TUNE } from '../src/game/run.js'
import { Bot } from '../src/game/bot.js'
import { field } from '../src/game/path.js'
import { GENES } from '../src/game/strain.js'
Object.assign(TUNE, { slow: 62 }, JSON.parse(process.env.TUNE || '{}'))
const F = field(1440, 820), DT = 1 / 60, lines = +(process.argv[2] || 30)
const play = (organ, blind) => {
  const at = {}
  for (let k = 0; k < lines; k++) {
    const run = new Run({ seed: 500 + k * 13, field: F }), bot = new Bot(run, 'decent', k + 1)
    if (blind) { const was = run.strain.reckon.bind(run.strain); run.strain.reckon = (...a) => { was(...a); run.strain.pool?.forEach((c) => (c.fit = 1)) } }
    for (let t = 0; t < 900 && run.gen < 10 && run.state !== 'lost'; t += DT) {
      if (run.state === 'divide' && organ) { run.offer = [run.brood.has(organ) < (organ === 'drum' ? 1 : 3) ? organ : 'plain', 'plain', 'plain']; run.choose(0) } else if (run.state === 'healing') run.go()
      if (run.brood.healthy < 3) run.brood.add('plain', run.gen)                                         // here nobody dies out: this is about the others
      bot.step(DT); run.step(DT); for (const e of run.heard()) if (e.type === 'generation') for (const g of GENES) ((at[g] ||= {})[e.gen] ||= []).push(run.strain.share[g])
    }
  }
  return Object.fromEntries(GENES.map((g) => [g, (() => { const a = [7, 8, 9].flatMap((i) => at[g]?.[i] || []); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0 })()]))
}
const blind = play(null, true)
console.log('share of each gene in generations 7 to 9, in per cent'.padEnd(20)); console.log(' '.repeat(22) + GENES.map((g) => g.padStart(9)).join(''))
console.log('without selection'.padEnd(22) + GENES.map((g) => (blind[g] * 100).toFixed(0).padStart(9)).join(''))
for (const o of [null, 'sting', 'eater', 'cilia', 'drum', 'gland']) { const r = play(o, false); console.log((o ? 'only ' + o : 'mixed').padEnd(22) + GENES.map((g) => (r[g] * 100).toFixed(0).padStart(9)).join('')) }
