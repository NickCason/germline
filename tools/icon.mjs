// The icon is a picture of the game: an egg, and the chain around it. node tools/icon.mjs
import { browser, watchdog, quiet } from './browser.mjs'
import sharp from 'sharp'
const dog = watchdog(70), b = await browser(), p = await b.newPage({ viewport: { width: 1024, height: 1024 } }); quiet(p); await p.goto('http://127.0.0.1:5340/lab.html?seed=5'); await p.waitForFunction('window.READY')
await p.evaluate(async () => {
  const { Path } = await import('/src/game/path.js'), { Chain } = await import('/src/game/chain.js'), n = 1500, xs = new Float32Array(n), ys = new Float32Array(n), R = 4.15
  for (let i = 0; i < n; i++) { const a = -2.62 + (i * 0.1) / R; xs[i] = Math.cos(a) * R; ys[i] = Math.sin(a) * R }
  const path = new Path(xs, ys), kinds = [2, 1, 0, 3, 4, 1, 2, 0, 1, 3, 2, 4, 0, 1, 2, 3, 0], c = new Chain(path, kinds.map((kind, i) => ({ kind, genes: i === 5 ? 8 : 0 })), 0, { headKind: 0 }); c.kinds = 5
  c.links.forEach((l, i) => (l.s = 21.4 - i * 1.02)); c.head.s = 22.9; run.chains = [c]; run.now = 1; run.next = 2; run.brood.add('sting', 1); run.brood.add('light', 1); slide.field = { ...slide.field }
  slide.shape(1024, 1024, { W: 11.6, H: 11.6, ox: 0, oy: 0 }); slide._groove = function () { this.of = run.chains; this.ways = [] }; slide.of = null; run.step = () => {}
  for (let i = 0; i < 60; i++) slide.draw(run, 1 / 60)
})
await p.waitForTimeout(200); await p.evaluate(() => { slide.draw(run, 1 / 60) }); const big = await p.screenshot(); await b.close(); clearTimeout(dog)
const out = 'public/icons/', src = sharp(big)
await src.clone().toFile('shots/icon-1024.png')
const round = (s) => Buffer.from(`<svg width="${s}" height="${s}"><rect width="${s}" height="${s}" rx="${s * 0.22}" fill="#fff"/></svg>`)
for (const s of [192, 512]) await sharp(await src.clone().resize(s, s).png().toBuffer()).composite([{ input: round(s), blend: 'dest-in' }]).png({ palette: true, quality: 92 }).toFile(`${out}icon-${s}.png`)
await sharp({ create: { width: 512, height: 512, channels: 3, background: '#030507' } }).composite([{ input: await src.clone().resize(430, 430).png().toBuffer(), left: 41, top: 41 }]).png({ palette: true, quality: 92 }).toFile(out + 'icon-512-maskable.png')
await src.clone().resize(180, 180).png({ palette: true, quality: 92 }).toFile(out + 'apple-touch-icon.png')
for (const s of [32, 16]) await sharp(await src.clone().extract({ left: 262, top: 262, width: 500, height: 500 }).resize(s, s).png().toBuffer()).composite([{ input: round(s), blend: 'dest-in' }]).png().toFile(`${out}favicon-${s}.png`)
