import type { Asset, AssetDocument, DemoState, Expense, ExpenseCategory, Garage, MaintenanceTask, RepairOrder, RepairStatus } from '../data/types'
import { MAINTENANCE_CATEGORIES } from '../data/demoData'
import { DAY, daysBetween } from './format'

export const STATUS_LABEL: Record<Asset['status'], string> = {
  disponible: 'Disponible',
  affecte: 'Affecté',
  mission: 'En mission',
  maintenance: 'En maintenance',
  immobilise: 'Immobilisé',
}

export const STATUS_TONE: Record<Asset['status'], Tone> = {
  disponible: 'green',
  affecte: 'blue',
  mission: 'indigo',
  maintenance: 'orange',
  immobilise: 'red',
}

export type Tone = 'green' | 'blue' | 'indigo' | 'orange' | 'red' | 'gray'

export const REPAIR_LABEL: Record<RepairStatus, string> = {
  brouillon: 'Brouillon',
  soumis: 'Soumis',
  diagnostic: 'En attente de diagnostic',
  devis_recu: 'Devis reçu',
  validation: 'En attente de validation',
  approuve: 'Approuvé',
  en_cours: 'En cours de réparation',
  reception: 'En attente de réception',
  termine: 'Terminé',
  cloture: 'Clôturé',
  refuse: 'Refusé / annulé',
}

export const REPAIR_TONE: Record<RepairStatus, Tone> = {
  brouillon: 'gray',
  soumis: 'blue',
  diagnostic: 'blue',
  devis_recu: 'indigo',
  validation: 'orange',
  approuve: 'green',
  en_cours: 'indigo',
  reception: 'orange',
  termine: 'green',
  cloture: 'gray',
  refuse: 'red',
}

export const REPAIR_FLOW: RepairStatus[] = ['brouillon', 'soumis', 'diagnostic', 'devis_recu', 'validation', 'approuve', 'en_cours', 'reception', 'termine', 'cloture']

export const URGENCY = { faible: ['Faible', 'gray'], normale: ['Normale', 'blue'], haute: ['Haute', 'orange'], critique: ['Critique (sécurité)', 'red'] } as const

export const OPEN_REPAIR: RepairStatus[] = ['soumis', 'diagnostic', 'devis_recu', 'validation', 'approuve', 'en_cours', 'reception']

export const MODE_LABEL = { personne: 'Attribué à une personne', service: 'Partagé par un service', pool: 'Pool de véhicules', chantier: 'Chantier temporaire' } as const

export const VALIDATION_LABEL = { valide: 'Validée', attente: 'En attente', rejete: 'Rejetée' } as const
export const VALIDATION_TONE: Record<Expense['status'], Tone> = { valide: 'green', attente: 'orange', rejete: 'red' }

export const isMaintenanceCat = (c: ExpenseCategory) => MAINTENANCE_CATEGORIES.includes(c)

export const assetLabel = (a?: Asset) => (a ? `${a.brand} ${a.model}` : '—')

export const assetMap = (s: DemoState) => new Map(s.assets.map((a) => [a.id, a]))

export const assetPath = (a: Pick<Asset, 'id' | 'kind'>) => `/${a.kind === 'vehicule' ? 'parc' : 'equipements'}/${a.id}`

export const meterUnit = (a?: Pick<Asset, 'kind'>) => (a?.kind === 'equipement' ? 'h' : 'km')

export const meterOf = (a: Asset) => (a.kind === 'vehicule' ? (a.mileage ?? 0) : (a.hours ?? 0))

export const yearStart = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString()

export const ytd = (s: DemoState) => {
  const ys = yearStart()
  return s.expenses.filter((e) => e.date >= ys && e.status !== 'rejete')
}

export const sum = (xs: Expense[]) => xs.reduce((t, e) => t + e.amount, 0)

export const assetCostYtd = (s: DemoState, id: string) => sum(ytd(s).filter((e) => e.assetId === id))

export const costByAsset = (s: DemoState) => {
  const m = new Map<string, number>()
  ytd(s).forEach((e) => m.set(e.assetId, (m.get(e.assetId) ?? 0) + e.amount))
  return m
}

export type Period = '7' | '30' | '90' | 'annee'
export const PERIOD_LABEL: Record<Period, string> = { '7': '7 jours', '30': '30 jours', '90': '90 jours', annee: 'Année en cours' }

export const periodStart = (p: Period) => (p === 'annee' ? yearStart() : new Date(Date.now() - Number(p) * DAY).toISOString())

export const inPeriod = (s: DemoState, p: Period) => {
  const start = periodStart(p)
  return s.expenses.filter((e) => e.date >= start && e.status !== 'rejete')
}

