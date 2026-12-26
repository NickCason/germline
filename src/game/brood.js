// Your line: the cells of the egg, what each of them has become, and what it remembers.

/** What a new cell can become. what: one line for whoever has to choose. most: how many of it make sense. */
export const ORGANS = {
  gland: { name: 'Gland', what: 'Fires tags faster.', most: 3 },
  sting: { name: 'Stinger', what: 'Harpoons one cell near the egg every few seconds.', most: 4 },
  cilia: { name: 'Cilia', what: 'Beat a current that slows the chain on its last lap.', most: 3 },
  eater: { name: 'Eater', what: 'Swallows whoever comes close behind the head.', most: 3 },
  light: { name: 'Light', what: 'A reaction of three or more stops the chain.', most: 3 },
  drum: { name: 'Drum', what: 'When ends slam, pairs beside them burst too.', most: 1 },
  nerve: { name: 'Nerve', what: 'Every sixth tag suits any kind.', most: 3 },
  ink: { name: 'Ink', what: 'Bursts stain: the ends are more often alike.', most: 3 },
  jelly: { name: 'Jelly', what: 'One more coat to bore through.', most: 3 },
  plain: { name: 'Plain cell', what: 'Does nothing yet. It can be lost instead of another.', most: 9 }
}

export class Brood {
  constructor() {
    this.cells = [{ organ: 'gland' }, { organ: 'plain' }, { organ: 'plain' }].map((c, i) => ({ ...c, id: i, wait: 0, numb: 0, lost: false, born: 0 }))
    this.knows = {} // kinds of which two are enough, because one of them got in
    this.coat = 1
  }
  has(organ) { let n = 0; for (const c of this.cells) if (c.organ === organ && !c.lost) n++; return n }
  awake(organ) { return this.cells.filter((c) => c.organ === organ && !c.lost && c.numb <= 0) }
  get coats() { return 1 + this.has('jelly') }
  get healthy() { return this.cells.filter((c) => !c.lost).length }
  add(organ, gen) { const c = { organ, id: this.cells.length, wait: 1, numb: 0, lost: false, born: gen }; this.cells.push(c); this.coat = this.coats; return c }
  /** Three things a new cell could become. The first divisions always offer something that acts by itself. */
  offer(rng, gen) {
    const can = Object.keys(ORGANS).filter((o) => this.has(o) < ORGANS[o].most && !(gen < 2 && (o === 'drum' || o === 'light' || o === 'ink')))
    const out = []
    while (out.length < 3 && can.length) { const o = rng.weighted(can, (k) => (k === 'plain' ? (this.healthy < 3 ? 1.2 : 0.45) : this.has(k) ? 0.75 : 1)); out.push(o); can.splice(can.indexOf(o), 1) }
    return out
  }
  /** One that was lost is back. */
  free(id) { const c = this.cells.find((c) => c.id === id); if (c) (c.lost = false), (c.wait = 1.5); return c }
  /** A cell is lost: a plain one first, then the youngest; the gland that was there from the beginning last of all. */
  lose(kind) {
    const alive = this.cells.filter((c) => !c.lost), c = alive.findLast((c) => c.organ === 'plain') || alive.findLast((c) => c.id > 0) || alive[0]
    if (!c) return null
    c.lost = true; c.kind = kind
    this.coat = Math.min(this.coat, this.coats)
    return c
  }
}
