// Everything one hears, made on the spot. Each kind has its own note, each step of a reaction climbs, and all of it is taken from the chord that is just sounding; so whatever
// one does, it is in tune. Underneath, slow chords that darken when the head comes near.
const ROOT = 146.83 // d
// chords in half steps over the root, from the bottom up; the second row is for when it gets close
const CALM = [[-12, 7, 14, 16, 21], [-15, 4, 9, 11, 14], [-19, 2, 9, 14, 19], [-10, 5, 9, 16, 19]], CLOSE = [[-12, 3, 7, 14, 17], [-16, 3, 8, 12, 15], [-19, 0, 5, 8, 15], [-14, 5, 8, 14, 17]]
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36], DARK = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31, 34, 36]
const hz = (n) => ROOT * Math.pow(2, n / 12), { min, max, random } = Math

export class Sound {
  constructor(on = true) { this.on = on; this.fear = 0; this.near = 0; this.bar = 0; this.last = {} }
  /** Browsers want a touch before they let anything be heard. */
  wake() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return }
    const A = window.AudioContext || window.webkitAudioContext
    if (!A) return
    if (navigator.audioSession) try { navigator.audioSession.type = 'ambient' } catch {}
    this.build(new A({ latencyHint: 'interactive' }))
    this.timer = setInterval(() => this.tick(), 120)
  }
  build(c) {
    this.c = c
    const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n }
    const press = c.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.18
    this.out = g(this.on ? 0.85 : 0, c.destination); press.connect(this.out)
    this.veil = c.createBiquadFilter(); this.veil.type = 'lowpass'; this.veil.frequency.value = 9000; this.veil.Q.value = 0.3; this.veil.connect(press)
    this.sfx = g(0.9, press); this.pads = g(0.5, this.veil); this.notes = g(0.55, this.veil)
    // the room: a drop of water between two glasses
    const n = c.sampleRate * 2.6, b = c.createBuffer(2, n, c.sampleRate)
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += ((random() * 2 - 1) - y) * (0.55 - 0.47 * t); d[i] = y * Math.pow(1 - t, 2.6) } }
    const room = c.createConvolver(); room.buffer = b; const wet = g(0.42, press); room.connect(wet)
    this.room = g(1, room); g(0.5, this.room); this.sfxWet = g(0.34, this.room); this.sfx.connect(this.sfxWet); this.pads.connect(g(0.5, this.room)); this.notes.connect(g(0.8, this.room))
    const m = c.sampleRate, w = c.createBuffer(1, m, m), d = w.getChannelData(0); for (let i = 0; i < m; i++) d[i] = random() * 2 - 1
    this.noise = w
    this.next = c.currentTime + 0.1
  }
  toggle() { this.on = !this.on; if (this.c) this.out.gain.setTargetAtTime(this.on ? 0.85 : 0, this.c.currentTime, 0.05); return this.on }
  rest(yes) { if (this.c) yes ? this.c.suspend() : this.c.resume() }

  // -------------------------------------------------- building blocks

  /** A tone that begins at f, moves to f2, and dies away. */
  tone(f, f2, long, loud, { type = 'sine', at = 0, attack = 0.003, to = this.sfx, pan = 0, bend = 0.6 } = {}) {
    const { c } = this, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain()
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(max(20, f2), t + long * bend)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(0.0004, t + attack + long)
    let n = g; if (pan && c.createStereoPanner) { n = c.createStereoPanner(); n.pan.value = pan; g.connect(n) }
    o.connect(g); n.connect(to); o.start(t); o.stop(t + attack + long + 0.03)
  }
  /** Water and breath: noise through a narrow window that moves. */
  hiss(f, f2, long, loud, { q = 1.2, at = 0, type = 'bandpass', attack = 0.004, to = this.sfx, pan = 0 } = {}) {
    const { c } = this, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(max(30, f2), t + long)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(0.0004, t + attack + long)
    let n = g; if (pan && c.createStereoPanner) { n = c.createStereoPanner(); n.pan.value = pan; g.connect(n) }
    s.connect(b); b.connect(g); n.connect(to); s.start(t, random() * 0.6); s.stop(t + attack + long + 0.03)
  }
  /** A plucked reed under water. */
  pluck(n, loud, at = 0, to = this.notes, long = 1.5, pan = 0) { const f = hz(n); this.tone(f, f, long, loud, { at, to, pan, attack: 0.004 }); this.tone(f * 2.01, f * 2, long * 0.45, loud * 0.28, { at, to, pan }); this.tone(f * 4.1, f * 4, 0.09, loud * 0.16, { at, to, pan }) }
  note(i) { const s = this.near > 0.8 ? DARK : SCALE; return s[max(0, min(s.length - 1, i))] }

  // -------------------------------------------------- what happens

  hear(events, where) {
    if (!this.c || this.c.state !== 'running') return
    for (const e of events) {
      const p = where ? max(-0.8, min(0.8, where(e))) : 0
      if (e.type === 'burst') {
        const run = (this.last.t && this.c.currentTime - this.last.t < 0.12 ? (this.last.n = min(5, this.last.n + 1)) : (this.last.n = 0)); this.last.t = this.c.currentTime
        const f = hz(this.note(e.kind + (e.depth - 1) * 2 + run) + 12), l = 0.20 + 0.03 * min(4, e.depth)
        this.tone(f * 0.72, f, 0.30, l, { pan: p, bend: 0.12 }); this.tone(f * 2, f * 2.02, 0.12, l * 0.22, { pan: p })                    // a bubble rises in pitch as it closes
        this.hiss(1900 + 500 * e.depth, 700, 0.07, 0.13, { pan: p, q: 0.8 })
      } else if (e.type === 'slam') { const v = min(1, e.speed / 11); if (v > 0.15) { this.tone(120 + 40 * v, 46, 0.24, 0.42 * v, { pan: p, bend: 0.5 }); this.hiss(420, 160, 0.06, 0.20 * v, { pan: p }) } }
      else if (e.type === 'quorum' && e.depth >= 3) { const d = e.depth; for (let i = 0; i < 3; i++) this.pluck(this.note(d * 2 + i * 2) + 12, 0.10, 0.05 + i * 0.055, this.notes, 1.8) }
      else if (e.type === 'fire') { this.hiss(900, 2600, 0.09, 0.10, { q: 1.6 }); if (e.tag >= 0) this.tone(hz(this.note(e.tag)), hz(this.note(e.tag)), 0.10, 0.07) }
      else if (e.type === 'tag') { this.tone(1500, 2300, 0.045, 0.06, { pan: p }); this.tone(hz(this.note(e.kind) + 12), hz(this.note(e.kind) + 12), 0.16, 0.05, { pan: p }) }
      else if (e.type === 'dull') { this.tone(190, 105, 0.17, 0.15, { pan: p, type: 'triangle', at: 0.12 }) }
      else if (e.type === 'crack') for (let i = 0; i < 4; i++) this.tone(2300 + random() * 3400, 1900 + random() * 2000, 0.05 + random() * 0.07, 0.07, { at: i * 0.013, type: 'triangle', pan: p })
      else if (e.type === 'slip') this.hiss(500, 1500, 0.14, 0.08, { q: 4, pan: p })
      else if (e.type === 'swap') { this.pluck(this.note(4), 0.09, 0, this.sfx, 0.3); this.pluck(this.note(6), 0.09, 0.07, this.sfx, 0.3) }
      else if (e.type === 'sting') { this.hiss(700, 5200, 0.12, 0.42, { q: 1.6, pan: p }); this.tone(900, 240, 0.10, 0.15, { type: 'triangle', pan: p }) }
      else if (e.type === 'eat') { this.tone(300, 82, 0.20, 0.30, { pan: p }); this.hiss(380, 900, 0.12, 0.12, { q: 5, at: 0.07, pan: p }) }
      else if (e.type === 'dazzle') for (let i = 0; i < 6; i++) this.pluck(this.note(5 + i) + 12, 0.055, i * 0.035, this.notes, 2.2, (i % 2) * 0.8 - 0.4)
      else if (e.type === 'numb') this.tone(340, 180, 0.35, 0.10, { type: 'triangle' })
      else if (e.type === 'divide' && e.id) this.tone(420, 640, 0.09, 0.05, { pan: p })
      else if (e.type === 'breach') { this.tone(92, 30, 1.5, 0.62, { bend: 0.8 }); this.hiss(1600, 90, 1.1, 0.34, { q: 0.7 }); for (const n of [1, 6, 13]) this.tone(hz(n), hz(n - 1), 1.8, 0.07, { type: 'sawtooth', to: this.pads, attack: 0.03 }) }
      else if (e.type === 'eaten') { this.tone(260, 70, 0.55, 0.30, { type: 'triangle' }); this.hiss(800, 140, 0.4, 0.2, { q: 1 }) }
      else if (e.type === 'in') this.tone(150 + random() * 30, 70, 0.10, 0.13)
      else if (e.type === 'clear' && e.held) [0, 4, 7, 12, 16, 19].forEach((n, i) => this.pluck(n + 12, 0.11, i * 0.075, this.notes, 2.4, (i % 2) * 0.6 - 0.3))
      else if (e.type === 'grown') { [0, 7, 12, 14, 19].forEach((n, i) => this.pluck(n, 0.10, i * 0.05, this.notes, 2)); this.hiss(300, 1400, 0.5, 0.06, { q: 1.4 }) }
      else if (e.type === 'freed') { [2, 4, 7, 9].forEach((n, i) => this.pluck(this.note(n) + 12, 0.08, i * 0.06, this.notes, 1.6, p * (1 - i / 4))); this.hiss(420, 1900, 0.8, 0.07, { q: 1.3, attack: 0.25, pan: p * 0.5 }) }
      else if (e.type === 'turned') { [15, 12, 8, 3].forEach((n, i) => this.pluck(n, 0.10, i * 0.13, this.notes, 1.8, p)); this.hiss(1400, 260, 0.7, 0.07, { q: 2, pan: p }) }
      else if (e.type === 'home') { [0, 7, 12, 16, 24].forEach((n, i) => this.pluck(n, 0.12, i * 0.035, this.notes, 2.4)); this.tone(98, 73.4, 0.5, 0.22) }
      else if (e.type === 'lost') [12, 10, 7, 3, 0, -5].forEach((n, i) => this.pluck(n, 0.13, 0.35 + i * 0.36, this.notes, 3))
      else if (e.type === 'hatched') { [0, 4, 7, 9, 12, 14, 16, 19, 21, 24, 28].forEach((n, i) => this.pluck(n, 0.17, i * 0.11, this.notes, 3.5, Math.sin(i) * 0.6)); for (const n of [-12, 0, 7, 16]) this.tone(hz(n), hz(n), 4.5, 0.13, { attack: 0.9, type: n < 0 ? 'sine' : 'triangle', to: this.pads }); this.hiss(200, 2600, 1.4, 0.16, { q: 0.8, attack: 0.5 }) }
      else if (e.type === 'generation') { this.hiss(120, 520, 1.6, 0.10, { q: 0.9, attack: 0.8 }); this.bar = 0 }
    }
  }

  // -------------------------------------------------- underneath

  /** near: how far the head has come; quiet: nothing is going on. */
  mood(near, quiet) { this.near = near; this.quiet = quiet; if (this.c) this.veil.frequency.setTargetAtTime(quiet ? 1700 : 2600 + 5200 * min(1, near), this.c.currentTime, 0.6) }
  tick() {
    const { c } = this
    if (!c || c.state !== 'running') return
    // the heart, when it gets close
    if (this.near > 0.74 && c.currentTime > (this.beat || 0)) { const k = min(1, (this.near - 0.74) / 0.26); this.tone(64, 44, 0.16, 0.30 + 0.35 * k); this.tone(56, 40, 0.18, 0.22 + 0.3 * k, { at: 0.20 }); this.beat = c.currentTime + 1.15 - 0.55 * k }
    while (this.next < c.currentTime + 0.5) {
      const at = this.next - c.currentTime, step = this.bar % 16, set = this.near > 0.8 ? CLOSE : CALM, ch = set[Math.floor(this.bar / 16) % 4]
      if (step === 0) ch.forEach((n, i) => { for (const d of [-0.05, 0.05]) this._pad(hz(n + d), 8.6, i ? 0.030 : 0.042, at, i ? (i % 2 ? 0.5 : -0.5) : 0) })
      const busy = this.quiet ? 0.12 : 0.22 + 0.42 * min(1, this.near)
      if (random() < busy * (step % 4 === 0 ? 1.5 : step % 2 === 0 ? 1 : 0.5)) this.pluck(ch[1 + ((step * 7 + this.bar) % 4)] + (random() < 0.4 ? 12 : 0), 0.035 + 0.03 * random(), at, this.notes, 1.9, random() * 1.2 - 0.6)
      this.bar++; this.next += 0.46
    }
  }
  _pad(f, long, loud, at, pan) {
    const { c } = this, t = c.currentTime + max(0, at), o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter()
    o.type = f < 100 ? 'sine' : 'triangle'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(260, t); l.frequency.linearRampToValueAtTime(900 + 700 * this.near, t + long * 0.45); l.frequency.linearRampToValueAtTime(260, t + long)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + long * 0.35); g.gain.linearRampToValueAtTime(0, t + long)
    let n = g; if (pan && c.createStereoPanner) { n = c.createStereoPanner(); n.pan.value = pan; g.connect(n) }
    o.connect(l); l.connect(g); n.connect(this.pads); o.start(t); o.stop(t + long + 0.05)
  }
}
