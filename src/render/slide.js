// Draws the slide: the water, the chain, the egg, and what flies between them. It looks at the run and never changes it.
import { Program, texture, target, bind, QUAD } from '../gl/gl.js'
import { Fluid } from './fluid.js'
import * as S from './shaders.js'
import { EGG } from '../game/path.js'
import { TUNE } from '../game/run.js'
import { Medusa } from './medusa.js'

const ORGAN = ['plain', 'gland', 'sting', 'cilia', 'eater', 'light', 'drum', 'nerve', 'ink', 'jelly']
export const KIND = [[0.42, 1, 0.1], [1, 0.46, 0.055], [0.07, 0.78, 1], [1, 0.13, 0.3], [0.46, 0.27, 1], [0.7, 0.78, 0.86]]
const CELLS = 400, BITS = 1400, THREADS = 4000, DUST = 48, WARM = [1, 0.8, 0.5]
// Every generation lies on another part of the slide, in another light: from the blue of the first to the gold in which it hatches.
const LIGHT = [[0.85, 1.0, 1.15], [0.75, 1.15, 1.05], [0.8, 1.3, 0.8], [1.2, 1.2, 0.62], [1.55, 1.0, 0.55], [1.7, 0.78, 0.62], [1.5, 0.7, 1.05], [1.0, 0.75, 1.6], [0.7, 0.95, 1.8], [1.9, 1.35, 0.6]], GRAIN = [0.21, 0.17, 0.26, 0.2, 0.31, 0.16, 0.24, 0.35, 0.19, 0.14]
const { min, max, abs, sin, cos, atan2, hypot, PI, exp, random } = Math, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x))

