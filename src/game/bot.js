// Players made of code, to find out whether the game is fair, and to play on the title page.
import { Rng } from './rng.js'
import { aim } from './aim.js'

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

/** Someone who does not aim: keeps the pointer on one spot and presses as fast as they can. spot: 'front', a few cells behind whichever head has come farthest; 'good', where at least the first shot would do something; or a number, that part of the way. often: seconds until the spot is moved. */
export class Hammer {
  constructor(run, { spot = 'front', touch = false, often = 1.5 } = {}, seed = 1) { Object.assign(this, { run, spot, touch, often, rng: new Rng(seed), wait: 1.2, look: 0, lit: null }) }
  step(dt) {
    const { run } = this
    if (run.state === 'divide' || run.state === 'healing') { if ((this.wait -= dt) > -0.4) return; this.wait = 1; return run.state === 'divide' ? run.choose(this.rng.int(run.offer.length)) : run.go() }
    if (run.state !== 'chain' || (this.wait -= dt) > 0) return
    if ((this.look -= dt) < 0) { // every now and then the spot is moved to where it burns
      this.look = this.often
      const c = [...run.chains].filter((c) => c.links.length).sort((a, b) => b.reach - a.reach)[0]
      if (!c) return
      const good = this.spot === 'good' && c.links.findIndex((l, i) => l.s > 3 && !l.doom && l.captive === null && this.rng.chance(0.4) && run.foresee(c.lane, i).length)
      this.at = c.path.at(good > 0 ? c.links[good].s : typeof this.spot === 'string' ? Math.max(3, c.links[Math.min(5, c.links.length - 1)].s) : this.spot * c.path.length, {})
    }
    if (!run.ready || !this.at) return
    this.wait = 0.03
    const spots = [], o = {}
    for (const c of run.chains) c.links.forEach((l, i) => { if (l.s > 0.3 && !l.doom && l.captive === null) { c.path.at(l.s, o); if (Math.abs(o.x - this.at.x) < 2.5 && Math.abs(o.y - this.at.y) < 2.5) spots.push([c.lane, i, o.x, o.y]) } })
    const t = aim(run, spots, [this.at.x, this.at.y], this.touch ? { reach: 2.4, give: 1.05, lit: this.lit } : { lit: this.lit })
    this.lit = t?.n ? t.id : null
    if (t && (t.n || run.chains[t.lane].links[t.i].kind !== run.now)) run.tap(t.lane, t.i)
  }
}
