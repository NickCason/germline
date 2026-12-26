// One line of yours against one line of theirs, generation by generation. The rules; no picture and no sound. Whatever happens is put into `events` for whoever draws and plays it.
import { Rng } from './rng.js'
import { grooves } from './path.js'
import { Chain, GENE, QUORUM } from './chain.js'
import { Strain } from './strain.js'
import { Brood, ORGANS } from './brood.js'

export const HATCH = 10 // generations until it hatches
/** What generation g is up against: how many cells, how many kinds, how far they roll in at once, how long the head would then take for the whole way if nobody did anything, how many chains. */
export function plan(gen) {
  const step = ((gen - 1) % HATCH) + 1, round = Math.floor((gen - 1) / HATCH), g = step + round * 3   // after each hatching it begins again, not quite so gently
  const soft = 1 - TUNE.soft * Math.max(0, 4 - g) / 3                                                 // it begins gently
  return {
    step, round,
    cells: Math.round((TUNE.cells + TUNE.more * g) * soft),
    kinds: TUNE.kinds[Math.min(g, TUNE.kinds.length) - 1],
    rush: Math.min(0.62, TUNE.rush + 0.012 * g) * soft,
    cross: Math.max(34, TUNE.slow * Math.pow(TUNE.faster, g - 1)) / soft,
    arms: [5, 7, 8, 10].includes(step) || (round > 0 && step === 3) ? 2 : 1
  }
}
/** What lies in the egg of one that has hatched: a new beginning, but it has something of its mother, and it remembers. */
export function heir(old) {
  const b = new Brood(), many = Object.keys(ORGANS).filter((o) => o !== 'plain' && o !== 'gland' && old.has(o)).sort((a, c) => old.has(c) - old.has(a))
  if (many[0]) b.add(many[0], 0)
  for (const k of Object.keys(old.knows).sort((a, c) => old.knows[c] - old.knows[a]).slice(0, 2)) b.knows[k] = 1
  return b
}
/** Found with tools/players.mjs: how far players made of code come. slow: seconds to the egg at first; faster: each generation; spur: how strongly the other line answers to being beaten far out; bite: of those who pour in,
    every so many cost a cell; holds: for how many seconds a captive holds out; dull: seconds more to reload after a shot that bursts nothing, less of it in the first two generations;
    ease: how much weaker a chain is after one that got in, and least: never weaker than that; soft: how much gentler the first three generations are; young: from which generation on a win counts in full. */
export const TUNE = { dull: 1.4, ease: 0.78, least: 0.55, soft: 0.25, young: 5, bite: 12, holds: 30, cells: 46, more: 13, rush: 0.45, slow: 78, faster: 0.94, twin: 0.85, alike: 0.12, kinds: [3, 3, 4, 4, 4, 5, 5, 5, 6], spur: 0.5 }

export class Run {
  constructor({ seed = 1, field, gen = 1, brood = null, strain = null } = {}) {
    this.rng = new Rng(seed)
    Object.assign(this, { seed, field, gen, brood: brood || new Brood(), strain: strain || new Strain(this.rng), events: [], state: 'chain', t: 0, flights: [], burst: 0, best: 0, tags: 0, reload: 0, loading: 0.34, count: 0 })
    this.start()
  }
  grooves() { return grooves(this.field, this.seed * 31 + this.gen, this.plan.arms, this.gen < 2) }
  say(type, o = {}) { this.events.push({ type, ...o }) }

  // -------------------------------------------------- generations

  start() {
    const p = (this.plan = plan(this.gen)), ways = this.grooves()
    // A chain that was beaten far out leaves only its most vigorous cells to breed; one that got through has no need to be.
    const vigour = this.strain.vigour, cells = this.strain.breed(Math.round(p.cells * Math.pow(vigour, 0.7)), p.kinds, this.gen, TUNE.alike)
    this.far = 0
    this._captives(cells)
    this.chains = ways.map((path, lane) => {
      const c = new Chain(path, cells.filter((_, i) => i % ways.length === lane), (path.length / (p.cross * (ways.length > 1 ? TUNE.twin : 1))) * Math.pow(vigour, 0.6), { lane, headKind: this.rng.int(p.kinds), rush: p.rush })
      c.kinds = p.kinds
      return c
    })
    this.state = 'chain'
    this.flights = []
    this.since = 0
    this.brood.coat = this.brood.coats
    this.kinds = p.kinds
    this.now = this._tag(); this.next = this._tag()
    this.say('generation', { gen: this.gen, news: this.strain.news, arms: p.arms, captives: this.carried })
  }
  /** Of the cells you have lost they carry one with them, or two. */
  _captives(cells) {
    const gone = this.brood.cells.filter((c) => c.lost && !c.gone), best = [...gone].sort((a, b) => (b.organ !== 'plain') - (a.organ !== 'plain') || b.id - a.id).slice(0, gone.length > 3 ? 2 : 1)
    best.forEach((c, k) => cells.splice(Math.round(cells.length * (0.30 + 0.28 * k + 0.16 * this.rng.next())), 0, { kind: -1, captive: c.id, holds: TUNE.holds, as: c.kind }))
    this.carried = best.length
  }
  /** Which kind comes next: one that is there, not the same for ever, and more often one of those that have come far. */
  _tag() {
    this.count++
    const nerve = this.brood.awake('nerve').length
    if (nerve && this.count % (7 - nerve) === 0) return -1
    const near = Array(this.kinds).fill(0.35)
    for (const c of this.chains) c.links.forEach((l, i) => { if (l.s > 0 && i < 26 && l.kind >= 0) near[l.kind] += 1 })
    return this.rng.weighted(near.map((_, k) => k), (k) => Math.sqrt(near[k]) * (k === this.now && k === this.next ? 0.15 : k === this.next ? 0.6 : 1))
  }
  swap() { if (this.state === 'chain') { [this.now, this.next] = [this.next, this.now]; this.say('swap') } }

