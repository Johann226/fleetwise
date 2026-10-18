// Règles de circuit regroupées : conditions de départ, prochaine étape d'un dossier, responsable,
// délais attendus et boîte « À traiter » de chaque profil. Le moteur (store) et l'interface lisent
// les mêmes fonctions : un bouton n'est jamais proposé si le moteur doit le refuser.
import type { Affectation, Asset, DemoState, RepairOrder, Session, Supplement, User } from '../data/types'
import { DAY, fcfa, fmtDate } from './format'
import { activeAffectation, canApproveQuote, canReceiveWorks, visibleAffectations, visibleDocuments, visibleRepairs, visibleVehicles } from './access'
import { OPEN_REPAIR, docStatus, garageName, orgName } from './selectors'

/** Délais attendus (jours) avant qu'une étape soit signalée en retard. */
export const SLA = { proposition: 5, remise: 3, panne: 2, diagnostic: 2, devis: 3, approbation: 3, supplement: 2, travaux: 7, reception: 2, restitution: 3 } as const

/** Nombre de jours écoulés depuis une date. */
export const since = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / DAY)
const lastStep = (r: RepairOrder) => r.history[r.history.length - 1]?.date ?? r.date

// ---------- Conducteurs et départ ----------
export const licenceExpired = (u?: User) => !!u?.licence && new Date(u.licence.expires).getTime() < Date.now()

/** Raisons liées au véhicule qui interdisent tout départ (statut, sécurité, panne non traitée, papiers). */
export function vehicleBlockers(s: DemoState, v: Asset): string[] {
  const out: string[] = []
  if (v.status === 'sorti') out.push('Véhicule sorti du parc.')
  if (v.safetyHold) out.push(`Interdit de circulation : ${v.safetyHold.reason}. Une remise en service documentée est nécessaire.`)
  else if (v.status === 'immobilise') out.push(`Véhicule immobilisé${v.statusReason ? ` : ${v.statusReason}` : ''}.`)
  if (v.status === 'maintenance') out.push('Véhicule au garage (réparation en cours).')
  if (v.status === 'mission' || s.trips.some((t) => t.vehicleId === v.id && t.status === 'en_cours')) out.push('Véhicule déjà en mission.')
  const open = s.repairs.find((r) => r.assetId === v.id && OPEN_REPAIR.includes(r.status) && v.status !== 'maintenance')
  if (open) out.push(`Panne signalée non traitée (${open.id}) : le véhicule doit d’abord être vu par un garage.`)
  s.documents
    .filter((d) => d.assetId === v.id && (d.type === 'Assurance' || d.type === 'Visite technique'))
    .forEach((d) => {
      const st = docStatus(d)
      if (st === 'expire') out.push(`${d.type} expirée depuis le ${fmtDate(d.expires)}.`)
      if (st === 'manquant') out.push(`${d.type} manquante.`)
    })
  return out
}

/** Raisons qui interdisent un départ à ce chauffeur : chaque raison est affichée telle quelle et vérifiée par le moteur. */
export function departureBlockers(s: DemoState, v: Asset, driverId: string): string[] {
  const out: string[] = []
  if (!v.authorizedDriverIds.includes(driverId)) out.push('Vous n’êtes pas chauffeur autorisé sur ce véhicule.')
  out.push(...vehicleBlockers(s, v))
  const u = s.users.find((x) => x.id === driverId)
  if (licenceExpired(u)) out.push(`Votre permis de conduire a expiré le ${fmtDate(u!.licence!.expires)}.`)
  return out
}

// ---------- Montants, suppléments, imputation ----------
export const pendingSupplement = (r: RepairOrder): Supplement | undefined => r.supplements.find((x) => x.status === 'demande')
export const authorizedSupplements = (r: RepairOrder) => r.supplements.filter((x) => x.status === 'autorise').reduce((t, x) => t + x.amount, 0)

/** Organisation qui supporte la dépense d'une réparation : prévue par l'affectation, sinon le propriétaire. */
export function costOrgId(s: DemoState, r: RepairOrder) {
  const v = s.assets.find((a) => a.id === r.assetId)!
  const aff = activeAffectation(s, v)
  return aff && aff.costBearer === 'beneficiaire' ? aff.beneficiaryOrgId : v.ownerOrgId
}

/** Personnes ayant autorisé une dépense du dossier (devis ou supplément) : elles ne peuvent pas attester le service fait. */
export const repairApprovers = (r: RepairOrder) => [r.approvedBy, ...r.supplements.filter((x) => x.status === 'autorise').map((x) => x.decidedBy)].filter(Boolean) as string[]