export const monthStart = () => {
  const n = new Date()
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1)).toISOString()
}

export function monthlySeries(s: DemoState) {
  const now = new Date()
  const months = now.getUTCMonth() + 1
  const rows = Array.from({ length: months }, (_, m) => ({ m, carburant: 0, maintenance: 0, autres: 0 }))
  ytd(s).forEach((e) => {
    const m = new Date(e.date).getUTCMonth()
    if (!rows[m]) return
    if (e.category === 'Carburant') rows[m].carburant += e.amount
    else if (isMaintenanceCat(e.category)) rows[m].maintenance += e.amount
    else rows[m].autres += e.amount
  })
  return rows
}

export type DocStatus = 'valide' | 'bientot' | 'expire' | 'manquant'
export const DOC_LABEL: Record<DocStatus, string> = { valide: 'Valide', bientot: 'Expire bientôt', expire: 'Expiré', manquant: 'Document manquant' }
export const DOC_TONE: Record<DocStatus, Tone> = { valide: 'green', bientot: 'orange', expire: 'red', manquant: 'gray' }

export function docStatus(d: AssetDocument): DocStatus {
  if (d.missing) return 'manquant'
  if (!d.expires) return 'valide'
  const t = new Date(d.expires).getTime()
  if (t < Date.now()) return 'expire'
  if (t < Date.now() + 30 * DAY) return 'bientot'
  return 'valide'
}

export const isOverdue = (a: Asset) => {
  if (new Date(a.nextServiceDate).getTime() < Date.now()) return true
  if (a.kind === 'vehicule' && a.nextServiceKm && (a.mileage ?? 0) >= a.nextServiceKm) return true
  if (a.kind === 'equipement' && a.nextServiceHours && (a.hours ?? 0) >= a.nextServiceHours) return true
  return false
}

export const taskOverdue = (t: MaintenanceTask, a?: Asset) =>
  t.status !== 'realise' && (new Date(t.dueDate).getTime() < Date.now() || (!!t.dueMeter && !!a && t.trigger !== 'date' && meterOf(a) >= t.dueMeter))

export const repairOverrun = (r: RepairOrder) => (r.invoiced && r.approved && r.invoiced > r.approved ? r.invoiced - r.approved : 0)

export interface Alert {
  id: string
  tone: Tone
  label: string
  detail: string
  to: string
}

export function buildAlerts(s: DemoState): Alert[] {
  const out: Alert[] = []
  const overdueVeh = s.assets.filter((a) => a.kind === 'vehicule' && isOverdue(a))
  if (overdueVeh.length)
    out.push({ id: 'ovd', tone: 'orange', label: `${overdueVeh.length} véhicule${overdueVeh.length > 1 ? 's' : ''} dont la révision est en retard`, detail: overdueVeh.slice(0, 4).map((a) => a.id).join(', '), to: '/maintenance?vue=retard' })
  const pending = s.repairs.filter((r) => r.status === 'validation')
  if (pending.length)
    out.push({ id: 'val', tone: 'orange', label: `${pending.length} devis en attente de validation`, detail: pending.map((r) => r.id).join(', '), to: pending.length === 1 ? `/reparations/${pending[0].id}` : '/reparations?statut=validation' })
  const ins = s.documents.filter((d) => d.type === 'Assurance' && docStatus(d) === 'bientot')
  if (ins.length) out.push({ id: 'ins', tone: 'orange', label: `${ins.length} assurance${ins.length > 1 ? 's' : ''} arrivant à échéance`, detail: 'Sous 30 jours', to: '/documents?statut=bientot' })
  const immob = s.assets.filter((a) => a.status === 'immobilise').sort((a, b) => a.statusSince.localeCompare(b.statusSince))
  const reform = immob.filter((a) => Date.now() - new Date(a.statusSince).getTime() > 180 * DAY)
  if (reform.length)
    out.push({ id: 'ref', tone: 'red', label: `${reform.length} véhicule${reform.length > 1 ? 's' : ''} immobilisé${reform.length > 1 ? 's' : ''} depuis plus de 6 mois — à examiner pour réforme`, detail: reform.map((a) => a.id).join(', '), to: '/incidents' })
  const longImmob = immob.filter((a) => Date.now() - new Date(a.statusSince).getTime() > 7 * DAY && !reform.includes(a))
  if (longImmob.length)
    out.push({ id: 'imm', tone: 'red', label: `${longImmob.length} véhicule${longImmob.length > 1 ? 's' : ''} immobilisé${longImmob.length > 1 ? 's' : ''} depuis plus de 7 jours`, detail: longImmob.map((a) => a.id).join(', '), to: `/${longImmob[0].kind === 'vehicule' ? 'parc' : 'equipements'}/${longImmob[0].id}` })
  const over = s.repairs.filter((r) => repairOverrun(r) > 0 && r.status !== 'cloture' && !r.extraRequested)
  if (over.length) out.push({ id: 'ovr', tone: 'red', label: `${over.length} facture${over.length > 1 ? 's' : ''} supérieure${over.length > 1 ? 's' : ''} au devis approuvé`, detail: over.map((r) => r.id).join(', '), to: over.length === 1 ? `/reparations/${over[0].id}` : '/reparations?vue=ecarts' })
  const gens = s.assets.filter((a) => a.category === 'Groupe électrogène' && isOverdue(a))
  if (gens.length) out.push({ id: 'gen', tone: 'red', label: `${gens.length} groupe${gens.length > 1 ? 's' : ''} électrogène${gens.length > 1 ? 's' : ''} nécessitant une intervention`, detail: gens.map((a) => `${a.id} (${a.kva} kVA)`).join(', '), to: `/equipements/${gens[0].id}` })
  const low = s.parts.filter((p) => p.qty <= p.min)
  if (low.length) out.push({ id: 'stk', tone: 'gray', label: `${low.length} pièces sous le seuil de stock`, detail: low.slice(0, 3).map((p) => p.name).join(', '), to: '/stocks?vue=alerte' })
  return out
}

