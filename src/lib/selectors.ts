import type { AffectationStatus, Asset, AssetDocument, DemoState, Expense, Garage, MaintenanceTask, RepairOrder, RepairStatus, Session } from '../data/types'
import { DAY, daysBetween } from './format'
import { visibleAffectations, visibleDocuments, visibleExpenses, visibleIncidents, visibleRepairs, visibleVehicles } from './access'

export type Tone = 'green' | 'blue' | 'indigo' | 'orange' | 'red' | 'gray'

export const STATUS_LABEL: Record<Asset['status'], string> = {
  disponible: 'Disponible',
  affecte: 'Affecté',
  mission: 'En mission',
  maintenance: 'En maintenance',
  immobilise: 'Immobilisé',
  sorti: 'Sorti du parc',
}

export const STATUS_TONE: Record<Asset['status'], Tone> = {
  disponible: 'green',
  affecte: 'blue',
  mission: 'indigo',
  maintenance: 'orange',
  immobilise: 'red',
  sorti: 'gray',
}

export const AFF_LABEL: Record<AffectationStatus, string> = {
  proposee: 'En attente d’acceptation',
  refusee: 'Refusée',
  annulee: 'Annulée',
  acceptee: 'Acceptée — état des lieux à faire',
  active: 'Active',
  restitution: 'Restitution demandée',
  cloturee: 'Clôturée',
}
export const AFF_TONE: Record<AffectationStatus, Tone> = { proposee: 'orange', refusee: 'red', annulee: 'gray', acceptee: 'indigo', active: 'green', restitution: 'orange', cloturee: 'gray' }

export const REPAIR_LABEL: Record<RepairStatus, string> = {
  soumis: 'Panne signalée',
  confie: 'Confié au garage',
  diagnostic: 'Reçu — diagnostic',
  devis_recu: 'Devis à reprendre',
  validation: 'Devis en attente d’approbation',
  approuve: 'Devis approuvé',
  en_cours: 'Travaux en cours',
  reception: 'Terminé — à réceptionner',
  cloture: 'Clôturé',
  refuse: 'Devis refusé',
  annule: 'Annulé',
}

export const REPAIR_TONE: Record<RepairStatus, Tone> = {
  soumis: 'red',
  confie: 'blue',
  diagnostic: 'blue',
  devis_recu: 'indigo',
  validation: 'orange',
  approuve: 'green',
  en_cours: 'indigo',
  reception: 'orange',
  cloture: 'gray',
  refuse: 'red',
  annule: 'gray',
}

/** Les dix étapes obligatoires du circuit de réparation. */
export const REPAIR_STEPS = [
  'Panne signalée',
  'Confiée au garage',
  'Véhicule reçu',
  'Diagnostic',
  'Devis détaillé soumis',
  'Décision du responsable',
  'Travaux',
  'Facture et justificatifs',
  'Travaux terminés',
  'Réception et clôture',
] as const

export function repairStepIndex(r: RepairOrder) {
  switch (r.status) {
    case 'soumis':
      return 0
    case 'confie':
      return 1
    case 'diagnostic':
    case 'devis_recu':
      return r.diagnosis ? 3 : 2
    case 'validation':
      return 4
    case 'approuve':
    case 'refuse':
      return 5
    case 'en_cours':
      return 6
    case 'reception':
      return 8
    case 'cloture':
      return 10
    case 'annule':
      return -1
  }
}

export const OPEN_REPAIR: RepairStatus[] = ['soumis', 'confie', 'diagnostic', 'devis_recu', 'validation', 'approuve', 'en_cours', 'reception']

export const URGENCY = { faible: ['Faible', 'gray'], normale: ['Normale', 'blue'], haute: ['Haute', 'orange'], critique: ['Critique (sécurité)', 'red'] } as const
export const SEVERITY = { mineure: ['Mineure', 'gray'], moderee: ['Modérée', 'orange'], grave: ['Grave', 'red'] } as const

export const VALIDATION_LABEL = { valide: 'Validée', attente: 'En attente', rejete: 'Rejetée' } as const
export const VALIDATION_TONE: Record<Expense['status'], Tone> = { valide: 'green', attente: 'orange', rejete: 'red' }