  // -------------------------------------------------- what the player does

  get ready() { return this.state === 'chain' && this.reload <= 0 }
  quorum(kind) { return this.brood.knows[kind] ? 2 : QUORUM }
  /** The kind a tag would give this cell. The white one suits whatever makes the most of it. */
  suits(lane, i, tag = this.now) {
    if (tag >= 0) return tag
    const c = this.chains[lane]
    let best = c.links[i]?.kind ?? 0, most = -1
    for (const j of [i - 1, i + 1]) { const k = c.links[j]?.kind; if (k === undefined || k < 0) continue; const n = c.foresee(i, k, this.quorum(k)).flat().length; if (n > most) (most = n), (best = k) }
    return best
  }
  foresee(lane, i, tag = this.now) { const k = this.suits(lane, i, tag); return this.chains[lane].foresee(i, k, this.quorum(k)) }
  /** Fires the loaded tag at a cell. It flies there, wherever the cell goes. */
  tap(lane, i) {
    const c = this.chains[lane]?.links[i]
    if (!this.ready || !c || c.s < 0 || c.doom || c.captive !== null) return false
    const p = this.chains[lane].path.at(c.s), far = Math.hypot(p.x, p.y), plan = this.foresee(lane, i)
    this.flights.push({ lane, id: c.id, tag: this.now, t: 0, time: 0.10 + far / 95 })
    this.say('fire', { lane, id: c.id, tag: this.now, time: 0.10 + far / 95 })
    this.now = this.next; this.next = this._tag()
    // What bursts something reloads at once. What does not takes a moment: whoever aims has the time anyway, whoever just shoots has to wait. It counts what was to be seen when it was fired.
    const g = Math.max(0, this.brood.awake('gland').length - 1), good = plan.length || plan.cracks
    this.reload = this.loading = [0.34, 0.24, 0.17, 0.13][g] + (good ? 0 : TUNE.dull * Math.min(1, this.gen / 3) * [1, 0.8, 0.65, 0.55][g])
    if (!good) this.say('dull', { lane, id: c.id })
    this.tags++
    return true
  }

  // -------------------------------------------------- time

