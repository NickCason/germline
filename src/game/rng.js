// Chance that can be repeated: the same seed, the same run.
export class Rng {
  constructor(seed = 1) { this.s = (seed >>> 0) || 1 }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(a, b) { return a + (b - a) * this.next() }
  int(n) { return Math.floor(this.next() * n) }
  chance(p) { return this.next() < p }
  pick(a) { return a[this.int(a.length)] }
  /** One of a, each as likely as its weight. */
  weighted(a, w) {
    const all = a.reduce((s, x, i) => s + Math.max(0, w(x, i)), 0)
    let r = this.next() * all
    for (let i = 0; i < a.length; i++) if ((r -= Math.max(0, w(a[i], i))) <= 0) return a[i]
    return a.at(-1)
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }
}