export const INSPECTION_LABEL = { pneus: 'Pneus', feux: 'Feux et signalisation', freins: 'Freins', carrosserie: 'Carrosserie', equipements: 'Équipements de sécurité', niveaux: 'Niveaux (huile, eau, liquide de frein)' } as const

export const assetLabel = (a?: Asset) => (a ? `${a.brand} ${a.model}` : '—')
export const assetMap = (s: DemoState) => new Map(s.assets.map((a) => [a.id, a]))
export const assetPath = (a: Pick<Asset, 'id'>) => `/parc/${a.id}`
export const orgName = (s: DemoState, id?: string) => s.organizations.find((o) => o.id === id)?.short ?? '—'
export const orgFull = (s: DemoState, id?: string) => s.organizations.find((o) => o.id === id)?.name ?? '—'
export const userName = (s: DemoState, id?: string) => s.users.find((u) => u.id === id)?.name ?? '—'
export const garageName = (s: DemoState, id?: string) => s.garages.find((g) => g.id === id)?.name ?? '—'

export const yearStart = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString()
export const sum = (xs: Expense[]) => xs.reduce((t, e) => t + e.amount, 0)
export const ytdOf = (xs: Expense[]) => {
  const ys = yearStart()
  return xs.filter((e) => e.date >= ys && e.status !== 'rejete')
}

export type Period = '30' | '90' | 'annee' | 'tout'
export const PERIOD_LABEL: Record<Period, string> = { '30': '30 derniers jours', '90': '90 derniers jours', annee: 'Année en cours', tout: 'Tout l’historique' }
export const periodStart = (p: Period) => (p === 'annee' ? yearStart() : p === 'tout' ? '' : new Date(Date.now() - Number(p) * DAY).toISOString())

export function monthlySeries(xs: Expense[]) {
  const now = new Date()
  const rows = Array.from({ length: now.getUTCMonth() + 1 }, (_, m) => ({ m, carburant: 0, reparations: 0, autres: 0 }))
  ytdOf(xs).forEach((e) => {
    const r = rows[new Date(e.date).getUTCMonth()]
    if (!r) return
    if (e.category === 'Carburant') r.carburant += e.amount
    else if (['Réparation', 'Entretien préventif', 'Pneumatiques', 'Batterie', 'Pièces détachées'].includes(e.category)) r.reparations += e.amount
    else r.autres += e.amount
  })
  return rows
}

// ---------- Documents ----------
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

// ---------- Maintenance préventive ----------
export type MaintStatus = 'a_venir' | 'proche' | 'retard' | 'realise' | 'inconnu'
export const MAINT_LABEL: Record<MaintStatus, string> = { a_venir: 'À venir', proche: 'Proche', retard: 'En retard', realise: 'Réalisé', inconnu: 'Non planifié' }
export const MAINT_TONE: Record<MaintStatus, Tone> = { a_venir: 'green', proche: 'orange', retard: 'red', realise: 'gray', inconnu: 'gray' }

/** Statut d'une échéance : en retard si la date OU le kilométrage est dépassé ; proche à 30 jours ou 1 000 km. */
export function maintStatus(t: Pick<MaintenanceTask, 'dueDate' | 'dueKm'> & { status?: MaintenanceTask['status'] }, v?: Asset): MaintStatus {
  if (t.status === 'realise') return 'realise'
  if (!t.dueDate && !t.dueKm) return 'inconnu'
  const now = Date.now()
  const d = t.dueDate ? new Date(t.dueDate).getTime() : undefined
  const km = v?.mileage ?? 0
  if ((d !== undefined && d < now) || (t.dueKm !== undefined && km >= t.dueKm)) return 'retard'
  if ((d !== undefined && d < now + 30 * DAY) || (t.dueKm !== undefined && t.dueKm - km <= 1000)) return 'proche'
  return 'a_venir'
}

export const vehicleMaint = (v: Asset) => maintStatus({ dueDate: v.nextServiceDate, dueKm: v.nextServiceKm }, v)

/** Écart entre le total autorisé (devis + suppléments) et le devis initial. */
export const repairSupplements = (r: RepairOrder) => r.supplements.filter((x) => x.status === 'autorise').reduce((t, x) => t + x.amount, 0)