export interface Insight {
  id: string
  tone: Tone
  text: string
  basis: string
  to?: string
}

export function buildInsights(s: DemoState): Insight[] {
  const out: Insight[] = []
  const costs = costByAsset(s)
  const maintCost = new Map<string, number>()
  ytd(s)
    .filter((e) => isMaintenanceCat(e.category))
    .forEach((e) => maintCost.set(e.assetId, (maintCost.get(e.assetId) ?? 0) + e.amount))
  // 1. Actif le plus au-dessus de la moyenne de sa catégorie
  const byCat = new Map<string, Asset[]>()
  s.assets.forEach((a) => byCat.set(a.category, [...(byCat.get(a.category) ?? []), a]))
  let best: { a: Asset; ratio: number; avg: number } | undefined
  byCat.forEach((list) => {
    if (list.length < 3) return
    const avg = list.reduce((t, a) => t + (maintCost.get(a.id) ?? 0), 0) / list.length
    list.forEach((a) => {
      const r = (maintCost.get(a.id) ?? 0) / Math.max(1, avg)
      if (!best || r > best.ratio) best = { a, ratio: r, avg }
    })
  })
  if (best) {
    const b = best as { a: Asset; ratio: number; avg: number }
    out.push({ id: 'i1', tone: 'orange', text: `Le véhicule ${b.a.id} (${assetLabel(b.a)}) présente des dépenses de maintenance ${b.ratio.toFixed(1).replace('.', ',')} fois supérieures à la moyenne de sa catégorie (${b.a.category}).`, basis: 'Dépenses de maintenance validées depuis le 1er janvier', to: `/${b.a.kind === 'vehicule' ? 'parc' : 'equipements'}/${b.a.id}` })
  }
  // 2. Réparations répétées sous 60 jours
  const byAsset = new Map<string, RepairOrder[]>()
  s.repairs.filter((r) => r.status !== 'refuse' && r.status !== 'brouillon').forEach((r) => byAsset.set(r.assetId, [...(byAsset.get(r.assetId) ?? []), r]))
  byAsset.forEach((list, id) => {
    if (list.length < 2) return
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date))
    for (let i = 1; i < sorted.length; i++) {
      const gap = (new Date(sorted[i].date).getTime() - new Date(sorted[i - 1].date).getTime()) / DAY
      const w = (x: string) => x.toLowerCase().split(/\W+/).filter((t) => t.length > 4)
      const common = w(sorted[i].description).some((t) => w(sorted[i - 1].description).includes(t))
      if (gap < 60 && common) {
        out.push({ id: `i2-${id}`, tone: 'red', text: `Deux réparations similaires ont été enregistrées sur ${id} en ${Math.round(gap)} jours (${sorted[i - 1].id} puis ${sorted[i].id}).`, basis: 'Comparaison des descriptions et dates des ordres de réparation', to: `/reparations/${sorted[i].id}` })
        break
      }
    }
  })
  // 3. Évolution carburant 30 j vs 30 j précédents
  const now = Date.now()
  const fuel = s.expenses.filter((e) => e.category === 'Carburant' && e.status !== 'rejete')
  const last30 = sum(fuel.filter((e) => now - new Date(e.date).getTime() <= 30 * DAY))
  const prev30 = sum(fuel.filter((e) => now - new Date(e.date).getTime() > 30 * DAY && now - new Date(e.date).getTime() <= 60 * DAY))
  if (prev30 > 0) {
    const delta = ((last30 - prev30) / prev30) * 100
    out.push({ id: 'i3', tone: delta > 0 ? 'orange' : 'green', text: `Les dépenses de carburant ont ${delta > 0 ? 'augmenté' : 'baissé'} de ${Math.abs(delta).toFixed(1).replace('.', ',')} % sur les 30 derniers jours par rapport aux 30 jours précédents.`, basis: 'Transactions de carburant validées et en attente', to: '/depenses?categorie=Carburant' })
  }
  // 4. Sous-utilisation : disponibles sans mission ni plein depuis 45 jours
  const recentUse = new Set<string>()
  s.expenses.filter((e) => e.category === 'Carburant' && now - new Date(e.date).getTime() < 45 * DAY).forEach((e) => recentUse.add(e.assetId))
  s.missions.filter((m) => m.assetId && now - new Date(m.start).getTime() < 45 * DAY).forEach((m) => recentUse.add(m.assetId!))
  const idle = s.assets.filter((a) => a.status === 'disponible' && a.kind === 'vehicule' && !recentUse.has(a.id))
  const idleShown = idle.length ? idle : s.assets.filter((a) => a.status === 'disponible' && a.kind === 'vehicule').sort((a, b) => (costs.get(a.id) ?? 0) - (costs.get(b.id) ?? 0)).slice(0, 3)
  out.push({ id: 'i4', tone: 'blue', text: `${Math.min(3, idleShown.length)} actifs semblent sous-utilisés : ${idleShown.slice(0, 3).map((a) => a.id).join(', ')}. Une réaffectation pourrait éviter une location ou un achat.`, basis: 'Absence de mission et de plein récent (45 jours)', to: '/parc?statut=disponible' })
  // 5. Consommation atypique
  const perAsset = new Map<string, number>()
  fuel.filter((e) => now - new Date(e.date).getTime() <= 45 * DAY).forEach((e) => perAsset.set(e.assetId, (perAsset.get(e.assetId) ?? 0) + (e.quantity ?? 0)))
  const am = assetMap(s)
  let top: { id: string; ratio: number } | undefined
  byCat.forEach((list) => {
    const vals = list.map((a) => perAsset.get(a.id) ?? 0)
    const avg = vals.reduce((t, v) => t + v, 0) / Math.max(1, vals.length)
    list.forEach((a) => {
      const r = (perAsset.get(a.id) ?? 0) / Math.max(1, avg)
      if (a.kind === 'vehicule' && (!top || r > top.ratio)) top = { id: a.id, ratio: r }
    })
  })
  if (top && (top as { ratio: number }).ratio > 1.4) {
    const t = top as { id: string; ratio: number }
    const a = am.get(t.id)
    out.push({ id: 'i5', tone: 'orange', text: `Consommation atypique à vérifier sur ${t.id} (${assetLabel(a)}) : ${t.ratio.toFixed(1).replace('.', ',')} fois la moyenne de sa catégorie sur 45 jours. Charge, itinéraire ou état moteur peuvent l’expliquer.`, basis: 'Litres déclarés par actif — signal à examiner, pas un constat de fraude', to: `/parc/${t.id}` })
  }
  return out
}

export function garageStats(g: Garage, repairs: RepairOrder[]) {
  const list = repairs.filter((r) => r.garageId === g.id && r.status !== 'brouillon')
  const done = list.filter((r) => r.invoiced !== undefined)
  const durations = list
    .filter((r) => ['termine', 'cloture', 'reception'].includes(r.status))
    .map((r) => {
      const start = r.history.find((h) => /approuv|démarr/i.test(h.label))?.date ?? r.date
      const end = r.history.find((h) => /termin|réception/i.test(h.label))?.date ?? r.history[r.history.length - 1].date
      return Math.max(1, daysBetween(start, end))
    })
  return {
    list,
    count: list.length,
    open: list.filter((r) => OPEN_REPAIR.includes(r.status)).length,
    quotes: list.filter((r) => r.quote !== undefined),
    invoiced: done.reduce((t, r) => t + (r.invoiced ?? 0), 0),
    overruns: done.filter((r) => repairOverrun(r) > 0).length,
    measuredDelay: durations.length ? durations.reduce((t, d) => t + d, 0) / durations.length : undefined,
  }
}
