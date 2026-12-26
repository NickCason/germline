// A strip of pictures of one short moment. node tools/film.mjs name w h dpr query seconds_before every_ms count "js to run at the moment" [crop x y w h] [columns]
import { browser, watchdog, quiet } from './browser.mjs'
import { execFileSync } from 'node:child_process'
const [name, w, h, dpr, query, before, every, count, js = '', crop = '', cols = 4] = process.argv.slice(2), dog = watchdog(110), b = await browser(), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr })
quiet(p); await p.goto('http://127.0.0.1:5340/lab.html?' + query); await p.waitForFunction('window.READY', null, { timeout: 30000 }); await p.evaluate((s) => window.go(s, window.PLAY ?? true), +before)
const r = js ? await p.evaluate(js) : null; if (r) console.log(JSON.stringify(r)); const clip = crop ? (([x, y, width, height]) => ({ x, y, width, height }))(crop.split(' ').map(Number)) : undefined, out = []
for (let i = 0; i < +count; i++) { const f = `shots/film-${name}-${String(i).padStart(2, '0')}.png`; await p.screenshot({ path: f, clip }); out.push(f); await p.evaluate((s) => window.go(s, false), +every / 1000) }
await b.close(); clearTimeout(dog)
execFileSync('ffmpeg', ['-v', 'error', '-y', ...out.flatMap((f) => ['-i', f]), '-filter_complex', `${out.map((_, i) => `[${i}]`).join('')}xstack=inputs=${out.length}:layout=${out.map((_, i) => { const c = i % +cols, r = Math.floor(i / +cols); return `${c ? Array.from({ length: c }, (_, k) => 'w0').join('+') : 0}_${r ? Array.from({ length: r }, () => 'h0').join('+') : 0}` }).join('|')}[o]`, '-map', '[o]', `shots/film-${name}.png`]); for (const f of out) execFileSync('rm', [f])
