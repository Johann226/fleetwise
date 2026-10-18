import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  Activity,
  Asset,
  AssetDocument,
  Assignment,
  DemoState,
  Expense,
  Garage,
  Incident,
  MaintenanceTask,
  Mission,
  OrgSettings,
  ProfileId,
  RepairOrder,
} from '../data/types'
import { DATA_VERSION, PROFILES, buildDemoState } from '../data/demoData'
import { addDays, fcfa, todayIso } from '../lib/format'

const KEY = 'fleetwise-demo'
const USER = 'Responsable du parc (démo)'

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
  return buildDemoState('B')
}

type Result = { ok: true; message?: string } | { ok: false; message: string }

const seq = (prefix: string, list: { id: string }[], pad = 4) => {
  const max = list.reduce((m, x) => Math.max(m, Number(x.id.replace(/\D/g, '').slice(-pad)) || 0), 0)
  return `${prefix}-${String(max + 1).padStart(pad, '0')}`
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

  const mutate = useCallback((fn: (draft: DemoState) => void) => {
    setState((prev) => {
      const draft = structuredClone(prev)
      fn(draft)
      return draft
    })
  }, [])

  const log = (d: DemoState, label: string, kind: Activity['kind'], link?: string) => {
    d.activity.unshift({ id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, date: todayIso(), label, kind, link })
    d.activity = d.activity.slice(0, 40)
  }

  const linkOf = (a: Asset) => `/${a.kind === 'vehicule' ? 'parc' : 'equipements'}/${a.id}`

  // ---------- Actifs ----------
  const addAsset = (input: Omit<Asset, 'id' | 'hue' | 'statusSince'>) => {
    const prefix = input.kind === 'vehicule' ? 'VEH' : 'EQP'
    const id = seq(prefix, ref.current.assets.filter((a) => a.kind === input.kind))
    mutate((d) => {
      const a: Asset = { ...input, id, hue: Math.floor(Math.random() * 360), statusSince: todayIso() }
      d.assets.push(a)
      d.maintenance.push({ id: seq('MNT', d.maintenance), assetId: id, type: input.kind === 'vehicule' ? 'Vidange et filtres' : 'Entretien périodique', trigger: input.kind === 'vehicule' ? 'km' : 'heures', dueDate: a.nextServiceDate, dueMeter: a.nextServiceKm ?? a.nextServiceHours, responsible: USER, status: 'planifie', cost: 70_000 })
      log(d, `${id} ajouté au registre — ${a.brand} ${a.model}`, 'service', linkOf(a))
    })
    return id
  }

  const updateAsset = (id: string, patch: Partial<Asset>) =>
    mutate((d) => {
      const a = d.assets.find((x) => x.id === id)
      if (!a) return
      if (patch.status && patch.status !== a.status) patch.statusSince = todayIso()
      Object.assign(a, patch)
      log(d, `Fiche ${id} modifiée`, 'service', linkOf(a))
    })

  const recordMeter = (id: string, value: number, date: string): Result => {
    const a = ref.current.assets.find((x) => x.id === id)
    if (!a) return { ok: false, message: 'Actif introuvable' }
    const current = a.kind === 'vehicule' ? (a.mileage ?? 0) : (a.hours ?? 0)
    if (value < current) return { ok: false, message: `Le relevé doit être supérieur ou égal à la valeur actuelle (${current.toLocaleString('fr-FR')}).` }
    mutate((d) => {
      const x = d.assets.find((y) => y.id === id)!
      if (x.kind === 'vehicule') x.mileage = value
      else x.hours = value
      log(d, `Relevé ${x.kind === 'vehicule' ? 'kilométrique' : 'horaire'} enregistré sur ${id} : ${value.toLocaleString('fr-FR')} ${x.kind === 'vehicule' ? 'km' : 'h'}`, 'inspection', linkOf(x))
      void date
    })
    return { ok: true }
  }

  // ---------- Dépenses ----------
  const addExpense = (e: Omit<Expense, 'id'>) =>
    mutate((d) => {
      const id = seq('DEP', d.expenses, 5)
      d.expenses.push({ ...e, id })
      log(d, `Dépense ${id} enregistrée : ${e.category} — ${fcfa(e.amount)} (${e.assetId})`, 'expense', '/depenses')
    })

  const setExpenseStatus = (id: string, status: Expense['status']) =>
    mutate((d) => {
      const e = d.expenses.find((x) => x.id === id)
      if (!e) return
      e.status = status
      log(d, `Dépense ${id} ${status === 'valide' ? 'validée' : status === 'rejete' ? 'rejetée' : 'remise en attente'}`, 'expense', '/depenses')
    })

  // ---------- Ordres de réparation ----------
  const createRepair = (input: Pick<RepairOrder, 'assetId' | 'description' | 'urgency' | 'declarant' | 'estimate'> & Partial<RepairOrder> & { submit?: boolean; immobilize?: boolean }) => {
    const year = new Date().getUTCFullYear()
    const max = ref.current.repairs.reduce((m, r) => Math.max(m, Number(r.id.split('-')[2]) || 0), 0)
    const id = `OR-${year}-${String(max + 1).padStart(3, '0')}`
    mutate((d) => {
      const r: RepairOrder = {
        id,
        assetId: input.assetId,
        date: todayIso(),
        declarant: input.declarant,
        description: input.description,
        urgency: input.urgency,
        garageId: input.garageId,
        status: input.submit ? 'soumis' : 'brouillon',
        estimate: input.estimate,
        quote: input.quote,
        labor: input.labor ?? 0,
        parts: input.parts ?? [],
        delayDays: input.delayDays ?? 3,
        history: [{ date: todayIso(), label: input.submit ? 'Panne déclarée et ordre soumis' : 'Brouillon créé', by: input.declarant }],
      }
      d.repairs.unshift(r)
      const a = d.assets.find((x) => x.id === input.assetId)
      if (a && input.submit) {
        a.status = input.immobilize ? 'immobilise' : 'maintenance'
        a.statusSince = todayIso()
      }
      log(d, `Ordre ${id} créé pour ${input.assetId} — ${input.description}`, 'repair', `/reparations/${id}`)
    })
    return id
  }

  type RepairAction =
    | { type: 'submit' }
    | { type: 'diagnose'; note?: string }
    | { type: 'quote'; quote: number; labor: number; parts: RepairOrder['parts']; garageId?: string; delayDays?: number }
    | { type: 'sendValidation' }
    | { type: 'approve' }
    | { type: 'refuse'; reason: string }
    | { type: 'requestChange'; reason: string }
    | { type: 'start' }
    | { type: 'complete'; invoiced: number; work: string }
    | { type: 'accept' }
    | { type: 'close' }
    | { type: 'requestExtra' }
    | { type: 'approveExtra' }

  const repairAction = (id: string, action: RepairAction): Result => {
    const r0 = ref.current.repairs.find((x) => x.id === id)
    if (!r0) return { ok: false, message: 'Ordre introuvable' }
    if (action.type === 'start') {
      const short = r0.parts.map((p) => ({ p, part: ref.current.parts.find((x) => x.id === p.partId) })).find(({ p, part }) => part && part.qty < p.qty)
      if (short?.part) return { ok: false, message: `Stock insuffisant : ${short.part.name} (${short.part.qty} en stock, ${short.p.qty} requis).` }
    }
    // Le message est calculé ici : l'updater de mutate() peut s'exécuter après le retour de la fonction
    const overrun = (r0.invoiced ?? 0) - (r0.approved ?? 0)
    const message = {
      submit: 'Ordre soumis',
      diagnose: 'Prise en charge pour diagnostic enregistrée',
      quote: 'Devis enregistré et soumis à validation',
      sendValidation: 'Devis soumis à validation',
      approve: `Devis ${r0.id} approuvé (${fcfa(r0.quote ?? r0.estimate)})`,
      refuse: `Devis ${r0.id} refusé`,
      requestChange: 'Demande de modification transmise au garage (simulation)',
      start: r0.parts.length ? 'Réparation démarrée, pièces sorties du stock' : 'Réparation démarrée',
      complete: action.type === 'complete' && action.invoiced > (r0.approved ?? 0) ? 'Travaux enregistrés — la facture dépasse le montant approuvé' : 'Travaux enregistrés, en attente de réception',
      accept: `Réception validée — ${r0.assetId} remis en service`,
      close: `Ordre ${r0.id} clôturé, dépense ajoutée à l’historique`,
      requestExtra: `Validation complémentaire demandée pour l’écart de ${fcfa(overrun)}`,
      approveExtra: `Écart de ${fcfa(overrun)} approuvé`,
    }[action.type]
    mutate((d) => {
      const r = d.repairs.find((x) => x.id === id)!
      const a = d.assets.find((x) => x.id === r.assetId)
      const h = (label: string) => r.history.push({ date: todayIso(), label, by: USER })
      switch (action.type) {
        case 'submit':
          r.status = 'soumis'
          h('Ordre soumis')
          if (a && a.status !== 'immobilise') Object.assign(a, { status: 'maintenance', statusSince: todayIso() })
          break
        case 'diagnose':
          r.status = 'diagnostic'
          h(action.note ? `Pris en charge pour diagnostic — ${action.note}` : 'Pris en charge pour diagnostic')
          break
        case 'quote':
          Object.assign(r, { quote: action.quote, labor: action.labor, parts: action.parts, status: 'validation' })
          if (action.garageId) r.garageId = action.garageId
          if (action.delayDays) r.delayDays = action.delayDays
          h(`Devis reçu (${fcfa(action.quote)}) et soumis à validation`)
          break
        case 'sendValidation':
          r.status = 'validation'
          h('Devis soumis à validation')
          break
        case 'approve':
          r.status = 'approuve'
          r.approved = r.quote ?? r.estimate
          h(`Devis approuvé (${fcfa(r.approved)})`)
          log(d, `Réparation approuvée : ${r.id} (${fcfa(r.approved)})`, 'repair', `/reparations/${r.id}`)
          break
        case 'refuse':
          r.status = 'refuse'
          h(`Devis refusé — ${action.reason}`)
          if (a && a.status === 'maintenance') Object.assign(a, { status: 'disponible', statusSince: todayIso() })
          log(d, `Devis refusé : ${r.id}`, 'repair', `/reparations/${r.id}`)
          break
        case 'requestChange':
          r.status = 'devis_recu'
          h(`Modification du devis demandée — ${action.reason}`)
          break
        case 'start':
          r.status = 'en_cours'
          r.parts.forEach((p) => {
            const part = d.parts.find((x) => x.id === p.partId)
            if (part) part.qty -= p.qty
          })
          h(r.parts.length ? `Réparation démarrée — ${r.parts.length} référence(s) sortie(s) du stock` : 'Réparation démarrée')
          if (r.parts.length)
            log(d, `Sortie de stock pour ${r.id} : ${r.parts.map((p) => `${p.qty} × ${d.parts.find((x) => x.id === p.partId)?.name ?? p.partId}`).join(', ')}`, 'expense', '/stocks')
          if (a) Object.assign(a, { status: 'maintenance', statusSince: todayIso() })
          break
        case 'complete':
          r.status = 'reception'
          r.invoiced = action.invoiced
          h(`Travaux terminés : ${action.work} — facture ${fcfa(action.invoiced)}`)
          break
        case 'accept':
          r.status = 'termine'
          h('Réception validée, véhicule contrôlé')
          if (a) {
            Object.assign(a, { status: 'disponible', statusSince: todayIso(), lastServiceDate: todayIso() })
            log(d, `${a.id} remis en service après réparation`, 'service', linkOf(a))
          }
          break
        case 'close': {
          r.status = 'cloture'
          h('Facture rapprochée du devis, ordre clôturé')
          if (!d.expenses.some((e) => e.repairId === r.id) && r.invoiced) {
            const garage = d.garages.find((g) => g.id === r.garageId)
            d.expenses.push({ id: seq('DEP', d.expenses, 5), date: todayIso(), assetId: r.assetId, category: 'Réparation', supplier: garage?.name ?? '—', amount: r.invoiced, status: 'valide', receipt: true, invoiceRef: `FAC-${r.id.slice(-3)}`, description: r.description, repairId: r.id })
          } else {
            d.expenses.filter((e) => e.repairId === r.id).forEach((e) => (e.status = 'valide'))
          }
          d.documents.push({ id: seq('DOC', d.documents), assetId: r.assetId, type: 'Facture de réparation', issued: todayIso() })
          if (a && a.status !== 'disponible' && a.status !== 'affecte') Object.assign(a, { status: 'disponible', statusSince: todayIso() })
          log(d, `Ordre ${r.id} clôturé (${fcfa(r.invoiced ?? 0)})`, 'repair', `/reparations/${r.id}`)
          break
        }
        case 'requestExtra':
          r.extraRequested = true
          h(`Validation complémentaire demandée pour l’écart de ${fcfa((r.invoiced ?? 0) - (r.approved ?? 0))}`)
          break
        case 'approveExtra':
          h(`Écart approuvé : montant approuvé porté à ${fcfa(r.invoiced ?? 0)}`)
          r.approved = r.invoiced
          r.extraRequested = false
          break
      }
    })
    return { ok: true, message }
  }

  // ---------- Affectations ----------
  const assign = (input: Omit<Assignment, 'id'>) =>
    mutate((d) => {
      d.assignments.filter((x) => x.assetId === input.assetId && !x.end).forEach((x) => (x.end = input.start))
      d.assignments.unshift({ ...input, id: seq('AFF', d.assignments) })
      const a = d.assets.find((x) => x.id === input.assetId)
      if (a) {
        a.service = input.service
        a.site = input.site
        if (input.driverId) a.responsibleId = input.driverId
        if (a.status === 'disponible') Object.assign(a, { status: input.mode === 'pool' ? 'disponible' : 'affecte', statusSince: todayIso() })
        log(d, `${a.id} affecté — ${input.site}`, 'assignment', linkOf(a))
      }
      d.drivers.forEach((x) => {
        if (x.assetId === input.assetId) x.assetId = undefined
      })
      const drv = d.drivers.find((x) => x.id === input.driverId)
      if (drv) drv.assetId = input.assetId
    })

  // ---------- Missions ----------
  const overlaps = (s: DemoState, assetId: string, start: string, end: string, ignore?: string) =>
    s.missions.find((m) => m.id !== ignore && m.assetId === assetId && ['approuvee', 'en_cours'].includes(m.status) && m.start < end && start < m.end)

  const createMission = (m: Omit<Mission, 'id' | 'status'>): Result => {
    if (m.end <= m.start) return { ok: false, message: 'La date de retour doit être postérieure au départ.' }
    if (m.assetId) {
      const c = overlaps(ref.current, m.assetId, m.start, m.end)
      if (c) return { ok: false, message: `${m.assetId} est déjà réservé sur cette période (${c.id}).` }
    }
    mutate((d) => {
      const id = seq('MIS', d.missions)
      d.missions.unshift({ ...m, id, status: 'demande' })
      log(d, `Demande de mission ${id} — ${m.destination}`, 'assignment', '/missions')
    })
    return { ok: true, message: 'Demande de réservation enregistrée' }
  }

  const missionAction = (id: string, action: { type: 'approve'; assetId: string; driverId?: string } | { type: 'refuse' } | { type: 'depart' } | { type: 'return'; kmEnd?: number } | { type: 'close' }): Result => {
    const m0 = ref.current.missions.find((x) => x.id === id)
    if (!m0) return { ok: false, message: 'Mission introuvable' }
    if (action.type === 'approve') {
      const c = overlaps(ref.current, action.assetId, m0.start, m0.end, id)
      if (c) return { ok: false, message: `Conflit : ${action.assetId} est déjà engagé sur ${c.id} pendant cette période.` }
      const a = ref.current.assets.find((x) => x.id === action.assetId)
      if (a && (a.status === 'maintenance' || a.status === 'immobilise')) return { ok: false, message: `${a.id} est ${a.status === 'maintenance' ? 'en maintenance' : 'immobilisé'}.` }
    }
    if (action.type === 'depart') {
      const a = ref.current.assets.find((x) => x.id === m0.assetId)
      if (a && a.status === 'mission') return { ok: false, message: `${a.id} est déjà en mission.` }
      if (a && (a.status === 'maintenance' || a.status === 'immobilise')) return { ok: false, message: `${a.id} n’est pas disponible.` }
    }
    if (action.type === 'return' && action.kmEnd !== undefined && m0.kmStart !== undefined && action.kmEnd < m0.kmStart)
      return { ok: false, message: 'Le kilométrage de retour doit être supérieur au kilométrage de départ.' }
    mutate((d) => {
      const m = d.missions.find((x) => x.id === id)!
      const a = d.assets.find((x) => x.id === (action.type === 'approve' ? action.assetId : m.assetId))
      const drv = d.drivers.find((x) => x.id === m.driverId)
      switch (action.type) {
        case 'approve':
          Object.assign(m, { status: 'approuvee', assetId: action.assetId, driverId: action.driverId ?? m.driverId })
          log(d, `Mission ${id} approuvée — ${action.assetId}`, 'assignment', '/missions')
          break
        case 'refuse':
          m.status = 'refusee'
          break
        case 'depart':
          m.status = 'en_cours'
          m.kmStart = a?.mileage
          if (a) Object.assign(a, { status: 'mission', statusSince: todayIso() })
          if (drv) drv.status = 'en_mission'
          log(d, `Départ en mission ${id} — ${m.assetId} vers ${m.destination}`, 'assignment', '/missions')
          break
        case 'return':
          m.status = 'terminee'
          m.kmEnd = action.kmEnd ?? m.kmStart
          if (a) {
            if (a.kind === 'vehicule' && m.kmEnd) a.mileage = Math.max(a.mileage ?? 0, m.kmEnd)
            Object.assign(a, { status: 'disponible', statusSince: todayIso() })
          }
          if (drv) drv.status = 'actif'
          log(d, `Retour de mission ${id} — ${m.assetId} disponible`, 'assignment', '/missions')
          break
        case 'close':
          m.status = 'cloturee'
          break
      }
    })
    return { ok: true, message: 'Mission mise à jour' }
  }

  // ---------- Maintenance ----------
  const completeMaintenance = (id: string, cost: number, meter?: number) =>
    mutate((d) => {
      const t = d.maintenance.find((x) => x.id === id)
      if (!t) return
      const a = d.assets.find((x) => x.id === t.assetId)
      t.status = 'realise'
      t.doneDate = todayIso()
      t.cost = cost
      if (a) {
        const rule = d.rules.find((r) => r.appliesTo === a.kind && r.trigger === (t.trigger === 'date' ? 'date' : a.kind === 'vehicule' ? 'km' : 'heures')) ?? d.rules.find((r) => r.appliesTo === a.kind)
        if (meter !== undefined) {
          if (a.kind === 'vehicule') a.mileage = Math.max(a.mileage ?? 0, meter)
          else a.hours = Math.max(a.hours ?? 0, meter)
        }
        a.lastServiceDate = todayIso()
        a.nextServiceDate = addDays(todayIso(), rule?.trigger === 'date' ? rule.interval : 180)
        if (a.kind === 'vehicule') a.nextServiceKm = (a.mileage ?? 0) + (d.rules.find((r) => r.trigger === 'km')?.interval ?? 10_000)
        else a.nextServiceHours = (a.hours ?? 0) + (d.rules.find((r) => r.trigger === 'heures')?.interval ?? 250)
        if (a.status === 'maintenance' && !d.repairs.some((r) => r.assetId === a.id && ['soumis', 'diagnostic', 'devis_recu', 'validation', 'approuve', 'en_cours', 'reception'].includes(r.status)))
          Object.assign(a, { status: 'disponible', statusSince: todayIso() })
        const next: MaintenanceTask = { id: seq('MNT', d.maintenance), assetId: a.id, type: t.type, trigger: t.trigger, dueDate: a.nextServiceDate, dueMeter: a.kind === 'vehicule' ? a.nextServiceKm : a.nextServiceHours, responsible: t.responsible, status: 'planifie', cost: t.cost }
        d.maintenance.push(next)
        d.expenses.push({ id: seq('DEP', d.expenses, 5), date: todayIso(), assetId: a.id, category: 'Entretien préventif', supplier: 'Atelier interne', amount: cost, status: 'valide', receipt: true, invoiceRef: `MNT-${t.id.slice(-4)}`, description: t.type })
        log(d, `${t.type} réalisé sur ${a.id} — prochaine échéance planifiée`, 'maintenance', linkOf(a))
      }
    })

  const addMaintenance = (t: Omit<MaintenanceTask, 'id' | 'status'>) =>
    mutate((d) => {
      d.maintenance.push({ ...t, id: seq('MNT', d.maintenance), status: 'planifie' })
      log(d, `Entretien planifié : ${t.type} sur ${t.assetId}`, 'maintenance', '/maintenance')
    })

  const updateRule = (id: string, interval: number) =>
    mutate((d) => {
      const r = d.rules.find((x) => x.id === id)
      if (r) r.interval = interval
    })

  // ---------- Garages ----------
  const updateGarage = (id: string, patch: Partial<Garage>) =>
    mutate((d) => {
      const g = d.garages.find((x) => x.id === id)
      if (g) Object.assign(g, patch)
    })

  const assignGarage = (repairId: string, garageId: string) =>
    mutate((d) => {
      const r = d.repairs.find((x) => x.id === repairId)
      const g = d.garages.find((x) => x.id === garageId)
      if (!r || !g) return
      r.garageId = garageId
      r.history.push({ date: todayIso(), label: `Ordre attribué à ${g.name}`, by: USER })
    })

  // ---------- Stocks ----------
  const stockMove = (partId: string, delta: number, reason: string): Result => {
    const p = ref.current.parts.find((x) => x.id === partId)
    if (!p) return { ok: false, message: 'Pièce introuvable' }
    if (p.qty + delta < 0) return { ok: false, message: `Stock insuffisant (${p.qty} disponible${p.qty > 1 ? 's' : ''}).` }
    mutate((d) => {
      const x = d.parts.find((y) => y.id === partId)!
      x.qty += delta
      log(d, `${delta > 0 ? 'Entrée' : 'Sortie'} de stock : ${Math.abs(delta)} × ${x.name} — ${reason}`, 'expense', '/stocks')
    })
    return { ok: true, message: 'Mouvement de stock enregistré' }
  }

  // ---------- Documents ----------
  const renewDocument = (id: string, issued: string, expires?: string) =>
    mutate((d) => {
      const doc = d.documents.find((x) => x.id === id)
      if (!doc) return
      Object.assign(doc, { issued, expires, missing: false })
      log(d, `${doc.type} mis à jour pour ${doc.assetId}`, 'service', '/documents')
    })

  const addDocument = (doc: Omit<AssetDocument, 'id'>) =>
    mutate((d) => {
      d.documents.push({ ...doc, id: seq('DOC', d.documents) })
    })

  // ---------- Incidents ----------
  const createIncident = (i: Omit<Incident, 'id' | 'history' | 'status'>) => {
    const id = seq('INC', ref.current.incidents)
    mutate((d) => {
      d.incidents.unshift({ ...i, id, status: 'ouvert', history: [{ date: todayIso(), label: 'Incident déclaré', by: USER }] })
      const a = d.assets.find((x) => x.id === i.assetId)
      if (a && (i.type === 'Immobilisation' || i.severity === 'grave')) Object.assign(a, { status: 'immobilise', statusSince: todayIso() })
      log(d, `Incident ${id} déclaré sur ${i.assetId} — ${i.type}`, 'repair', '/incidents')
    })
    return id
  }

  const setIncidentStatus = (id: string, status: Incident['status'], repairId?: string) =>
    mutate((d) => {
      const i = d.incidents.find((x) => x.id === id)
      if (!i) return
      i.status = status
      if (repairId) i.repairId = repairId
      i.history.push({ date: todayIso(), label: status === 'clos' ? 'Incident clos' : status === 'en_traitement' ? 'Incident pris en charge' : 'Incident rouvert', by: USER })
    })

  // ---------- Paramètres ----------
  const setProfile = (p: ProfileId) => setState(buildDemoState(p))
  const reset = () => setState(buildDemoState(ref.current.settings.profile))
  const updateSettings = (patch: Partial<OrgSettings>) =>
    mutate((d) => {
      Object.assign(d.settings, patch)
    })

  return {
    state,
    profile: PROFILES[state.settings.profile],
    addAsset,
    updateAsset,
    recordMeter,
    addExpense,
    setExpenseStatus,
    createRepair,
    repairAction,
    assign,
    createMission,
    missionAction,
    completeMaintenance,
    addMaintenance,
    updateRule,
    updateGarage,
    assignGarage,
    stockMove,
    renewDocument,
    addDocument,
    createIncident,
    setIncidentStatus,
    setProfile,
    reset,
    updateSettings,
  }
}

type Store = ReturnType<typeof useDemoStore>
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useDemoStore()
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore hors du StoreProvider')
  return s
}

export function useAsset(id?: string) {
  const { state } = useStore()
  return useMemo(() => state.assets.find((a) => a.id === id), [state.assets, id])
}

export const DEMO_USER = USER
