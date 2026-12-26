// The chain: cells one behind the other in a groove, front first. The last one swims and pushes all the others. Between neighbours there is a joint that gives and pulls
// like rubber; so a gap that closes runs through the chain as a wave, and nothing in here says how: it follows from pushing and pulling.
//
// Three alike in a row burst. Where two ends meet and are alike, it goes on.
// A captive is a cell of yours that they carry with them. It is of no kind, nothing can be done to it; but as soon as the cell beside it bursts, it is free.
// It holds out for a while. After that it is one of them.

export const GENE = { wall: 1, shy: 2, anchor: 4, swimmer: 8, divider: 16, slime: 32, toxin: 64 }
export const QUORUM = 3
const DT = 1 / 240
const PULL = 1500 // how hard a joint pulls back when it is stretched
const PUSH = 3000 // and pushes when it is squeezed
const DAMP = 16
const DRAG = 5 // what the water takes, in a second
const CALL = 520 // how strongly two torn ends call each other
const HEAD = 1.32 // the head sits this far in front of the first cell
const FLOOD = 2.2 // how much faster they come once the way is open

let ids = 1
export class Chain {
  /** cells: [{ kind, genes }], front first. */
  constructor(path, cells, speed, { lane = 0, headKind = 0, rush = 0 } = {}) {
    Object.assign(this, { path, speed, lane, headKind, rush: rush * path.length, rolling: rush > 0, events: [], t: 0, rest: 0, hold: 0, slow: 1, killed: 0, inside: 0, total: cells.length })
    this.links = cells.map((c, i) => this._cell(c, -1.6 - HEAD - i, i))
    this.head = { s: -1.6, v: speed, alive: true }
    this.dead = [] // everyone who has lived, for the reckoning afterwards
  }
  _cell({ kind, genes = 0, captive = null, holds = Infinity, as = 0 }, s, ord) {
    return { id: ids++, captive, holds, as, kind, genes, s, v: this.speed, len: 1, walls: genes & GENE.wall ? 1 : 0, open: false, depth: 0, doom: 0, cause: '', ord, tIn: null, tOut: null, like: 0, grip: 0, grow: 6 + ((ord * 7919) % 97) / 10, tagged: -9, wait: 0 }
  }
  get length() { return this.links.length }
  /** How far the head has come: 1 is at the egg. */
  get reach() { return this.head.s / this.path.length }

  // -------------------------------------------------- what belongs together

  /** How many have to be alike. A chain with fewer cells than that bursts when all that is left of it is alike. */
  enough(quorum) { let n = 0; for (const c of this.links) if (!c.doom && c.captive === null && ++n >= quorum) break; return Math.max(1, Math.min(quorum, n)) }

  /** The first and the last of all that are alike and in touch around place i. */
  run(i) {
    const L = this.links, k = L[i].kind
    let a = i, b = i
    if (L[i].doom) return [i, i, 0]
    while (a > 0 && !L[a - 1].open && L[a - 1].kind === k && !L[a - 1].doom) a--
    while (b < L.length - 1 && !L[b].open && L[b + 1].kind === k && !L[b + 1].doom) b++
    return [a, b, b - a + 1]
  }
  /** What would happen if cell i were of this kind: every cell that would go, burst by burst. A rehearsal, for whoever looks before they tap. */
  foresee(i, kind, quorum = QUORUM) {
    const L = this.links, n = L.length, out = [], gone = new Set(), bare = new Set(), torn = new Set(), ends = []
    out.cracks = 0                                                                   // walls that would break; that is something, too
    if (!L[i] || L[i].doom || L[i].captive !== null) return out
    const K = (j) => (j === i ? kind : L[j].kind), before = (j) => { do j--; while (gone.has(j)); return j }, after = (j) => { do j++; while (gone.has(j)); return j }
    const free = (j) => j >= 0 && j < n && !L[j].doom, apart = (f) => torn.has(f) || L[f].open
    const reach = (j) => {
      let l = j, r = j, m = 1, q
      while (free((q = before(l))) && !apart(q) && K(q) === K(j)) (l = q), m++
      while (!apart(r) && free((q = after(r))) && K(q) === K(j)) (r = q), m++
      return [l, r, m]
    }
    const burst = (l, r) => {
      const some = []
      for (let j = l; j <= r; j = after(j)) if (L[j].walls && !bare.has(j)) bare.add(j), out.cracks++; else some.push(j)
      for (const j of some) gone.add(j)
      for (const j of [...some]) for (const c of [before(j), after(j)]) if (free(c) && L[c].captive !== null) gone.add(c), some.push(c)       // a captive beside it goes free
      if (some.length) out.push(some)
      for (const j of some) { const f = before(j), b = after(j); if (free(f) && free(b) && !torn.has(f)) torn.add(f), ends.push([f, b]) }
    }
    const [l, r, m] = reach(i)
    if (m < this.enough(quorum)) return out
    burst(l, r)
    while (ends.length && out.length < 40) {
      const [f, b] = ends.shift()
      if (gone.has(f) || gone.has(b) || after(f) !== b) { torn.delete(f); const g = after(f); if (!gone.has(f) && free(g)) torn.add(f), ends.push([f, g]); continue }
      torn.delete(f)
      if (K(f) === K(b)) { const [x, y] = reach(f); burst(x, y) }
    }
    return out
  }

