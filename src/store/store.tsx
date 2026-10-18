import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  Affectation,
  Asset,
  AssetDocument,
  AuditEntity,
  AuditEntry,
  CheckValue,
  DemoState,
  Expense,
  Incident,
  InspectionItem,
  OrgSettings,
  QuoteLine,
  RepairOrder,
  Supplement,
  Role,
  RoleGrant,
  Session,
  User,
} from '../data/types'
import { DATA_VERSION, buildDemoState } from '../data/demoData'
import { addDays, fcfa, fmtDate, num, todayIso } from '../lib/format'
import { SEVERITY, STATUS_LABEL } from '../lib/selectors'
import { ROLE_META, activeAffectation, canApproveQuote, canManageRepair, canReceiveWorks, isGarageOf, vehicleRights } from '../lib/access'
import { costOrgId, departureBlockers, eligibleReceivers, licenceExpired, pendingSupplement, repairApprovers } from '../lib/workflow'
import { INSPECTION_ITEMS } from '../data/types'

const KEY = 'fleetwise-demo'

function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as DemoState
      if (s.version === DATA_VERSION) return s
    }
  } catch {
    /* stockage indisponible : on repart des données de démonstration */
  }
  return buildDemoState()
}

export type Result = { ok: true; message: string; id?: string } | { ok: false; message: string }
const ok = (message: string, id?: string): Result => ({ ok: true, message, id })
const ko = (message: string): Result => ({ ok: false, message })
const DENIED = (role?: Role) => ko(`Action non autorisée pour le profil « ${role ? ROLE_META[role].short : 'non connecté'} ».`)

const seq = (prefix: string, list: { id: string }[], pad = 4) => {
  const max = list.reduce((m, x) => Math.max(m, Number(x.id.replace(/\D/g, '').slice(-pad)) || 0), 0)
  return `${prefix}-${String(max + 1).padStart(pad, '0')}`
}
const newToken = () => `FW-${Math.random().toString(36).slice(2, 8).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`
const OPEN = ['soumis', 'confie', 'diagnostic', 'devis_recu', 'validation', 'approuve', 'en_cours', 'reception']
const total = (lines: QuoteLine[], labor: number) => lines.reduce((t, l) => t + l.qty * l.unitPrice, 0) + labor

export interface InspectionInput {
  /** Chaque point doit être contrôlé : un point non renseigné bloque l'enregistrement. */
  items: Partial<Record<InspectionItem, CheckValue>>
  comment: string
  km: number
  fuelLevel?: string
  photo?: string
}

