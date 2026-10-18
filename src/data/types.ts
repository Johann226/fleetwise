export type ProfileId = 'A' | 'B' | 'C'

export type AssetKind = 'vehicule' | 'equipement'
export type AssetStatus = 'disponible' | 'affecte' | 'mission' | 'maintenance' | 'immobilise'

export interface Asset {
  id: string
  kind: AssetKind
  category: string
  brand: string
  model: string
  year: number
  fuel: 'Gasoil' | 'Essence'
  plate?: string
  mileage?: number
  hours?: number
  kva?: number
  site: string
  service: string
  responsibleId?: string
  status: AssetStatus
  statusSince: string
  acquisitionValue: number
  acquisitionDate: string
  lastServiceDate: string
  nextServiceDate: string
  nextServiceKm?: number
  nextServiceHours?: number
  hue: number
  photo?: string
}

export interface Driver {
  id: string
  name: string
  role: string
  service: string
  phone: string
  status: 'actif' | 'en_mission' | 'conge'
  assetId?: string
}

export type AssignmentMode = 'personne' | 'service' | 'pool' | 'chantier'

export interface Assignment {
  id: string
  assetId: string
  driverId?: string
  mode: AssignmentMode
  service: string
  site: string
  start: string
  end?: string
  reason: string
}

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
}

export type RepairStatus =
  | 'brouillon'
  | 'soumis'
  | 'diagnostic'
  | 'devis_recu'
  | 'validation'
  | 'approuve'
  | 'en_cours'
  | 'reception'
  | 'termine'
  | 'cloture'
  | 'refuse'

export interface HistoryEntry {
  date: string
  label: string
  by: string
}

export interface RepairPart {
  partId: string
  qty: number
}

export interface RepairOrder {
  id: string
  assetId: string
  date: string
  declarant: string
  description: string
  urgency: 'faible' | 'normale' | 'haute' | 'critique'
  garageId?: string
  status: RepairStatus
  estimate: number
  quote?: number
  approved?: number
  invoiced?: number
  labor: number
  parts: RepairPart[]
  delayDays: number
  extraRequested?: boolean
  history: HistoryEntry[]
}

export interface Garage {
  id: string
  name: string
  location: string
  phone: string
  specialties: string[]
  categories: string[]
  validated: boolean
  rating: number
  avgDelay: number
}

export interface Part {
  id: string
  ref: string
  name: string
  category: string
  compat: string
  qty: number
  min: number
  unitPrice: number
  supplier: string
  depot: string
}

export type DocType =
  | 'Carte grise'
  | 'Assurance'
  | 'Visite technique'
  | 'Garantie'
  | "Facture d'achat"
  | 'Contrat'
  | 'Rapport de maintenance'
  | 'Facture de réparation'

export interface AssetDocument {
  id: string
  assetId: string
  type: DocType
  issued?: string
  expires?: string
  missing?: boolean
}

export interface Incident {
  id: string
  assetId: string
  date: string
  place: string
  type: 'Accident' | 'Panne majeure' | 'Dommage' | 'Crevaison' | 'Immobilisation' | 'Incident de chantier'
  description: string
  severity: 'mineure' | 'moderee' | 'grave'
  status: 'ouvert' | 'en_traitement' | 'clos'
  cost: number
  repairId?: string
  history: HistoryEntry[]
}

export type MissionStatus = 'demande' | 'approuvee' | 'refusee' | 'en_cours' | 'terminee' | 'cloturee'

export interface Mission {
  id: string
  requester: string
  assetId?: string
  destination: string
  reason: string
  start: string
  end: string
  status: MissionStatus
  driverId?: string
  kmStart?: number
  kmEnd?: number
}

export type MaintenanceTrigger = 'date' | 'km' | 'heures'

export interface MaintenanceTask {
  id: string
  assetId: string
  type: string
  trigger: MaintenanceTrigger
  dueDate: string
  dueMeter?: number
  responsible: string
  status: 'planifie' | 'en_cours' | 'realise'
  doneDate?: string
  cost: number
}

export interface MaintenanceRule {
  id: string
  label: string
  appliesTo: AssetKind
  trigger: MaintenanceTrigger
  interval: number
}

export interface Activity {
  id: string
  date: string
  label: string
  kind: 'maintenance' | 'repair' | 'assignment' | 'expense' | 'inspection' | 'service'
  link?: string
}

export interface OrgSettings {
  profile: ProfileId
  orgName: string
  orgType: string
  logo?: string
}

export interface DemoState {
  version: number
  settings: OrgSettings
  assets: Asset[]
  drivers: Driver[]
  assignments: Assignment[]
  expenses: Expense[]
  repairs: RepairOrder[]
  garages: Garage[]
  parts: Part[]
  documents: AssetDocument[]
  incidents: Incident[]
  missions: Mission[]
  maintenance: MaintenanceTask[]
  rules: MaintenanceRule[]
  activity: Activity[]
}
