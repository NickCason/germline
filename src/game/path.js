// The groove the chain follows: from outside the field, round and round, inwards to the egg. The unit is the length of one cell of the chain.
//
// It is a spiral of parallel laps around a line (a stadium), so every lap keeps the same distance to the next whatever the shape of the window; then the whole
// field is bent a little, so that nothing looks drawn with a ruler.
import { Rng } from './rng.js'

const DS = 0.1 // one point every tenth of a cell
export const EGG = 2.35 // how much room the egg takes in the middle

export class Path {
  constructor(xs, ys) {
    const n = xs.length
    Object.assign(this, { xs, ys, n, length: (n - 1) * DS, as: new Float32Array(n), ks: new Float32Array(n) })
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1)
      this.as[i] = Math.atan2(ys[b] - ys[a], xs[b] - xs[a])
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 5), b = Math.min(n - 1, i + 5)
      let d = this.as[b] - this.as[a]
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI
      this.ks[i] = d / ((b - a) * DS)
    }
  }
  /** Where a place s along the way is: x, y, heading a, bend k. Before the start it goes on straight. */
  at(s, o = {}) {
    const f = s / DS, i = Math.max(0, Math.min(this.n - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - i))
    o.x = this.xs[i] + (this.xs[i + 1] - this.xs[i]) * t
    o.y = this.ys[i] + (this.ys[i + 1] - this.ys[i]) * t
    let d = this.as[i + 1] - this.as[i]
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI
    o.a = this.as[i] + d * t
    o.k = this.ks[i]
    if (s < 0) { o.x += Math.cos(o.a) * s; o.y += Math.sin(o.a) * s; o.k = 0 }
    return o
  }
}

/** The size of the field in cells for a window: cells are as large as they can be while the way is long enough to defend. */
export function field(w, h) {
  const wide = w / h, want = wide > 1 ? 122 : 100, pitch = wide > 1 ? 2.05 : 1.72
  for (let H = 9; ; H += 0.2) if (plan(H * wide, H, pitch).length >= want || H > 60) return { W: H * wide, H, pitch }
}
/** Laps around a line as long as S, the outermost `across` from it. n: how many; stop: after how many each arm turns to the egg. */
function plan(W, H, pitch, arms = 1) {
  const m = 1.45, across = Math.min(W, H) / 2 - m, S = Math.max(W, H) - Math.min(W, H), n = Math.max(0.6, (across - EGG - 1.25) / pitch / arms), round = 2 * S + 2 * Math.PI
  // It leaves its lap while it is still on its way towards the middle, a little before it has come level with the egg.
  const before = EGG + 3.4, ends = [S / 2 - before, S + Math.PI + S / 2 - before].map((t) => (((t % round) + round) % round) / round), stop = []
  for (let arm = 0; arm < arms; arm++) { const at = ends.flatMap((e) => [0, 1, 2, 3, 4].map((k) => k + e - arm / arms)).filter((u) => u <= n && u > n - 0.62); stop.push(S > 1 && at.length ? Math.max(...at) : n) }
  let length = 4
  for (let t = 0; t < stop[0]; t += 0.01) { const u = (t % 1) * round, r = across - pitch * arms * t; length += 0.01 * round * (u < S || (u > S + Math.PI && u < 2 * S + Math.PI) ? 1 : r) }
  return { across, S, n, stop, round, length }
}

/** One groove, or two that wind into each other. They all end at the egg in the middle, (0, 0). */
export function grooves({ W, H, pitch }, seed = 1, arms = 1, above = false) {
  const rng = new Rng(seed), { across, S, stop, round } = plan(W, H, pitch, arms), upright = H > W, out = []
  const fx = rng.chance(0.5) ? 1 : -1, fy = rng.chance(0.5) || above || upright ? 1 : -1, bendy = 0.36, p = [0, 1, 2, 3].map(() => rng.range(0, 6.28)), kx = 2.2 / W, ky = 2.2 / H
  const bend = (x, y) => [x + bendy * (Math.sin(y * ky * 3.1 + p[0]) + 0.5 * Math.sin(x * kx * 4 + p[1])), y + bendy * (Math.sin(x * kx * 3.4 + p[2]) + 0.5 * Math.sin(y * ky * 4 + p[3])) * 0.8]
  for (let arm = 0; arm < arms; arm++) {
    const pts = []
    for (let u = 0; u <= stop[arm]; u += 0.0008) {
      const r = across - pitch * arms * u, t = ((u + arm / arms) % 1) * round
      let x, y
      if (t < S) (x = -S / 2 + t), (y = -r)
      else if (t < S + Math.PI) { const a = t - S - Math.PI / 2; x = S / 2 + Math.cos(a) * r; y = Math.sin(a) * r }
      else if (t < 2 * S + Math.PI) (x = S / 2 - (t - S - Math.PI)), (y = r)
      else { const a = t - 2 * S - Math.PI / 2; x = -S / 2 + Math.cos(a) * r; y = Math.sin(a) * r }
      pts.push([x, y])
    }
    // the last piece leaves its lap and turns to the egg
    const e = pts.at(-1), q = pts.at(-9), l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, tx = (e[0] - q[0]) / l, ty = (e[1] - q[1]) / l, k = Math.max(1.6, Math.abs(e[0] * tx + e[1] * ty) + 0.35)
    const c1 = [e[0] + tx * k, e[1] + ty * k], dir = Math.atan2(c1[1], c1[0]), end = [Math.cos(dir) * EGG, Math.sin(dir) * EGG], c2 = [end[0] * 1.55, end[1] * 1.55]
    for (let i = 1; i <= 260; i++) { const t = i / 260, s = 1 - t; pts.push([0, 1].map((j) => s * s * s * e[j] + 3 * s * s * t * c1[j] + 3 * s * t * t * c2[j] + t * t * t * end[j])) }
    // the way in, from outside the picture
    const a = pts[0], b = pts[30], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, lead = (upright ? H : W) * 0.5 - Math.abs(a[0]) + 2.4
    for (let i = 1; i * 0.05 < lead; i++) pts.unshift([a[0] - ux * i * 0.05, a[1] - uy * i * 0.05])
    out.push(even(pts.map(([x, y]) => { const w = Math.min(1, Math.max(0, (Math.hypot(x, y) - EGG) / 3)), [X, Y] = bend(x, y), v = [x + (X - x) * w, y + (Y - y) * w]; return upright ? [v[1] * fx, v[0] * fy] : [v[0] * fx, v[1] * fy] })))
  }
  return out
}
/** Points at even distances, softened a little where pieces meet. */
function even(pts) {
  let xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  for (let k = 0; k < 60; k++) for (const a of [xs, ys]) { let was = a[0]; for (let i = 1; i < a.length - 1; i++) { const v = (was + a[i] * 2 + a[i + 1]) / 4; was = a[i]; a[i] = v } }
  const X = [xs[0]], Y = [ys[0]]
  let need = DS
  for (let i = 1; i < xs.length; i++) {
    let dx = xs[i] - xs[i - 1], dy = ys[i] - ys[i - 1], l = Math.hypot(dx, dy), at = 0
    while (l - at >= need) { at += need; X.push(xs[i - 1] + (dx * at) / l); Y.push(ys[i - 1] + (dy * at) / l); need = DS }
    need -= l - at
  }
  return new Path(Float32Array.from(X), Float32Array.from(Y))
}
