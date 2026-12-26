// Puts it together: the slide, the run, whoever plays it, and the line of words under the picture.
import { context } from './gl/gl.js'
import { Slide } from './render/slide.js'
import { Run, HATCH, ORGANS } from './game/run.js'
import { Brood } from './game/brood.js'
import { Strain } from './game/strain.js'
import { field } from './game/path.js'
import { Bot } from './game/bot.js'
import * as W from './ui/words.js'

const $ = (id) => document.getElementById(id), canvas = $('gl'), { min, max, hypot, atan2 } = Math
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('germline.' + k)); v === null ? localStorage.removeItem('germline.' + k) : localStorage.setItem('germline.' + k, JSON.stringify(v)) } catch { return null } }

class App {
  constructor(gl) {
    this.slide = new Slide(gl, canvas)
    this.rate = 1; this.slow = 0
    this.pointer = null; this.press = null; this.queued = null
    this.learned = new Set(store('learned') || [])
    this.scale = 1
    this.layout()
    const old = store('line')
    this.run = old && old.v === 2 ? this.resume(old) : this.fresh()
    this.hands()
    this.tools()
    new ResizeObserver(() => this.layout()).observe(document.body)
    document.body.classList.add('fresh')
    $('lead').innerHTML = this.run.gen > 1 ? `Your line is in its ${W.nth(this.run.gen).toLowerCase()} generation. Theirs too.` : 'Two lines of descent on one slide. One of them is yours.'
    this.say(this.run.gen > 1 ? W.generation(this.run.gen, this.run.strain.news, this.run.plan.arms) : W.HINTS.tap())
    this.titled = true
    if (location.search.includes('watch')) this.watch(new URLSearchParams(location.search).get('watch') || 'sharp') // it plays by itself
  }

  watch(player) { this.titled = false; document.body.classList.remove('fresh'); this.bot = new Bot(this.run, player, (Math.random() * 1e6) | 0) }

  // -------------------------------------------------- lines

  fresh() { store('line', null); return new Run({ seed: (Math.random() * 1e9) | 0, field: this.field }) }
  resume(o) {
    const brood = Object.assign(new Brood(), { cells: o.cells, knows: o.knows }), run = new Run({ seed: o.seed, field: this.field, gen: o.gen, brood })
    run.strain.pool = o.pool; run.strain.share = o.share; run.burst = o.burst; run.best = o.best; run.tags = o.tags
    run.start()
    return run
  }
  keep() { const r = this.run; store('line', r.state === 'lost' ? null : { v: 2, seed: r.seed, gen: r.gen, cells: r.brood.cells.map(({ organ, id, lost, kind, born }) => ({ organ, id, lost, kind, born, wait: 1, numb: 0 })), knows: r.brood.knows, pool: r.strain.pool?.map(({ kind, genes, fit }) => ({ kind, genes, fit: +fit.toFixed(3) })), share: r.strain.share, burst: r.burst, best: r.best, tags: r.tags }) }
  begin() { this.run = this.fresh(); this.slide.brood.clear(); this.page(null); this.slide.iris.to = 2.2; this.slide.want = null; this.over = false; this.say(W.HINTS.tap()) }

  // -------------------------------------------------- the window