export class Slide {
  /** Everything the card has to compile first. */
  static programs(gl) {
    const P = (v, f, n) => new Program(gl, v, f, n)
    return { water: Fluid.programs(gl), cell: P(S.CELL_V, S.CELL_F, 'cell'), head: P(S.HEAD_V, S.HEAD_F, 'head'), egg: P(S.EGG_V, S.EGG_F, 'egg'), bit: P(S.BIT_V, S.BIT_F, 'bit'), thread: P(S.THREAD_V, S.THREAD_F, 'thread'), deep: P(QUAD, S.DEEP_F, 'deep'), way: P(S.WAY_V, S.WAY_F, 'way'), dustStep: P(QUAD, S.DUST_STEP_F, 'dustStep'), dust: P(S.DUST_V, S.DUST_F, 'dust'), down: P(QUAD, S.DOWN_F, 'down'), up: P(QUAD, S.UP_F, 'up'), last: P(QUAD, S.LAST_F, 'last'), copy: P(QUAD, S.COPY_F, 'copy'), strand: P(S.THREAD_V, S.STRAND_F, 'strand'), medusa: Medusa.program(gl) }
  }
  constructor(gl, canvas, programs = Slide.programs(gl)) {
    Object.assign(this, { gl, canvas, t: 0, bits: [], threads: [], homing: [], shake: 0, flash: [0, 0, 0], beat: 0, iris: { x: 0.5, y: 0.5, r: 0.02, soft: 0.004, to: 2.2 }, gaze: [0, 0], eye: { x: 0, y: 0, k: 1 }, want: null, eggAt: [0, 0], eggNow: [0, 0], tint: [...LIGHT[0]], grain: GRAIN[0], fear: 0, shown: 0, cells: new Float32Array(CELLS * 16), small: new Float32Array(BITS * 8), lines: new Float32Array(THREADS * 8), aim: 0, spikes: 26, dim: 1 })
    const { water, ...rest } = programs
    this.p = rest
    this.kin = [] // those who hatched before: they drift far below, out of focus
    this.child = null // the one that is hatching now
    this.album = null // all of them at once, instead of everything else
    this.fluid = new Fluid(gl, water)
    this.none = gl.createVertexArray()
    this.vCell = this._vao(this.cells.byteLength, [4, 4, 4, 4], 1); this.vBit = this._vao(this.small.byteLength, [4, 4], 1); this.vLine = this._vao(this.lines.byteLength, [4, 4], 1)
    const d = new Float32Array(DUST * DUST * 4); for (let i = 0; i < d.length; i += 4) { d[i] = random(); d[i + 1] = random(); d[i + 2] = random() < 0.72 ? (random() - 0.5) * 0.3 : (random() < 0.5 ? -1 : 1) * (0.35 + random() * 0.65); d[i + 3] = random() }
    this.dust = [0, 1].map((i) => texture(gl, DUST, DUST, 'rgba32f', { data: d })); this.dustF = this.dust.map((t) => target(gl, [t]))
    this.brood = new Map()
  }
  _vao(bytes, sizes, div) {
    const { gl } = this, vao = gl.createVertexArray(), buf = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b, 0) * 4
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW)
    let at = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); if (div) gl.vertexAttribDivisor(i, div); at += n * 4 })
    gl.bindVertexArray(null)
    return { vao, buf }
  }
  /** The window: its size in pixels, and the whole of it in cells: W, H, and where its middle lies seen from the egg. */
  shape(w, h, field) {
    const { gl } = this
    if (this.hdr) { for (const x of [this.hdr, this.far, ...this.low, ...this.high]) (gl.deleteTexture(x.t.t), gl.deleteFramebuffer(x.f.f)) }
    this.w = w; this.h = h
    const make = (w, h, f) => { const t = texture(gl, w, h, f, { linear: true }); return { t, f: target(gl, [t]) } }
    this.hdr = make(w, h, 'rgba16f'); this.low = []; this.high = []; this.far = make(Math.ceil(w / 3), Math.ceil(h / 3), 'r11f')       // the empty water is soft: a third of the size will do
    let a = w, b = h
    for (let i = 0; i < 6 && min(a, b) > 12; i++) { a = max(2, a >> 1); b = max(2, b >> 1); this.low.push(make(a, b, 'r11f')) }
    this.high = this.low.slice(0, -1).map((l) => make(l.t.w, l.t.h, 'r11f'))
    const F = this.field
    if (F && F.W === field.W && F.H === field.H && F.ox === field.ox && F.oy === field.oy) return       // only the picture has become coarser or finer: water, camera and groove stay as they are
    this.field = field
    this.fluid.shape(field.W, field.H, 6.5)
    this.fluid.box = [(-(field.ox || 0) * 2) / field.W, (-(field.oy || 0) * 2) / field.H, 2 / field.W, 2 / field.H]
    this.home = { x: field.ox || 0, y: field.oy || 0, k: 1 }; this.eye = { ...this.home }
    this.of = null // the groove has to be laid anew
  }
  /** From a place on the screen (0..1) to a place in the field. */
  under(u, v) { const { W, H } = this.field, c = this.eye; return [((u - 0.5) * W) / c.k + c.x, ((v - 0.5) * H) / c.k + c.y] }
  /** And back: from the field to the screen. */
  over(x, y) { const { W, H } = this.field, c = this.eye; return [((x - c.x) * c.k) / W + 0.5, ((y - c.y) * c.k) / H + 0.5] }

  // -------------------------------------------------- the groove, once for every chain

  _groove(run) {
    const { gl } = this
    if (this.ways) for (const w of this.ways) (gl.deleteBuffer(w.buf), gl.deleteVertexArray(w.vao))
    this.of = run.chains
    this.ways = run.chains.map((c) => {
      const n = Math.ceil(c.path.length / 0.25), d = new Float32Array((n + 1) * 8), o = {}
      for (let i = 0; i <= n; i++) { const s = min(c.path.length, i * 0.25); c.path.at(s, o); const x = -sin(o.a), y = cos(o.a), l = o.k < 0 ? min(0.72, 0.8 / -o.k) : 0.72, r = o.k > 0 ? min(0.72, 0.8 / o.k) : 0.72; d.set([o.x - x * l, o.y - y * l, -1, s, o.x + x * r, o.y + y * r, 1, s], i * 8) }
      const v = this._vao(d.byteLength, [4], 0); gl.bindBuffer(gl.ARRAY_BUFFER, v.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d)
      return { ...v, n: (n + 1) * 2 }
    })
    this.shown = 0
  }

  // -------------------------------------------------- what happens is felt

  bit(x, y, o = {}) { if (this.bits.length < BITS) this.bits.push({ x, y, vx: 0, vy: 0, a: random() * 6.28, va: 0, size: 0.1, grow: 0, kind: 0, sort: 2, t: 0, life: 1, drag: 3, n: random(), ...o }) }
  burst(x, y, kind, a, depth = 1, big = 1) {
    const C = KIND[kind], s = 0.55 + 0.12 * depth
    this.fluid.stir(x, y, 0.62, { out: 5.2 * big, whirl: (random() - 0.5) * 7, stain: C.map((c) => c * s * 0.85) })
    this.fluid.stir(x, y, 0.28, { stain: C.map((c) => (c * 0.4 + 0.6) * s * 0.8) })
    for (let i = 0; i < 5; i++) { const b = a + (i / 5) * 6.283 + random() * 0.5, v = 3.2 + random() * 3; this.bit(x + cos(b) * 0.3, y + sin(b) * 0.3, { vx: cos(b) * v, vy: sin(b) * v, a: b, va: (random() - 0.5) * 9, size: 0.34 + random() * 0.14, grow: 0.25, kind, sort: 1, life: 0.42 + random() * 0.3, drag: 5 }) }
    for (let i = 0; i < 7; i++) { const b = random() * 6.283, v = 1 + random() * 6; this.bit(x, y, { vx: cos(b) * v, vy: sin(b) * v, size: 0.07 + random() * 0.12, kind, sort: 2, life: 0.5 + random() * 0.9, drag: 3.6 }) }
    this.bit(x, y, { size: 1.15 + 0.12 * depth, kind, sort: 3, life: 0.34 })
  }
  feel(run, events) {
    for (const e of events) {
      const c = run.chains[e.lane], o = {}
      if (e.type === 'burst') { c.path.at(e.s, o); this.burst(o.x, o.y, e.kind, o.a, e.depth); this.shake = min(1, this.shake + 0.05 + 0.035 * e.depth) }
      else if (e.type === 'slam') { c.path.at(e.s, o); const f = clamp(e.speed / 11); this.fluid.stir(o.x, o.y, 1.1, { out: 9 * f }); this.bit(o.x, o.y, { size: 1.2 + f * 0.9, kind: -1, sort: 3, life: 0.26 }); this.shake = min(1, this.shake + 0.13 * f); for (const l of c.links) { const d = abs(l.s - e.s); if (l.vis && d < 7) l.vis.jolt = (l.vis.jolt || 0) + f * exp(-d * 0.5) } }
      else if (e.type === 'tag') { const l = c.links.find((l) => l.id === e.id); if (l) { l.vis ||= {}; l.vis.from = e.from; l.vis.mix = 0; l.vis.jolt = (l.vis.jolt || 0) + 0.5 } }
      else if (e.type === 'shift') { const l = c.links.find((l) => l.id === e.id); if (l) { l.vis ||= {}; l.vis.from = e.from; l.vis.mix = 0 } }
      else if (e.type === 'crack') { const l = c.links.find((l) => l.id === e.id); if (l) { c.path.at(l.s, o); for (let i = 0; i < 9; i++) { const b = random() * 6.283, v = 3 + random() * 5; this.bit(o.x + cos(b) * 0.5, o.y + sin(b) * 0.5, { vx: cos(b) * v, vy: sin(b) * v, a: b, va: (random() - 0.5) * 12, size: 0.22 + random() * 0.14, kind: 2, sort: 1, life: 0.5, drag: 4 }) } this.bit(o.x, o.y, { size: 0.8, kind: -1, sort: 4, life: 0.3, a: 0.4 }); l.vis && (l.vis.jolt = 1) } }
      else if (e.type === 'slip') { const l = c.links.find((l) => l.id === e.id); if (l) { c.path.at(l.s, o); this.bit(o.x, o.y, { size: 0.9, kind: 2, sort: 3, life: 0.4 }) } }
      else if (e.type === 'fire') { this.beat = 1; this.fluid.stir(cos(this.aim) * 1.2, sin(this.aim) * 1.2, 0.5, { px: cos(this.aim) * 7, py: sin(this.aim) * 7 }) }
      else if (e.type === 'sting' || e.type === 'eat') { const v = this.brood.get(e.cell); this.threads.push({ x: v?.x || 0, y: v?.y || 0, X: e.x, Y: e.y, t: 0, eat: e.type === 'eat' }); if (v) v.act = 1 }
      else if (e.type === 'dazzle') { this.flash = [0.20, 0.18, 0.10]; for (const v of this.brood.values()) if (v.organ === 5) v.act = 1 }
      else if (e.type === 'breach') { this.flash = [0.55, 0.07, 0.02]; this.shake = 1; this.burst(this.bore[0], this.bore[1], e.kind, 0, 4, 2) }
      else if (e.type === 'eaten') { this.flash = [0.34, 0.05, 0.02]; this.shake = min(1, this.shake + 0.6); const v = this.brood.get(e.cell); if (v) { v.act = 1; this.burst(v.x, v.y, e.kind, 0, 2) } }
      else if (e.type === 'in') { this.fluid.stir(this.bore[0], this.bore[1], 0.7, { stain: KIND[e.kind].map((x) => x * 0.35), px: -this.bore[0] * 1.6, py: -this.bore[1] * 1.6 }) }
      else if (e.type === 'grown') { this.beat = 1 }
      else if (e.type === 'clear') { this.flash = [0.07, 0.08, 0.09] }
      else if (e.type === 'turned') { const { x, y } = c.path.at(e.s, o); this.bit(x, y, { size: 1.3, kind: e.kind, sort: 3, life: 0.5 }); this.fluid.stir(x, y, 0.5, { whirl: 5, stain: KIND[e.kind].map((k) => k * 0.4) }) }
      else if (e.type === 'freed') {
        const v = this.brood.get(e.cell), { x, y } = c.path.at(e.s, o)
        if (v) v.away = true
        this.homing.push({ cell: e.cell, organ: run.brood.cells[e.cell].organ, X: x, Y: y, x, y, r: 0.58, t: 0, side: random() < 0.5 ? -1 : 1 })
        this.bit(x, y, { size: 1.7, kind: -1, sort: 3, life: 0.5 }); this.fluid.stir(x, y, 0.7, { out: 4, stain: WARM.map((c) => c * 0.6) })
      }
    }
  }

  /** One of ours that they carry with them: round, in its own bit of jelly, and it calls. */
  _captive(run, c, l, look, dt) {
    const v = (l.vis ||= {}), o = c.path.at(l.s, {}), left = l.holds / TUNE.holds, own = left > 0.7 ? 1 : left < 0 ? 0 : left / 0.7      // how much of it is still its own
    v.look = mix(v.look || 0, l.doom ? 1 : look, 1 - exp(-dt * 16))
    const w = sin(this.t * 2.1 + l.id) * 0.05 * (1 + v.look)
    v.x = o.x - sin(o.a) * w; v.y = o.y + cos(o.a) * w
    if (l.s > 0 && (v.call = (v.call ?? 0.5) - dt) < 0) { v.call = mix(0.8, 2.1, own); const h = this.brood.get(l.captive); this.bit(v.x, v.y, { size: 1.25, kind: -1, sort: 5, life: 1.3, on: () => [v.x, v.y] }); if (h) this.bit(h.x, h.y, { size: 1.0, kind: -1, sort: 5, life: 1.3, on: () => [h.x + this.eggNow[0], h.y + this.eggNow[1]] }) }
    return { x: v.x, y: v.y, r: 0.60 + 0.05 * v.look, organ: run.brood.cells[l.captive].organ, own, kind: l.as, look: v.look + Math.pow(max(0, sin(this.t * 3 + l.id)), 8) * 0.4 }
  }
  /** It is free, and swims home. */
  _home(dt) {
    this.homing = this.homing.filter((h) => {
      h.t = min(1, h.t + dt / 1.1)
      const v = this.brood.get(h.cell), e = h.t * h.t * (3 - 2 * h.t), dx = this.eggNow[0] + (v?.x || 0) - h.X, dy = this.eggNow[1] + (v?.y || 0) - h.Y, b = sin(h.t * PI) * 0.15 * h.side + sin(h.t * 24) * 0.012 * (1 - h.t), x = h.X + dx * e - dy * b, y = h.Y + dy * e + dx * b, d = hypot(x - h.x, y - h.y) || 1
      this.fluid.stir(x, y, 0.42, { px: ((x - h.x) / d) * 2.4, py: ((y - h.y) / d) * 2.4, stain: WARM.map((c) => c * 0.07) })
      if (random() < dt * 40) this.bit(x, y, { vx: (random() - 0.5) * 1.4, vy: (random() - 0.5) * 1.4, size: 0.06 + random() * 0.07, kind: 1, sort: 2, life: 0.5 + random() * 0.5 })
      h.x = x; h.y = y; h.r = mix(0.62, (v?.r || 0.8) * 1.12, e); h.look = 1 - e * 0.4
      if (h.t < 1) return true
      if (v) { v.away = false; v.act = 1 }
      this.beat = 1.6; this.bit(x, y, { size: 1.9, kind: -1, sort: 3, life: 0.6 }); this.back?.(h.organ)
      return false
    })
  }

  hatchBurst() {
    this.flash = [0.55, 0.5, 0.36]; this.shake = 0.9
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, v = 6 + random() * 5; this.bit(cos(a) * EGG, sin(a) * EGG, { vx: cos(a) * v, vy: sin(a) * v, a, va: (random() - 0.5) * 6, size: 0.6 + random() * 0.4, grow: 0.3, kind: 5, sort: 1, life: 0.9 + random() * 0.7, drag: 3 }) }
    for (let i = 0; i < 90; i++) { const a = random() * 6.283, v = 2 + random() * 10; this.bit(cos(a) * random() * EGG, sin(a) * random() * EGG, { vx: cos(a) * v, vy: sin(a) * v, size: 0.06 + random() * 0.14, kind: random() < 0.5 ? 1 : 5, sort: 2, life: 1 + random() * 1.6, drag: 2.4 }) }
    for (const C of [[0.9, 0.75, 0.5], [0.4, 0.7, 0.9]]) this.fluid.stir((random() - 0.5) * 2, (random() - 0.5) * 2, 1.8, { out: 9, whirl: 5, stain: C.map((c) => c * 0.9) })
    this.bit(0, 0, { size: 5, kind: -1, sort: 3, life: 0.8 })
  }

  // -------------------------------------------------- one picture

  /** look: cells that would burst, as [lane, [[indices], ...], the cell pointed at, what it would become]; pointer: where it is in the field; bare: the chain and the egg are not there, only water and whoever has hatched; tips: cells that a beginner might shoot at, by their number, and what each would become. */
  draw(run, dt, { look = null, pointer = null, quiet = false, buds = null, tokens = null, bare = false, tips = null } = {}) {
    const { gl, p, field } = this, { W, H } = field, E = this.eye, G = this.want || this.home, glide = 1 - exp(-dt * 3.2)
    this.t += dt
    E.x += (G.x - E.x) * glide; E.y += (G.y - E.y) * glide; E.k *= Math.pow(G.k / E.k, glide)
    for (let i = 0; i < 2; i++) this.eggNow[i] += (this.eggAt[i] - this.eggNow[i]) * glide
    const t = this.t, px = W / this.w / E.k
    if (this.of !== run.chains) this._groove(run)
    this.shown = min(1, this.shown + dt * 0.8); this.beat *= exp(-dt * 9); this.shake *= exp(-dt * 6)
    for (let i = 0; i < 3; i++) this.flash[i] *= exp(-dt * 7)
    this.iris.r = max(1e-4, this.iris.r + (this.iris.to - this.iris.r) * (1 - exp(-dt * (this.iris.to > this.iris.r ? 1.5 : 4))))
    { const [u, v] = this.iris.r > 1.9 ? [0.5, 0.5] : this.over(...(bare && this.child ? [this.child.x, this.child.y] : this.eggNow)); this.iris.x = u; this.iris.y = 1 - v }      // it closes on what matters
    const near = max(0, ...run.chains.map((c) => (c.head.alive && c.links.length ? c.reach : c.links.length ? 1.1 : 0)))
    this.fear += (clamp((near - 0.72) / 0.28) - this.fear) * (1 - exp(-dt * 3))
    if (pointer) { this.gaze[0] += (pointer[0] / W - this.gaze[0]) * dt * 0.8; this.gaze[1] += (pointer[1] / H - this.gaze[1]) * dt * 0.8 }
    if (this.calm) { this.shake = 0; for (let i = 0; i < 3; i++) this.flash[i] = min(this.flash[i], 0.06) }       // whoever does not want things to shake and flash
    const k = this.shake * this.shake * 0.35
    const ex = E.x + this.gaze[0] * 0.3 - k * sin(t * 71), ey = E.y + this.gaze[1] * 0.3 - k * sin(t * 93 + 1), view = [(2 * E.k) / W, (-2 * E.k) / H, (-ex * 2 * E.k) / W, (ey * 2 * E.k) / H], common = { uView: view, uT: t, uPx: px }

    // ---- the chain: places, pushes on the water
    let n = 0
    const o = {}, D = this.cells, plan = new Map(), held = []
    if (look) look[1].forEach((g, d) => g.forEach((i) => { const l = run.chains[look[0]].links[i]; l && plan.set(l.id, 1 - min(0.55, d * 0.22)) }))
    if (!bare) for (const c of run.chains) {
      const L = c.links
      for (let i = 0; i < L.length && n < CELLS; i++) {
        const l = L[i]
        if (l.s < -3) break
        if (l.captive !== null) { held.push(this._captive(run, c, l, plan.get(l.id) || 0, dt)); continue }
        const v = (l.vis ||= {}), f = L[i - 1], r = L[i + 1]
        const front = f && !f.open && f.s - l.s < 1.75 ? (f.s + l.s) / 2 : l.s + l.len * 0.5, back = r && !l.open && l.s - r.s < 1.75 ? (l.s + r.s) / 2 : l.s - l.len * 0.5
        const hx = clamp((front - back) / 2, 0.08, 0.86), at = (front + back) / 2
        v.mix = min(1, (v.mix ?? 1) + dt * 4.6); v.jolt = (v.jolt || 0) * exp(-dt * 7); v.sq = mix(v.sq ?? 0.46, clamp(0.46 * Math.pow(0.5 / max(hx, 0.2), 0.62), 0.31, 0.6), 1 - exp(-dt * 26)); v.look = mix(v.look || 0, plan.get(l.id) || 0, 1 - exp(-dt * 22))
        if (look && l.id === look[2]) v.as = look[3]                                    // pointed at: what it would become begins to show
        v.peek = mix(v.peek || 0, look && l.id === look[2] ? 1 : 0, 1 - exp(-dt * 20)); const tip = tips?.get(l.id); v.tip = mix(v.tip || 0, tip !== undefined ? 1 : 0, 1 - exp(-dt * 5)); if (tip !== undefined && v.peek < 0.1) v.as = tip
        const see = max(v.peek, v.tip * (0.52 + 0.30 * sin(t * 4.2 + l.id * 2))), peek = see > 0.03 && v.mix >= 1 && !l.doom && v.as !== l.kind
        c.path.at(at, o)
        const w = sin(t * 1.6 + l.id * 1.7) * 0.022 + (v.jolt > 0.02 ? v.jolt * 0.10 * sin(t * 46 + l.id) : 0), x = o.x - sin(o.a) * w, y = o.y + cos(o.a) * w
        v.x = x; v.y = y; v.a = o.a
        D.set([x, y, o.a, o.k, hx - 0.012, (v.sq + (v.jolt || 0) * 0.05) * (0.55 + 0.45 * min(1, l.len)), peek ? v.as : l.kind, peek ? l.kind : v.from ?? l.kind, peek ? see * (0.50 + 0.05 * sin(t * 7)) : v.mix, l.doom ? clamp(1 - l.doom / 0.12) : 0, max(v.look * (0.75 + 0.25 * sin(t * 11)), v.tip * (0.34 + 0.22 * sin(t * 4.2 + l.id * 2))), (l.id * 0.618034) % 1, l.genes, l.walls, clamp((l.like - 1.2) / 1.2), peek ? see : 0], n++ * 16)
        const sp = l.v - c.speed * 0.5
        if (abs(sp) > 0.7 && l.s > 0 && (l.id + this.tick) % 2 === 0) this.fluid.stir(x, y, 0.55, { px: cos(o.a) * sp * dt * 9, py: sin(o.a) * sp * dt * 9 })
      }
    }
    this.tick = (this.tick || 0) + 1

    // ---- the egg: soft cells that push each other into place
    this._settle(run, dt)
    this._home(dt)

    // ---- tags in flight, shreds, threads
    let m = 0
    const Q = this.small, g0 = this.brood.get(0) || { x: 0, y: 0 }
    if (!bare) for (const f of run.flights) {
      const l = run.chains[f.lane].links.find((l) => l.id === f.id), v = l?.vis
      if (!v) continue
      const e = clamp(f.t / f.time), q = e * e * (1.6 - 0.6 * e), sx = g0.x + cos(this.aim) * g0.r, sy = g0.y + sin(this.aim) * g0.r, dx = v.x - sx, dy = v.y - sy, b = sin(q * PI) * 0.10 * ((f.id % 2) * 2 - 1), x = sx + dx * q - dy * b, y = sy + dy * q + dx * b
      const a = f.x === undefined ? atan2(dy, dx) : atan2(y - f.y, x - f.x); f.x = x; f.y = y
      Q.set([x, y, a, 0.52, f.tag, 0, 0, 0], m++ * 8)
      this.fluid.stir(x, y, 0.3, { px: cos(a) * 2.2, py: sin(a) * 2.2, stain: (f.tag < 0 ? [0.5, 0.5, 0.5] : KIND[f.tag]).map((c) => c * 0.10) })
    }
    this.bits = this.bits.filter((b) => (b.t += dt) < b.life)
    for (const b of this.bits) {
      const d = exp(-b.drag * dt); b.vx *= d; b.vy *= d; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.size += b.grow * dt; if (b.on) [b.x, b.y] = b.on()
      if (m < BITS) Q.set([b.x, b.y, b.a, b.size, b.kind, b.t / b.life, b.sort, b.n], m++ * 8)
    }
    let z = 0
    this.threads = this.threads.filter((h) => (h.t += dt) < 0.42)
    for (const h of this.threads) if (z < THREADS) this.lines.set([h.x, h.y, h.X, h.Y, clamp(h.t / 0.07), clamp((h.t - 0.1) / 0.32), 1, h.eat ? 0.45 : 0.75], z++ * 8)

    // ---- those who have hatched
    const medusae = this.album || (this.child ? [...this.kin, this.child] : this.kin)
    for (const j of medusae) { if (j.far) { const e = 1 - exp(-dt * 0.7); j.sharp += (0 - j.sharp) * e; j.bright += (0.055 - j.bright) * e; j.size += (6.4 - j.size) * e } j.step(dt, this.fluid, this.album ? medusae.length < 13 : j === this.child) }
    let y0 = z
    for (const j of medusae) for (const l of j.lines()) if (z < THREADS) this.lines.set([...l.slice(0, 5), l[5], l[6], this.album || j === this.child ? 1 : 0.2], z++ * 8)

    // ---- water and dust
    if (!quiet && !bare) this._breathe(run, dt)
    this.fluid.step(min(dt, 1 / 30))
    gl.bindVertexArray(this.none)
    const F = this.fluid, unit = [1 / W, -1 / H]
    bind(gl, this.dustF[1]); p.dustStep.use({ uP: this.dust[0], uV: F.v.t[0], uUnit: [1 / W, 1 / H], uDt: dt, uT: t % 97 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.dust.reverse(); this.dustF.reverse()

    // ---- the picture
    const step = (run.gen - 1) % 10
    for (let i = 0; i < 3; i++) this.tint[i] += (LIGHT[step][i] * (1 + this.fear * [0.9, -0.1, -0.25][i]) - this.tint[i]) * (1 - exp(-dt * 0.8))
    this.grain += (GRAIN[step] - this.grain) * (1 - exp(-dt * 0.25))
    bind(gl, this.far.f)
    p.deep.use(common).set({ uDye: F.dye.t[0], uV: F.v.t[0], uField: [W, H, field.ox || 0, field.oy || 0], uEye: [ex, ey, E.k], uGaze: this.gaze, uTint: this.tint, uGrain: this.grain }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    bind(gl, this.hdr.f); p.copy.use({ uS: this.far.t }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    for (const j of this.album || this.kin) j.draw(gl, p.medusa, common)
    if (!bare) this.ways.forEach((w, i) => { const c = run.chains[i]; gl.bindVertexArray(w.vao); p.way.use(common).set({ uWay: [c.path.length, c.links.length ? c.head.s : c.path.length + 9, this.fear, this.shown] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, w.n) })
    gl.bindVertexArray(this.none)
    if (!this.gone && !bare) this._egg(run, common)
    if (this.child && !this.album) this.child.draw(gl, p.medusa, common)
    if (buds) for (const b of buds) this._bud(b, common)
    if (n) { gl.bindVertexArray(this.vCell.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vCell.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * 16); p.cell.use(common); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n) }
    gl.bindVertexArray(this.none)
    for (const h of held) this._bud(h, common)
    for (const h of this.homing) this._bud(h, common)
    if (!bare) for (const c of run.chains) {
      const h = c.head, gone = h.alive ? (c.links.length ? 0 : clamp((this.lone?.[c.lane] || 0) * 1.6)) : 1
      if (!c.links.length) ((this.lone ||= {})[c.lane] = (this.lone[c.lane] || 0) + dt); else if (this.lone) this.lone[c.lane] = 0
      if (gone >= 1 || h.s < -3) continue
      c.path.at(h.s, o); h.x = o.x; h.y = o.y
      p.head.use(common).set({ uA: [o.x, o.y, atan2(-o.y, -o.x), 1.02 + 0.05 * sin(t * 5)], uB: [c.headKind, this.fear, gone, c.lane * 0.37 + 0.2], uSpikes: this.spikes }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.blendFunc(gl.ONE, gl.ONE)
    if (m) { gl.bindVertexArray(this.vBit.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vBit.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Q, 0, m * 8); p.bit.use(common); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m) }
    if (z) {
      gl.bindVertexArray(this.vLine.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vLine.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lines, 0, z * 8)
      if (y0) { p.thread.use(common); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, y0) }
      if (z > y0) { for (let i = 0; i < 2; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, y0 * 32 + i * 16); p.strand.use(common); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, z - y0); for (let i = 0; i < 2; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16) }
    }
    gl.bindVertexArray(this.none)
    p.dust.use(common).set({ uP: this.dust[0], uField: [W, H, field.ox || 0, field.oy || 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, DUST * DUST)
    if (tokens) this._tokens(tokens, common)
    gl.disable(gl.BLEND)
    this._light(t)
  }
  _breathe(run, dt) { // the egg's own fringe keeps the water moving
    const cil = run.brood.awake('cilia').length, k = 0.5 + cil * 0.9
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI + this.t * 0.12; this.fluid.stir(cos(a) * (EGG + 0.35), sin(a) * (EGG + 0.35), 0.8, { px: -sin(a) * k * dt * 7, py: cos(a) * k * dt * 7 }) }
  }
  _settle(run, dt) {
    const C = run.brood.cells, V = this.brood, n = C.length, room = EGG - 0.42, r0 = min(1.05, (room * 0.94) / Math.sqrt(max(1, n) * 1.12))
    if (V.size > n) V.clear()
    C.forEach((c, i) => { if (!V.has(c.id)) { const from = V.get(0) || { x: 0, y: 0 }, a = c.id * 2.4; V.set(c.id, { x: from.x + cos(a) * 0.2, y: from.y + sin(a) * 0.2, vx: 0, vy: 0, r: r0, grown: c.id < 3 && run.gen === 1 ? 1 : 0.12, act: 0, id: c.id }) } })
    const A = [...V.values()]
    for (const v of A) { const c = C[v.id], want = r0 * (v.id === 0 ? 1.18 : c.lost || v.away ? 0.86 : 1); v.r = mix(v.r, want, 1 - exp(-dt * 3)); v.grown = min(1, v.grown + dt * 0.9); v.act *= exp(-dt * 5); v.organ = ORGAN.indexOf(c.organ); v.c = c }
    { let mx = 0, my = 0, m = 0; for (const v of A) { const w = v.r * v.r * v.grown; mx += v.x * w; my += v.y * w; m += w } mx /= m; my /= m; for (const v of A) { v.x -= mx * min(1, dt * 1.6); v.y -= my * min(1, dt * 1.6) } }
    for (let s = 0; s < 2; s++) {
      for (const v of A) { const k = v.id === 0 ? 5 : 2.6; v.vx -= v.x * k * dt; v.vy -= v.y * k * dt }
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 1e-3, w = (a.r * a.grown + b.r * b.grown) * 0.93 - d; if (w > 0) { const f = (w * 46 * dt) / d; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f } }
      for (const v of A) { const d = exp(-dt * 6); v.vx *= d; v.vy *= d; v.x += (v.vx * dt) / 1; v.y += (v.vy * dt) / 1; const l = hypot(v.x, v.y), most = max(0, room - v.r * v.grown); if (l > most && l > 0) { v.x *= most / l; v.y *= most / l } }
    }
  }
  _egg(run, common) {
    const { gl, p } = this, b = run.brood, c = new Float32Array(64), d = new Float32Array(64), t = this.t
    let i = 0
    for (const v of this.brood.values()) { if (i > 15) break; c.set([v.x, v.y, v.r, v.organ], i * 4); d.set([v.c.lost || v.away ? 1 + (v.c.kind ?? 0) : 0, v.c.numb > 0 ? 1 : 0, v.act, v.grown], i * 4); i++ }
    const h = run.chains.find((c) => c.head.alive && c.reach > 0.94 && c.links.length) || run.chains.find((c) => !c.head.alive && c.links.length), o = h ? h.path.at(h.path.length) : null
    if (o) this.bore = [o.x * 0.98, o.y * 0.98]
    this.bore ||= [0, -EGG]
    const heart = Math.pow(max(0, sin(t * (2.2 + this.fear * 3.4))), 12) * (0.4 + this.fear)
    p.egg.use(common).set({ uEgg: [...this.eggNow, EGG - 0.12, b.coat / b.coats], uC: c, uD: d, uCells: i, uTags: [run.now, run.next, clamp(1 - run.reload / max(0.3, run.loading)), this.aim], uBore: [...this.bore, h ? (h.head.alive ? clamp((h.reach - 0.97) / 0.03) : 0.8) : 0, 0], uLook: [b.awake('cilia').length, b.coats, max(this.beat, heart), this.fear] })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  /** A cell that could be: what it would become is to be seen in it. */
  _bud({ x, y, r, organ, look = 0, n = 0, own = 1, kind = 0 }, common) {
    const { gl, p } = this, c = new Float32Array(64), d = new Float32Array(64)
    c.set([0, 0, r * 0.8, ORGAN.indexOf(organ)]); d.set([own < 1 ? 1 + kind : 0, 0, look, 1])
    p.egg.use(common).set({ uEgg: [x, y, r, 1], uC: c, uD: d, uCells: 1, uTags: [(Math.floor(this.t * 1.5) + n) % 5, (Math.floor(this.t * 1.5) + n + 2) % 5, 1, 0], uBore: [0, 0, 0, own], uLook: [organ === 'cilia' ? 2 : 0, organ === 'jelly' ? 3 : 1, look, 0] })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  /** What is loaded, shown as the cell it would make. */
  _tokens(list, common) {
    const { gl, p } = this, D = new Float32Array(16)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vCell.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vCell.buf); p.cell.use(common)
    for (const { x, y, size, kind, look = 0 } of list) {
      const v = common.uView, k = kind < 0 ? Math.floor(this.t * 7) % 6 : kind
      D.set([0, 0, 0, 0, 0.5, 0.45, k, k, 1, 0, look, 0.37, kind < 0 ? 2 : 0, 0, kind < 0 ? 0.6 : 0, 0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D)
      p.cell.set({ uView: [v[0] * size, v[1] * size, v[2] + x * v[0], v[3] + y * v[1]], uPx: common.uPx / size }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1)
    }
    gl.bindVertexArray(this.none)
  }
  _light(t) {
    const { gl, p } = this, L = this.low, U = this.high, draw = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    let s = this.hdr
    L.forEach((l, i) => { bind(gl, l.f); p.down.use({ uS: s.t, uFirst: i ? 0 : 1 }); draw(); s = l })
    for (let i = U.length - 1; i >= 0; i--) { bind(gl, U[i].f); p.up.use({ uS: L[i].t, uB: s.t, uK: 0.86 }); draw(); s = U[i] }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h)
    p.last.use({ uS: this.hdr.t, uB: s.t, uIris: [this.iris.x, this.iris.y, this.iris.r, this.iris.soft], uFlash: this.flash, uHeart: this.over(...this.eggNow).map((x, i) => (i ? 1 - x : x)), uT: t, uAsp: this.w / this.h, uDim: this.dim }); draw()
  }
}