  step(dt) {
    this.t += dt
    this.reload -= dt
    if (this.state !== 'chain') return
    this.since += dt
    const b = this.brood
    for (const c of b.cells) c.numb = Math.max(0, c.numb - dt)
    for (const f of this.flights) if ((f.t += dt) >= f.time) this._land(f)
    this.flights = this.flights.filter((f) => f.t < f.time)
    let boring = false
    for (const c of this.chains) {
      const L = c.path.length, cilia = b.awake('cilia').length, close = Math.max(0, Math.min(1, (c.head.s - (L - 24)) / 14))
      c.shock = b.awake('drum').length > 0
      if (c.head.alive) c.slow = 1 - close * (1 - [1, 0.70, 0.55, 0.45][cilia])
      if (c.links.length) c.step(dt)
      if (c.head.alive && c.head.s > L - 0.05) { const back = c.head.s - (L - 0.05); c.head.s -= back; c.head.v = Math.min(0, c.head.v); if (c.links.length) { boring = true; this.bored = c } }
      if (c.links.length && c.head.alive) this.far = Math.max(this.far, c.reach)
      this._hear(c)
    }
    this._organs(dt)
    if (boring) {
      b.coat -= dt / 2.4
      if (b.coat <= 0) this._breach(this.bored)
      if (this.state !== 'chain') return
    } else b.coat = Math.min(b.coats, b.coat + dt * 0.06)
    this.boring = boring
    if (this.chains.every((c) => !c.links.length) && !this.flights.length) this._clear()
  }
  _land(f) {
    const c = this.chains[f.lane], i = c.links.findIndex((l) => l.id === f.id)
    if (i < 0) return this.say('miss', { lane: f.lane })
    const k = this.suits(f.lane, i, f.tag)
    c.tag(i, k, this.quorum(k))
  }
  _hear(c) {
    for (const e of c.heard()) {
      e.lane = c.lane
      if (e.type === 'burst') {
        this.burst++
        const i = c.links.findIndex((l) => l.s < e.s), f = c.links[i - 1], r = c.links[i], ink = this.brood.awake('ink').length
        if (ink && f && r && f.kind >= 0 && r.kind >= 0 && f.open && f.kind !== r.kind && !f.doom && !r.doom && !f.inked && this.rng.chance(0.16 * ink)) { f.inked = true; const from = f.kind; f.kind = r.kind; this.say('shift', { lane: c.lane, id: f.id, from, kind: f.kind, ink: true }) }
        if (e.genes & GENE.toxin) { const p = c.path.at(e.s); if (Math.hypot(p.x, p.y) < 7) { const o = this.brood.cells.filter((x) => !x.lost && x.organ !== 'plain' && x.id > 0); if (o.length) { const x = this.rng.pick(o); x.numb = 5; this.say('numb', { cell: x.id }) } } }
      }
      if (e.type === 'freed') this.brood.free(e.cell)
      if (e.type === 'turned') this.brood.cells[e.cell].gone = true
      if (e.type === 'in' && e.n % TUNE.bite === 0) { this._eaten(e.kind); if (this.state !== 'chain') return }
      if (e.type === 'quorum') { this.best = Math.max(this.best, e.depth); const light = this.brood.awake('light').length; if (e.depth === 3 && light) { c.hold = Math.max(c.hold, 1.1 + 0.7 * light); this.say('dazzle', { lane: c.lane }) } }
      this.events.push(e)
    }
  }
  _organs(dt) {
    const b = this.brood, at = (c, i) => c.path.at(c.links[i].s), most = (test) => { let best = null; for (const c of this.chains) for (let i = 0; i < c.links.length; i++) { const l = c.links[i]; if (l.s < 1 || l.doom || l.captive !== null || l.genes & GENE.slime) continue; const p = at(c, i), d = Math.hypot(p.x, p.y); if (test(d, l, i) && (!best || c.path.length - l.s < best.left)) best = { c, i, d, left: c.path.length - l.s, x: p.x, y: p.y } } return best }
    for (const o of b.cells) {
      if (o.lost || o.numb > 0 || (o.wait -= dt) > 0) continue
      if (o.organ === 'sting') { const m = most((d) => d < 9.5); if (m) { o.wait = 3.4; const id = m.c.links[m.i].id; m.c.strike(m.i, 'sting'); this.say('sting', { cell: o.id, lane: m.c.lane, id, x: m.x, y: m.y }) } }
      if (o.organ === 'eater') { const m = most((d, l, i) => d < 5.2); if (m) { o.wait = 2.5; const id = m.c.links[m.i].id; m.c.strike(m.i, 'eaten'); this.say('eat', { cell: o.id, lane: m.c.lane, id, x: m.x, y: m.y }) } }
    }
  }

  // -------------------------------------------------- the end of a chain

  _reckon(through = false) { this.strain.reckon(this.chains.flatMap((c) => c.dead), this.chains.flatMap((c) => c.links), Math.max(...this.chains.map((c) => c.t)), through) }
  _clear() {
    const held = this.chains.every((c) => c.head.alive)
    this.strain.vigour = Math.max(TUNE.least, Math.min(2.4, this.strain.vigour * (held ? 1 + TUNE.spur * Math.min(1, this.gen / TUNE.young) * Math.max(-0.35, (0.82 - this.far) / 0.4) : TUNE.ease)))
    this._reckon()
    this.say('clear', { gen: this.gen, held })
    if (held || this.gen % HATCH === 0) this._divide()
    else this.state = 'healing'                                                    // no new cell this time: it has to close the wound
  }
  /** The head is through. One cell is lost at once, and what is left of the chain pours in after it: every so many cost another. What got in is remembered. */
  _breach(c) {
    const kind = c.headKind, knew = !!this.brood.knows[kind]
    this.brood.knows[kind] = (this.brood.knows[kind] || 0) + 1
    this.say('breach', { lane: c.lane, kind, knew })
    c.enter()
    this._eaten(kind)
  }
  _eaten(kind) {
    const cell = this.brood.lose(kind)
    this.say('eaten', { cell: cell?.id, kind })
    if (cell && this.brood.healthy) return
    this._reckon(true)
    this.state = 'lost'
    this.say('lost', { gen: this.gen })
  }
  /** After something got in: on to the next generation. */
  go() { if (this.state === 'healing') { this.gen++; this.start() } }
  _divide() {
    if (this.gen % HATCH === 0) { this.state = 'hatched'; this.say('hatched'); return }
    this.offer = this.brood.offer(this.rng, this.plan.step)
    this.state = 'divide'
    this.say('divide', { offer: this.offer })
  }
  choose(k) {
    if (this.state !== 'divide' || !this.offer[k]) return
    const c = this.brood.add(this.offer[k], this.gen)
    this.say('grown', { cell: c.id, organ: c.organ })
    this.gen++
    this.start()
  }
  heard() { const e = this.events; this.events = []; return e }
}
export { ORGANS }