  layout() {
    const w = innerWidth, h = innerHeight, strip = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--strip')) || 80
    if (this.w === w && this.h === h && this.was === this.scale) return
    this.w = w; this.h = h; this.was = this.scale
    const f = field(w, h - strip), unit = (h - strip) / f.H, d = min(devicePixelRatio || 1, 2) * this.scale, k = min(1, Math.sqrt(4.6e6 / (w * h * d * d)))
    this.field = f; this.unit = unit
    canvas.width = Math.round(w * d * k); canvas.height = Math.round(h * d * k)
    this.slide.shape(canvas.width, canvas.height, { W: w / unit, H: h / unit, ox: 0, oy: strip / 2 / unit })
    if (this.run) { this.run.field = f; this.rebuild = true }
    this.ruler()
  }
  /** Ten divisions, as in the eyepiece of a microscope: one for each generation until it hatches. */
  ruler() {
    const c = $('scale'), r = c.getBoundingClientRect(), d = devicePixelRatio || 1, k = c.getContext('2d'), g = this.run ? this.run.gen : 1
    c.width = r.width * d; c.height = r.height * d; k.setTransform(d, 0, 0, d, 0, 0)
    const y = 15, X = (i) => 5 + (i / HATCH) * (r.width - 10), at = min(HATCH, g - 1)
    k.lineWidth = 1.2
    for (let i = 0; i <= HATCH * 5; i++) { const big = i % 5 === 0, x = X(i / 5); k.strokeStyle = i / 5 <= at ? '#fff' : '#6d7a7e'; k.beginPath(); k.moveTo(x, y); k.lineTo(x, y + (big ? 13 : 6)); k.stroke() }
    k.beginPath(); k.moveTo(X(0), y); k.lineTo(X(HATCH), y); k.stroke(); k.strokeStyle = '#fff'; k.lineWidth = 3; k.beginPath(); k.moveTo(X(0), y); k.lineTo(X(at), y); k.stroke()
    k.font = '500 14px Literata'; k.textAlign = 'center'; k.fillStyle = '#fff'
    k.fillText(String(g), X(min(HATCH, g) - 0.5), y + 29); if (g < HATCH - 1) { k.fillStyle = '#93a0a4'; k.textAlign = 'right'; k.fillText('hatches', r.width - 1, y + 29) }
  }
  say(html, hold = 0) { if (this.told === html) return; this.told = html; const c = $('caption'); c.style.opacity = 0; clearTimeout(this._c); this._c = setTimeout(() => { c.innerHTML = html; c.style.opacity = 1 }, c.innerHTML ? 180 : 0); this.held = performance.now() + hold * 1000 }
  hint(k) { if (this.learned.has(k)) return; this.learned.add(k); store('learned', [...this.learned]); this.say(W.HINTS[k](), 5) }
  page(html, buttons = []) {
    const p = $('page')
    p.hidden = !html
    if (!html) return p.replaceChildren()
    const d = document.createElement('div'); d.innerHTML = html
    for (const [t, f] of buttons) { const b = document.createElement('button'); b.className = 'go'; b.textContent = t; b.onclick = f; d.append(b) }
    p.replaceChildren(d); p.scrollTop = 0
    d.querySelector('button')?.focus({ preventScroll: true })
  }
  tools() {
    const b = (t, f) => { const e = document.createElement('button'); e.textContent = t; e.onclick = () => f(e); $('tools').append(e); return e }
    b('What is this?', () => this.about())
  }
  about() { if (this.reading) { this.reading = false; return this.page(null) } this.reading = true; this.page(W.about, [['Back to the slide', () => { this.reading = false; this.page(null) }]]) }

  // -------------------------------------------------- hands

