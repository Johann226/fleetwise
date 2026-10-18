// Règles d'accès de la démonstration : menus, périmètres de données et autorisations par rôle.
// En production, ces mêmes règles devront être appliquées côté serveur ; ici elles filtrent les données
// affichées ET sont vérifiées par le moteur de démonstration avant chaque action.
import type { Affectation, Asset, DemoState, RepairOrder, Role, Session } from '../data/types'

export const ROLE_META: Record<Role, { letter: string; label: string; short: string; home: string; description: string }> = {
  centrale: { letter: 'A', label: 'Gestionnaire central du parc', short: 'Centrale', home: '/', description: 'Pilotage global : parc de toutes les organisations, affectations, maintenance, réparations, incidents, coûts et journal.' },
  proprietaire: { letter: 'B', label: 'Responsable — organisation propriétaire', short: 'Propriétaire', home: '/', description: 'Gère les véhicules de son organisation : enregistrement, QR code, propositions d’affectation, validation des devis, sorties du parc.' },
  beneficiaire: { letter: 'C', label: 'Responsable — organisation bénéficiaire', short: 'Bénéficiaire', home: '/', description: 'Reçoit des véhicules mis à disposition : acceptation, états des lieux, chauffeurs autorisés, pannes, réparations, restitution.' },
  chauffeur: { letter: 'D', label: 'Chauffeur', short: 'Chauffeur', home: '/chauffeur', description: 'Interface mobile simplifiée : inspection avant départ, déplacements, déclaration de panne.' },
  garage: { letter: 'E', label: 'Garage / prestataire de maintenance', short: 'Garage', home: '/garage', description: 'Dossiers confiés au garage : réception, diagnostic, devis détaillé, travaux, facture, transmission pour réception.' },
  admin: { letter: 'F', label: 'Administrateur de la plateforme', short: 'Administrateur', home: '/admin', description: 'Organisations, comptes et rôles, garages enregistrés, autorisations et paramètres. Pas d’accès métier par défaut.' },
}

export type NavKey =
  | 'tasks' | 'dashboard' | 'fleet' | 'affectations' | 'people' | 'trips' | 'maintenance' | 'repairs' | 'garages' | 'documents' | 'incidents'
  | 'expenses' | 'reports' | 'journal' | 'import' | 'driver' | 'driverTrips' | 'garageHome' | 'garageLookup' | 'garageRepairs'
  | 'adminHome' | 'adminOrgs' | 'adminUsers' | 'adminGarages' | 'adminAccess' | 'adminDemo'

export interface NavItem {
  key: NavKey
  to: string
  label: string
}

const N: Record<NavKey, NavItem> = {
  tasks: { key: 'tasks', to: '/a-traiter', label: 'À traiter' },
  dashboard: { key: 'dashboard', to: '/', label: 'Tableau de bord' },
  fleet: { key: 'fleet', to: '/parc', label: 'Parc automobile' },
  affectations: { key: 'affectations', to: '/affectations', label: 'Organisations et affectations' },
  people: { key: 'people', to: '/conducteurs', label: 'Responsables et conducteurs' },
  trips: { key: 'trips', to: '/deplacements', label: 'Missions et déplacements' },
  maintenance: { key: 'maintenance', to: '/maintenance', label: 'Maintenance' },
  repairs: { key: 'repairs', to: '/reparations', label: 'Ordres de réparation' },
  garages: { key: 'garages', to: '/garages', label: 'Garages autorisés' },
  documents: { key: 'documents', to: '/documents', label: 'Documents et échéances' },
  incidents: { key: 'incidents', to: '/incidents', label: 'Incidents' },
  expenses: { key: 'expenses', to: '/depenses', label: 'Dépenses et factures' },
  reports: { key: 'reports', to: '/rapports', label: 'Rapports et exports' },
  journal: { key: 'journal', to: '/journal', label: 'Journal d’activité' },
  import: { key: 'import', to: '/import', label: 'Import de véhicules' },
  driver: { key: 'driver', to: '/chauffeur', label: 'Accueil chauffeur' },
  driverTrips: { key: 'driverTrips', to: '/chauffeur/deplacements', label: 'Mes déplacements' },
  garageHome: { key: 'garageHome', to: '/garage', label: 'Tableau de bord garage' },
  garageLookup: { key: 'garageLookup', to: '/garage/qr', label: 'Retrouver un véhicule (QR)' },
  garageRepairs: { key: 'garageRepairs', to: '/reparations', label: 'Mes dossiers' },
  adminHome: { key: 'adminHome', to: '/admin', label: 'Tableau de bord' },
  adminOrgs: { key: 'adminOrgs', to: '/admin/organisations', label: 'Organisations' },
  adminUsers: { key: 'adminUsers', to: '/admin/comptes', label: 'Comptes et rôles' },
  adminGarages: { key: 'adminGarages', to: '/admin/garages', label: 'Garages enregistrés' },
  adminAccess: { key: 'adminAccess', to: '/admin/autorisations', label: 'Autorisations' },
  adminDemo: { key: 'adminDemo', to: '/admin/demo', label: 'Paramètres de démonstration' },
}

