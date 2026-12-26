// The browsers the tests run in. GPU=intel (default here), nvidia, or soft.
import { chromium, firefox, webkit } from 'playwright'
const NV = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'
export async function browser(name = process.env.BROWSER || 'chromium') {
  if (name === 'firefox') return firefox.launch()
  if (name === 'webkit') return webkit.launch()
  const env = { ...process.env }
  if (process.env.GPU === 'nvidia') env.__EGL_VENDOR_LIBRARY_FILENAMES = NV
  const soft = process.env.GPU === 'soft'
  return chromium.launch({ env, args: ['--headless=new', soft ? '--use-angle=swiftshader' : '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio', '--font-render-hinting=none'] })
}
export const watchdog = (s, why = 'watchdog') => setTimeout(() => { console.log(why, s, 's'); process.exit(2) }, s * 1000)
/** Prints what a page complains about, each complaint once and never more than six. */
export function quiet(p) {
  const seen = new Set(), say = (x) => { const k = x.replace(/0x[0-9a-f]+/g, '').slice(0, 120); if (seen.has(k) || seen.size > 5) return; seen.add(k); console.log('  page:', x.slice(0, 700)) }
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && say(m.text())); p.on('pageerror', (e) => say(String(e)))
}
