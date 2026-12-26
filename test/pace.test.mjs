import test from 'node:test'
import assert from 'node:assert/strict'
import { Pace, EARLY } from '../src/pace.js'
/** A card that needs `fixed` ms and `full` ms for a picture at full size, on a display with a beat. */
function play(fixed, full, seconds, { beat = 1000 / 60, late = () => 0, at = 0 } = {}) {
  const p = new Pace(at), changes = []; let t = 0, n = 0
  while (t < seconds * 1000) { const work = fixed + full * p.scale ** 2 + late(t / 1000) + ((n++ * 7919) % 11) / 11 - 0.5, ms = Math.max(beat, work); p.early(work < EARLY); t += ms; if (p.tell(ms)) changes.push([(t / 1000).toFixed(1), p.scale]) }
  return { p, changes }
}
test('a quick card stays sharp', () => { const { p, changes } = play(1, 5, 60); assert.equal(p.scale, 1); assert.equal(changes.length, 0) })
test('a slow start is forgiven', () => { for (const l of [60, 140]) { const { p } = play(1, 5, 60, { late: (t) => (t < 3 ? l : 0) }); assert.equal(p.scale, 1) } })
test('a weak card finds its size and stays there', () => { const { p, changes } = play(2, 30, 240); assert.ok(p.scale < 0.8 && 2 + 30 * p.scale ** 2 < 20, String(p.scale)); assert.ok(changes.length < 7, JSON.stringify(changes)) })
test('a phone that saves power is not a slow phone', () => { const { p, changes } = play(1, 6, 60, { beat: 1000 / 30 }); assert.equal(p.scale, 1); assert.equal(changes.length, 0) })