export const NAV: Record<Role, { group?: string; items: NavItem[] }[]> = {
  centrale: [
    { group: 'Mon travail', items: [{ ...N.tasks, label: 'Dossiers en retard' }, N.dashboard] },
    { group: 'Parc', items: [N.fleet, N.affectations, N.people, N.trips] },
    { group: 'Exploitation', items: [N.maintenance, N.repairs, N.garages, N.documents, N.incidents] },
    { group: 'Contrôle', items: [N.expenses, N.reports, N.journal] },
  ],
  proprietaire: [
    { group: 'Mon travail', items: [N.tasks, N.dashboard] },
    { group: 'Mes véhicules', items: [N.fleet, N.affectations, N.people, N.import] },
    { group: 'Suivi', items: [N.maintenance, N.repairs, N.incidents, N.documents] },
    { group: 'Contrôle', items: [N.expenses, N.reports, N.journal] },
  ],
  beneficiaire: [
    { group: 'Mon travail', items: [N.tasks, N.dashboard] },
    { group: 'Véhicules reçus', items: [{ ...N.fleet, label: 'Véhicules mis à disposition' }, { ...N.affectations, label: 'Affectations et restitutions' }, { ...N.people, label: 'Chauffeurs autorisés' }, N.trips] },
    { group: 'Suivi', items: [N.incidents, N.repairs, N.maintenance] },
    { group: 'Contrôle', items: [{ ...N.expenses, label: 'Dépenses de l’organisation' }, N.journal] },
  ],
  chauffeur: [{ items: [N.driver, N.driverTrips] }],
  garage: [{ items: [N.tasks, N.garageHome, N.garageLookup, N.garageRepairs] }],
  admin: [{ items: [N.adminHome, N.adminOrgs, N.adminUsers, N.adminGarages, N.adminAccess, N.adminDemo] }],
}

/** Chemins autorisés par rôle (préfixes). Les fiches véhicule et dossiers sont en plus filtrés par périmètre. */
const PATHS: Record<Role, string[]> = {
  centrale: ['/', '/a-traiter', '/parc', '/affectations', '/conducteurs', '/deplacements', '/maintenance', '/reparations', '/garages', '/documents', '/incidents', '/depenses', '/rapports', '/journal'],
  proprietaire: ['/', '/a-traiter', '/parc', '/affectations', '/conducteurs', '/import', '/maintenance', '/reparations', '/incidents', '/documents', '/depenses', '/rapports', '/journal'],
  beneficiaire: ['/', '/a-traiter', '/parc', '/affectations', '/conducteurs', '/deplacements', '/incidents', '/reparations', '/maintenance', '/depenses', '/journal'],
  chauffeur: ['/chauffeur', '/parc/'],
  garage: ['/a-traiter', '/garage', '/reparations', '/parc/'],
  admin: ['/admin', '/parc/'],
}

export const canOpenPath = (role: Role, path: string) =>
  path === '/profils' || PATHS[role].some((p) => (p === '/' ? path === '/' : path === p || path.startsWith(p.endsWith('/') ? p : `${p}/`) || path.startsWith(`${p}?`)))

// ---------- Périmètres ----------
/** Étapes pendant lesquelles un garage intervient sur le véhicule (et peut donc consulter sa fiche). */
export const GARAGE_ACTIVE: RepairOrder['status'][] = ['confie', 'diagnostic', 'devis_recu', 'validation', 'approuve', 'en_cours', 'reception']

export const activeAffectation = (s: DemoState, v: Asset): Affectation | undefined =>
  v.affectationId ? s.affectations.find((a) => a.id === v.affectationId && (a.status === 'active' || a.status === 'acceptee' || a.status === 'restitution')) : undefined

/** Organisation qui exploite le véhicule au quotidien : le bénéficiaire pendant une affectation, sinon le propriétaire. */
export const operatorOrg = (v: Asset) => v.holderOrgId ?? v.ownerOrgId