/** Personnes habilitées à réceptionner les travaux, hors celles qui ont autorisé la dépense. */
export function eligibleReceivers(s: DemoState, r: RepairOrder): User[] {
  const v = s.assets.find((a) => a.id === r.assetId)!
  const aff = activeAffectation(s, v)
  const role = aff && aff.receptionBy === 'beneficiaire' ? 'beneficiaire' : 'proprietaire'
  const org = role === 'beneficiaire' ? aff!.beneficiaryOrgId : v.ownerOrgId
  const no = repairApprovers(r)
  return s.users.filter((u) => u.active && !no.includes(u.id) && u.roles.some((g) => g.role === role && g.orgId === org))
}

/** Qui doit agir maintenant sur un dossier de réparation, et quoi faire. */
export function repairNextStep(s: DemoState, r: RepairOrder): { who: string; what: string; since: string; sla?: number } | undefined {
  const v = s.assets.find((a) => a.id === r.assetId)!
  const aff = activeAffectation(s, v)
  const operator = orgName(s, v.holderOrgId ?? v.ownerOrgId)
  const owner = orgName(s, v.ownerOrgId)
  const g = garageName(s, r.garageId)
  const at = lastStep(r)
  const approverFor = (amount: number) => (aff && amount <= aff.delegationMax ? `${orgName(s, aff.beneficiaryOrgId)} (délégation jusqu’à ${fcfa(aff.delegationMax)}) ou ${owner}` : `${owner} (propriétaire${aff ? ` — montant au-delà de la délégation de ${fcfa(aff.delegationMax)}` : ''})`)
  const sup = pendingSupplement(r)
  switch (r.status) {
    case 'soumis':
      return { who: `Responsable de ${operator}`, what: 'Confier le dossier à un garage autorisé', since: at, sla: SLA.panne }
    case 'confie':
      return { who: g, what: 'Réceptionner le véhicule au garage', since: at, sla: SLA.diagnostic }
    case 'diagnostic':
      return { who: g, what: r.diagnosis ? 'Préparer et soumettre le devis détaillé' : 'Saisir le diagnostic', since: at, sla: SLA.devis }
    case 'devis_recu':
      return { who: g, what: 'Reprendre le devis (modification demandée) et le soumettre à nouveau', since: at, sla: SLA.devis }
    case 'validation':
      return { who: approverFor(r.quote ?? 0), what: `Approuver, faire modifier ou refuser le devis de ${fcfa(r.quote ?? 0)}`, since: at, sla: SLA.approbation }
    case 'approuve':
      return { who: g, what: 'Démarrer les travaux autorisés', since: at, sla: SLA.diagnostic }
    case 'en_cours':
      if (sup) return { who: approverFor((r.approved ?? 0) + sup.amount), what: `Autoriser ou refuser le supplément de ${fcfa(sup.amount)} (nouveau total ${fcfa((r.approved ?? 0) + sup.amount)}) — les travaux supplémentaires attendent`, since: sup.requestedAt, sla: SLA.supplement }
      return { who: g, what: r.waitingParts ? 'Pièces attendues, puis terminer les travaux et facturer' : 'Terminer les travaux et transmettre la facture', since: at, sla: SLA.travaux }
    case 'reception': {
      const names = eligibleReceivers(s, r).map((u) => u.name)
      return { who: names.length ? names.join(', ') : `Responsable de ${aff?.receptionBy === 'beneficiaire' ? orgName(s, aff.beneficiaryOrgId) : owner}`, what: 'Contrôler les travaux et la facture, puis réceptionner (service fait)', since: at, sla: SLA.reception }
    }
    default:
      return undefined
  }
}

// ---------- Boîte « À traiter » ----------
export interface Task {
  id: string
  title: string
  detail: string
  vehicleId?: string
  ref: string
  since: string
  sla?: number
  action: string
  to: string
  urgent?: boolean
}
export const taskAge = (t: Task) => since(t.since)
export const taskLate = (t: Task) => t.sla !== undefined && taskAge(t) > t.sla

const vlabel = (v?: Asset) => (v ? `${v.id} · ${v.brand} ${v.model} · ${v.plate}` : '')