  // -------------------------------------------------- what is done to it

  /** A cell takes on another kind. Says how many burst because of it. */
  tag(i, kind, quorum = QUORUM) {
    const c = this.links[i]
    if (!c || c.doom || c.captive !== null) return 0
    const was = c.kind
    c.kind = kind; c.tagged = this.t; c.like = 0
    this.events.push({ type: 'tag', id: c.id, from: was, kind })
    const [a, b, n] = this.run(i)
    return n >= this.enough(quorum) ? this.burst(a, b, 'tag', 1, i) : 0
  }
  /** Cells a to b burst, one after the other, from the one that was hit outwards. A wall holds once. */
  burst(a, b, cause, depth, from = (a + b) / 2) {
    let n = 0
    for (let j = a; j <= b; j++) {
      const c = this.links[j]
      if (c.doom) continue
      if (c.walls && cause !== 'eaten') { c.walls--; this.events.push({ type: 'crack', id: c.id }); continue }
      c.doom = 0.085 + Math.abs(j - from) * 0.034; c.cause = cause; c.depth = depth; n++
    }
    if (n) this.events.push({ type: 'quorum', n, depth, cause, kind: this.links[a].kind, s: (this.links[a].s + this.links[b].s) / 2 })
    return n
  }
  /** One cell alone is taken out: stung, eaten. */
  strike(i, cause) {
    const c = this.links[i]
    if (!c || c.captive !== null) return 0
    if (c.doom || c.genes & GENE.slime) { if (!c.doom) this.events.push({ type: 'slip', id: c.id }); return 0 }
    return this.burst(i, i, cause, 1, i)
  }

  // -------------------------------------------------- time

