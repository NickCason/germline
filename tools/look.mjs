// Pictures of the slide at chosen moments. node tools/look.mjs name w h dpr "query" "s1,s2,..." [js to run first]
import { browser, watchdog, quiet } from './browser.mjs'
const [name = 'look', w = 1600, h = 700, dpr = 1, query = '', at = '4', js = ''] = process.argv.slice(2), dog = watchdog(100), b = await browser(), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr })
quiet(p); await p.goto('http://127.0.0.1:5340/lab.html?' + query); await p.waitForFunction('window.READY', null, { timeout: 30000 })
if (js) await p.evaluate(js)
let i = 0; for (const s of at.split(',')) { console.log(JSON.stringify(await p.evaluate((s) => window.go(s), +s))); await p.screenshot({ path: `shots/${name}-${i++}.png` }) }
await b.close(); clearTimeout(dog)
