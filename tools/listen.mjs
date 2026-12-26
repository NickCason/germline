// Plays a line with a player made of code, records what is heard without a loudspeaker, and tells how loud it is and how it is spread. node tools/listen.mjs [seconds] [generation]
import { browser, watchdog, quiet } from './browser.mjs'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const [secs = 40, gen = 4] = process.argv.slice(2).map(Number), dog = watchdog(110), b = await browser(), p = await b.newPage({ viewport: { width: 640, height: 400 } }); quiet(p)
await p.goto('http://127.0.0.1:5340/shots/empty.html').catch(() => {})
const raw = await p.evaluate(async ([secs, gen]) => {
  const { Sound } = await import('/src/sound/sound.js'), { Run } = await import('/src/game/run.js'), { Bot } = await import('/src/game/bot.js'), { field } = await import('/src/game/path.js')
  const rate = 44100, o = new OfflineAudioContext(2, rate * secs, rate), s = new Sound(true), run = new Run({ seed: 7, field: field(1440, 820), gen }), bot = new Bot(run, 'decent', 2)
  // the offline clock stands still while things are arranged; so it is told what time it is
  let now = 0; const c = new Proxy(o, { get: (t, k) => (k === 'currentTime' ? now : k === 'state' ? 'running' : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) })
  s.build(c); s.next = 0.1; let q = 0
  for (now = 0; now < secs - 1; now += 1 / 60) { bot.step(1 / 60); if (run.state === 'healing') run.go(); run.step(1 / 60); s.mood(Math.max(0, ...run.chains.map((c) => (c.links.length ? c.reach : 0))), run.state !== 'chain'); s.hear(run.heard()); if (++q % 7 === 0) s.tick() }
  const r = await o.startRendering(), L = r.getChannelData(0), R = r.getChannelData(1), out = new Int16Array(L.length * 2); let peak = 0, sum = 0; const parts = []
  for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); sum += L[i] * L[i]; out[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; out[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767 }
  for (let k = 0; k < secs; k++) { let e = 0; for (let i = k * rate; i < (k + 1) * rate; i++) e += L[i] * L[i]; parts.push(+(10 * Math.log10(e / rate + 1e-9)).toFixed(0)) }
  let bin = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768)); return { peak, rms: 10 * Math.log10(sum / L.length), parts, b64: btoa(bin) }
}, [secs, gen])
const pcm = Buffer.from(raw.b64, 'base64'); fs.writeFileSync('shots/sound.pcm', pcm); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', 'shots/sound.pcm', 'shots/sound.wav'])
console.log('peak', raw.peak.toFixed(2), ' mean', raw.rms.toFixed(1), 'dB   second by second', raw.parts.join(' ')); await b.close(); clearTimeout(dog)
