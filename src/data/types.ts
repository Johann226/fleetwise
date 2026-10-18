// Modèle de données FLEETWISE V2 : multi-organisations, multi-rôles, centré sur le véhicule automobile.

// ---------- Organisations, comptes et rôles ----------
export type OrgType = 'centrale' | 'administration' | 'agence' | 'collectivite'

export interface Organization {
  id: string
  name: string
  short: string
  type: OrgType
  city: string
  active: boolean
}

export type Role = 'centrale' | 'proprietaire' | 'beneficiaire' | 'chauffeur' | 'garage' | 'admin'

export interface RoleGrant {
  role: Role
  orgId?: string
  garageId?: string
}

export interface User {
  id: string
  name: string
  title: string
  phone: string
  roles: RoleGrant[]
  active: boolean
  licence?: { category: string; expires: string }
}

/** Contexte de travail actif : un seul rôle à la fois, même pour un compte qui en cumule plusieurs. */
export interface Session {
  userId: string
  role: Role
  orgId?: string
  garageId?: string
}

// ---------- Véhicules ----------
export type AssetStatus = 'disponible' | 'affecte' | 'mission' | 'maintenance' | 'immobilise' | 'sorti'

export interface Asset {
  id: string
  kind: 'vehicule'
  /** Code officiel d'inventaire saisi par l'organisation propriétaire (référence conservée telle quelle). */
  inventoryCode: string
  vin: string
  plate: string
  category: string
  brand: string
  model: string
  year: number
  fuel: 'Gasoil' | 'Essence'
  seats: number
  color: string
  mileage: number
  mileageUpdatedAt: string
  ownerOrgId: string
  /** Organisation bénéficiaire d'une affectation active (la propriété ne change pas). */
  holderOrgId?: string
  affectationId?: string
  localManagerId?: string
  authorizedDriverIds: string[]
  site: string
  status: AssetStatus
  statusSince: string
  statusReason?: string
  acquisitionValue: number
  acquisitionDate: string
  lastServiceDate: string
  nextServiceDate?: string
  nextServiceKm?: number
  serviceIntervalKm?: number
  serviceIntervalDays?: number
  /** Jeton opaque porté par le QR code : il ne contient aucune donnée du véhicule. */
  qrToken: string
  revokedQrTokens: string[]
  photo?: string
  hue: number
  /** Interdiction de circulation pour raison de sécurité : persistante, indépendante du statut administratif.
   *  Seule une remise en service documentée (ou la réception de la réparation de l'incident en cause) la lève. */
  safetyHold?: { reason: string; since: string; incidentId?: string }
}

// ---------- Affectations entre organisations ----------
export type AffectationStatus = 'proposee' | 'refusee' | 'annulee' | 'acceptee' | 'active' | 'restitution' | 'cloturee'

export interface Affectation {
  id: string
  vehicleId: string
  ownerOrgId: string
  beneficiaryOrgId: string
  start: string
  end?: string
  conditions: string
  /** Plafond (FCFA) sous lequel le bénéficiaire peut approuver un devis. */
  delegationMax: number
  /** Qui réceptionne les travaux de réparation pendant l'affectation. */
  receptionBy: 'beneficiaire' | 'proprietaire'
  /** Organisation qui supporte (paie) les réparations pendant l'affectation. */
  costBearer: 'beneficiaire' | 'proprietaire'
  status: AffectationStatus
  proposedBy: string
  proposedAt: string
  decisionBy?: string
  decisionAt?: string
  decisionReason?: string
  handoverInspectionId?: string
  returnInspectionId?: string
  localManagerId?: string
  restitutionRequestedBy?: string
  restitutionReason?: string
  closedAt?: string
}

// ---------- Déplacements et inspections ----------
export interface Trip {
  id: string
  vehicleId: string
  driverId: string
  orgId: string
  start: string
  kmStart: number
  destination: string
  reason: string
  passengers: number
  end?: string
  kmEnd?: number
  observations?: string
  incidentId?: string
  inspectionId?: string
  status: 'en_cours' | 'terminee'
}

export type CheckValue = 'ok' | 'defaut' | 'critique'
export const INSPECTION_ITEMS = ['pneus', 'feux', 'freins', 'carrosserie', 'equipements', 'niveaux'] as const
export type InspectionItem = (typeof INSPECTION_ITEMS)[number]

export interface Inspection {
  id: string
  vehicleId: string
  userId: string
  orgId?: string
  date: string
  kind: 'depart' | 'remise' | 'restitution' | 'remise_service'
  km: number
  fuelLevel?: string
  items: Record<InspectionItem, CheckValue>
  comment: string
  photo?: string
  critical: boolean
  affectationId?: string
}

// ---------- Dépenses ----------
export type ExpenseCategory =
  | 'Carburant'
  | 'Réparation'
  | 'Entretien préventif'
  | 'Pneumatiques'
  | 'Batterie'
  | 'Assurance'
  | 'Visite technique'
  | 'Péages et déplacements'
  | 'Pièces détachées'
  | 'Autres dépenses'

export type ValidationStatus = 'valide' | 'attente' | 'rejete'

