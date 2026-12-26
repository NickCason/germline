import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run, TUNE, plan } from '../src/game/run.js'
import { Bot, Hammer } from '../src/game/bot.js'
import { field } from '../src/game/path.js'

const F = field(1440, 820), DT = 1 / 60
const rolled = (o = {}) => { const r = new Run({ seed: 11, field: F, gen: 3, ...o }); for (let i = 0; i < 60 * 9; i++) r.step(DT); r.heard(); return r }
const spots = (r, good) => r.chains.flatMap((c) => c.links.map((l, i) => [c.lane, i, l]).filter(([lane, i, l]) => l.s > 3 && !l.doom && l.captive === null && l.kind !== r.now && !!r.foresee(lane, i).length === good))

test('a shot that bursts something reloads at once, one that does not takes a moment', () => {
  const a = rolled(), [lane, i] = spots(a, true)[0]; assert.ok(a.tap(lane, i)); assert.ok(a.reload < 0.4, `reload ${a.reload}`)
  const b = rolled(), [l2, k] = spots(b, false)[0]; assert.ok(b.tap(l2, k)); assert.ok(b.reload > TUNE.dull, `reload ${b.reload}`); assert.ok(b.heard().some((e) => e.type === 'dull')); assert.equal(b.tap(l2, k + 1), false)
})
test('it begins gently, and a new kind and a second chain never come together', () => {
  const g = Array.from({ length: 10 }, (_, i) => plan(i + 1))
  for (let i = 1; i < 10; i++) { assert.ok(g[i].cells > g[i - 1].cells); assert.ok(!(g[i].kinds > g[i - 1].kinds && g[i].arms > 1), `generation ${i + 1}`) }
  assert.ok(g[0].rush < 0.4 && g[0].cells < 50)
})
/** How many generations somebody gets through, over a few lines. */
const far = (make, lines = 5) => { let sum = 0; for (let k = 0; k < lines; k++) { const run = new Run({ seed: 300 + k * 23, field: F }), p = make(run, k + 1); for (let t = 0; t < 1500 && run.state !== 'lost' && run.state !== 'hatched'; t += DT) { p.step(DT); run.step(DT); run.heard() } sum += run.state === 'hatched' ? 11 : run.gen } return sum / lines }
test('hammering one spot is not worth it: whoever aims, however slowly, comes farther', () => {
  const beginner = far((r, s) => new Bot(r, 'beginner', s)), hammer = far((r, s) => new Hammer(r, {}, s)), finger = far((r, s) => new Hammer(r, { touch: true }, s))
  assert.ok(beginner > hammer + 1, `beginner ${beginner}, hammer ${hammer}`); assert.ok(beginner > finger, `beginner ${beginner}, finger ${finger}`)
})