export const longImmobilised = (v: Asset, days = 30) => v.status === 'immobilise' && Date.now() - new Date(v.statusSince).getTime() > days * DAY

// ---------- Alertes selon le périmètre du profil ----------
export interface Alert {
  id: string
  tone: Tone
  label: string
  detail: string
  to: string
}

export function buildAlerts(s: DemoState, sess?: Session): Alert[] {
  if (!sess) return []
  const out: Alert[] = []
  const plural = (n: number, w: string) => `${n} ${w}${n > 1 && !w.endsWith('s') ? 's' : ''}`
  if (sess.role === 'garage') {
    const mine = visibleRepairs(s, sess)
    const toReceive = mine.filter((r) => r.status === 'confie')
    if (toReceive.length) out.push({ id: 'g-rec', tone: 'orange', label: `${plural(toReceive.length, 'véhicule')} à réceptionner`, detail: toReceive.map((r) => r.id).join(', '), to: '/garage' })
    const quote = mine.filter((r) => r.status === 'diagnostic' || r.status === 'devis_recu')
    if (quote.length) out.push({ id: 'g-dev', tone: 'blue', label: `${plural(quote.length, 'devis')} à préparer`, detail: quote.map((r) => r.id).join(', '), to: '/garage' })
    const go = mine.filter((r) => r.status === 'approuve')
    if (go.length) out.push({ id: 'g-go', tone: 'green', label: `${plural(go.length, 'devis')} approuvé${go.length > 1 ? 's' : ''} : travaux à démarrer`, detail: go.map((r) => r.id).join(', '), to: '/garage' })
    return out
  }
  if (sess.role === 'chauffeur' || sess.role === 'admin') {
    if (sess.role === 'admin') {
      const g = s.garages.filter((x) => !x.validated)
      if (g.length) out.push({ id: 'a-gar', tone: 'orange', label: `${plural(g.length, 'garage')} en attente de validation`, detail: g.map((x) => x.name).join(', '), to: '/admin/garages' })
    }
    return out
  }
  const vehicles = visibleVehicles(s, sess)
  const affs = visibleAffectations(s, sess)
  const repairs = visibleRepairs(s, sess)
  if (sess.role === 'beneficiaire') {
    const prop = affs.filter((a) => a.status === 'proposee')
    if (prop.length) out.push({ id: 'b-prop', tone: 'orange', label: `${plural(prop.length, 'affectation')} à accepter ou refuser`, detail: prop.map((a) => a.vehicleId).join(', '), to: '/affectations' })
    const acc = affs.filter((a) => a.status === 'acceptee')
    if (acc.length) out.push({ id: 'b-edl', tone: 'indigo', label: `${plural(acc.length, 'état')} des lieux de remise à réaliser`, detail: acc.map((a) => a.vehicleId).join(', '), to: '/affectations' })
    const nod = vehicles.filter((v) => v.status !== 'sorti' && !v.authorizedDriverIds.length)
    if (nod.length) out.push({ id: 'b-drv', tone: 'blue', label: `${plural(nod.length, 'véhicule')} sans chauffeur autorisé`, detail: nod.map((v) => v.id).join(', '), to: '/conducteurs' })
  }
  if (sess.role === 'proprietaire' || sess.role === 'centrale') {
    const prop = affs.filter((a) => a.status === 'proposee')
    if (prop.length) out.push({ id: 'p-prop', tone: 'blue', label: `${plural(prop.length, 'proposition')} d’affectation en attente de réponse`, detail: prop.map((a) => a.vehicleId).join(', '), to: '/affectations' })
  }
  const panne = repairs.filter((r) => r.status === 'soumis')
  if (panne.length && sess.role !== 'centrale') out.push({ id: 'pan', tone: 'red', label: `${plural(panne.length, 'panne')} signalée${panne.length > 1 ? 's' : ''} à confier à un garage`, detail: panne.map((r) => `${r.id} (${r.assetId})`).join(', '), to: panne.length === 1 ? `/reparations/${panne[0].id}` : '/reparations?statut=soumis' })
  const val = repairs.filter((r) => r.status === 'validation')
  if (val.length) out.push({ id: 'val', tone: 'orange', label: `${plural(val.length, 'devis')} en attente d’approbation`, detail: val.map((r) => r.id).join(', '), to: val.length === 1 ? `/reparations/${val[0].id}` : '/reparations?statut=validation' })
  const sup = repairs.filter((r) => r.status === 'en_cours' && r.supplements.some((x) => x.status === 'demande'))
  if (sup.length) out.push({ id: 'sup', tone: 'red', label: `${plural(sup.length, 'supplément')} à autoriser avant travaux`, detail: sup.map((r) => r.id).join(', '), to: sup.length === 1 ? `/reparations/${sup[0].id}` : '/reparations?statut=en_cours' })
  const rec = repairs.filter((r) => r.status === 'reception')
  if (rec.length) out.push({ id: 'rec', tone: 'orange', label: `${plural(rec.length, 'réparation')} terminée${rec.length > 1 ? 's' : ''} à réceptionner`, detail: rec.map((r) => r.id).join(', '), to: rec.length === 1 ? `/reparations/${rec[0].id}` : '/reparations?statut=reception' })
  const crit = visibleIncidents(s, sess).filter((i) => i.severity === 'grave' && i.status !== 'clos')
  if (crit.length) out.push({ id: 'inc', tone: 'red', label: `${plural(crit.length, 'incident')} grave${crit.length > 1 ? 's' : ''} non clos`, detail: crit.map((i) => `${i.id} (${i.assetId})`).join(', '), to: '/incidents' })
  const late = vehicles.filter((v) => v.status !== 'sorti' && vehicleMaint(v) === 'retard')
  if (late.length) out.push({ id: 'mnt', tone: 'orange', label: `${plural(late.length, 'entretien')} préventif${late.length > 1 ? 's' : ''} en retard`, detail: late.slice(0, 5).map((v) => v.id).join(', '), to: '/maintenance?vue=retard' })
  const immo = vehicles.filter((v) => longImmobilised(v))
  if (immo.length) out.push({ id: 'imm', tone: 'red', label: `${plural(immo.length, 'véhicule')} immobilisé${immo.length > 1 ? 's' : ''} depuis plus de 30 jours`, detail: immo.map((v) => `${v.id} (${daysBetween(v.statusSince, new Date().toISOString())} j)`).join(', '), to: `/parc?statut=immobilise` })
  if (sess.role !== 'beneficiaire') {
    const docs = visibleDocuments(s, sess).filter((d) => d.type === 'Assurance' && (docStatus(d) === 'bientot' || docStatus(d) === 'expire'))
    if (docs.length) out.push({ id: 'doc', tone: 'orange', label: `${plural(docs.length, 'assurance')} expirée${docs.length > 1 ? 's' : ''} ou proche${docs.length > 1 ? 's' : ''} de l’échéance`, detail: 'Sous 30 jours', to: '/documents?statut=bientot' })
  }
  const exp = visibleExpenses(s, sess).filter((e) => e.status === 'attente')
  if (exp.length && sess.role !== 'centrale') out.push({ id: 'exp', tone: 'gray', label: `${plural(exp.length, 'dépense')} en attente de validation`, detail: 'Carburant et factures', to: '/depenses?statut=attente' })
  return out
}

export function garageStats(g: Garage, repairs: RepairOrder[]) {
  const list = repairs.filter((r) => r.garageId === g.id)
  const done = list.filter((r) => r.invoiced !== undefined)
  const durations = list
    .filter((r) => r.status === 'cloture' || r.status === 'reception')
    .map((r) => Math.max(1, daysBetween(r.receivedAt ?? r.date, r.history[r.history.length - 1].date)))
  return {
    list,
    count: list.length,
    open: list.filter((r) => OPEN_REPAIR.includes(r.status)).length,
    invoiced: done.reduce((t, r) => t + (r.invoiced ?? 0), 0),
    overruns: done.filter((r) => (r.invoiced ?? 0) > (r.quote ?? Infinity)).length,
    measuredDelay: durations.length ? durations.reduce((t, d) => t + d, 0) / durations.length : undefined,
  }
}