export interface Expense {
  id: string
  date: string
  assetId: string
  /** Organisation qui règle la dépense : elle seule (avec la centrale) la consulte. */
  orgId: string
  category: ExpenseCategory
  supplier: string
  quantity?: number
  unitPrice?: number
  meter?: number
  amount: number
  status: ValidationStatus
  receipt: boolean
  invoiceRef: string
  description: string
  repairId?: string
  /** Réparations : qui a autorisé la dépense et qui a attesté le service fait (séparation des tâches). */
  approvedBy?: string
  receivedBy?: string
}

// ---------- Réparations ----------
export type RepairStatus =
  | 'soumis' // panne signalée, pas encore confiée à un garage
  | 'confie' // confié à un garage, véhicule attendu
  | 'diagnostic' // véhicule reçu par le garage, diagnostic en cours
  | 'devis_recu' // modification demandée, devis à reprendre par le garage
  | 'validation' // devis soumis, en attente d'approbation
  | 'approuve'
  | 'en_cours'
  | 'reception' // travaux terminés et facturés, en attente de réception
  | 'cloture'
  | 'refuse'
  | 'annule'

export interface HistoryEntry {
  date: string
  label: string
  by: string
}

export interface QuoteLine {
  ref: string
  label: string
  qty: number
  unitPrice: number
}

/** Travaux supplémentaires découverts pendant l'intervention : demandés et autorisés AVANT d'être réalisés. */
export interface Supplement {
  id: string
  lines: QuoteLine[]
  amount: number
  reason: string
  status: 'demande' | 'autorise' | 'refuse'
  requestedAt: string
  decidedBy?: string
  decidedAt?: string
  decisionReason?: string
}

export interface RepairOrder {
  id: string
  assetId: string
  orgId: string
  date: string
  requestedBy: string
  declarant: string
  description: string
  urgency: 'faible' | 'normale' | 'haute' | 'critique'
  incidentId?: string
  garageId?: string
  status: RepairStatus
  receivedAt?: string
  diagnosis?: string
  severity?: 'mineure' | 'moderee' | 'grave'
  estimate: number
  quoteLines: QuoteLine[]
  labor: number
  quote?: number
  delayDays: number
  approved?: number
  approvedBy?: string
  usedParts: QuoteLine[]
  workDone?: string
  invoiced?: number
  invoiceRef?: string
  invoiceFile?: string
  waitingParts?: boolean
  supplements: Supplement[]
  receivedBy?: string
  garageNote?: string
  history: HistoryEntry[]
}

export interface Garage {
  id: string
  name: string
  location: string
  phone: string
  specialties: string[]
  validated: boolean
  authorizedOrgIds: string[]
  rating: number
  avgDelay: number
}

// ---------- Documents, incidents, maintenance ----------
export type DocType = 'Carte grise' | 'Assurance' | 'Visite technique' | 'Garantie' | "Facture d'achat" | 'Contrat' | 'Rapport de maintenance' | 'Facture de réparation' | 'État des lieux'

export interface AssetDocument {
  id: string
  assetId: string
  type: DocType
  issued?: string
  expires?: string
  missing?: boolean
  /** Document interne à l'organisation propriétaire (non visible du bénéficiaire). */
  ownerOnly?: boolean
}

export interface Incident {
  id: string
  assetId: string
  orgId: string
  declaredBy: string
  date: string
  place: string
  type: 'Accident' | 'Panne' | 'Dommage' | 'Crevaison' | 'Immobilisation' | 'Défaut à l’inspection'
  description: string
  severity: 'mineure' | 'moderee' | 'grave'
  status: 'ouvert' | 'en_traitement' | 'clos'
  cost: number
  photo?: string
  repairId?: string
  tripId?: string
  history: HistoryEntry[]
}

export interface MaintenanceTask {
  id: string
  assetId: string
  type: string
  dueDate?: string
  dueKm?: number
  status: 'planifie' | 'realise'
  doneDate?: string
  doneKm?: number
  cost: number
  by?: string
}

// ---------- Journal d'activité (ajout seul, jamais réécrit) ----------
export type AuditEntity = 'vehicule' | 'affectation' | 'deplacement' | 'inspection' | 'incident' | 'reparation' | 'devis' | 'facture' | 'maintenance' | 'document' | 'compte' | 'organisation' | 'garage' | 'acces' | 'import'

export interface AuditEntry {
  id: string
  date: string
  userId: string
  userName: string
  role: Role | 'systeme'
  orgId?: string
  action: string
  entity: AuditEntity
  entityId: string
  vehicleId?: string
  before?: string
  after?: string
  reason?: string
}

export interface OrgSettings {
  platformName: string
  logo?: string
}

export interface DemoState {
  version: number
  settings: OrgSettings
  session?: Session
  organizations: Organization[]
  users: User[]
  assets: Asset[]
  affectations: Affectation[]
  trips: Trip[]
  inspections: Inspection[]
  expenses: Expense[]
  repairs: RepairOrder[]
  garages: Garage[]
  documents: AssetDocument[]
  incidents: Incident[]
  maintenance: MaintenanceTask[]
  audit: AuditEntry[]
  /** Accès exceptionnels accordés à l'administrateur (tracés dans le journal). */
  exceptionalAccess: { vehicleId: string; userId: string; reason: string; date: string }[]
}