export function buildTasks(s: DemoState, sess?: Session): Task[] {
  if (!sess) return []
  const out: Task[] = []
  const veh = (id: string) => s.assets.find((a) => a.id === id)
  const repairs = visibleRepairs(s, sess)
  const affs: Affectation[] = visibleAffectations(s, sess)
  const push = (t: Task) => out.push(t)

  if (sess.role === 'garage') {
    repairs.forEach((r) => {
      const v = veh(r.assetId)
      const base = { vehicleId: r.assetId, ref: r.id, to: `/reparations/${r.id}`, detail: `${vlabel(v)} — ${r.description}`, since: lastStep(r) }
      if (r.status === 'confie') push({ ...base, id: `g-rec-${r.id}`, title: 'Réceptionner le véhicule', action: 'Déclarer la réception', sla: SLA.diagnostic })
      if (r.status === 'diagnostic' && !r.diagnosis) push({ ...base, id: `g-diag-${r.id}`, title: 'Saisir le diagnostic', action: 'Diagnostiquer', sla: SLA.diagnostic })
      if ((r.status === 'diagnostic' && r.diagnosis) || r.status === 'devis_recu') push({ ...base, id: `g-dev-${r.id}`, title: r.status === 'devis_recu' ? 'Reprendre le devis (modification demandée)' : 'Préparer le devis détaillé', action: 'Préparer le devis', sla: SLA.devis })
      if (r.status === 'approuve') push({ ...base, id: `g-go-${r.id}`, title: 'Démarrer les travaux autorisés', action: 'Démarrer', sla: SLA.diagnostic })
      if (r.status === 'en_cours' && !pendingSupplement(r)) push({ ...base, id: `g-end-${r.id}`, title: r.waitingParts ? 'En attente de pièces' : 'Terminer les travaux et facturer', action: 'Ouvrir le dossier', sla: SLA.travaux })
    })
    return out
  }
  if (sess.role === 'admin') {
    s.garages.filter((g) => !g.validated).forEach((g) => push({ id: `a-gar-${g.id}`, title: 'Garage à valider', detail: `${g.name} — ${g.location}`, ref: g.id, since: new Date(Date.now() - 30 * DAY).toISOString(), action: 'Examiner', to: '/admin/garages' }))
    return out
  }
  if (sess.role === 'chauffeur') {
    const trip = s.trips.find((t) => t.driverId === sess.userId && t.status === 'en_cours')
    if (trip) push({ id: `d-trip-${trip.id}`, title: 'Terminer le déplacement en cours', detail: `${trip.destination} — ${trip.vehicleId}`, vehicleId: trip.vehicleId, ref: trip.id, since: trip.start, action: 'Enregistrer le retour', to: '/chauffeur' })
    return out
  }

  // Responsables (propriétaire, bénéficiaire) : ce qui attend leur décision
  if (sess.role === 'proprietaire' || sess.role === 'beneficiaire') {
    const benef = sess.role === 'beneficiaire'
    affs.forEach((a) => {
      const v = veh(a.vehicleId)
      const base = { vehicleId: a.vehicleId, ref: a.id, to: `/parc/${a.vehicleId}?onglet=affectations`, detail: `${vlabel(v)} — ${orgName(s, a.ownerOrgId)} → ${orgName(s, a.beneficiaryOrgId)}` }
      if (benef && a.status === 'proposee') push({ ...base, id: `b-prop-${a.id}`, title: 'Accepter ou refuser une proposition d’affectation', since: a.proposedAt, sla: SLA.proposition, action: 'Décider' })
      if (benef && a.status === 'acceptee') push({ ...base, id: `b-edl-${a.id}`, title: new Date(a.start).getTime() > Date.now() ? `État des lieux de remise prévu le ${fmtDate(a.start)}` : 'Réaliser l’état des lieux de remise', since: a.decisionAt ?? a.proposedAt, sla: SLA.remise, action: 'Faire l’état des lieux' })
      if (a.status === 'restitution') push({ ...base, id: `r-ret-${a.id}`, title: 'Restitution demandée : état des lieux de retour', since: a.decisionAt ?? a.proposedAt, sla: SLA.restitution, action: 'Faire l’état des lieux' })
    })
    visibleVehicles(s, sess).forEach((v) => {
      const operator = (benef && v.holderOrgId === sess.orgId) || (!benef && v.ownerOrgId === sess.orgId && !v.holderOrgId)
      if (!operator || v.status === 'sorti') return
      if (benef && !v.authorizedDriverIds.length) push({ id: `b-drv-${v.id}`, title: 'Désigner les chauffeurs autorisés', detail: vlabel(v), vehicleId: v.id, ref: v.id, since: v.statusSince, action: 'Désigner', to: `/parc/${v.id}` })
      v.authorizedDriverIds.forEach((d) => {
        const u = s.users.find((x) => x.id === d)
        if (licenceExpired(u)) push({ id: `lic-${v.id}-${d}`, title: `Permis expiré : ${u!.name}`, detail: `${vlabel(v)} — retirer l’autorisation ou faire renouveler le permis`, vehicleId: v.id, ref: v.id, since: u!.licence!.expires, action: 'Revoir les chauffeurs', to: `/parc/${v.id}`, urgent: true })
      })
      if (v.safetyHold && !s.repairs.some((r) => r.assetId === v.id && OPEN_REPAIR.includes(r.status)))
        push({ id: `hold-${v.id}`, title: 'Véhicule interdit de circulation : réparation à lancer ou remise en service à documenter', detail: `${vlabel(v)} — ${v.safetyHold.reason}`, vehicleId: v.id, ref: v.id, since: v.safetyHold.since, sla: SLA.panne, action: 'Ouvrir la fiche', to: `/parc/${v.id}`, urgent: true })
    })
  }

  repairs.forEach((r) => {
    const v = veh(r.assetId)!
    const base = { vehicleId: r.assetId, ref: r.id, to: `/reparations/${r.id}`, detail: `${vlabel(v)} — ${r.description}` }
    const operator = (sess.role === 'beneficiaire' && v.holderOrgId === sess.orgId) || (sess.role === 'proprietaire' && v.ownerOrgId === sess.orgId && !v.holderOrgId)
    if (r.status === 'soumis' && operator) push({ ...base, id: `rep-sub-${r.id}`, title: 'Panne signalée : confier à un garage autorisé', since: r.date, sla: SLA.panne, action: 'Confier', urgent: r.urgency === 'critique' || r.urgency === 'haute' })
    if (r.status === 'validation' && canApproveQuote(s, sess, r)) push({ ...base, id: `rep-val-${r.id}`, title: `Devis à approuver : ${fcfa(r.quote ?? 0)}`, since: lastStep(r), sla: SLA.approbation, action: 'Examiner le devis' })
    const sup = pendingSupplement(r)
    if (r.status === 'en_cours' && sup && canApproveQuote(s, sess, r, (r.approved ?? 0) + sup.amount)) push({ ...base, id: `rep-sup-${r.id}`, title: `Supplément à autoriser avant travaux : ${fcfa(sup.amount)}`, since: sup.requestedAt, sla: SLA.supplement, action: 'Examiner le supplément', urgent: true })
    if (r.status === 'reception' && canReceiveWorks(s, sess, r) && !repairApprovers(r).includes(sess.userId)) push({ ...base, id: `rep-rec-${r.id}`, title: `Travaux à réceptionner (facture ${fcfa(r.invoiced ?? 0)})`, since: lastStep(r), sla: SLA.reception, action: 'Réceptionner' })
  })

  if (sess.role === 'proprietaire') {
    visibleDocuments(s, sess)
      .filter((d) => (d.type === 'Assurance' || d.type === 'Visite technique') && docStatus(d) === 'expire')
      .forEach((d) => push({ id: `doc-${d.id}`, title: `${d.type} expirée : véhicule bloqué au départ`, detail: vlabel(veh(d.assetId)), vehicleId: d.assetId, ref: d.id, since: d.expires!, action: 'Renouveler', to: '/documents?statut=expire', urgent: true }))
  }

  if (sess.role === 'centrale') {
    // Supervision : uniquement les étapes en retard, chez qui elles attendent
    s.repairs.forEach((r) => {
      const n = repairNextStep(s, r)
      if (!n || n.sla === undefined || since(n.since) <= n.sla) return
      push({ id: `c-${r.id}`, title: `En retard : ${n.what}`, detail: `${vlabel(veh(r.assetId))} — chez ${n.who}`, vehicleId: r.assetId, ref: r.id, since: n.since, sla: n.sla, action: 'Suivre le dossier', to: `/reparations/${r.id}` })
    })
    s.affectations.filter((a) => a.status === 'proposee' && since(a.proposedAt) > SLA.proposition).forEach((a) => push({ id: `c-aff-${a.id}`, title: 'Proposition d’affectation sans réponse', detail: `${vlabel(veh(a.vehicleId))} — ${orgName(s, a.beneficiaryOrgId)} n’a pas répondu`, vehicleId: a.vehicleId, ref: a.id, since: a.proposedAt, sla: SLA.proposition, action: 'Suivre', to: '/affectations' }))
    s.assets.filter((v) => v.safetyHold && since(v.safetyHold.since) > 30).forEach((v) => push({ id: `c-imm-${v.id}`, title: 'Immobilisation de plus de 30 jours : décision attendue (réparer ou réformer)', detail: `${vlabel(v)} — ${v.safetyHold!.reason}`, vehicleId: v.id, ref: v.id, since: v.safetyHold!.since, sla: 30, action: 'Ouvrir la fiche', to: `/parc/${v.id}` }))
  }
  return out.sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || Number(taskLate(b)) - Number(taskLate(a)) || a.since.localeCompare(b.since))
}
