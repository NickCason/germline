// Keeps it fluid. The page tells how long each picture took and whether the card had the last one ready early; this decides how much work the next may be.
//
// What there is to be had, in the order in which it is taken: a sharp picture, all the particles, several looks at each pixel of the tank (smooth edges), short steps
// in time (finer spray). What was taken last is given up first, and what had to be given up twice is not tried again. None of it changes when the water does what.
export const FULL = 250000
export const EARLY = 12 // ms: a picture ready so soon leaves time to spare
const FEWER = [FULL, 140000, 45000], COARSER = 0.86

export class Pace {
  constructor(saved) {
    const { budget = FULL, looks = 1, brisk = true, scale = 1 } = saved && !Array.isArray(saved) ? saved : {}
    Object.assign(this, { budget, looks, brisk, scale, most: 4, spare: 0, ms: 0, slow: 0, waiting: false, count: [], gaveUp: {} })
  }
  get kept() { return { budget: this.budget, looks: this.looks, brisk: this.brisk, scale: this.scale } }

  /** Asked a little after a picture was sent: is the card done with it? */
  early(done) { this.spare += ((done ? 1 : 0) - this.spare) * 0.06 }

  /** One more picture, so many ms after the last. waiting: fewer or more particles are agreed on, but the old tank is still in use. Says what has changed, or nothing. */
  tell(ms, waiting = false) {
    const L = this.count
    if (waiting !== this.waiting) (this.waiting = waiting), (this.settling = !waiting), (this.slow = L.length = 0) // another tank, another count
    L.push(ms)
    if (L.length < 32 && (L.length < 3 || sum(L) < 1600)) return ''
    L.sort((a, b) => a - b)
    const m = (this.ms = mean(L.slice(0, L.length - Math.floor(L.length / 10)))) // a hiccup is not a habit
    L.length = 0
    if (this.settling) return (this.settling = false), '' // the first count after a change is not fair
    const idle = this.spare > 0.75 && m < 45 // a card that is always done early is not what makes a picture late: that is a display with a slow beat, or a phone saving power
    this.slow = m > 19.5 && !idle ? this.slow + 1 : 0
    const what = idle ? this.more(m, waiting) : this.slow > 1 || m > 110 ? this.less(m, waiting) : ''
    if (what) (this.slow = 0), (this.settling = m < 110)
    return what
  }
  more(m, waiting) {
    const may = (what) => (this.gaveUp[what] || 0) < 2
    if (waiting) return ''
    if (this.scale < 1 && may('scale')) return (this.scale = Math.min(1, this.scale / COARSER)), (this.scale > 0.99 && (this.scale = 1)), 'scale'
    if (this.budget < FULL && may('budget')) return (this.budget = FEWER[FEWER.indexOf(this.budget) - 1] || FULL), 'budget'
    if (this.looks < this.most && may('looks')) return (this.looks = this.most), 'looks'
    if (this.brisk && m < 17.6 && may('steps')) return (this.brisk = false), 'steps'
    return ''
  }
  less(m, waiting) {
    const no = (what) => ((this.gaveUp[what] = (this.gaveUp[what] || 0) + 1), what)
    if (!this.brisk) return (this.brisk = true), no('steps')
    if (this.looks > 1) return (this.looks = 1), no('looks')
    if (m < 27 || waiting) return ''
    const few = m > 110 ? FEWER.at(-1) : FEWER[1]
    if (this.budget > few) return (this.budget = few), no('budget')
    if (this.scale > 0.62) return (this.scale *= COARSER), no('scale')
    return ''
  }
}
const sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / a.length
