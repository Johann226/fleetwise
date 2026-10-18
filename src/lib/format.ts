const TZ = 'Africa/Ouagadougou'

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

export const fcfa = (n: number) => `${nf.format(Math.round(n)).replace(/ | /g, ' ')} FCFA`
export const num = (n: number) => nf.format(Math.round(n)).replace(/ | /g, ' ')
export const num1 = (n: number) => nf1.format(n).replace(/ | /g, ' ')
export const compactFcfa = (n: number) => {
  if (Math.abs(n) >= 1_000_000) return `${num1(n / 1_000_000)} M`
  if (Math.abs(n) >= 1_000) return `${num(n / 1_000)} k`
  return num(n)
}

export const fmtDate = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' })
}

export const fmtDateTime = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${fmtDate(iso)} ${d.toLocaleTimeString('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}`
}

export const MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

export const DAY = 86_400_000

export const todayIso = () => new Date().toISOString()

export const addDays = (iso: string, days: number) => new Date(new Date(iso).getTime() + days * DAY).toISOString()

export const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / DAY)

export const toInputDate = (iso?: string) => (iso ? iso.slice(0, 10) : '')

export const fromInputDate = (v: string) => new Date(`${v}T08:00:00Z`).toISOString()

export const pct = (n: number) => `${n > 0 ? '+' : ''}${num1(n)} %`

// Page autonome (build:apercu, build:livraison) : routeur en mémoire, tout le code et les photos dans un seul fichier
export const APERCU = import.meta.env.VITE_APERCU === '1'
// Aperçu hébergé (build:apercu) : téléchargements et impression bloqués par l'hébergeur, boutons masqués
export const SANDBOX = import.meta.env.VITE_SANDBOX === '1'