export function canSeeVehicle(s: DemoState, sess: Session | undefined, v: Asset) {
  if (!sess) return false
  switch (sess.role) {
    case 'centrale':
      return true
    case 'proprietaire':
      return v.ownerOrgId === sess.orgId
    case 'beneficiaire':
      return v.holderOrgId === sess.orgId || s.affectations.some((a) => a.vehicleId === v.id && a.beneficiaryOrgId === sess.orgId && (a.status === 'proposee' || a.status === 'acceptee'))
    case 'chauffeur':
      return v.authorizedDriverIds.includes(sess.userId)
    case 'garage':
      // Accès limité à la durée d'un dossier actif : il cesse dès la clôture, le refus ou l'annulation
      return s.repairs.some((r) => r.assetId === v.id && r.garageId === sess.garageId && GARAGE_ACTIVE.includes(r.status))
    case 'admin':
      return s.exceptionalAccess.some((x) => x.vehicleId === v.id && x.userId === sess.userId)
  }
}

export const visibleVehicles = (s: DemoState, sess?: Session) =>
  s.assets.filter((v) => canSeeVehicle(s, sess, v) && (sess?.role !== 'beneficiaire' || v.holderOrgId === sess.orgId))

export interface VehicleRights {
  /** Données administratives complètes (valeur d'acquisition, documents internes). */
  ownerData: boolean
  finance: boolean
  trips: boolean
  journal: boolean
  edit: boolean
  qr: boolean
  proposeAffectation: boolean
  manageOps: boolean
  declareImmobilisation: boolean
  exit: boolean
  drive: boolean
}

export function vehicleRights(s: DemoState, sess: Session | undefined, v: Asset): VehicleRights {
  const r = sess?.role
  const owner = r === 'proprietaire' && v.ownerOrgId === sess?.orgId
  const holder = r === 'beneficiaire' && v.holderOrgId === sess?.orgId
  const operator = (owner && !v.holderOrgId) || holder
  return {
    ownerData: r === 'centrale' || owner,
    finance: r === 'centrale' || owner || holder,
    trips: r === 'centrale' || owner || holder || r === 'chauffeur',
    journal: r === 'centrale' || owner || holder,
    edit: owner,
    qr: owner || r === 'centrale',
    proposeAffectation: owner && !v.holderOrgId && !s.affectations.some((a) => a.vehicleId === v.id && a.status === 'proposee') && v.status !== 'sorti',
    manageOps: operator,
    declareImmobilisation: operator,
    exit: owner && !v.holderOrgId && v.status !== 'sorti',
    drive: r === 'chauffeur' && v.authorizedDriverIds.includes(sess!.userId),
  }
}

export function visibleRepairs(s: DemoState, sess?: Session) {
  if (!sess) return []
  const vs = new Map(s.assets.map((v) => [v.id, v]))
  return s.repairs.filter((r) => {
    const v = vs.get(r.assetId)
    switch (sess.role) {
      case 'centrale':
        return true
      case 'proprietaire':
        return v?.ownerOrgId === sess.orgId
      case 'beneficiaire':
        return r.orgId === sess.orgId || v?.holderOrgId === sess.orgId
      case 'garage':
        return r.garageId === sess.garageId && r.status !== 'soumis'
      default:
        return false
    }
  })
}

export function visibleExpenses(s: DemoState, sess?: Session) {
  if (!sess) return []
  if (sess.role === 'centrale') return s.expenses
  if (sess.role === 'proprietaire' || sess.role === 'beneficiaire') return s.expenses.filter((e) => e.orgId === sess.orgId)
  return []
}

export function visibleIncidents(s: DemoState, sess?: Session) {
  if (!sess) return []
  const vs = new Map(s.assets.map((v) => [v.id, v]))
  return s.incidents.filter((i) => {
    const v = vs.get(i.assetId)
    switch (sess.role) {
      case 'centrale':
        return true
      case 'proprietaire':
        return v?.ownerOrgId === sess.orgId
      case 'beneficiaire':
        return i.orgId === sess.orgId || v?.holderOrgId === sess.orgId
      case 'chauffeur':
        return i.declaredBy === sess.userId
      default:
        return false
    }
  })
}

export function visibleTrips(s: DemoState, sess?: Session) {
  if (!sess) return []
  const vs = new Map(s.assets.map((v) => [v.id, v]))
  return s.trips.filter((t) => {
    switch (sess.role) {
      case 'centrale':
        return true
      case 'proprietaire':
        return vs.get(t.vehicleId)?.ownerOrgId === sess.orgId
      case 'beneficiaire':
        return t.orgId === sess.orgId
      case 'chauffeur':
        return t.driverId === sess.userId
      default:
        return false
    }
  })
}