  step(dt) {
    this.rest += dt
    while (this.rest >= DT) { this.rest -= DT; this._step() }
  }
  _step() {
    const L = this.links, H = this.head, n = L.length
    this.t += DT
    if (!n) return
    let swim = 0
    for (const c of L) if (c.genes & GENE.swimmer && c.s > 0) swim++
    if (this.rolling && H.s > this.rush) { this.rolling = false; this.events.push({ type: 'creep' }) }
    const roll = this.rolling ? Math.max(this.speed, Math.min(16, 3 + (this.rush - H.s) * 1.1)) : 0       // it comes in fast, and brakes
    const u = this.hold > 0 ? 0 : Math.max(roll, this.speed * this.slow * (1 + Math.min(0.45, swim * 0.016)))
    this.hold = Math.max(0, this.hold - DT)
    this.u = u
    // forces, joint by joint
    // Everyone who is still in touch with the tail swims along and is hardly squeezed. Whoever is cut off just lies there until the gap has closed.
    const own = u * (this.rolling ? 0.97 : 0.8)
    let with_ = true
    for (let i = n - 1; i >= 0; i--) { const c = L[i]; if (c.open) with_ = false; c.a = -DRAG * (c.v - (with_ ? own : 0)); if (c.open) c.wait += DT }
    const pair = (f, r, rest, ends) => {
      const g = f.s - r.s - rest, dv = f.v - r.v
      let p
      if (ends) p = g > 0 ? CALL * Math.min(1, f.wait * f.wait * 60) * Math.min(1, 0.45 + 0.8 / (1 + g)) : PUSH * g + DAMP * dv      // a breath, then it snaps
      else p = (g > 0 ? PULL : PUSH) * g + DAMP * dv
      f.a -= p; r.a += p
      return g
    }
    H.a = -DRAG * (H.v - (with_ ? own : 0))
    if (H.alive) { const g = H.s - L[0].s - HEAD + 0.5 - L[0].len / 2, p = (g > 0 ? PULL : PUSH) * g + DAMP * (H.v - L[0].v); H.a -= p * 0.6; L[0].a += p }
    for (let i = 0; i < n - 1; i++) {
      const f = L[i], r = L[i + 1], g = pair(f, r, (f.len + r.len) / 2, f.open)
      if (f.open && g < 0.02) this._meet(i)
    }
    // a cell that has let its anchor down does not want to be pulled back
    for (const c of L) if (c.genes & GENE.anchor && c.s > 0) {
      if (c.v < -0.8 && c.grip < 1.2) { c.a -= 46 * c.v; c.grip += DT } else if (c.v > -0.2) c.grip = Math.max(0, c.grip - DT * 0.5)
    }
    if (!H.alive) { L[0].a += 40; H.a = 0; H.v = 0 }                                 // it is being drawn in
    // motion; whoever waits outside, and the very last, swim on whatever happens
    H.v += H.a * DT; H.s += H.v * DT
    for (let i = 0; i < n; i++) {
      const c = L[i]
      if (i === n - 1 || c.s < -4) c.v += (u - c.v) * Math.min(1, DT * 30)
      else c.v += c.a * DT
      c.s += c.v * DT
      if (c.tIn === null && c.s > 0) c.tIn = this.t
      if (c.len < 1) c.len = Math.min(1, c.len + DT * 0.9)
    }
    // the head has got in, and they follow
    while (!H.alive && L.length && L[0].s >= this.path.length - 0.2) { const c = L.shift(); c.tOut = this.t + 14; if (c.captive !== null) { this.events.push({ type: 'freed', id: c.id, cell: c.captive, s: this.path.length - 0.2 }); continue } this.dead.push(c); this.inside++; this.events.push({ type: 'in', id: c.id, kind: c.kind, n: this.inside }) }
    this._live()
    // whose time has come
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i]
      if (!c.doom || (c.doom -= DT) > 0) continue
      this._lose(i)
    }
  }
  /** What the cells do by themselves. */
  _live() {
    const L = this.links
    for (let i = 0; i < L.length; i++) {
      const c = L[i]
      if (c.doom || c.s < 1) continue
      if (c.captive !== null) { if ((c.holds -= DT) < 0) this._turn(i); continue }
      if (c.genes & GENE.shy) {                                                      // does not like to be next to its like, for good reason
        const a = i > 0 && !L[i - 1].open && L[i - 1].kind === c.kind, b = i < L.length - 1 && !c.open && L[i + 1].kind === c.kind
        c.like = a || b ? c.like + DT : 0
        if (c.like > 2.4 && this.kinds > 2) {
          const not = [c.kind, L[i - 1]?.kind, L[i + 1]?.kind], can = []
          for (let k = 0; k < this.kinds; k++) if (!not.includes(k)) can.push(k)
          if (can.length) { const from = c.kind; c.kind = can[(c.id + Math.floor(this.t * 7)) % can.length]; this.events.push({ type: 'shift', id: c.id, from, kind: c.kind }) }
          c.like = 0
        }
      }
      if (c.genes & GENE.divider && L.length < 130 && (c.grow -= DT) < 0) {
        c.grow = 15 + (c.id % 5)
        const d = this._cell({ kind: c.kind, genes: c.genes }, c.s - 0.5, c.ord + 0.5)
        d.len = 0.12; d.v = c.v; d.tIn = this.t; d.walls = 0; d.grow = 17 + (d.id % 7); d.open = c.open; d.depth = c.depth; c.open = false; c.len = 0.72
        L.splice(i + 1, 0, d); this.total++; i++
        this.events.push({ type: 'divide', id: c.id, child: d.id })
      }
    }
  }
  /** Nobody came. It takes on the kind that is in it, unless that would burst at once. */
  _turn(i) {
    const L = this.links, c = L[i], not = [L[i - 1]?.kind, L[i + 1]?.kind], cell = c.captive
    c.kind = [c.as, 0, 1, 2].find((k) => !not.includes(k)); c.captive = null
    this.events.push({ type: 'turned', id: c.id, cell, kind: c.kind, s: c.s })
  }
  _lose(i) {
    const L = this.links, c = L[i], f = L[i - 1]
    c.tOut = this.t
    L.splice(i, 1)
    if (f && i < L.length) { if (!f.open) f.wait = 0; f.open = true; f.depth = Math.max(f.open ? f.depth : 0, c.depth) } else if (f) f.open = false
    for (const x of L.every((x) => x.captive !== null) ? L : [f, L[i]]) if (x && x.captive !== null && !x.doom) { x.doom = 0.14; x.depth = c.depth }
    if (c.captive !== null) return this.events.push({ type: 'freed', id: c.id, cell: c.captive, s: c.s })
    this.dead.push(c)
    this.killed++
    this.events.push({ type: 'burst', id: c.id, kind: c.kind, genes: c.genes, s: c.s, cause: c.cause, depth: c.depth, left: L.length })
  }
  /** The head is through the coat. */
  enter() { this.head.alive = false; this.speed *= FLOOD; this.slow = 1; this.hold = 0 }
  /** Two ends have met. */
  _meet(i) {
    const f = this.links[i], r = this.links[i + 1], speed = r.v - f.v, d = f.depth
    if (f.doom || r.doom) return                                                      // the gap is still growing
    f.open = false; f.depth = 0
    this.events.push({ type: 'slam', s: (f.s + r.s) / 2, speed, depth: d, id: f.id, mass: i + 1 })
    if (f.kind === r.kind) { const [a, b] = this.run(i); this.burst(a, b, 'slam', d + 1, i + 0.5) }
    else if (this.shock) { const [a, , m] = this.run(i), [, q, k] = this.run(i + 1); if (m > 1) this.burst(a, i, 'shock', d + 1, i); if (k > 1) this.burst(i + 1, q, 'shock', d + 1, i + 1) }
    else if (d > 1) this.events.push({ type: 'over', depth: d })
  }
  /** Everything there is to say has been said once. */
  heard() { const e = this.events; this.events = []; return e }
}
