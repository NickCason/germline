// The other line. Every chain descends from the one before: whoever lived longer than its neighbours has more children, and children are nearly like their parents.
// Nothing in here knows how you play. What you do decides who dies first, and that is enough.
import { GENE } from './chain.js'

export const GENES = Object.keys(GENE)
const SINCE = { swimmer: 2, wall: 2, shy: 3, slime: 3, anchor: 4, divider: 4, toxin: 5 } // from which generation on a gene may turn up
const MOST = 2 // genes one cell can carry

export class Strain {
  constructor(rng) { Object.assign(this, { rng, pool: null, share: {}, was: {}, news: null, causes: {}, vigour: 1 }) }

  /** The next chain: n cells of so many kinds. */
  breed(n, kinds, gen, near = 0.2) {
    const { rng } = this, cells = [], pool = this.pool && this.pool.length ? this.pool : null
    const fresh = GENES.filter((g) => SINCE[g] <= gen && !(this.share[g] > 0.02)), born = gen > 1 && fresh.length ? [rng.pick(fresh), gen > 5 ? rng.pick(fresh) : null] : []
    const cap = Math.min(0.72, 0.05 + 0.075 * gen)
    let last = -1, alike = 0
    for (let i = 0; i < n; i++) {
      const p = pool ? rng.weighted(pool, (c) => c.fit) : null
      let genes = p ? p.genes : 0
      for (const g of GENES) if (genes & GENE[g] && rng.chance(0.05)) genes &= ~GENE[g]
      for (const g of born) if (g && rng.chance(0.10)) genes |= GENE[g]
      if (rng.chance(0.015) && gen > 2) { const g = rng.pick(GENES); if (SINCE[g] <= gen) genes |= GENE[g] }
      while (bits(genes) > MOST) genes &= ~GENE[rng.pick(GENES)]
      // neighbours are often of a kind; more than three of them never are, for that would burst by itself
      let kind = rng.chance(near) && last >= 0 ? last : p && rng.chance(0.35) && p.kind < kinds ? p.kind : rng.int(kinds)
      if (kind === last && ++alike >= 2) { kind = (kind + 1 + rng.int(kinds - 1)) % kinds; alike = 0 } else if (kind !== last) alike = 0
      last = kind
      cells.push({ kind, genes })
    }
    // there is a limit to how many can afford to be special
    let special = cells.filter((c) => c.genes)
    rng.shuffle(special)
    while (special.length > cap * n) special.pop().genes = 0
    this.was = this.share
    this.share = Object.fromEntries(GENES.map((g) => [g, cells.filter((c) => c.genes & GENE[g]).length / n]))
    const rise = GENES.map((g) => [g, this.share[g] - (this.was[g] || 0)]).sort((a, b) => b[1] - a[1])[0]
    this.news = rise[1] > 0.045 ? { gene: rise[0], share: this.share[rise[0]], was: this.was[rise[0]] || 0, new: !(this.was[rise[0]] > 0.02) } : null
    return cells
  }

  /** Who lived how long, compared with those who came in at the same time. Whoever got through has done best of all. */
  reckon(dead, alive, now, through) {
    const all = [...dead, ...alive].filter((c) => c.tIn !== null && c.captive === null).sort((a, b) => a.ord - b.ord)
    for (const c of all) c.life = (c.tOut ?? now + (through ? 14 : 0)) - c.tIn + 2
    for (let i = 0; i < all.length; i++) {
      let s = 0, n = 0
      for (let j = Math.max(0, i - 7); j <= Math.min(all.length - 1, i + 7); j++) (s += all[j].life), n++
      all[i].fit = Math.pow(all[i].life / (s / n), 3)
    }
    this.causes = {}
    for (const c of dead) this.causes[c.cause] = (this.causes[c.cause] || 0) + 1
    if (all.length > 6) this.pool = all.map(({ kind, genes, fit }) => ({ kind, genes, fit }))
  }
}
const bits = (n) => { let c = 0; while (n) (c += n & 1), (n >>= 1); return c }
