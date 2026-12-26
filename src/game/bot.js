// Players made of code, to find out whether the game is fair, and to play on the title page.
import { Rng } from './rng.js'

export const PLAYERS = {
  newcomer: { every: 2.4, wobble: 0.6, miss: 0.2, look: 0, swap: false, choose: 'any' },
  beginner: { every: 1.65, wobble: 0.55, miss: 0.13, look: 0, swap: false, choose: 'any' },
  decent: { every: 1.05, wobble: 0.35, miss: 0.05, look: 1, swap: true, choose: 'some' },
  sharp: { every: 0.68, wobble: 0.2, miss: 0.015, look: 2, swap: true, choose: 'best' }
}
const LIKES = { drum: 9, gland: 7, light: 7, ink: 6, sting: 6, nerve: 6, cilia: 5, jelly: 4, eater: 4, plain: 3 }

export class Bot {
  constructor(run, player, seed = 1) { Object.assign(this, { run, p: PLAYERS[player] || player, rng: new Rng(seed), wait: 1.2 }) }
  /** The best place for a tag, and what it is worth. */
  best(tag) {
    const { run, p, rng } = this
    let out = null
    for (const c of run.chains) {
      const L = c.links, end = c.path.length
      for (let i = 0; i < L.length; i++) {
        const l = L[i]
        if (l.s < 1 || l.doom || l.captive !== null) continue
        const plan = run.foresee(c.lane, i, tag), n = plan.flat().length, near = 1 + Math.max(0, l.s / end - 0.5)
        let worth = p.look === 0 ? (n ? 3 + rng.next() * 3 : 0) : p.look === 1 ? n * near : (n + (plan.length - 1) * 1.6) * near
        if (n && plan.flat().some((j) => L[j].captive !== null)) worth += p.look ? 5 : 1.5             // one of ours is free
        if (!n) { // nothing bursts, but it may prepare something: make two of a kind beside each other
          const k = run.suits(c.lane, i, tag), a = L[i - 1]?.kind === k, b = L[i + 1]?.kind === k
          worth = l.kind === k ? -1 : a || b ? 0.6 + 0.3 * rng.next() : 0.1 * rng.next()
          if (p.look === 2 && L[i - 1] && L[i + 1] && L[i - 1].kind === L[i + 1].kind && L[i - 1].kind === l.kind) worth -= 1
        }
        if (!out || worth > out.worth) out = { lane: c.lane, i, worth, n, id: l.id }
      }
    }
    return out
  }
  step(dt) {
    const { run, p, rng } = this
    if (run.state === 'divide') { if ((this.wait -= dt) > -0.4) return; this.wait = 1; return run.choose(this.pick()) }
    if (run.state === 'healing') { if ((this.wait -= dt) > -0.4) return; this.wait = 1; return run.go() }
    if (run.state !== 'chain' || (this.wait -= dt) > 0 || !run.ready) return
    let b = this.best(run.now)
    if (!b) return
    if (p.swap) { const c = this.best(run.next); if (c && c.worth > b.worth + (p.look > 1 ? 0.8 : 2.4)) { run.swap(); b = c; this.wait += 0.12 } }
    let i = b.i
    if (rng.chance(p.miss)) i = Math.max(0, i + (rng.chance(0.5) ? 1 : -1))
    run.tap(b.lane, i)
    this.wait = p.every * (1 + p.wobble * (rng.next() * 2 - 1))
  }
  pick() {
    const { run, p, rng } = this, o = run.offer
    if (p.choose === 'any') return rng.int(o.length)
    const v = o.map((k) => (LIKES[k] || 1) + (k === 'plain' && run.brood.healthy < 3 ? 6 : 0) + rng.next() * (p.choose === 'some' ? 5 : 1.5))
    return v.indexOf(Math.max(...v))
  }
}