export function visibleAffectations(s: DemoState, sess?: Session) {
  if (!sess) return []
  if (sess.role === 'centrale') return s.affectations
  if (sess.role === 'proprietaire') return s.affectations.filter((a) => a.ownerOrgId === sess.orgId)
  if (sess.role === 'beneficiaire') return s.affectations.filter((a) => a.beneficiaryOrgId === sess.orgId)
  return []
}

export function visibleAudit(s: DemoState, sess?: Session) {
  if (!sess) return []
  const vs = new Map(s.assets.map((v) => [v.id, v]))
  return s.audit.filter((e) => {
    switch (sess.role) {
      case 'centrale':
        return e.entity !== 'compte'
      case 'proprietaire':
        return e.orgId === sess.orgId || (!!e.vehicleId && vs.get(e.vehicleId)?.ownerOrgId === sess.orgId)
      case 'beneficiaire': {
        if (e.orgId === sess.orgId) return true
        // Actions des autres acteurs (garage, propriétaire) sur un véhicule reçu, pendant l'affectation en cours
        const v = e.vehicleId ? vs.get(e.vehicleId) : undefined
        const aff = v && v.holderOrgId === sess.orgId ? s.affectations.find((a) => a.id === v.affectationId) : undefined
        return !!aff && e.date >= aff.proposedAt && !(e.role === 'proprietaire' && e.entity === 'facture')
      }
      case 'admin':
        return ['compte', 'organisation', 'garage', 'acces'].includes(e.entity) || e.userId === sess.userId
      case 'garage':
        return e.userId === sess.userId
      default:
        return false
    }
  })
}

export const visibleDocuments = (s: DemoState, sess?: Session) => {
  const vs = new Map(visibleVehicles(s, sess).map((v) => [v.id, v]))
  return s.documents.filter((d) => {
    const v = vs.get(d.assetId)
    if (!v) return false
    return !d.ownerOnly || vehicleRights(s, sess, v).ownerData
  })
}

// ---------- Autorisations sur les réparations ----------
/** Approbation d'un devis : propriétaire, ou bénéficiaire dans la limite de sa délégation. Jamais le garage. */
export function canApproveQuote(s: DemoState, sess: Session | undefined, r: RepairOrder, amount = r.quote ?? 0) {
  if (!sess) return false
  const v = s.assets.find((x) => x.id === r.assetId)
  if (!v) return false
  if (sess.role === 'proprietaire') return v.ownerOrgId === sess.orgId
  if (sess.role === 'beneficiaire') {
    const aff = activeAffectation(s, v)
    return !!aff && aff.beneficiaryOrgId === sess.orgId && amount <= aff.delegationMax
  }
  return false
}

export function approverLabel(s: DemoState, r: RepairOrder, amount = r.quote ?? 0) {
  const v = s.assets.find((x) => x.id === r.assetId)
  if (!v) return '—'
  const aff = activeAffectation(s, v)
  const owner = s.organizations.find((o) => o.id === v.ownerOrgId)?.short
  if (aff && amount <= aff.delegationMax) return `${s.organizations.find((o) => o.id === aff.beneficiaryOrgId)?.short} (délégation) ou ${owner}`
  return `${owner} (propriétaire)`
}

/** Réception des travaux : bénéficiaire si l'affectation le prévoit, sinon propriétaire. */
export function canReceiveWorks(s: DemoState, sess: Session | undefined, r: RepairOrder) {
  if (!sess) return false
  const v = s.assets.find((x) => x.id === r.assetId)
  if (!v) return false
  const aff = activeAffectation(s, v)
  if (aff && aff.receptionBy === 'beneficiaire') return sess.role === 'beneficiaire' && sess.orgId === aff.beneficiaryOrgId
  return sess.role === 'proprietaire' && sess.orgId === v.ownerOrgId
}

/** Confier une panne à un garage, annuler une demande : organisation exploitante. */
export function canManageRepair(s: DemoState, sess: Session | undefined, r: RepairOrder) {
  if (!sess) return false
  const v = s.assets.find((x) => x.id === r.assetId)
  if (!v) return false
  return (sess.role === 'beneficiaire' && v.holderOrgId === sess.orgId) || (sess.role === 'proprietaire' && v.ownerOrgId === sess.orgId && !v.holderOrgId)
}

export const isGarageOf = (sess: Session | undefined, r: RepairOrder) => sess?.role === 'garage' && sess.garageId === r.garageId