function useDemoStore() {
  const [state, setState] = useState<DemoState>(load)
  const ref = useRef(state)
  ref.current = state

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* quota ou navigation privée : la démo continue en mémoire */
    }
  }, [state])

  // Mutation synchrone : l'état de référence est mis à jour immédiatement, si bien que plusieurs actions
  // enchaînées (import en masse, par exemple) voient chacune le résultat de la précédente.
  const mutate = useCallback((fn: (d: DemoState) => void) => {
    const d = structuredClone(ref.current)
    fn(d)
    ref.current = d
    setState(d)
  }, [])

  const s = () => ref.current
  const sess = () => ref.current.session
  const me = (): User | undefined => s().users.find((u) => u.id === sess()?.userId)
  const veh = (id: string) => s().assets.find((a) => a.id === id)
  const orgShort = (id?: string) => s().organizations.find((o) => o.id === id)?.short ?? '—'

  /** Ajoute une entrée au journal : jamais modifiée ni supprimée ensuite. */
  const audit = (d: DemoState, action: string, entity: AuditEntity, entityId: string, extra: Partial<AuditEntry> = {}) => {
    const se = d.session
    const u = d.users.find((x) => x.id === se?.userId)
    d.audit.push({ id: seq('LOG', d.audit, 5), date: todayIso(), userId: u?.id ?? 'systeme', userName: u?.name ?? 'Système', role: se?.role ?? 'systeme', orgId: se?.orgId, action, entity, entityId, ...extra })
  }
  const setVehicleStatus = (d: DemoState, v: Asset, status: Asset['status'], reason?: string) => {
    if (v.status === status) return
    const before = v.status
    v.status = status
    v.statusSince = todayIso()
    v.statusReason = reason
    audit(d, `Changement de statut du véhicule`, 'vehicule', v.id, { vehicleId: v.id, before: STATUS_LABEL[before], after: STATUS_LABEL[status], reason })
  }
  /** Statut de service normal du véhicule (affecté s'il est mis à disposition). */
  const serviceStatus = (v: Asset): Asset['status'] => (v.holderOrgId ? 'affecte' : 'disponible')
  /** Statut après une opération (fin de mission, réparation annulée…) : un blocage de sécurité n'est jamais effacé au passage. */
  const releaseStatus = (v: Asset): Asset['status'] => (v.safetyHold ? 'immobilise' : serviceStatus(v))
  const setHold = (d: DemoState, v: Asset, reason: string, incidentId?: string) => {
    if (!v.safetyHold) audit(d, 'Interdiction de circulation (blocage de sécurité)', 'vehicule', v.id, { vehicleId: v.id, reason })
    v.safetyHold = { reason, since: todayIso(), incidentId: incidentId ?? v.safetyHold?.incidentId }
  }
  const missing = (input: InspectionInput) => INSPECTION_ITEMS.filter((k) => !input.items[k])
  const hasBlocking = (d: DemoState, v: Asset, exceptRepair?: string) =>
    d.repairs.some((r) => r.assetId === v.id && r.id !== exceptRepair && OPEN.includes(r.status)) ||
    d.incidents.some((i) => i.assetId === v.id && i.status !== 'clos' && i.severity === 'grave' && !i.repairId)

  // ---------- Session (simulation de profils) ----------
  const login = (p: Session) =>
    mutate((d) => {
      const switching = d.session?.userId === p.userId
      d.session = p
      audit(d, switching ? `Changement de contexte : ${ROLE_META[p.role].short}` : `Ouverture du profil de démonstration : ${ROLE_META[p.role].short}`, 'compte', p.userId)
    })
  const logout = () => mutate((d) => void (d.session = undefined))

  // ---------- Véhicules ----------
  const addVehicle = (input: Pick<Asset, 'inventoryCode' | 'vin' | 'plate' | 'category' | 'brand' | 'model' | 'year' | 'fuel' | 'seats' | 'color' | 'mileage' | 'site' | 'acquisitionValue' | 'acquisitionDate'> & { photo?: string }, origin: 'saisie' | 'import' = 'saisie'): Result => {
    const se = sess()
    if (se?.role !== 'proprietaire') return DENIED(se?.role)
    if (s().assets.some((a) => a.plate === input.plate)) return ko(`L’immatriculation ${input.plate} existe déjà dans le parc.`)
    if (input.inventoryCode && s().assets.some((a) => a.inventoryCode === input.inventoryCode)) return ko(`Le code d’inventaire ${input.inventoryCode} est déjà utilisé.`)
    const id = seq('VEH', s().assets)
    mutate((d) => {
      const now = todayIso()
      d.assets.push({ ...input, id, kind: 'vehicule', ownerOrgId: se.orgId!, authorizedDriverIds: [], mileageUpdatedAt: now, status: 'disponible', statusSince: now, lastServiceDate: now, serviceIntervalKm: 10_000, serviceIntervalDays: 180, nextServiceDate: addDays(now, 180), nextServiceKm: input.mileage + 10_000, qrToken: newToken(), revokedQrTokens: [], hue: Math.floor(Math.random() * 360) })
      d.maintenance.push({ id: seq('MNT', d.maintenance), assetId: id, type: 'Vidange et filtres', dueDate: addDays(now, 180), dueKm: input.mileage + 10_000, status: 'planifie', cost: 70_000 })
      audit(d, origin === 'import' ? `Véhicule importé (${input.inventoryCode || 'sans code'})` : `Véhicule enregistré (${input.inventoryCode || 'sans code'})`, origin === 'import' ? 'import' : 'vehicule', id, { vehicleId: id })
    })
    return ok(`${id} enregistré — QR code généré`, id)
  }

  const updateVehicle = (id: string, patch: Partial<Pick<Asset, 'inventoryCode' | 'vin' | 'plate' | 'category' | 'brand' | 'model' | 'year' | 'fuel' | 'seats' | 'color' | 'site' | 'acquisitionValue' | 'serviceIntervalKm' | 'serviceIntervalDays'>>): Result => {
    const v = veh(id)
    if (!v || !vehicleRights(s(), sess(), v).edit) return DENIED(sess()?.role)
    const changed = (Object.keys(patch) as (keyof typeof patch)[]).filter((k) => patch[k] !== undefined && patch[k] !== v[k])
    if (!changed.length) return ok('Aucune modification')
    mutate((d) => {
      const x = d.assets.find((a) => a.id === id)!
      changed.forEach((k) => {
        audit(d, `Fiche modifiée : ${k}`, 'vehicule', id, { vehicleId: id, before: String(x[k] ?? '—'), after: String(patch[k]) })
        Object.assign(x, { [k]: patch[k] })
      })
    })
    return ok(`Fiche ${id} mise à jour (${changed.length} champ${changed.length > 1 ? 's' : ''})`)
  }

  const recordMileage = (id: string, km: number): Result => {
    const v = veh(id)
    const se = sess()
    if (!v || !(vehicleRights(s(), se, v).manageOps || vehicleRights(s(), se, v).drive)) return DENIED(se?.role)
    if (!(km >= v.mileage)) return ko(`Le relevé doit être supérieur ou égal au kilométrage connu (${num(v.mileage)} km).`)
    mutate((d) => {
      const x = d.assets.find((a) => a.id === id)!
      audit(d, 'Relevé kilométrique', 'vehicule', id, { vehicleId: id, before: `${x.mileage} km`, after: `${km} km` })
      x.mileage = km
      x.mileageUpdatedAt = todayIso()
    })
    return ok(`Relevé de ${num(km)} km enregistré`)
  }

  const regenerateQr = (id: string): Result => {
    const v = veh(id)
    if (!v || !vehicleRights(s(), sess(), v).qr) return DENIED(sess()?.role)
    mutate((d) => {
      const x = d.assets.find((a) => a.id === id)!
      x.revokedQrTokens.push(x.qrToken)
      x.qrToken = newToken()
      audit(d, 'QR code régénéré — ancien code révoqué', 'vehicule', id, { vehicleId: id })
    })
    return ok('Nouveau QR code généré, l’ancien est révoqué')
  }

  const declareImmobilisation = (id: string, reason: string): Result => {
    const v = veh(id)
    if (!v || !vehicleRights(s(), sess(), v).declareImmobilisation) return DENIED(sess()?.role)
    if (!reason.trim()) return ko('Le motif de l’immobilisation est obligatoire.')
    if (v.status === 'mission') return ko(`${id} est en mission : terminez le déplacement avant de l’immobiliser.`)
    mutate((d) => {
      const x = d.assets.find((a) => a.id === id)!
      setHold(d, x, reason.trim())
      if (x.status !== 'maintenance') setVehicleStatus(d, x, 'immobilise', reason.trim())
    })
    return ok(`${id} déclaré immobilisé`)
  }

  /** Remise en service : résolution écrite, contrôle des six points et clôture explicite des incidents graves. */
  const liftImmobilisation = (id: string, input: { resolution: string; inspection: InspectionInput; closeIncidentIds: string[] }): Result => {
    const v = veh(id)
    const se = sess()
    if (!v || !vehicleRights(s(), se, v).declareImmobilisation) return DENIED(se?.role)
    if (v.status !== 'immobilise' && !v.safetyHold) return ko('Le véhicule n’est pas immobilisé.')
    const open = s().repairs.find((r) => r.assetId === id && OPEN.includes(r.status))
    if (open) return ko(`La réparation ${open.id} est encore ouverte : la remise en service se fait à sa réception.`)
    if (input.resolution.trim().length < 10) return ko('Décrivez précisément la résolution (10 caractères minimum) : elle est conservée dans le journal.')
    const miss = missing(input.inspection)
    if (miss.length) return ko(`Contrôle de remise en service incomplet : ${miss.length} point(s) non renseigné(s).`)
    if (Object.values(input.inspection.items).includes('critique')) return ko('Le contrôle de remise en service relève un défaut critique : le véhicule reste immobilisé.')
    if (!(input.inspection.km >= v.mileage)) return ko(`Le kilométrage relevé doit être au moins égal au kilométrage connu (${num(v.mileage)} km).`)
    const graves = s().incidents.filter((i) => i.assetId === id && i.status !== 'clos' && i.severity === 'grave')
    const left = graves.find((i) => !input.closeIncidentIds.includes(i.id))
    if (left) return ko(`L’incident grave ${left.id} reste ouvert : confirmez sa résolution pour remettre le véhicule en service.`)
    mutate((d) => {
      const x = d.assets.find((a) => a.id === id)!
      const { id: insId } = recordInspection(d, id, 'remise_service', input.inspection)
      audit(d, 'Contrôle de remise en service enregistré', 'inspection', insId, { vehicleId: id, reason: input.resolution.trim() })
      d.incidents.filter((i) => input.closeIncidentIds.includes(i.id) && i.status !== 'clos').forEach((i) => {
        i.status = 'clos'
        i.history.push({ date: todayIso(), label: `Incident clos — résolution : ${input.resolution.trim()}`, by: me()?.name ?? '—' })
        audit(d, 'Incident clos (résolution documentée)', 'incident', i.id, { vehicleId: id, reason: input.resolution.trim() })
      })
      const before = x.safetyHold?.reason
      x.safetyHold = undefined
      x.mileage = input.inspection.km
      x.mileageUpdatedAt = todayIso()
      setVehicleStatus(d, x, serviceStatus(x), `Remise en service — ${input.resolution.trim()}`)
      audit(d, 'Interdiction de circulation levée', 'vehicule', id, { vehicleId: id, before, after: 'Autorisé à circuler', reason: input.resolution.trim() })
    })
    return ok(`${id} remis en service — résolution, contrôle et clôture des incidents tracés dans le journal`)
  }

  const exitFleet = (id: string, reason: string): Result => {
    const v = veh(id)
    if (!v || !vehicleRights(s(), sess(), v).exit) return DENIED(sess()?.role)
    if (!reason.trim()) return ko('Le motif de sortie du parc est obligatoire.')
    if (s().repairs.some((r) => r.assetId === id && OPEN.includes(r.status))) return ko('Clôturez ou annulez les réparations ouvertes avant la sortie du parc.')
    mutate((d) => {
      const x = d.assets.find((a) => a.id === id)!
      setVehicleStatus(d, x, 'sorti', reason.trim())
      x.authorizedDriverIds = []
      x.revokedQrTokens.push(x.qrToken)
      audit(d, 'Sortie du parc', 'vehicule', id, { vehicleId: id, reason: reason.trim() })
    })
    return ok(`${id} sorti du parc — son historique est conservé`)
  }

  const setDrivers = (vehicleId: string, driverIds: string[]): Result => {
    const v = veh(vehicleId)
    const se = sess()
    if (!v || !vehicleRights(s(), se, v).manageOps) return DENIED(se?.role)
    const opOrg = v.holderOrgId ?? v.ownerOrgId
    const bad = driverIds.find((id) => !s().users.find((u) => u.id === id)?.roles.some((r) => r.role === 'chauffeur' && r.orgId === opOrg))
    if (bad) return ko('Seuls les chauffeurs de l’organisation exploitante peuvent être autorisés.')
    const expired = driverIds.map((id) => s().users.find((u) => u.id === id)).find((u) => !v.authorizedDriverIds.includes(u!.id) && licenceExpired(u))
    if (expired) return ko(`Le permis de ${expired.name} a expiré le ${fmtDate(expired.licence!.expires)} : autorisation impossible tant qu’il n’est pas renouvelé.`)
    mutate((d) => {
      const x = d.assets.find((a) => a.id === vehicleId)!
      const name = (id: string) => d.users.find((u) => u.id === id)?.name
      driverIds.filter((id) => !x.authorizedDriverIds.includes(id)).forEach((id) => audit(d, `Chauffeur autorisé : ${name(id)}`, 'vehicule', vehicleId, { vehicleId }))
      x.authorizedDriverIds.filter((id) => !driverIds.includes(id)).forEach((id) => audit(d, `Autorisation retirée : ${name(id)}`, 'vehicule', vehicleId, { vehicleId }))
      x.authorizedDriverIds = driverIds
    })
    return ok(driverIds.length ? `${driverIds.length} chauffeur(s) autorisé(s) sur ${vehicleId}` : `Plus aucun chauffeur autorisé sur ${vehicleId}`)
  }

  const setLocalManager = (vehicleId: string, userId: string): Result => {
    const v = veh(vehicleId)
    const se = sess()
    if (!v || se?.role !== 'beneficiaire' || v.holderOrgId !== se.orgId) return DENIED(se?.role)
    mutate((d) => {
      const x = d.assets.find((a) => a.id === vehicleId)!
      x.localManagerId = userId
      const aff = d.affectations.find((a) => a.id === x.affectationId)
      if (aff) aff.localManagerId = userId
      audit(d, `Responsable local désigné : ${d.users.find((u) => u.id === userId)?.name}`, 'affectation', aff?.id ?? vehicleId, { vehicleId })
    })
    return ok('Responsable local désigné')
  }

  // ---------- Affectations ----------
  const proposeAffectation = (input: { vehicleId: string; beneficiaryOrgId: string; start: string; end?: string; conditions: string; delegationMax: number; receptionBy: Affectation['receptionBy']; costBearer: Affectation['costBearer'] }): Result => {
    const v = veh(input.vehicleId)
    const se = sess()
    if (!v || !vehicleRights(s(), se, v).proposeAffectation) return v && se?.role === 'proprietaire' && v.ownerOrgId === se.orgId ? ko(v.holderOrgId ? `${v.id} est déjà affecté à ${orgShort(v.holderOrgId)}.` : `Une proposition est déjà en attente sur ${v.id}.`) : DENIED(se?.role)
    if (input.beneficiaryOrgId === v.ownerOrgId) return ko('Le bénéficiaire doit être une autre organisation que le propriétaire.')
    if (v.status === 'immobilise' || v.status === 'maintenance') return ko(`${v.id} est ${v.status === 'immobilise' ? 'immobilisé' : 'en maintenance'} : affectation impossible tant qu’il n’est pas remis en service.`)
    if (v.status === 'mission') return ko(`${v.id} est en mission : attendez la fin du déplacement.`)
    if (input.end && input.end <= input.start) return ko('La date de fin doit être postérieure à la date de début.')
    const conflict = s().affectations.find((a) => a.vehicleId === v.id && ['proposee', 'acceptee', 'active', 'restitution'].includes(a.status) && a.start < (input.end ?? '9999') && input.start < (a.end ?? '9999'))
    if (conflict) return ko(`Conflit de dates avec l’affectation ${conflict.id} (${orgShort(conflict.beneficiaryOrgId)}).`)
    const id = seq('AFF', s().affectations)
    mutate((d) => {
      d.affectations.push({ id, ...input, ownerOrgId: v.ownerOrgId, status: 'proposee', proposedBy: se!.userId, proposedAt: todayIso() })
      audit(d, `Affectation proposée à ${orgShort(input.beneficiaryOrgId)}`, 'affectation', id, { vehicleId: v.id, after: `Du ${fmtDate(input.start)}${input.end ? ` au ${fmtDate(input.end)}` : ''} — délégation ${fcfa(input.delegationMax)} — réparations payées par le ${input.costBearer === 'beneficiaire' ? 'bénéficiaire' : 'propriétaire'}` })
    })
    return ok(`Proposition ${id} envoyée à ${orgShort(input.beneficiaryOrgId)} — en attente d’acceptation`, id)
  }

  const cancelAffectation = (id: string, reason: string): Result => {
    const a = s().affectations.find((x) => x.id === id)
    const se = sess()
    if (!a || se?.role !== 'proprietaire' || a.ownerOrgId !== se.orgId || a.status !== 'proposee') return DENIED(se?.role)
    mutate((d) => {
      const x = d.affectations.find((y) => y.id === id)!
      x.status = 'annulee'
      x.decisionReason = reason || 'Annulée par le propriétaire'
      audit(d, 'Proposition d’affectation annulée', 'affectation', id, { vehicleId: a.vehicleId, reason: x.decisionReason })
    })
    return ok(`Proposition ${id} annulée`)
  }

  const decideAffectation = (id: string, accept: boolean, reason: string): Result => {
    const a = s().affectations.find((x) => x.id === id)
    const se = sess()
    if (!a || se?.role !== 'beneficiaire' || a.beneficiaryOrgId !== se.orgId) return DENIED(se?.role)
    if (a.status !== 'proposee') return ko('Cette proposition a déjà été traitée.')
    if (!accept && !reason.trim()) return ko('Indiquez le motif du refus.')
    const v = veh(a.vehicleId)!
    if (accept && (v.status === 'immobilise' || v.status === 'maintenance' || v.status === 'sorti')) return ko(`${v.id} n’est plus disponible (${v.status}). Refusez la proposition ou contactez le propriétaire.`)
    mutate((d) => {
      const x = d.affectations.find((y) => y.id === id)!
      x.status = accept ? 'acceptee' : 'refusee'
      x.decisionBy = se.userId
      x.decisionAt = todayIso()
      x.decisionReason = reason.trim() || undefined
      audit(d, accept ? 'Affectation acceptée' : 'Affectation refusée', 'affectation', id, { vehicleId: a.vehicleId, reason: x.decisionReason })
    })
    return ok(accept ? `Affectation ${id} acceptée — réalisez l’état des lieux de remise` : `Affectation ${id} refusée`)
  }

  const recordInspection = (d: DemoState, vehicleId: string, kind: 'depart' | 'remise' | 'restitution' | 'remise_service', input: InspectionInput, affectationId?: string) => {
    const id = seq('INS', d.inspections)
    const critical = Object.values(input.items).includes('critique')
    d.inspections.push({ id, vehicleId, userId: d.session!.userId, orgId: d.session!.orgId, date: todayIso(), kind, km: input.km, fuelLevel: input.fuelLevel, items: input.items as Record<InspectionItem, CheckValue>, comment: input.comment, photo: input.photo, critical, affectationId })
    return { id, critical }
  }

  const handover = (affId: string, input: InspectionInput, localManagerId?: string): Result => {
    const a = s().affectations.find((x) => x.id === affId)
    const se = sess()
    if (!a || se?.role !== 'beneficiaire' || a.beneficiaryOrgId !== se.orgId) return DENIED(se?.role)
    if (a.status !== 'acceptee') return ko('L’état des lieux de remise suit l’acceptation de l’affectation.')
    if (a.start.slice(0, 10) > todayIso().slice(0, 10)) return ko(`L’affectation commence le ${fmtDate(a.start)} : la remise du véhicule se fera à cette date, pas avant.`)
    const v = veh(a.vehicleId)!
    if (v.status === 'mission') return ko(`${v.id} est encore en mission chez le propriétaire : attendez son retour.`)
    const miss = missing(input)
    if (miss.length) return ko(`État des lieux incomplet : ${miss.length} point(s) non contrôlé(s).`)
    if (!(input.km >= v.mileage)) return ko(`Le kilométrage relevé doit être au moins égal au kilométrage connu (${num(v.mileage)} km).`)
    const manager = localManagerId ?? se.userId
    if (!s().users.some((u) => u.id === manager && u.roles.some((g) => g.role === 'beneficiaire' && g.orgId === se.orgId))) return ko('Le responsable local doit être un responsable de votre organisation.')
    mutate((d) => {
      const { id, critical } = recordInspection(d, a.vehicleId, 'remise', input, affId)
      const x = d.affectations.find((y) => y.id === affId)!
      const vv = d.assets.find((y) => y.id === a.vehicleId)!
      x.status = 'active'
      x.handoverInspectionId = id
      x.localManagerId = manager
      vv.holderOrgId = a.beneficiaryOrgId
      vv.affectationId = affId
      vv.localManagerId = manager
      // Les chauffeurs du propriétaire perdent l'autorisation : seule l'organisation bénéficiaire exploite le véhicule
      vv.authorizedDriverIds.forEach((uid) => audit(d, `Autorisation retirée à la remise : ${d.users.find((u) => u.id === uid)?.name}`, 'vehicule', vv.id, { vehicleId: vv.id }))
      vv.authorizedDriverIds = []
      audit(d, `Responsable local désigné : ${d.users.find((u) => u.id === manager)?.name}`, 'affectation', affId, { vehicleId: vv.id })
      vv.mileage = input.km
      vv.mileageUpdatedAt = todayIso()
      vv.site = `${d.organizations.find((o) => o.id === a.beneficiaryOrgId)?.city} — ${d.organizations.find((o) => o.id === a.beneficiaryOrgId)?.short}`
      d.documents.push({ id: seq('DOC', d.documents), assetId: a.vehicleId, type: 'État des lieux', issued: todayIso() })
      audit(d, `État des lieux de remise enregistré — affectation active${critical ? ' (défaut critique signalé)' : ''}`, 'inspection', id, { vehicleId: a.vehicleId })
      if (critical) setHold(d, vv, 'Défaut critique à l’état des lieux de remise')
      setVehicleStatus(d, vv, critical ? 'immobilise' : 'affecte', critical ? 'Défaut critique à l’état des lieux de remise' : `Affecté à ${d.organizations.find((o) => o.id === a.beneficiaryOrgId)?.short}`)
    })
    return ok(`Affectation ${affId} active : désignez maintenant le chauffeur autorisé`)
  }

  const requestRestitution = (affId: string, reason: string): Result => {
    const a = s().affectations.find((x) => x.id === affId)
    const se = sess()
    if (!a || !((se?.role === 'beneficiaire' && a.beneficiaryOrgId === se.orgId) || (se?.role === 'proprietaire' && a.ownerOrgId === se.orgId))) return DENIED(se?.role)
    if (a.status !== 'active') return ko('Seule une affectation active peut faire l’objet d’une restitution.')
    if (!reason.trim()) return ko('Indiquez le motif de la restitution.')
    mutate((d) => {
      const x = d.affectations.find((y) => y.id === affId)!
      x.status = 'restitution'
      x.restitutionRequestedBy = se.userId
      x.restitutionReason = reason.trim()
      audit(d, 'Restitution demandée', 'affectation', affId, { vehicleId: a.vehicleId, reason: reason.trim() })
    })
    return ok('Restitution demandée — l’état des lieux de retour clôturera l’affectation')
  }

  const returnVehicle = (affId: string, input: InspectionInput): Result => {
    const a = s().affectations.find((x) => x.id === affId)
    const se = sess()
    if (!a || !((se?.role === 'beneficiaire' && a.beneficiaryOrgId === se.orgId) || (se?.role === 'proprietaire' && a.ownerOrgId === se.orgId))) return DENIED(se?.role)
    if (a.status !== 'restitution') return ko('Demandez d’abord la restitution.')
    const v = veh(a.vehicleId)!
    if (v.status === 'mission') return ko(`${v.id} est en mission : le déplacement doit être terminé avant la restitution.`)
    const openRep = s().repairs.find((r) => r.assetId === v.id && OPEN.includes(r.status))
    if (openRep) return ko(`La réparation ${openRep.id} est encore ouverte : clôturez-la (ou annulez-la) avant la restitution, sinon le dossier n’aurait plus de responsable.`)
    const miss = missing(input)
    if (miss.length) return ko(`État des lieux incomplet : ${miss.length} point(s) non contrôlé(s).`)
    if (!(input.km >= v.mileage)) return ko(`Le kilométrage relevé doit être au moins égal au kilométrage connu (${num(v.mileage)} km).`)
    mutate((d) => {
      const { id, critical } = recordInspection(d, a.vehicleId, 'restitution', input, affId)
      const x = d.affectations.find((y) => y.id === affId)!
      const vv = d.assets.find((y) => y.id === a.vehicleId)!
      x.status = 'cloturee'
      x.returnInspectionId = id
      x.closedAt = todayIso()
      x.end = x.end && x.end < todayIso() ? x.end : todayIso()
      vv.holderOrgId = undefined
      vv.affectationId = undefined
      vv.localManagerId = undefined
      vv.authorizedDriverIds = []
      vv.mileage = input.km
      vv.mileageUpdatedAt = todayIso()
      vv.site = `Retour — ${d.organizations.find((o) => o.id === vv.ownerOrgId)?.short}`
      d.documents.push({ id: seq('DOC', d.documents), assetId: a.vehicleId, type: 'État des lieux', issued: todayIso() })
      audit(d, 'État des lieux de restitution enregistré — affectation clôturée (historique conservé)', 'affectation', affId, { vehicleId: a.vehicleId })
      if (critical) setHold(d, vv, 'Défaut critique à la restitution')
      if (vv.status === 'affecte' || critical) setVehicleStatus(d, vv, critical ? 'immobilise' : 'disponible', critical ? 'Défaut critique à la restitution' : 'Restitué au propriétaire')
    })
    return ok(`Véhicule restitué à ${orgShort(a.ownerOrgId)} — affectation clôturée`)
  }

  // ---------- Chauffeur : inspections, déplacements, pannes ----------
  const inspectBeforeDeparture = (vehicleId: string, input: InspectionInput): Result & { critical?: boolean } => {
    const v = veh(vehicleId)
    const se = sess()
    if (!v || !vehicleRights(s(), se, v).drive) return ko('Vous n’êtes pas autorisé sur ce véhicule.')
    const miss = missing(input)
    if (miss.length) return ko(`Contrôlez les ${INSPECTION_ITEMS.length} points : ${miss.length} non renseigné(s).`)
    if (!(input.km >= v.mileage)) return ko(`Le kilométrage relevé doit être au moins égal au kilométrage connu (${num(v.mileage)} km).`)
    const critical = Object.values(input.items).includes('critique')
    const defects = Object.entries(input.items).filter(([, x]) => x !== 'ok').map(([k]) => k)
    let insId = ''
    mutate((d) => {
      const r = recordInspection(d, vehicleId, 'depart', input)
      insId = r.id
      const vv = d.assets.find((y) => y.id === vehicleId)!
      vv.mileage = input.km
      vv.mileageUpdatedAt = todayIso()
      audit(d, critical ? `Inspection avant départ : défaut critique (${defects.join(', ')}) — départ bloqué` : defects.length ? `Inspection avant départ : anomalies signalées (${defects.join(', ')})` : 'Inspection avant départ conforme', 'inspection', r.id, { vehicleId, orgId: vv.holderOrgId ?? vv.ownerOrgId })
      if (critical) {
        const incId = seq('INC', d.incidents)
        d.incidents.unshift({ id: incId, assetId: vehicleId, orgId: vv.holderOrgId ?? vv.ownerOrgId, declaredBy: se!.userId, date: todayIso(), place: 'Inspection avant départ', type: 'Défaut à l’inspection', description: `Défaut critique : ${defects.join(', ')}. ${input.comment}`.trim(), severity: 'grave', status: 'ouvert', cost: 0, photo: input.photo, history: [{ date: todayIso(), label: 'Défaut critique signalé à l’inspection', by: me()?.name ?? '—' }] })
        audit(d, 'Incident créé automatiquement (défaut critique)', 'incident', incId, { vehicleId, orgId: vv.holderOrgId ?? vv.ownerOrgId })
        setHold(d, vv, `Défaut critique à l’inspection avant départ (${defects.join(', ')})`, incId)
        setVehicleStatus(d, vv, 'immobilise', `Défaut critique à l’inspection avant départ (${defects.join(', ')})`)
      }
    })
    return critical ? { ok: true, message: 'Défaut critique : le véhicule est immobilisé, le départ est bloqué. Le responsable est alerté.', critical: true, id: insId } : { ok: true, message: defects.length ? 'Inspection enregistrée avec anomalies non bloquantes' : 'Inspection conforme : départ autorisé', id: insId }
  }

  const lastInspectionOk = (vehicleId: string, userId: string) => {
    const ins = [...s().inspections].reverse().find((i) => i.vehicleId === vehicleId && i.userId === userId && i.kind === 'depart')
    return ins && Date.now() - new Date(ins.date).getTime() < 12 * 3_600_000 && !ins.critical ? ins : undefined
  }

  const startTrip = (input: { vehicleId: string; kmStart: number; destination: string; reason: string; passengers: number }): Result => {
    const v = veh(input.vehicleId)
    const se = sess()
    if (!v || se?.role !== 'chauffeur') return DENIED(se?.role)
    const blockers = departureBlockers(s(), v, se.userId)
    if (blockers.length) return ko(`Départ impossible — ${blockers[0]}`)
    if (s().trips.some((t) => t.driverId === se.userId && t.status === 'en_cours')) return ko('Vous avez déjà un déplacement en cours : terminez-le avant d’en démarrer un autre.')
    if (!input.destination.trim() || !input.reason.trim()) return ko('La destination et le motif sont obligatoires.')
    if (!(input.kmStart >= v.mileage)) return ko(`Le kilométrage au départ doit être au moins égal au kilométrage connu (${num(v.mileage)} km).`)
    if (input.passengers < 0 || input.passengers > Math.max(0, v.seats - 1)) return ko(`Nombre de passagers invalide (0 à ${Math.max(0, v.seats - 1)} pour ce véhicule).`)
    const ins = lastInspectionOk(v.id, se.userId)
    if (!ins) return ko('Effectuez l’inspection avant départ (valable 12 heures) avant de démarrer.')
    const id = seq('DEP', s().trips)
    mutate((d) => {
      const vv = d.assets.find((y) => y.id === v.id)!
      d.trips.push({ id, vehicleId: v.id, driverId: se.userId, orgId: vv.holderOrgId ?? vv.ownerOrgId, start: todayIso(), kmStart: input.kmStart, destination: input.destination.trim(), reason: input.reason.trim(), passengers: input.passengers, inspectionId: ins.id, status: 'en_cours' })
      vv.mileage = input.kmStart
      vv.mileageUpdatedAt = todayIso()
      audit(d, `Départ — ${input.destination.trim()} (${input.passengers} passager${input.passengers > 1 ? 's' : ''})`, 'deplacement', id, { vehicleId: v.id, orgId: vv.holderOrgId ?? vv.ownerOrgId, after: `${input.kmStart} km` })
      setVehicleStatus(d, vv, 'mission', `Déplacement ${id}`)
    })
    return ok(`Déplacement ${id} démarré — bonne route`, id)
  }

  const endTrip = (tripId: string, kmEnd: number, observations: string): Result => {
    const t = s().trips.find((x) => x.id === tripId)
    const se = sess()
    if (!t || se?.role !== 'chauffeur' || t.driverId !== se.userId) return DENIED(se?.role)
    if (t.status !== 'en_cours') return ko('Ce déplacement est déjà terminé.')
    if (!(kmEnd >= t.kmStart)) return ko(`Le kilométrage de retour (${num(kmEnd)} km) doit être supérieur ou égal au kilométrage de départ (${num(t.kmStart)} km).`)
    mutate((d) => {
      const x = d.trips.find((y) => y.id === tripId)!
      const vv = d.assets.find((y) => y.id === t.vehicleId)!
      x.status = 'terminee'
      x.end = todayIso()
      x.kmEnd = kmEnd
      x.observations = observations.trim() || undefined
      vv.mileage = Math.max(vv.mileage, kmEnd)
      vv.mileageUpdatedAt = todayIso()
      audit(d, `Retour — ${x.destination} (${num(kmEnd - x.kmStart)} km parcourus)`, 'deplacement', tripId, { vehicleId: t.vehicleId, orgId: x.orgId, before: `${x.kmStart} km`, after: `${kmEnd} km` })
      if (vv.status === 'mission') setVehicleStatus(d, vv, releaseStatus(vv), vv.safetyHold ? `Fin de déplacement — interdit de circulation : ${vv.safetyHold.reason}` : 'Fin de déplacement')
    })
    return ok(`Déplacement terminé : ${num(kmEnd - t.kmStart)} km parcourus${veh(t.vehicleId)?.safetyHold ? ' — le véhicule reste interdit de circulation' : ''}`)
  }

  const correctTrip = (tripId: string, kmEnd: number, reason: string): Result => {
    const t = s().trips.find((x) => x.id === tripId)
    const se = sess()
    if (!t || se?.role !== 'chauffeur' || t.driverId !== se.userId || t.status !== 'terminee') return DENIED(se?.role)
    if (!reason.trim()) return ko('Toute correction doit être motivée.')
    if (!(kmEnd >= t.kmStart)) return ko('Le kilométrage de retour doit être supérieur ou égal au kilométrage de départ.')
    mutate((d) => {
      const x = d.trips.find((y) => y.id === tripId)!
      audit(d, 'Correction du kilométrage de retour', 'deplacement', tripId, { vehicleId: t.vehicleId, orgId: x.orgId, before: `${x.kmEnd} km`, after: `${kmEnd} km`, reason: reason.trim() })
      x.kmEnd = kmEnd
      const vv = d.assets.find((y) => y.id === t.vehicleId)!
      vv.mileage = Math.max(vv.mileage, kmEnd)
    })
    return ok('Correction enregistrée et tracée dans le journal')
  }

  const declareIncident = (input: { vehicleId: string; type: Incident['type']; severity: Incident['severity']; place: string; description: string; photo?: string; tripId?: string }): Result => {
    const v = veh(input.vehicleId)
    const se = sess()
    if (!v || !(vehicleRights(s(), se, v).drive || vehicleRights(s(), se, v).manageOps)) return DENIED(se?.role)
    if (!input.description.trim()) return ko('Décrivez la panne ou l’incident.')
    const id = seq('INC', s().incidents)
    const repairId = `OR-${new Date().getUTCFullYear()}-${String(s().repairs.reduce((m, r) => Math.max(m, Number(r.id.split('-')[2]) || 0), 0) + 1).padStart(3, '0')}`
    const needsRepair = input.type === 'Panne' || input.type === 'Accident' || input.type === 'Dommage'
    mutate((d) => {
      const vv = d.assets.find((y) => y.id === v.id)!
      const opOrg = vv.holderOrgId ?? vv.ownerOrgId
      const u = d.users.find((x) => x.id === se!.userId)!
      d.incidents.unshift({ id, assetId: v.id, orgId: opOrg, declaredBy: se!.userId, date: todayIso(), place: input.place.trim() || 'Non précisé', type: input.type, description: input.description.trim(), severity: input.severity, status: 'ouvert', cost: 0, photo: input.photo, tripId: input.tripId, repairId: needsRepair ? repairId : undefined, history: [{ date: todayIso(), label: `${input.type} déclaré${input.photo ? ' avec photo' : ''}`, by: u.name }] })
      audit(d, `${input.type} déclaré${input.type === 'Panne' ? 'e' : ''} — gravité ${input.severity}`, 'incident', id, { vehicleId: v.id, orgId: opOrg })
      if (needsRepair) {
        d.repairs.unshift({ id: repairId, assetId: v.id, orgId: opOrg, date: todayIso(), requestedBy: se!.userId, declarant: u.name, description: input.description.trim(), urgency: input.severity === 'grave' ? 'critique' : input.severity === 'moderee' ? 'haute' : 'normale', incidentId: id, status: 'soumis', estimate: 0, quoteLines: [], labor: 0, delayDays: 0, usedParts: [], supplements: [], history: [{ date: todayIso(), label: `Demande de réparation créée depuis l’incident ${id}`, by: u.name }] })
        audit(d, `Demande de réparation créée (incident ${id})`, 'reparation', repairId, { vehicleId: v.id, orgId: opOrg })
      }
      if (input.severity === 'grave') {
        // Le blocage de sécurité est posé immédiatement, même en mission : la fin du déplacement ne l'effacera pas
        setHold(d, vv, `${input.type} grave déclaré${input.type === 'Panne' ? 'e' : ''}`, id)
        if (vv.status !== 'mission' && vv.status !== 'maintenance') setVehicleStatus(d, vv, 'immobilise', `${input.type} grave déclaré`)
      }
    })
    const graveMsg = input.severity === 'grave' ? (v.status === 'mission' ? ' — véhicule interdit de circulation : rentrez prudemment, aucun nouveau départ ne sera possible' : ' — véhicule immobilisé') : needsRepair ? ' — tout nouveau départ est bloqué jusqu’à la prise en charge' : ''
    return ok(needsRepair ? `Incident ${id} déclaré — demande de réparation ${repairId} transmise au responsable${graveMsg}` : `Incident ${id} déclaré${graveMsg}`, id)
  }

  const setIncidentStatus = (id: string, status: Incident['status'], note?: string): Result => {
    const i = s().incidents.find((x) => x.id === id)
    const se = sess()
    const v = i && veh(i.assetId)
    if (!i || !v || !vehicleRights(s(), se, v).manageOps) return DENIED(se?.role)
    if (status === 'clos' && v.safetyHold?.incidentId === id) return ko('Cet incident immobilise le véhicule : il se clôt par la remise en service documentée (fiche du véhicule) ou par la réception de la réparation.')
    if (status === 'clos' && !note?.trim()) return ko('Indiquez la résolution de l’incident.')
    mutate((d) => {
      const x = d.incidents.find((y) => y.id === id)!
      audit(d, status === 'clos' ? 'Incident clos' : status === 'en_traitement' ? 'Incident pris en charge' : 'Incident rouvert', 'incident', id, { vehicleId: i.assetId, before: x.status, after: status, reason: note })
      x.status = status
      x.history.push({ date: todayIso(), label: status === 'clos' ? 'Incident clos' : status === 'en_traitement' ? 'Incident pris en charge' : 'Incident rouvert', by: me()?.name ?? '—' })
    })
    return ok(`Incident ${id} : ${status === 'clos' ? 'clos' : status === 'en_traitement' ? 'pris en charge' : 'rouvert'}`)
  }

  // ---------- Réparations ----------
  const repair = (id: string) => s().repairs.find((r) => r.id === id)
  const repairStep = (d: DemoState, id: string, label: string, entity: AuditEntity = 'reparation', extra: Partial<AuditEntry> = {}) => {
    const r = d.repairs.find((x) => x.id === id)!
    r.history.push({ date: todayIso(), label, by: d.users.find((u) => u.id === d.session?.userId)?.name ?? '—' })
    audit(d, label, entity, id, { vehicleId: r.assetId, ...extra })
    return r
  }

  const createRepairRequest = (vehicleId: string, description: string, urgency: RepairOrder['urgency']): Result => {
    const v = veh(vehicleId)
    const se = sess()
    if (!v || !vehicleRights(s(), se, v).manageOps) return DENIED(se?.role)
    if (!description.trim()) return ko('Décrivez la panne ou le besoin.')
    const id = `OR-${new Date().getUTCFullYear()}-${String(s().repairs.reduce((m, r) => Math.max(m, Number(r.id.split('-')[2]) || 0), 0) + 1).padStart(3, '0')}`
    mutate((d) => {
      d.repairs.unshift({ id, assetId: vehicleId, orgId: v.holderOrgId ?? v.ownerOrgId, date: todayIso(), requestedBy: se!.userId, declarant: me()?.name ?? '—', description: description.trim(), urgency, status: 'soumis', estimate: 0, quoteLines: [], labor: 0, delayDays: 0, usedParts: [], supplements: [], history: [{ date: todayIso(), label: 'Demande de réparation créée', by: me()?.name ?? '—' }] })
      audit(d, 'Demande de réparation créée', 'reparation', id, { vehicleId })
    })
    return ok(`Demande ${id} créée — confiez-la à un garage autorisé`, id)
  }

  const assignGarage = (repairId: string, garageId: string): Result => {
    const r = repair(repairId)
    const se = sess()
    if (!r || !canManageRepair(s(), se, r)) return DENIED(se?.role)
    if (!['soumis', 'confie'].includes(r.status)) return ko('Le dossier est déjà pris en charge par un garage.')
    const g = s().garages.find((x) => x.id === garageId)
    const v = veh(r.assetId)!
    if (!g?.validated) return ko('Ce garage n’est pas validé sur la plateforme.')
    if (!g.authorizedOrgIds.includes(v.holderOrgId ?? v.ownerOrgId) && !g.authorizedOrgIds.includes(v.ownerOrgId)) return ko(`${g.name} n’est pas autorisé pour cette organisation.`)
    mutate((d) => {
      const x = repairStep(d, repairId, `Dossier confié à ${g.name}`)
      x.garageId = garageId
      x.status = 'confie'
      const vv = d.assets.find((y) => y.id === r.assetId)!
      if (vv.status !== 'immobilise' && vv.status !== 'mission') setVehicleStatus(d, vv, 'maintenance', `Confié à ${g.name}`)
      const inc = d.incidents.find((i) => i.id === r.incidentId)
      if (inc && inc.status === 'ouvert') {
        inc.status = 'en_traitement'
        inc.history.push({ date: todayIso(), label: `Pris en charge : confié à ${g.name}`, by: me()?.name ?? '—' })
      }
    })
    return ok(`Dossier ${repairId} confié à ${g.name}`)
  }

  const cancelRepair = (repairId: string, reason: string): Result => {
    const r = repair(repairId)
    const se = sess()
    if (!r || !canManageRepair(s(), se, r)) return DENIED(se?.role)
    if (!['soumis', 'confie', 'diagnostic', 'devis_recu', 'validation'].includes(r.status)) return ko('Les travaux ont commencé : le dossier ne peut plus être annulé.')
    if (!reason.trim()) return ko('Indiquez le motif d’annulation.')
    mutate((d) => {
      const x = repairStep(d, repairId, `Dossier annulé — ${reason.trim()}`, 'reparation', { reason: reason.trim() })
      x.status = 'annule'
      const vv = d.assets.find((y) => y.id === r.assetId)!
      if (vv.status === 'maintenance' && !hasBlocking(d, vv, repairId)) setVehicleStatus(d, vv, releaseStatus(vv), 'Réparation annulée')
    })
    return ok(`Dossier ${repairId} annulé`)
  }

  const garageReceive = (repairId: string): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (r.status !== 'confie') return ko('Le véhicule a déjà été réceptionné.')
    if (veh(r.assetId)?.status === 'mission') return ko('Le véhicule est encore en mission : il doit d’abord rentrer avant d’être réceptionné au garage.')
    mutate((d) => {
      const x = repairStep(d, repairId, 'Véhicule réceptionné par le garage')
      x.status = 'diagnostic'
      x.receivedAt = todayIso()
      const vv = d.assets.find((y) => y.id === r.assetId)!
      if (vv.status !== 'immobilise' && vv.status !== 'maintenance') setVehicleStatus(d, vv, 'maintenance', `Au garage : ${d.garages.find((g) => g.id === r.garageId)?.name}`)
    })
    return ok('Réception du véhicule enregistrée — diagnostic à réaliser')
  }

  const garageDiagnose = (repairId: string, diagnosis: string, severity: NonNullable<RepairOrder['severity']>): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (!['diagnostic', 'devis_recu'].includes(r.status)) return ko('Le diagnostic se fait après la réception du véhicule.')
    if (!diagnosis.trim()) return ko('Décrivez les pannes constatées.')
    mutate((d) => {
      const x = repairStep(d, repairId, `Diagnostic : ${diagnosis.trim()} (gravité ${SEVERITY[severity][0].toLowerCase()})`)
      x.diagnosis = diagnosis.trim()
      x.severity = severity
    })
    return ok('Diagnostic enregistré — préparez le devis')
  }

  const garageSubmitQuote = (repairId: string, lines: QuoteLine[], labor: number, delayDays: number): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (!['diagnostic', 'devis_recu'].includes(r.status)) return ko('Le devis se prépare après la réception du véhicule.')
    if (!r.diagnosis) return ko('Enregistrez d’abord le diagnostic.')
    const clean = lines.filter((l) => l.label.trim() && l.qty > 0 && l.unitPrice >= 0)
    if (!clean.length && labor <= 0) return ko('Le devis doit comporter au moins une pièce ou de la main-d’œuvre.')
    if (!(delayDays > 0)) return ko('Indiquez le délai estimé.')
    const amount = total(clean, labor)
    mutate((d) => {
      const x = repairStep(d, repairId, `Devis détaillé soumis (${fcfa(amount)})`, 'devis', { after: fcfa(amount) })
      Object.assign(x, { quoteLines: clean, labor, delayDays, quote: amount, status: 'validation' })
      if (!x.estimate) x.estimate = amount
    })
    return ok(`Devis de ${fcfa(amount)} soumis pour approbation`)
  }

  const garageWithdrawQuote = (repairId: string, reason: string): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (r.status !== 'validation') return ko('Seul un devis en attente d’approbation peut être repris.')
    mutate((d) => {
      const x = repairStep(d, repairId, `Devis repris par le garage pour modification — ${reason || 'sans motif'}`, 'devis', { reason })
      x.status = 'devis_recu'
    })
    return ok('Devis repris : vous pouvez le modifier puis le soumettre à nouveau')
  }

  const approveQuote = (repairId: string): Result => {
    const r = repair(repairId)
    const se = sess()
    if (!r) return ko('Dossier introuvable')
    if (se?.role === 'garage') return ko('Un garage ne peut jamais approuver son propre devis.')
    if (!canApproveQuote(s(), se, r)) return se?.role === 'beneficiaire' ? ko('Ce montant dépasse votre plafond de délégation : l’approbation revient au propriétaire.') : DENIED(se?.role)
    if (r.status !== 'validation') return ko('Aucun devis en attente d’approbation.')
    mutate((d) => {
      const x = repairStep(d, repairId, `Devis approuvé (${fcfa(r.quote ?? 0)})`, 'devis', { after: fcfa(r.quote ?? 0) })
      x.status = 'approuve'
      x.approved = r.quote
      x.approvedBy = se!.userId
    })
    return ok(`Devis ${repairId} approuvé (${fcfa(r.quote ?? 0)}) — le garage peut démarrer les travaux`)
  }

  const refuseQuote = (repairId: string, reason: string, changeOnly: boolean): Result => {
    const r = repair(repairId)
    const se = sess()
    if (!r) return ko('Dossier introuvable')
    if (!canApproveQuote(s(), se, r, 0) && !(se?.role === 'proprietaire' && veh(r.assetId)?.ownerOrgId === se.orgId)) return DENIED(se?.role)
    if (r.status !== 'validation') return ko('Aucun devis en attente d’approbation.')
    if (!reason.trim()) return ko('Le motif est obligatoire pour la traçabilité.')
    mutate((d) => {
      const x = repairStep(d, repairId, changeOnly ? `Modification du devis demandée — ${reason.trim()}` : `Devis refusé — ${reason.trim()}`, 'devis', { reason: reason.trim() })
      x.status = changeOnly ? 'devis_recu' : 'refuse'
      if (!changeOnly) {
        const vv = d.assets.find((y) => y.id === r.assetId)!
        if (vv.status === 'maintenance' && !hasBlocking(d, vv, repairId)) setVehicleStatus(d, vv, releaseStatus(vv), 'Devis refusé, véhicule rendu')
      }
    })
    return ok(changeOnly ? 'Demande de modification transmise au garage' : `Devis ${repairId} refusé`)
  }

  const garageStart = (repairId: string): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (r.status !== 'approuve') return ko('Les travaux ne peuvent démarrer qu’après l’approbation du devis.')
    mutate((d) => {
      const x = repairStep(d, repairId, 'Travaux démarrés')
      x.status = 'en_cours'
    })
    return ok('Début des travaux enregistré')
  }

  const garageWaitingParts = (repairId: string, waiting: boolean, note: string): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (r.status !== 'en_cours') return ko('Disponible uniquement pendant les travaux.')
    mutate((d) => {
      const x = repairStep(d, repairId, waiting ? `En attente de pièces — ${note || 'commande en cours'}` : 'Pièces reçues, travaux repris')
      x.waitingParts = waiting
      if (note) x.garageNote = note
    })
    return ok(waiting ? 'Dossier signalé en attente de pièces' : 'Travaux repris')
  }

  const garageReportIssue = (repairId: string, note: string): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (!note.trim()) return ko('Décrivez la difficulté.')
    mutate((d) => {
      const x = repairStep(d, repairId, `Difficulté signalée par le garage — ${note.trim()}`)
      x.garageNote = note.trim()
    })
    return ok('Difficulté transmise au responsable du véhicule')
  }

  /** Travaux supplémentaires découverts en cours d'intervention : le garage demande l'accord AVANT de les réaliser. */
  const garageRequestSupplement = (repairId: string, input: { lines: QuoteLine[]; labor: number; reason: string }): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (r.status !== 'en_cours') return ko('Un supplément se demande pendant les travaux, après l’approbation du devis.')
    if (pendingSupplement(r)) return ko('Une demande de supplément est déjà en attente de décision.')
    if (input.reason.trim().length < 10) return ko('Justifiez le supplément (constat, risque si non réalisé) : 10 caractères minimum.')
    const lines = input.lines.filter((l) => l.label.trim() && l.qty > 0 && l.unitPrice >= 0)
    const amount = total(lines, input.labor)
    if (!(amount > 0)) return ko('Le supplément doit comporter au moins une pièce ou de la main-d’œuvre chiffrée.')
    mutate((d) => {
      const x = repairStep(d, repairId, `Supplément demandé avant travaux (${fcfa(amount)}) — ${input.reason.trim()}`, 'devis', { after: fcfa(amount), reason: input.reason.trim() })
      const sup: Supplement = { id: `SUP-${x.supplements.length + 1}`, lines: input.labor > 0 ? [...lines, { ref: 'MO', label: 'Main-d’œuvre supplémentaire', qty: 1, unitPrice: input.labor }] : lines, amount, reason: input.reason.trim(), status: 'demande', requestedAt: todayIso() }
      x.supplements.push(sup)
    })
    return ok(`Supplément de ${fcfa(amount)} transmis pour décision — ne réalisez pas ces travaux avant l’accord`)
  }

  const decideSupplement = (repairId: string, accept: boolean, reason: string): Result => {
    const r = repair(repairId)
    const se = sess()
    if (!r) return ko('Dossier introuvable')
    if (se?.role === 'garage') return ko('Le garage ne peut pas autoriser son propre supplément.')
    const sup = pendingSupplement(r)
    if (!sup) return ko('Aucun supplément en attente.')
    const newTotal = (r.approved ?? 0) + sup.amount
    const isOwner = se?.role === 'proprietaire' && veh(r.assetId)?.ownerOrgId === se.orgId
    if (accept && !canApproveQuote(s(), se, r, newTotal)) return se?.role === 'beneficiaire' ? ko(`Le nouveau total (${fcfa(newTotal)}) dépasse votre délégation : l’autorisation revient au propriétaire.`) : DENIED(se?.role)
    if (!accept && !canApproveQuote(s(), se, r, 0) && !isOwner) return DENIED(se?.role)
    if (!accept && !reason.trim()) return ko('Indiquez le motif du refus : il est transmis au garage.')
    mutate((d) => {
      const x = repairStep(d, repairId, accept ? `Supplément autorisé (${fcfa(sup.amount)}) — montant autorisé porté à ${fcfa(newTotal)}` : `Supplément refusé (${fcfa(sup.amount)}) — ${reason.trim()}`, 'devis', { before: fcfa(r.approved ?? 0), after: accept ? fcfa(newTotal) : fcfa(r.approved ?? 0), reason: reason.trim() || undefined })
      const y = x.supplements.find((z) => z.id === sup.id)!
      Object.assign(y, { status: accept ? 'autorise' : 'refuse', decidedBy: se!.userId, decidedAt: todayIso(), decisionReason: reason.trim() || undefined })
      if (accept) x.approved = newTotal
    })
    return ok(accept ? `Supplément autorisé : le garage peut réaliser ces travaux (total autorisé ${fcfa(newTotal)})` : 'Supplément refusé : le garage termine les seuls travaux approuvés')
  }

  const garageComplete = (repairId: string, input: { workDone: string; usedParts: QuoteLine[]; invoiced: number; invoiceRef: string; invoiceFile?: string }): Result => {
    const r = repair(repairId)
    if (!r || !isGarageOf(sess(), r)) return DENIED(sess()?.role)
    if (r.status !== 'en_cours') return ko('Les travaux doivent être en cours.')
    if (pendingSupplement(r)) return ko('Un supplément attend la décision du responsable : attendez l’accord ou le refus avant de clôturer les travaux.')
    if (!input.workDone.trim()) return ko('Décrivez les travaux réalisés.')
    if (!(input.invoiced > 0)) return ko('Saisissez le montant de la facture.')
    if (!input.invoiceRef.trim()) return ko('Indiquez la référence de la facture.')
    const over = input.invoiced - (r.approved ?? 0)
    if (over > 0) return ko(`La facture (${fcfa(input.invoiced)}) dépasse de ${fcfa(over)} le montant autorisé (${fcfa(r.approved ?? 0)}). Aucun travail n’est payé sans accord préalable : demandez un supplément avant de facturer.`)
    mutate((d) => {
      const x = repairStep(d, repairId, `Travaux terminés, facture enregistrée (${fcfa(input.invoiced)})`, 'facture', { after: fcfa(input.invoiced) })
      Object.assign(x, { workDone: input.workDone.trim(), usedParts: input.usedParts.filter((l) => l.label.trim()), invoiced: input.invoiced, invoiceRef: input.invoiceRef.trim(), invoiceFile: input.invoiceFile, status: 'reception', waitingParts: false })
    })
    return ok('Travaux terminés — facture transmise pour la réception')
  }

  const contestInvoice = (repairId: string, reason: string): Result => {
    const r = repair(repairId)
    const se = sess()
    if (!r || se?.role === 'garage' || !canApproveQuote(s(), se, r, 0) && !(se?.role === 'proprietaire' && veh(r.assetId)?.ownerOrgId === se.orgId)) return DENIED(se?.role)
    if (r.status !== 'reception') return ko('Aucune facture en attente.')
    if (!reason.trim()) return ko('Indiquez le motif de la contestation.')
    mutate((d) => {
      const x = repairStep(d, repairId, `Facture contestée — ${reason.trim()}`, 'facture', { reason: reason.trim() })
      x.status = 'en_cours'
      x.garageNote = `Facture contestée : ${reason.trim()}`
    })
    return ok('Facture renvoyée au garage pour correction')
  }

  const receiveWorks = (repairId: string): Result => {
    const r = repair(repairId)
    const se = sess()
    if (!r) return ko('Dossier introuvable')
    if (!canReceiveWorks(s(), se, r)) return DENIED(se?.role)
    if (r.status !== 'reception') return ko('Les travaux ne sont pas terminés.')
    const over = (r.invoiced ?? 0) - (r.approved ?? 0)
    if (over > 0) return ko(`Écart non résolu de ${fcfa(over)} entre la facture et le montant autorisé : contestez la facture.`)
    if (repairApprovers(r).includes(se!.userId)) {
      const others = eligibleReceivers(s(), r).map((u) => u.name)
      return ko(`Séparation des tâches : vous avez autorisé la dépense de ce dossier, vous ne pouvez pas attester le service fait.${others.length ? ` Réception possible par : ${others.join(', ')}.` : ' Aucune autre personne habilitée : demandez à l’administrateur d’en désigner une.'}`)
    }
    const payer = costOrgId(s(), r)
    let back = false
    mutate((d) => {
      const x = repairStep(d, repairId, `Travaux réceptionnés (service fait) — dossier clôturé, dépense imputée à ${orgShort(payer)}`)
      x.status = 'cloture'
      x.receivedBy = se!.userId
      const vv = d.assets.find((y) => y.id === r.assetId)!
      d.expenses.push({ id: seq('DEP', d.expenses, 5), date: todayIso(), assetId: r.assetId, orgId: payer, category: 'Réparation', supplier: d.garages.find((g) => g.id === r.garageId)?.name ?? '—', amount: r.invoiced ?? 0, status: 'valide', receipt: !!r.invoiceRef, invoiceRef: r.invoiceRef ?? '—', description: r.description, repairId, approvedBy: r.approvedBy, receivedBy: se!.userId })
      d.documents.push({ id: seq('DOC', d.documents), assetId: r.assetId, type: 'Facture de réparation', issued: todayIso(), ownerOnly: true })
      const inc = d.incidents.find((i) => i.id === r.incidentId)
      if (inc && inc.status !== 'clos') {
        inc.status = 'clos'
        inc.cost = r.invoiced ?? inc.cost
        inc.history.push({ date: todayIso(), label: `Clos après réparation ${repairId}`, by: me()?.name ?? '—' })
      }
      vv.lastServiceDate = todayIso()
      // La réception contradictoire de la réparation de l'incident en cause vaut remise en service documentée
      if (vv.safetyHold && (!vv.safetyHold.incidentId || vv.safetyHold.incidentId === r.incidentId)) {
        audit(d, 'Interdiction de circulation levée à la réception des travaux', 'vehicule', vv.id, { vehicleId: vv.id, before: vv.safetyHold.reason, after: 'Autorisé à circuler', reason: `Réparation ${repairId} réceptionnée` })
        vv.safetyHold = undefined
      }
      if ((vv.status === 'maintenance' || vv.status === 'immobilise') && !hasBlocking(d, vv, repairId)) {
        setVehicleStatus(d, vv, releaseStatus(vv), `Remis en service après la réparation ${repairId}`)
        back = vv.status !== 'immobilise'
      }
    })
    const after = veh(r.assetId)!
    return ok(back ? `Dossier ${repairId} clôturé — dépense imputée à ${orgShort(payer)}, ${r.assetId} remis en service` : `Dossier ${repairId} clôturé — dépense imputée à ${orgShort(payer)} ; ${after.safetyHold ? 'le véhicule reste interdit de circulation (remise en service à documenter)' : `véhicule : ${STATUS_LABEL[after.status].toLowerCase()}`}`)
  }

  // ---------- Maintenance préventive ----------
  const completeMaintenance = (taskId: string, km: number, cost: number, garageId: string, invoiceRef: string): Result => {
    const t = s().maintenance.find((x) => x.id === taskId)
    const v = t && veh(t.assetId)
    const se = sess()
    if (!t || !v || !vehicleRights(s(), se, v).manageOps) return DENIED(se?.role)
    if (t.status === 'realise') return ko('Cet entretien est déjà enregistré.')
    if (!(km >= v.mileage)) return ko(`Le kilométrage doit être au moins égal au kilométrage connu (${num(v.mileage)} km).`)
    const g = s().garages.find((x) => x.id === garageId)
    if (!g?.validated || !(g.authorizedOrgIds.includes(v.holderOrgId ?? v.ownerOrgId) || g.authorizedOrgIds.includes(v.ownerOrgId))) return ko('Choisissez le garage autorisé qui a réalisé l’entretien.')
    if (!(cost > 0)) return ko('Indiquez le montant de la facture.')
    if (!invoiceRef.trim()) return ko('Indiquez la référence de la facture : la dépense sera ensuite validée par un responsable.')
    const planNext = !!(v.serviceIntervalKm || v.serviceIntervalDays)
    mutate((d) => {
      const x = d.maintenance.find((y) => y.id === taskId)!
      const vv = d.assets.find((y) => y.id === t.assetId)!
      Object.assign(x, { status: 'realise', doneDate: todayIso(), doneKm: km, cost, by: g.name })
      vv.mileage = km
      vv.mileageUpdatedAt = todayIso()
      vv.lastServiceDate = todayIso()
      if (planNext) {
        vv.nextServiceDate = vv.serviceIntervalDays ? addDays(todayIso(), vv.serviceIntervalDays) : undefined
        vv.nextServiceKm = vv.serviceIntervalKm ? km + vv.serviceIntervalKm : undefined
        d.maintenance.push({ id: seq('MNT', d.maintenance), assetId: vv.id, type: x.type, dueDate: vv.nextServiceDate, dueKm: vv.nextServiceKm, status: 'planifie', cost: x.cost })
      } else {
        vv.nextServiceDate = undefined
        vv.nextServiceKm = undefined
      }
      d.expenses.push({ id: seq('DEP', d.expenses, 5), date: todayIso(), assetId: vv.id, orgId: vv.holderOrgId ?? vv.ownerOrgId, category: 'Entretien préventif', supplier: g.name, amount: cost, status: 'attente', receipt: true, invoiceRef: invoiceRef.trim(), description: x.type })
      audit(d, `${x.type} réalisé à ${num(km)} km${planNext ? ' — prochaine échéance planifiée' : ' — aucune règle : pas d’échéance calculée'}`, 'maintenance', taskId, { vehicleId: vv.id })
    })
    return ok(`Entretien enregistré, facture en attente de validation${planNext ? ' — prochaine échéance calculée' : ' — aucune règle d’intervalle : prochaine échéance non calculée'}`)
  }

  const planMaintenance = (vehicleId: string, type: string, dueDate: string | undefined, dueKm: number | undefined, cost: number): Result => {
    const v = veh(vehicleId)
    const se = sess()
    if (!v || !(vehicleRights(s(), se, v).manageOps || se?.role === 'centrale' || vehicleRights(s(), se, v).edit)) return DENIED(se?.role)
    if (!dueDate && !dueKm) return ko('Indiquez une date ou un kilométrage d’échéance.')
    if (dueKm !== undefined && dueKm <= v.mileage) return ko(`L’échéance kilométrique doit dépasser le kilométrage actuel (${num(v.mileage)} km).`)
    mutate((d) => {
      d.maintenance.push({ id: seq('MNT', d.maintenance), assetId: vehicleId, type, dueDate, dueKm, status: 'planifie', cost })
      const vv = d.assets.find((y) => y.id === vehicleId)!
      if (dueDate && (!vv.nextServiceDate || dueDate < vv.nextServiceDate)) vv.nextServiceDate = dueDate
      if (dueKm && (!vv.nextServiceKm || dueKm < vv.nextServiceKm)) vv.nextServiceKm = dueKm
      audit(d, `Entretien planifié : ${type}`, 'maintenance', vehicleId, { vehicleId })
    })
    return ok('Entretien planifié')
  }

  // ---------- Dépenses et documents ----------
  const addExpense = (e: Omit<Expense, 'id' | 'orgId'>): Result => {
    const v = veh(e.assetId)
    const se = sess()
    if (!v || !vehicleRights(s(), se, v).finance || se?.role === 'centrale') return DENIED(se?.role)
    if (!(e.amount > 0)) return ko('Le montant doit être supérieur à zéro.')
    const id = seq('DEP', s().expenses, 5)
    mutate((d) => {
      d.expenses.push({ ...e, id, orgId: se!.orgId! })
      audit(d, `Dépense enregistrée : ${e.category} — ${fcfa(e.amount)}`, 'facture', id, { vehicleId: e.assetId })
    })
    return ok(`Dépense de ${fcfa(e.amount)} enregistrée`, id)
  }

  const setExpenseStatus = (id: string, status: Expense['status']): Result => {
    const e = s().expenses.find((x) => x.id === id)
    const se = sess()
    if (!e || (se?.role !== 'proprietaire' && se?.role !== 'beneficiaire') || e.orgId !== se.orgId) return DENIED(se?.role)
    mutate((d) => {
      const x = d.expenses.find((y) => y.id === id)!
      audit(d, `Dépense ${status === 'valide' ? 'validée' : status === 'rejete' ? 'rejetée' : 'remise en attente'}`, 'facture', id, { vehicleId: e.assetId, before: x.status, after: status })
      x.status = status
    })
    return ok(`Dépense ${id} ${status === 'valide' ? 'validée' : status === 'rejete' ? 'rejetée' : 'remise en attente'}`)
  }

  const renewDocument = (id: string, issued: string, expires?: string): Result => {
    const doc = s().documents.find((x) => x.id === id)
    const v = doc && veh(doc.assetId)
    if (!doc || !v || !vehicleRights(s(), sess(), v).edit) return DENIED(sess()?.role)
    mutate((d) => {
      const x = d.documents.find((y) => y.id === id)!
      audit(d, `${x.type} mis à jour`, 'document', id, { vehicleId: x.assetId, before: x.expires?.slice(0, 10) ?? (x.missing ? 'manquant' : '—'), after: expires?.slice(0, 10) ?? 'sans expiration' })
      Object.assign(x, { issued, expires, missing: false })
    })
    return ok('Document mis à jour')
  }

  const addDocument = (doc: Omit<AssetDocument, 'id'>): Result => {
    const v = veh(doc.assetId)
    if (!v || !vehicleRights(s(), sess(), v).edit) return DENIED(sess()?.role)
    mutate((d) => {
      const id = seq('DOC', d.documents)
      d.documents.push({ ...doc, id })
      audit(d, `Document ajouté : ${doc.type}`, 'document', id, { vehicleId: doc.assetId })
    })
    return ok(`${doc.type} ajouté`)
  }

  // ---------- Administration de la plateforme ----------
  const isAdmin = () => sess()?.role === 'admin'
  const addOrganization = (o: { name: string; short: string; type: 'administration' | 'agence' | 'collectivite'; city: string }): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    if (!o.name.trim() || !o.short.trim()) return ko('Le nom et le sigle sont obligatoires.')
    if (s().organizations.some((x) => x.short.toLowerCase() === o.short.trim().toLowerCase())) return ko('Ce sigle est déjà utilisé.')
    const id = `ORG-${o.short.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || s().organizations.length + 1}`
    if (s().organizations.some((x) => x.id === id)) return ko('Ce sigle est déjà utilisé.')
    mutate((d) => {
      d.organizations.push({ id, name: o.name.trim(), short: o.short.trim(), type: o.type, city: o.city.trim() || 'Ouagadougou', active: true })
      audit(d, `Organisation enregistrée : ${o.name.trim()}`, 'organisation', id)
    })
    return ok(`Organisation ${o.short.trim()} enregistrée`)
  }

  const toggleOrganization = (id: string): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    const o = s().organizations.find((x) => x.id === id)
    if (!o || o.type === 'centrale') return ko('La direction centrale ne peut pas être désactivée.')
    mutate((d) => {
      const x = d.organizations.find((y) => y.id === id)!
      x.active = !x.active
      audit(d, `Organisation ${x.active ? 'réactivée' : 'désactivée'} : ${x.short}`, 'organisation', id, { before: x.active ? 'inactive' : 'active', after: x.active ? 'active' : 'inactive' })
    })
    return ok(`Organisation ${o.short} ${o.active ? 'désactivée' : 'réactivée'}`)
  }

  const addUser = (u: { name: string; title: string; phone: string; grant: RoleGrant }): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    if (!u.name.trim()) return ko('Le nom est obligatoire.')
    if (u.grant.role !== 'admin' && u.grant.role !== 'garage' && !u.grant.orgId) return ko('Choisissez l’organisation du rôle.')
    if (u.grant.role === 'garage' && !u.grant.garageId) return ko('Choisissez le garage.')
    const id = seq('U', s().users, 3)
    mutate((d) => {
      d.users.push({ id, name: u.name.trim(), title: u.title.trim() || ROLE_META[u.grant.role].short, phone: u.phone.trim(), roles: [u.grant], active: true })
      audit(d, `Compte créé : ${u.name.trim()} (${ROLE_META[u.grant.role].short})`, 'compte', id)
    })
    return ok(`Compte ${u.name.trim()} créé`)
  }

  const setUserRole = (userId: string, grant: RoleGrant, add: boolean): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    const u = s().users.find((x) => x.id === userId)
    if (!u) return ko('Compte introuvable')
    const same = (g: RoleGrant) => g.role === grant.role && g.orgId === grant.orgId && g.garageId === grant.garageId
    if (add && u.roles.some(same)) return ko('Ce rôle est déjà attribué.')
    if (!add && u.roles.length === 1) return ko('Un compte doit conserver au moins un rôle : désactivez-le plutôt.')
    const label = `${ROLE_META[grant.role].short}${grant.orgId ? ` — ${orgShort(grant.orgId)}` : grant.garageId ? ` — ${s().garages.find((g) => g.id === grant.garageId)?.name}` : ''}`
    mutate((d) => {
      const x = d.users.find((y) => y.id === userId)!
      x.roles = add ? [...x.roles, grant] : x.roles.filter((g) => !same(g))
      audit(d, `${add ? 'Rôle ajouté' : 'Rôle retiré'} : ${label} (${x.name})`, 'compte', userId)
    })
    return ok(`${add ? 'Rôle ajouté' : 'Rôle retiré'} : ${label}`)
  }

  const toggleUser = (userId: string): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    if (userId === sess()?.userId) return ko('Vous ne pouvez pas désactiver votre propre compte.')
    const u = s().users.find((x) => x.id === userId)
    if (!u) return ko('Compte introuvable')
    mutate((d) => {
      const x = d.users.find((y) => y.id === userId)!
      x.active = !x.active
      audit(d, `Compte ${x.active ? 'réactivé' : 'désactivé'} : ${x.name}`, 'compte', userId)
    })
    return ok(`Compte ${u.active ? 'désactivé' : 'réactivé'}`)
  }

  const setGarage = (garageId: string, patch: { validated?: boolean; authorizedOrgIds?: string[] }): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    const g = s().garages.find((x) => x.id === garageId)
    if (!g) return ko('Garage introuvable')
    mutate((d) => {
      const x = d.garages.find((y) => y.id === garageId)!
      if (patch.validated !== undefined) {
        audit(d, `Garage ${patch.validated ? 'validé' : 'suspendu'} : ${x.name}`, 'garage', garageId, { before: x.validated ? 'validé' : 'non validé', after: patch.validated ? 'validé' : 'suspendu' })
        x.validated = patch.validated
      }
      if (patch.authorizedOrgIds) {
        audit(d, `Autorisations du garage ${x.name} modifiées`, 'garage', garageId, { before: x.authorizedOrgIds.map((o) => orgShort(o)).join(', ') || 'aucune', after: patch.authorizedOrgIds.map((o) => orgShort(o)).join(', ') || 'aucune' })
        x.authorizedOrgIds = patch.authorizedOrgIds
      }
    })
    return ok('Garage mis à jour')
  }

  const grantExceptionalAccess = (vehicleId: string, reason: string): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    if (reason.trim().length < 10) return ko('Motivez précisément l’accès exceptionnel (10 caractères minimum).')
    if (!veh(vehicleId)) return ko('Véhicule introuvable')
    mutate((d) => {
      d.exceptionalAccess.push({ vehicleId, userId: d.session!.userId, reason: reason.trim(), date: todayIso() })
      audit(d, 'Accès exceptionnel à une fiche véhicule (lecture seule)', 'acces', vehicleId, { vehicleId, reason: reason.trim() })
    })
    return ok(`Accès exceptionnel à ${vehicleId} ouvert et tracé dans le journal`)
  }

  const revokeExceptionalAccess = (vehicleId: string): Result => {
    if (!isAdmin()) return DENIED(sess()?.role)
    mutate((d) => {
      d.exceptionalAccess = d.exceptionalAccess.filter((x) => !(x.vehicleId === vehicleId && x.userId === d.session!.userId))
      audit(d, 'Accès exceptionnel clos', 'acces', vehicleId, { vehicleId })
    })
    return ok('Accès exceptionnel clos')
  }

  const reset = () => {
    const fresh = buildDemoState()
    fresh.session = ref.current.session
    ref.current = fresh
    setState(fresh)
  }
  const updateSettings = (patch: Partial<OrgSettings>) => mutate((d) => Object.assign(d.settings, patch))

  return {
    state,
    me: state.users.find((u) => u.id === state.session?.userId),
    login,
    logout,
    addVehicle,
    updateVehicle,
    recordMileage,
    regenerateQr,
    declareImmobilisation,
    liftImmobilisation,
    exitFleet,
    setDrivers,
    setLocalManager,
    proposeAffectation,
    cancelAffectation,
    decideAffectation,
    handover,
    requestRestitution,
    returnVehicle,
    inspectBeforeDeparture,
    startTrip,
    endTrip,
    correctTrip,
    declareIncident,
    setIncidentStatus,
    createRepairRequest,
    assignGarage,
    cancelRepair,
    garageReceive,
    garageDiagnose,
    garageSubmitQuote,
    garageWithdrawQuote,
    approveQuote,
    refuseQuote,
    garageStart,
    garageWaitingParts,
    garageReportIssue,
    garageRequestSupplement,
    decideSupplement,
    garageComplete,
    contestInvoice,
    receiveWorks,
    completeMaintenance,
    planMaintenance,
    addExpense,
    setExpenseStatus,
    renewDocument,
    addDocument,
    addOrganization,
    toggleOrganization,
    addUser,
    setUserRole,
    toggleUser,
    setGarage,
    grantExceptionalAccess,
    revokeExceptionalAccess,
    reset,
    updateSettings,
  }
}

type Store = ReturnType<typeof useDemoStore>
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useDemoStore()
  // Tests d'acceptation automatisés : le moteur est exposé en développement uniquement (jamais dans la livraison)
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __fleetwise: Store }).__fleetwise = store
  })
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore hors du StoreProvider')
  return s
}

/** Session courante : rôle, organisation et droits sur un véhicule. */
export function useSession() {
  const { state, me } = useStore()
  return { session: state.session, me, role: state.session?.role, orgId: state.session?.orgId }
}

export { activeAffectation }
