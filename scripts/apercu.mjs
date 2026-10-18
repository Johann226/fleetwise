// Assemble dist-apercu/ en une page HTML autonome (CSS, JS et photos en ligne).
// Sans option : fragment pour l'aperçu hébergé (dist-apercu/fleetwise-apercu.html).
// --document : document complet à ouvrir d'un double-clic (livraison/fleetwise-demo.html).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const dir = 'dist-apercu/assets'
const files = readdirSync(dir)
const js = files.filter((f) => f.endsWith('.js'))
if (js.length !== 1) throw new Error(`Un seul fichier JS attendu, trouvé : ${js.join(', ')}`)
const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n')
const script = readFileSync(`${dir}/${js[0]}`, 'utf8').replace(/<\/script/gi, '<\\/script')

const body = `<style>${css}</style>
<div id="root"></div>
<script type="module">${script}</script>
`
const doc = process.argv.includes('--document')
const html = doc
  ? `<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>FLEETWISE — Démonstration</title>\n</head>\n<body>\n${body}</body>\n</html>\n`
  : `<title>FLEETWISE</title>\n${body}`
const out = doc ? 'livraison/fleetwise-demo.html' : 'dist-apercu/fleetwise-apercu.html'
if (doc) mkdirSync('livraison', { recursive: true })
writeFileSync(out, html)
console.log(`${out} — ${(html.length / 1024).toFixed(0)} Ko`)
