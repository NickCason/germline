import test from 'node:test'
import assert from 'node:assert/strict'
import { Chain, GENE } from '../src/game/chain.js'
import { field, grooves } from '../src/game/path.js'
const groove = grooves(field(1440, 820), 3)[0]
const make = (word, speed = 1.5, genes = {}) => { const c = new Chain(groove, [...word].map((k, i) => (k === '*' ? { kind: -1, captive: 7 } : { kind: 'abcde'.indexOf(k), genes: genes[i] || 0 })), speed); c.kinds = 5; return c }
const word = (c) => c.links.map((l) => (l.captive !== null ? '*' : 'abcde'[l.kind])).join('')
const go = (c, s, each) => { for (let i = 0; i < s * 60; i++) { c.step(1 / 60); each?.(i / 60) } return c }
const inside = (c) => { while (c.links.at(-1).s < 6) c.step(1 / 60); c.heard(); return c }

test('left alone the chain moves at the speed of its last cell, squeezed a little, more so towards the tail', () => {
  const c = inside(make('ab'.repeat(20))), h = c.head.s
  go(c, 4)
  assert.ok(Math.abs((c.head.s - h) / 4 - 1.5) < 0.05, `speed ${(c.head.s - h) / 4}`)
  const gap = (i) => c.links[i].s - c.links[i + 1].s
  assert.ok(gap(0) > 0.9 && gap(38) > 0.8 && gap(38) < gap(0), `gaps ${gap(0)} ${gap(38)}`)
})
test('three alike burst, two do not', () => {
  const c = inside(make('abcabcaabcab'))
  c.tag(8, 2); assert.equal(word(c), 'abcabcaaccab'); go(c, 0.5); assert.equal(c.length, 12)
  c.tag(8, 0); go(c, 0.4); assert.equal(word(c), 'abcabccab'.slice(0, 6) + 'cab')
})
test('the gap pulls the front back, the tail goes on', () => {
  const c = inside(make('abcdabcdabcaadabcdabcdabcdabcd')), h = c.head.s, t = c.links.at(-1).s
  c.tag(13, 0); go(c, 1.6)
  assert.equal(c.length, 26)
  assert.ok(c.head.s < h + 1.5 * 1.6 - 2.2, `head ${c.head.s - h}`)
  assert.ok(Math.abs(c.links.at(-1).s - t - 1.5 * 1.6) < 0.1)
})
test('ends that meet alike go on, and again', () => {
  const c = inside(make('dcbbaaaabbce'.replace('aaaa', 'aada'))), seen = []
  c.tag(6, 0); go(c, 3, () => c.heard().forEach((e) => e.type === 'quorum' && seen.push([e.depth, e.n])))
  assert.equal(word(c), 'de'); assert.deepEqual(seen, [[1, 4], [2, 4], [3, 2]])
})
test('what is foretold is what happens', () => {
  let said = 0, big = 0
  for (let seed = 1; seed < 160; seed++) {
    let s = seed * 7919; const r = (n) => ((s = (s * 48271) % 2147483647) % n)
    const w = Array.from({ length: 24 }, () => 'abc'[r(3)]).join(''), genes = {}; for (let i = 0; i < 24; i++) if (!r(9)) genes[i] = GENE.wall
    let v = w; if (r(2)) { const at = 3 + r(18); v = w.slice(0, at) + '*' + w.slice(at + 1) }
    const c = inside(make(v, 1.5, genes)), i = 2 + r(20), k = r(3), plan = c.foresee(i, k), ids = plan.flat().map((j) => c.links[j].id).sort((a, b) => a - b), gone = []
    c.tag(i, k); go(c, 6, () => c.heard().forEach((e) => (e.type === 'burst' || e.type === 'freed') && gone.push(e.id)))
    assert.deepEqual(gone.sort((a, b) => a - b), ids, `${v} at ${i} with ${'abc'[k]}, walls ${Object.keys(genes)}`)
    said++; big = Math.max(big, plan.length)
  }
  assert.ok(big >= 3, `longest reaction ${big}`)
})
test('a wall holds once', () => {
  const c = inside(make('bbaaabbcc', 1.5, { 3: GENE.wall }))
  const n = c.tag(2, 0); go(c, 1); assert.equal(n, 2); assert.equal(word(c), 'bbabbcc'); assert.equal(c.links[2].walls, 0)
  const d = inside(make('dbaacbd', 1.5, { 2: GENE.wall }))
  d.tag(4, 0); go(d, 1.5); assert.equal(word(d), 'dbabd'); assert.equal(d.links[2].walls, 0)
})
test('a wave runs through the chain and dies: nothing trembles for ever, nobody changes places', () => {
  const c = inside(make('abcde'.repeat(12)))
  for (let k = 0; k < 6; k++) { const i = 10 + k * 6; c.tag(i, c.links[i - 1].kind); c.tag(i + 1, c.links[i - 1].kind); go(c, 0.7, () => { for (let j = 1; j < c.length; j++) assert.ok(c.links[j - 1].s - c.links[j].s > 0.3, 'out of order') }) }
  go(c, 8); for (const l of c.links) assert.ok(Math.abs(l.v - 1.5) < 0.03, `still moving at ${l.v}`)
})
test('shy cells avoid their like, dividers multiply, slime makes stings slip', () => {
  const c = inside(make('aabcd', 1, { 1: GENE.shy })); go(c, 3); assert.notEqual(c.links[1].kind, 0)
  const d = inside(make('abcdabcd', 1, { 3: GENE.divider })); go(d, 16); assert.ok(d.length > 8); assert.equal(d.links.filter((l) => l.kind === 3).length, d.length - 6)
  const e = inside(make('abcde', 1, { 2: GENE.slime })); assert.equal(e.strike(2, 'sting'), 0); assert.equal(e.strike(1, 'sting'), 1)
})
test('the last two burst when they are alike, the very last at any tag', () => {
  const c = inside(make('ab', 1)); assert.equal(c.foresee(0, 1).flat().length, 2); c.tag(0, 1); go(c, 1); assert.equal(c.length, 0)
  const d = inside(make('a', 1)); d.tag(0, 3); go(d, 1); assert.equal(d.length, 0)
})
test('a captive goes free when the cell beside it bursts, and what comes after goes on', () => {
  const c = inside(make('dbcaa*bcd')), free = []
  c.tag(2, 0); go(c, 2, () => c.heard().forEach((e) => e.type === 'freed' && free.push(e.cell)))
  assert.deepEqual(free, [7]); assert.equal(word(c), 'dcd')                          // b and b met across the gap
  const d = inside(make('ab*', 1)); d.tag(0, 1); go(d, 2); assert.equal(d.length, 0)  // nobody is left behind
  const e = inside(make('ab*cd', 1)); assert.equal(e.tag(2, 1), 0); assert.equal(e.strike(2, 'eaten'), 0); assert.equal(word(e), 'ab*cd')
})
test('a captive holds out for a while, then it is one of them, and nothing bursts because of it', () => {
  const c = inside(make('ab*bca', 1)), at = c.links.findIndex((l) => l.captive !== null)
  c.links[at].holds = 1; c.links[at].as = 1
  go(c, 1.2); assert.equal(c.links[at].captive, null); assert.ok(![1, -1].includes(c.links[at].kind)); assert.equal(c.length, 6)
  assert.deepEqual(c.heard().filter((e) => e.type === 'turned').map((e) => e.cell), [7])
})