  hands() {
    const at = (e) => this.slide.under(e.clientX / this.w, e.clientY / this.h)
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' && !this.press) return; this.pointer = at(e); this.kind = e.pointerType })
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') this.pointer = null })
    canvas.addEventListener('pointerdown', (e) => {
      if (this.titled) { this.titled = false; document.body.classList.remove('fresh') }
      this.pointer = at(e); this.kind = e.pointerType
      if (e.button === 2) return this.run.swap()
      if (this.run.state === 'healing' && this.wait < -1.2) return this.run.go()
      if (hypot(...this.pointer) < 2.2 && this.run.state === 'chain') return this.run.swap()
      if (e.pointerType === 'touch') { this.press = e.pointerId; try { canvas.setPointerCapture(e.pointerId) } catch {} } else this.fire()
    })
    const up = (e) => { if (e.pointerId !== this.press) return; this.press = null; this.pointer = at(e); this.fire(); this.pointer = null }
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', () => { this.press = null; this.pointer = null })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('wheel', (e) => { const n = performance.now(); if (n - (this.wheeled || 0) > 260 && Math.abs(e.deltaY) > 3) { this.wheeled = n; this.run.swap() } }, { passive: true })
    addEventListener('keydown', (e) => {
      if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); this.run.swap() }
      if (this.buds && '123'.includes(e.key)) this.choose(+e.key - 1)
      if (e.key === 'Escape') this.reading ? this.about() : (this.paused = !this.paused)
    })
    addEventListener('visibilitychange', () => { this.last = 0 })
  }
  /** Which cell is meant. The nearest, but among those close by one that would do something. */
  target() {
    const { run, pointer: p } = this
    if (!p || run.state !== 'chain') return null
    const reach = this.kind === 'touch' ? 2.4 : 1.35, give = this.kind === 'touch' ? 0.95 : 0.42
    let best = null
    for (const c of run.chains) c.links.forEach((l, i) => {
      const v = l.vis
      if (!v || l.s < 0.3 || l.doom || v.x === undefined) return
      const d = hypot(v.x - p[0], v.y - p[1])
      if (d > reach) return
      const plan = run.foresee(c.lane, i), n = plan.flat().length, cost = d - (n ? give * min(1, 0.55 + n * 0.09) : 0)
      if (!best || cost < best.cost) best = { cost, lane: c.lane, i, id: l.id, plan, n, x: v.x, y: v.y }
    })
    return best
  }
  fire() { const t = this.target(); if (t) this.queued = { lane: t.lane, id: t.id, t: 0.5 } }

  // -------------------------------------------------- the division

  divide() {
    const { run, slide, w, h } = this, wide = w / h > 1.15, F = slide.field, n = run.offer.length
    const gap = wide ? 6.6 : 4.9, r = wide ? 1.75 : 1.45, X = wide ? [1.2, 1.2 + gap, 1.2 + 2 * gap] : [-gap, 0, gap], y = wide ? -1.1 : 5.4
    this.buds = run.offer.map((organ, i) => ({ organ, x: X[i], y, r, n: i, look: 0 }))
    slide.want = wide ? { x: (X[2] + r - 7.4) / 2 + 0.4, y: 0.9, k: min(F.W / (X[2] + r + 9.6), F.H / 9.5) } : { x: 0, y: 3.9, k: F.W / (3 * gap + 0.8) }
    slide.eggAt = [wide ? -4.4 : 0, 0]
    $('buds').replaceChildren(...this.buds.map((b, i) => { const e = document.createElement('button'), o = ORGANS[b.organ], has = run.brood.has(b.organ); e.className = 'bud'; e.innerHTML = `<b>${has && b.organ !== 'plain' ? 'Another ' + o.name.toLowerCase() : o.name}</b><span>${o.what}</span>`; e.onclick = () => this.choose(i); e.onpointerenter = () => (b.on = true); e.onpointerleave = () => (b.on = false); return e }))
    this.say(`<b>You held it.</b> Your egg divides. What should the new cell become?`)
  }
  choose(k) {
    const b = this.buds?.[k]
    if (!b) return
    this.run.choose(k)
    const c = this.run.brood.cells.at(-1)
    this.slide.brood.set(c.id, { x: b.x - this.slide.eggNow[0], y: b.y - this.slide.eggNow[1], vx: 0, vy: 0, r: b.r * 0.8, grown: 1, act: 1, id: c.id })
    this.buds = null; this.slide.want = null; this.slide.eggAt = [0, 0]
    $('buds').replaceChildren()
  }

  // -------------------------------------------------- what happens

  hear(events) {
    const { run, slide } = this
    for (const e of events) {
      if (e.type === 'generation') { this.keep(); this.ruler(); if (run.gen > 1) this.say(W.generation(e.gen, e.news, e.arms), 4); this.idle = 0 }
      if (e.type === 'quorum' && e.cause === 'tag') { this.idle = 0; if (run.gen === 1) this.hint('gap') }
      if (e.type === 'quorum' && e.depth === 2) this.hint('chain')
      if (e.type === 'swap') this.learned.add('swap')
      if (e.type === 'breach') { this.say(W.breach(), 3); this.slow = 0.9; this.through = e.kind }
      if (e.type === 'clear') { this.slow = 0.7; this.wait = 1.15; if (!e.held) this.say(W.healed(W.FACTS[(store('facts') || 0) % W.FACTS.length]), 9), store('facts', (store('facts') || 0) + 1), (this.wait = 0) }
      if (e.type === 'lost') { this.slow = 2.5; this.keep(); this.ending = 2.2; slide.iris.to = 0.30; this.say('') }
      if (e.type === 'hatched') { store('line', null); this.ending = 1.5 }
    }
  }
  end() {
    const { run } = this, best = max(store('best') || 0, run.gen), told = `They burst ${run.burst.toLocaleString('en')} times under your hands, and the longest reaction had ${run.best} ${run.best === 1 ? 'step' : 'steps'}.`
    store('best', best)
    if (run.state === 'lost') this.page(`<h2>Your line ends in its ${W.nth(run.gen).toLowerCase()} generation.</h2><p>${told}</p>${best > run.gen ? `<p>Once you came as far as the ${W.nth(best).toLowerCase()}.</p>` : ''}`, [['Begin a new line', () => this.begin()]])
    else this.page(`<h2>It hatches.</h2><p>${told}</p>`, [['Begin a new line', () => this.begin()]])
  }

  // -------------------------------------------------- every frame

  frame(real) {
    const { run, slide } = this
    this.slow = max(0, this.slow - real)
    this.rate += ((this.slow > 0 ? 0.3 : 1) - this.rate) * (1 - Math.exp(-real * 9))
    const dt = this.paused || this.reading ? 0 : real * this.rate * (this.titled ? 0.45 : 1)
    if (this.queued && (this.queued.t -= real) > 0) { const q = this.queued, i = run.chains[q.lane]?.links.findIndex((l) => l.id === q.id); if (i >= 0 && run.ready) { run.tap(q.lane, i); this.queued = null } } else this.queued = null
    if (this.bot) { this.bot.run = run; if (run.state === 'divide') { if (this.buds && (this.think = (this.think ?? 2.2) - real) < 0) { this.think = 2.2; this.choose(this.bot.pick()) } } else if (run.state === 'chain') this.bot.step(dt) }
    run.step(dt)
    const heard = run.heard()
    slide.feel(run, heard); this.hear(heard)
    if (this.rebuild) { this.rebuild = false; if (run.state === 'chain') this.refit() }
    // between two chains
    if (run.state === 'divide' && !this.buds && (this.wait -= real) < 0) this.divide()
    if (run.state === 'healing' && (this.wait -= real) < -5.5) run.go()
    if (this.ending > 0 && (this.ending -= real) <= 0) this.end()
    if (run.state === 'chain') { this.idle = (this.idle || 0) + dt; if (this.idle > 7 && run.gen < 3) this.hint('swap'); if (run.boring) this.hint('coat') }
    // looking and aiming
    const t = this.target()
    if (t) slide.aim = atan2(t.y, t.x); else if (this.pointer) slide.aim = atan2(this.pointer[1], this.pointer[0])
    const f = run.flights.at(-1), l = f && run.chains[f.lane].links.find((l) => l.id === f.id)
    if (l?.vis) slide.aim = atan2(l.vis.y, l.vis.x)
    const tokens = []
    if (run.state === 'chain' && !this.titled) {
      if (this.kind === 'mouse' && this.pointer) { const [x, y] = this.pointer, r = min(1, 1 - run.reload / 0.34); tokens.push({ x: x + 0.95, y: y + 0.95, size: 0.78 * (0.6 + 0.4 * max(0, r)), kind: run.now, look: 0.25 }, { x: x + 1.72, y: y + 1.2, size: 0.46, kind: run.next }) }
      else if (this.kind !== 'mouse') { const F = slide.field, y = F.H / 2 + F.oy - 26 / this.unit, x = F.W / 2 - 34 / this.unit, s = 30 / this.unit; tokens.push({ x: x - s * 1.25, y, size: s * 1.15, kind: run.now, look: 0.3 }, { x: x + s * 0.12, y: y + s * 0.12, size: s * 0.7, kind: run.next }) }
    }
    canvas.classList.toggle('aim', this.kind === 'mouse' && run.state === 'chain' && !!this.pointer && !this.titled)
    if (this.buds) for (const b of this.buds) b.look += ((b.on ? 1 : 0) - b.look) * (1 - Math.exp(-real * 10))
    slide.draw(run, max(1e-4, this.paused || this.reading ? real * 0.15 : real * (0.35 + 0.65 * this.rate)), { look: t ? [t.lane, t.n ? t.plan : [[], [], [t.i]]] : null, pointer: this.pointer, buds: this.buds, tokens })
    if (this.buds) [...$('buds').children].forEach((e, i) => { const b = this.buds[i], [u, v] = slide.over(b.x, b.y + b.r + 0.32), k = (this.unit * slide.eye.k * b.r * 2) | 0; e.style.left = u * this.w + 'px'; e.style.top = v * this.h + 'px'; e.style.setProperty('--r', k + 'px'); if (!e.classList.contains('on') && Math.abs(slide.eye.k / slide.want.k - 1) < 0.25) e.classList.add('on') })
  }
  /** The window has changed its shape in the middle of a chain: the same cells on another groove. */
  refit() {
    const { run } = this, was = run.chains.map((c) => c.reach), old = run.chains
    const seed = run.seed, ways = run.grooves()
    old.forEach((c, k) => { const f = ways[k].length / c.path.length, shift = c.head.s * f - c.head.s; c.path = ways[k]; c.head.s += shift; c.speed *= f; c.rush *= f; for (const l of c.links) l.s += shift })
    this.slide.of = null
  }
}

async function start() {
  const gl = context(canvas)
  if (!gl) { $('caption').textContent = 'This slide needs a graphics card, and your browser can’t reach one right now (WebGL 2). Another browser or another device will do.'; return }
  await Promise.race([document.fonts.load('400 40px Literata'), new Promise((r) => setTimeout(r, 2500))])
  const app = (window.app = new App(gl))
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const n = +(sessionStorage.getItem('gl-lost') || 0); if (n < 3) { sessionStorage.setItem('gl-lost', n + 1); setTimeout(() => location.reload(), 700) } })
  let last = performance.now()
  const loop = (now) => {
    requestAnimationFrame(loop)
    if (document.hidden) return (last = now)
    const ms = now - last
    if (ms < 1) return
    last = now
    app.frame(min(ms, 50) / 1000)
  }
  requestAnimationFrame(loop)
}
start()
