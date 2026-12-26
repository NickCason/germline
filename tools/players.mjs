// Lets players made of code play many lines, and tells how far they come. node tools/players.mjs [lines] [w] [h]
import { Run, HATCH, TUNE } from '../src/game/run.js'
Object.assign(TUNE, JSON.parse(process.env.TUNE || '{}'))
import { Bot, Hammer, PLAYERS } from '../src/game/bot.js'
import { field } from '../src/game/path.js'
const [lines = 40, w = 1440, h = 820] = process.argv.slice(2).map(Number), F = field(w, h), DT = 1 / 60, HAMMER = { hammer: {}, finger: { touch: true }, oneplace: { spot: 0.3 }, hasty: { spot: 'good', often: 0.9 } } // hammer: does not aim at all, but shoots as fast as it goes
for (const name of process.env.P ? process.env.P.split(',') : [...Object.keys(PLAYERS), ...Object.keys(HAMMER), 'nobody']) {
  const end = Array(HATCH + 2).fill(0), times = {}, lost = {}, shots = {}, picks = {}, deep = [0, 0, 0, 0, 0, 0, 0, 0, 0]; let hatched = 0, home = 0, turned = 0, bursts = 0, tags = 0, reach = {}, genes = {}
  for (let k = 0; k < lines; k++) {
    const run = new Run({ seed: 1000 + k * 17, field: F }), bot = name === 'nobody' ? null : HAMMER[name] ? new Hammer(run, HAMMER[name], k + 1) : new Bot(run, name, k + 1); let t0 = 0, far = 0, s0 = 0
    for (let t = 0; t < 1500 && run.state !== 'lost' && run.state !== 'hatched'; t += DT) {
      const g = run.gen; bot?.step(DT); if (!bot && run.state === 'divide') run.choose(0); if (!bot && run.state === 'healing') run.go(); run.step(DT)
      for (const c of run.chains) if (c.links.length) far = Math.max(far, c.reach)
      for (const e of run.heard()) {
        if (e.type === 'quorum') deep[Math.min(8, e.depth)]++
        if (e.type === 'freed') home++
        if (e.type === 'turned') turned++
        if (e.type === 'breach') lost[g] = (lost[g] || 0) + 1
        if (e.type === 'clear' || e.type === 'lost') { (times[g] ||= []).push(run.t - t0); t0 = run.t; (reach[g] ||= []).push(far); far = 0; (shots[g] ||= []).push(run.tags - s0); s0 = run.tags }
        if (e.type === 'grown') picks[e.organ] = (picks[e.organ] || 0) + 1
        if (e.type === 'generation') for (const x in run.strain.share) ((genes[x] ||= {})[e.gen] ||= []).push(run.strain.share[x])
      }
    }
    if (run.state === 'hatched') hatched++; else end[run.gen]++
    bursts += run.burst; tags += run.tags
  }
  if (process.env.SHORT) { const at = [], m = (a) => (a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0); end.forEach((n, g) => { for (let i = 0; i < n; i++) at.push(g) }); for (let i = 0; i < hatched; i++) at.push(11); at.sort((a, b) => a - b); console.log(`${name.padEnd(9)} hatch ${String(Math.round((100 * hatched) / lines)).padStart(3)}%  ends at ${at[Math.floor(lines * 0.25)]}/${at[lines >> 1]}/${at[Math.floor(lines * 0.75)]}  ${(bursts / Math.max(1, tags)).toFixed(2)} a tag  home ${home} of ${home + turned}  breaches ${Array.from({ length: HATCH }, (_, i) => (times[i + 1] ? Math.round((100 * (lost[i + 1] || 0)) / times[i + 1].length) : '-')).join(' ')}  seconds ${Array.from({ length: HATCH }, (_, i) => m(times[i + 1]).toFixed(0)).join(' ')}`); continue }
  const mean = (a) => (a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), row = (f) => Array.from({ length: HATCH }, (_, i) => String(f(i + 1)).padStart(5)).join('')
  console.log(`\n${name}: hatched ${hatched} of ${lines}; ${(bursts / Math.max(1, tags)).toFixed(2)} cells for each tag; ${home} of ${home + turned} captives came home; reactions ${deep.slice(1).map((n, i) => `${i + 1}:${(n / lines).toFixed(1)}`).join(' ')}`)
  console.log('  generation      ' + row((g) => g)); console.log('  lines ended in  ' + row((g) => end[g] || '.')); console.log('  breaches        ' + row((g) => (lost[g] || 0) + '/' + (times[g]?.length || 0)))
  console.log('  seconds         ' + row((g) => mean(times[g]).toFixed(0))); console.log('  furthest reach  ' + row((g) => mean(reach[g]).toFixed(2))); console.log('  tags            ' + row((g) => mean(shots[g]).toFixed(0)))
  if (process.env.GENES) for (const x in genes) console.log('  ' + x.padEnd(16) + row((g) => (mean(genes[x][g]) * 100).toFixed(0) + '%'))
}
