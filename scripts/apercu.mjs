// Assemble dist-apercu/ en une page HTML autonome (CSS et JS en ligne) : dist-apercu/fleetwise-apercu.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const dir = 'dist-apercu/assets'
const files = readdirSync(dir)
const js = files.filter((f) => f.endsWith('.js'))
if (js.length !== 1) throw new Error(`Un seul fichier JS attendu, trouvé : ${js.join(', ')}`)
const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n')
const script = readFileSync(`${dir}/${js[0]}`, 'utf8').replace(/<\/script/gi, '<\\/script')

const html = `<title>FLEETWISE</title>
<style>${css}</style>
<div id="root"></div>
<script type="module">${script}</script>
`
writeFileSync('dist-apercu/fleetwise-apercu.html', html)
console.log(`dist-apercu/fleetwise-apercu.html — ${(html.length / 1024).toFixed(0)} Ko`)
