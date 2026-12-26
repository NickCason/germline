// Keeps it fluid. The page tells how long each picture took and whether the card had the last one ready early; this decides how sharp the next one may be. What had to be given up
// is taken back when there is time for it, and what had to be given up twice is not tried again.
export const EARLY = 12 // ms: a picture ready so soon leaves time to spare
const STEPS = [1, 0.84, 0.7, 0.58]
export class Pace {
  constructor(at = 0) { Object.assign(this, { at: Math.max(0, Math.min(STEPS.length - 1, at | 0)), spare: 0, ms: 0, slow: 0, count: [], fell: {}, settling: false }) }
  get scale() { return STEPS[this.at] }
  early(done) { this.spare += ((done ? 1 : 0) - this.spare) * 0.06 }
  /** One more picture, so many ms after the last. True if the size of the picture has to change. */
  tell(ms) {
    const L = this.count
    L.push(ms)
    const all = L.reduce((a, b) => a + b, 0)
    if (L.length < 40 && (L.length < 3 || all < 1600)) return false
    L.sort((a, b) => a - b)
    const some = L.slice(0, L.length - Math.floor(L.length / 10)), m = (this.ms = some.reduce((a, b) => a + b, 0) / some.length) // a hiccup is not a habit
    L.length = 0
    if (this.settling) return (this.settling = false)
    const idle = this.spare > 0.8 && m < 45                                          // always done early: then it is the display that is slow, or a phone saving power
    this.slow = m > 20 && !idle ? this.slow + 1 : 0
    if (idle && this.at > 0 && (this.fell[this.at - 1] || 0) < 2) this.at--
    else if ((this.slow > 1 || m > 90) && this.at < STEPS.length - 1) (this.fell[this.at] = (this.fell[this.at] || 0) + 1), this.at++
    else return false
    this.slow = 0
    return (this.settling = true)
  }
}
