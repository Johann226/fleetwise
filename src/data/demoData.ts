// Données de démonstration FLEETWISE V2 : entièrement fictives, générées de façon déterministe.
// Un seul jeu de données partagé par les six profils : chaque profil n'en voit que son périmètre.
import type {
  Affectation,
  Asset,
  AssetDocument,
  AssetStatus,
  AuditEntity,
  AuditEntry,
  CheckValue,
  DemoState,
  Expense,
  ExpenseCategory,
  Garage,
  Incident,
  Inspection,
  InspectionItem,
  MaintenanceTask,
  Organization,
  RepairOrder,
  Role,
  Trip,
  User,
} from './types'
import { INSPECTION_ITEMS } from './types'
import { DAY, addDays } from '../lib/format'

export const DATA_VERSION = 7

// ---------- Générateur pseudo-aléatoire déterministe ----------
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- Organisations (fictives) ----------
export const ORGS: Organization[] = [
  { id: 'ORG-CEN', name: 'Direction centrale du parc automobile', short: 'DCPA', type: 'centrale', city: 'Ouagadougou', active: true },
  { id: 'ORG-INF', name: 'Ministère des Infrastructures', short: 'MI', type: 'administration', city: 'Ouagadougou', active: true },
  { id: 'ORG-SAN', name: 'Ministère de la Santé', short: 'MS', type: 'administration', city: 'Ouagadougou', active: true },
  { id: 'ORG-AGR', name: 'Ministère de l’Agriculture', short: 'MA', type: 'administration', city: 'Ouagadougou', active: true },
  { id: 'ORG-EDU', name: 'Direction régionale de l’Éducation du Centre-Nord', short: 'DRE-CN', type: 'administration', city: 'Kaya', active: true },
  { id: 'ORG-ATR', name: 'Agence des travaux routiers', short: 'ATR', type: 'agence', city: 'Ouagadougou', active: true },
  { id: 'ORG-COM', name: 'Commune de Koudougou', short: 'CK', type: 'collectivite', city: 'Koudougou', active: true },
]

const SITES: Record<string, string[]> = {
  'ORG-CEN': ['Parc central — Ouagadougou'],
  'ORG-INF': ['Siège — Ouaga 2000', 'Direction régionale — Bobo-Dioulasso', 'Direction régionale — Fada N’Gourma'],
  'ORG-SAN': ['Siège — Ouagadougou', 'District sanitaire de Ziniaré', 'District sanitaire de Tenkodogo'],
  'ORG-AGR': ['Siège — Ouagadougou', 'Direction régionale — Dédougou'],
  'ORG-EDU': ['Direction régionale — Kaya', 'Circonscription de Kongoussi'],
  'ORG-ATR': ['Base technique — Kossodo', 'Antenne — Ouahigouya'],
  'ORG-COM': ['Hôtel de ville — Koudougou'],
}

// ---------- Garages (fictifs) ----------
export const GARAGES: Garage[] = [
  { id: 'GAR-01', name: 'Garage Wendpanga', location: 'Ouagadougou, Gounghin', phone: '+226 70 00 41 12', specialties: ['Mécanique générale', 'Diagnostic électronique', '4x4 et pick-up'], validated: true, authorizedOrgIds: ['ORG-INF', 'ORG-EDU', 'ORG-SAN', 'ORG-CEN'], rating: 4.6, avgDelay: 3 },
  { id: 'GAR-02', name: 'Auto Service du Faso', location: 'Ouagadougou, Zone du Bois', phone: '+226 70 00 52 87', specialties: ['Entretien', 'Climatisation', 'Freinage'], validated: true, authorizedOrgIds: ['ORG-SAN', 'ORG-AGR', 'ORG-COM'], rating: 4.2, avgDelay: 2 },
  { id: 'GAR-03', name: 'Garage Horizon', location: 'Bobo-Dioulasso, Accart-Ville', phone: '+226 76 00 13 45', specialties: ['Mécanique générale', 'Carrosserie'], validated: true, authorizedOrgIds: ['ORG-INF', 'ORG-ATR', 'ORG-AGR'], rating: 3.9, avgDelay: 5 },
  { id: 'GAR-04', name: 'Centre Technique Ouaga', location: 'Ouagadougou, Kossodo', phone: '+226 78 00 66 21', specialties: ['Poids lourds', 'Hydraulique'], validated: true, authorizedOrgIds: ['ORG-ATR', 'ORG-INF'], rating: 4.4, avgDelay: 6 },
  { id: 'GAR-05', name: 'Pneus & Services', location: 'Ouagadougou, Tampouy', phone: '+226 70 00 78 09', specialties: ['Pneumatiques', 'Géométrie', 'Batteries'], validated: true, authorizedOrgIds: ['ORG-INF', 'ORG-SAN', 'ORG-AGR', 'ORG-EDU', 'ORG-ATR', 'ORG-COM', 'ORG-CEN'], rating: 4.1, avgDelay: 1 },
  { id: 'GAR-06', name: 'Atelier Mécanique Central', location: 'Ouagadougou, Larlé', phone: '+226 75 00 30 58', specialties: ['Moteurs diesel', 'Électricité'], validated: false, authorizedOrgIds: [], rating: 3.7, avgDelay: 4 },
]

// ---------- Catalogue de modèles ----------
interface Model {
  brand: string
  model: string
  category: string
  fuel: 'Gasoil' | 'Essence'
  value: number
  kmPerYear: number
  seats: number
  photo: string
}

const MODELS: Record<string, Model> = {
  hilux: { brand: 'Toyota', model: 'Hilux double cabine', category: 'Pick-up', fuel: 'Gasoil', value: 23_500_000, kmPerYear: 32_000, seats: 5, photo: 'hilux' },
  lc79: { brand: 'Toyota', model: 'Land Cruiser 79 simple cabine', category: 'Pick-up 4x4', fuel: 'Gasoil', value: 34_000_000, kmPerYear: 30_000, seats: 3, photo: 'lc79' },
  landcruiser: { brand: 'Toyota', model: 'Land Cruiser 300', category: '4x4', fuel: 'Gasoil', value: 62_000_000, kmPerYear: 28_000, seats: 7, photo: 'landcruiser' },
  prado: { brand: 'Toyota', model: 'Land Cruiser Prado', category: '4x4', fuel: 'Gasoil', value: 45_000_000, kmPerYear: 26_000, seats: 7, photo: 'prado' },
  corolla: { brand: 'Toyota', model: 'Corolla', category: 'Berline', fuel: 'Essence', value: 15_500_000, kmPerYear: 22_000, seats: 5, photo: 'corolla' },
  fortuner: { brand: 'Toyota', model: 'Fortuner', category: 'SUV', fuel: 'Gasoil', value: 32_000_000, kmPerYear: 25_000, seats: 7, photo: 'fortuner' },
  hiace: { brand: 'Toyota', model: 'Hiace', category: 'Minibus', fuel: 'Gasoil', value: 26_000_000, kmPerYear: 35_000, seats: 15, photo: 'hiace' },
  coaster: { brand: 'Toyota', model: 'Coaster', category: 'Autobus', fuel: 'Gasoil', value: 48_000_000, kmPerYear: 40_000, seats: 29, photo: 'coaster' },
  l200: { brand: 'Mitsubishi', model: 'L200 simple cabine', category: 'Pick-up', fuel: 'Gasoil', value: 19_800_000, kmPerYear: 30_000, seats: 2, photo: 'l200' },
  patrol: { brand: 'Nissan', model: 'Patrol', category: '4x4', fuel: 'Gasoil', value: 41_000_000, kmPerYear: 26_000, seats: 7, photo: 'patrol' },
  duster: { brand: 'Renault', model: 'Duster', category: 'SUV', fuel: 'Essence', value: 12_900_000, kmPerYear: 24_000, seats: 5, photo: 'duster' },
  h1: { brand: 'Hyundai', model: 'H-1 (Grand Starex)', category: 'Fourgon', fuel: 'Gasoil', value: 18_500_000, kmPerYear: 30_000, seats: 9, photo: 'h1' },
  benne: { brand: 'Sinotruk', model: 'Howo 336 benne', category: 'Camion', fuel: 'Gasoil', value: 42_000_000, kmPerYear: 40_000, seats: 2, photo: 'howo' },
  citerne: { brand: 'Isuzu', model: 'Giga citerne à eau', category: 'Camion', fuel: 'Gasoil', value: 45_000_000, kmPerYear: 36_000, seats: 2, photo: 'citerne' },
  moto: { brand: 'Yamaha', model: 'AG 200', category: 'Moto', fuel: 'Essence', value: 2_450_000, kmPerYear: 14_000, seats: 2, photo: 'moto' },
}

// Composition du parc par organisation propriétaire (le premier modèle de chaque liste ouvre la série)
const FLEETS: Record<string, string[]> = {
  'ORG-INF': ['hilux', 'landcruiser', 'hilux', 'prado', 'l200', 'lc79', 'hilux', 'corolla', 'fortuner', 'hiace', 'hilux', 'patrol', 'l200', 'corolla', 'lc79', 'hilux', 'duster', 'prado', 'h1', 'hilux', 'landcruiser', 'moto', 'corolla', 'l200'],
  'ORG-SAN': ['hiace', 'hilux', 'landcruiser', 'corolla', 'lc79', 'h1', 'hiace', 'fortuner', 'hilux', 'duster', 'prado', 'moto', 'moto', 'corolla', 'hilux', 'coaster', 'l200', 'hilux'],
  'ORG-AGR': ['l200', 'hilux', 'lc79', 'corolla', 'hilux', 'prado', 'duster', 'moto', 'l200', 'hilux', 'fortuner', 'moto'],
  'ORG-ATR': ['lc79', 'benne', 'hilux', 'citerne', 'benne', 'l200', 'lc79', 'hilux', 'benne', 'landcruiser'],
  'ORG-EDU': ['hilux', 'corolla', 'moto', 'duster'],
  'ORG-CEN': ['prado', 'corolla', 'hiace', 'fortuner', 'landcruiser', 'corolla'],
  'ORG-COM': ['l200', 'moto'],
}

const FUEL_PRICE = { Gasoil: 675, Essence: 850 }
const FUEL_RATE: Record<string, number> = { 'Pick-up': 11, 'Pick-up 4x4': 12.5, '4x4': 13, Berline: 7.5, SUV: 8.5, Minibus: 12, Autobus: 20, Fourgon: 11, Camion: 36, Moto: 3 }
const FILL_SIZE: Record<string, number> = { Moto: 8, Berline: 45, SUV: 55, Fourgon: 60, Minibus: 65, 'Pick-up': 65, 'Pick-up 4x4': 80, '4x4': 85, Autobus: 95, Camion: 260 }
const FUEL_STATIONS = ['Station Faso Énergie — Ouaga 2000', 'Station Sahel Carburants — Kossodo', 'Station Wend-Kuuni — Tampouy', 'Station du Kadiogo — Pissy', 'Station du Centre-Nord — Kaya']
const COLORS = ['Blanc', 'Blanc', 'Blanc', 'Gris argent', 'Beige', 'Bleu nuit', 'Noir']

const FIRST = ['Issouf', 'Aminata', 'Boukary', 'Salif', 'Mariam', 'Adama', 'Rasmané', 'Fatimata', 'Moussa', 'Awa', 'Hamidou', 'Clarisse', 'Wendkouni', 'Ousmane', 'Alizèta', 'Souleymane', 'Pascal', 'Habibou', 'Inoussa', 'Rokia', 'Daouda', 'Estelle', 'Lassané', 'Bintou', 'Karim', 'Noëlie', 'Seydou', 'Pélagie', 'Abdoulaye', 'Judith', 'Ibrahim', 'Sophie', 'Yacouba', 'Germaine']
const LAST = ['Ouédraogo', 'Sawadogo', 'Kaboré', 'Compaoré', 'Traoré', 'Zongo', 'Ouattara', 'Nikiéma', 'Kiemtoré', 'Ilboudo', 'Sana', 'Tapsoba', 'Yaméogo', 'Zoungrana', 'Bationo', 'Somé', 'Dabiré', 'Kinda', 'Bamogo', 'Belem']

export const DEFAULT_SERVICE_KM = 10_000
export const DEFAULT_SERVICE_DAYS = 180

const emptyItems = (): Record<InspectionItem, CheckValue> => Object.fromEntries(INSPECTION_ITEMS.map((k) => [k, 'ok'])) as Record<InspectionItem, CheckValue>

// ---------- Construction ----------
export function buildDemoState(now = new Date()): DemoState {
  const rnd = mulberry32(20261018)
  const int = (a: number, b: number) => Math.floor(a + rnd() * (b - a + 1))
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]
  const ago = (d: number) => new Date(now.getTime() - d * DAY).toISOString()
  const ahead = (d: number) => new Date(now.getTime() + d * DAY).toISOString()
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 8)).getTime()
  const daysYtd = Math.max(60, Math.floor((now.getTime() - yearStart) / DAY))
  const org = (id: string) => ORGS.find((o) => o.id === id)!

  // ----- Comptes
  const users: User[] = [
    { id: 'U-001', name: 'Aminata Kaboré', title: 'Gestionnaire centrale du parc', phone: '+226 70 10 20 01', roles: [{ role: 'centrale', orgId: 'ORG-CEN' }], active: true },
    { id: 'U-002', name: 'Issouf Ouédraogo', title: 'Chef du service du matériel', phone: '+226 70 10 20 02', roles: [{ role: 'proprietaire', orgId: 'ORG-INF' }, { role: 'chauffeur', orgId: 'ORG-INF' }], active: true, licence: { category: 'B, C', expires: ahead(640) } },
    { id: 'U-003', name: 'Mariam Sawadogo', title: 'Responsable administrative et financière', phone: '+226 70 10 20 03', roles: [{ role: 'beneficiaire', orgId: 'ORG-EDU' }, { role: 'proprietaire', orgId: 'ORG-EDU' }], active: true },
    { id: 'U-004', name: 'Pascal Zongo', title: 'Responsable du parc', phone: '+226 70 10 20 04', roles: [{ role: 'proprietaire', orgId: 'ORG-SAN' }, { role: 'beneficiaire', orgId: 'ORG-SAN' }], active: true },
    { id: 'U-005', name: 'Clarisse Yaméogo', title: 'Responsable logistique', phone: '+226 70 10 20 05', roles: [{ role: 'proprietaire', orgId: 'ORG-AGR' }, { role: 'beneficiaire', orgId: 'ORG-AGR' }], active: true },
    { id: 'U-006', name: 'Hamidou Traoré', title: 'Chef du parc technique', phone: '+226 70 10 20 06', roles: [{ role: 'proprietaire', orgId: 'ORG-ATR' }], active: true },
    { id: 'U-007', name: 'Rokia Nikiéma', title: 'Secrétaire générale', phone: '+226 70 10 20 07', roles: [{ role: 'beneficiaire', orgId: 'ORG-COM' }, { role: 'proprietaire', orgId: 'ORG-COM' }], active: true },
    { id: 'U-008', name: 'Judith Somé', title: 'Administratrice de la plateforme', phone: '+226 70 10 20 08', roles: [{ role: 'admin' }], active: true },
    { id: 'U-009', name: 'Daouda Ilboudo', title: 'Gestionnaire du pool central', phone: '+226 70 10 20 09', roles: [{ role: 'proprietaire', orgId: 'ORG-CEN' }], active: true },
    { id: 'U-010', name: 'Salif Kiemtoré', title: 'Chef d’atelier', phone: '+226 70 00 41 13', roles: [{ role: 'garage', garageId: 'GAR-01' }], active: true },
    { id: 'U-011', name: 'Estelle Bationo', title: 'Réceptionnaire', phone: '+226 70 00 52 88', roles: [{ role: 'garage', garageId: 'GAR-02' }], active: true },
    { id: 'U-012', name: 'Lassané Sana', title: 'Chef d’atelier', phone: '+226 76 00 13 46', roles: [{ role: 'garage', garageId: 'GAR-03' }], active: true },
    { id: 'U-013', name: 'Karim Dabiré', title: 'Responsable technique', phone: '+226 78 00 66 22', roles: [{ role: 'garage', garageId: 'GAR-04' }], active: true },
    { id: 'U-014', name: 'Noëlie Kinda', title: 'Gérante', phone: '+226 70 00 78 10', roles: [{ role: 'garage', garageId: 'GAR-05' }], active: true },
    { id: 'U-015', name: 'Rasmané Tapsoba', title: 'Chef du parc automobile (responsable local)', phone: '+226 70 10 20 15', roles: [{ role: 'beneficiaire', orgId: 'ORG-EDU' }], active: true },
  ]
  // Chauffeurs : 4 à 6 par organisation, le premier de la DRE-CN porte le scénario de démonstration
  const driversByOrg: Record<string, string[]> = {}
  const driverPlan: [string, number][] = [['ORG-EDU', 4], ['ORG-INF', 6], ['ORG-SAN', 5], ['ORG-AGR', 4], ['ORG-ATR', 4], ['ORG-COM', 2], ['ORG-CEN', 3]]
  let dn = 20
  driverPlan.forEach(([oid, n]) => {
    driversByOrg[oid] = []
    for (let i = 0; i < n; i++) {
      const id = `U-${String(dn).padStart(3, '0')}`
      const name = dn === 20 ? 'Boukary Compaoré' : `${FIRST[(dn * 7) % FIRST.length]} ${LAST[(dn * 3 + 5) % LAST.length]}`
      users.push({ id, name, title: 'Chauffeur', phone: `+226 7${dn % 9} 30 ${String(10 + dn).slice(-2)} ${String(40 + dn * 3).slice(-2)}`, roles: [{ role: 'chauffeur', orgId: oid }], active: true, licence: { category: pick(['B', 'B, C', 'B, C, D']), expires: ahead(int(60, 1200)) } })
      driversByOrg[oid].push(id)
      dn++
    }
  })
  driversByOrg['ORG-INF'].unshift('U-002') // le responsable du MI est aussi chauffeur
  // Un permis expiré, pour montrer le contrôle à l'autorisation et au départ
  users.find((u) => u.id === driversByOrg['ORG-EDU'][3])!.licence = { category: 'B', expires: ago(20) }

  // ----- Véhicules
  const assets: Asset[] = []
  let vn = 1
  const owners = ['ORG-INF', 'ORG-SAN', 'ORG-AGR', 'ORG-ATR', 'ORG-EDU', 'ORG-CEN', 'ORG-COM']
  // ordre d'enregistrement entrelacé pour des identifiants mélangés
  const queue: [string, string, number][] = []
  owners.forEach((o) => FLEETS[o].forEach((k, i) => queue.push([o, k, i])))
  queue.sort((a, b) => a[2] - b[2] || owners.indexOf(a[0]) - owners.indexOf(b[0]))
  queue.forEach(([oid, key, i]) => {
    const m = MODELS[key]
    const year = int(2014, 2025)
    const ageYears = now.getUTCFullYear() - year + 0.5
    const mileage = Math.round((m.kmPerYear * ageYears * (0.7 + rnd() * 0.5)) / 10) * 10
    const acquired = new Date(Date.UTC(year, int(0, 11), int(1, 28)))
    const last = ago(int(15, 150))
    const id = `VEH-${String(vn).padStart(4, '0')}`
    assets.push({
      id,
      kind: 'vehicule',
      inventoryCode: `DEMO-${org(oid).short}-${String(i + 1).padStart(4, '0')}`,
      vin: `DEMO${String(vn * 7919).padStart(7, '0')}${key.slice(0, 2).toUpperCase()}${String(year).slice(2)}FW`,
      plate: `DM-${String(1000 + ((vn * 37) % 9000)).padStart(4, '0')}-BF`,
      category: m.category,
      brand: m.brand,
      model: m.model,
      year,
      fuel: m.fuel,
      seats: m.seats,
      color: pick(COLORS),
      mileage,
      mileageUpdatedAt: ago(int(0, 12)),
      ownerOrgId: oid,
      authorizedDriverIds: [],
      site: SITES[oid][i % SITES[oid].length],
      status: 'disponible',
      statusSince: ago(int(3, 60)),
      acquisitionValue: Math.round((m.value * (0.85 + rnd() * 0.3)) / 50_000) * 50_000,
      acquisitionDate: (acquired.getTime() > now.getTime() ? ago(60) : acquired.toISOString()),
      lastServiceDate: last,
      nextServiceDate: addDays(last, DEFAULT_SERVICE_DAYS),
      nextServiceKm: Math.ceil((mileage + int(1500, 9000)) / 500) * 500,
      serviceIntervalKm: m.category === 'Moto' ? 4_000 : DEFAULT_SERVICE_KM,
      serviceIntervalDays: DEFAULT_SERVICE_DAYS,
      qrToken: `FW-${Math.floor(rnd() * 36 ** 6).toString(36).toUpperCase().padStart(6, '0')}${Math.floor(rnd() * 36 ** 4).toString(36).toUpperCase().padStart(4, '0')}`,
      revokedQrTokens: [],
      photo: m.photo,
      hue: (vn * 47) % 360,
    })
    vn++
  })
  const V = (id: string) => assets.find((a) => a.id === id)!
  const owned = (oid: string) => assets.filter((a) => a.ownerOrgId === oid)
  const setStatus = (a: Asset, st: AssetStatus, days: number, reason?: string) => {
    a.status = st
    a.statusSince = ago(days)
    a.statusReason = reason
  }

  // ----- Journal
  const audit: AuditEntry[] = []
  const uName = (id: string) => users.find((u) => u.id === id)?.name ?? '—'
  const roleOf = (uid: string, prefer?: Role): Role => {
    const u = users.find((x) => x.id === uid)
    return (prefer && u?.roles.some((r) => r.role === prefer) ? prefer : u?.roles[0]?.role) ?? 'centrale'
  }
  const log = (date: string, userId: string, action: string, entity: AuditEntity, entityId: string, extra: Partial<AuditEntry> = {}, role?: Role) => {
    const u = users.find((x) => x.id === userId)
    const r = roleOf(userId, role)
    audit.push({ id: `LOG-${String(audit.length + 1).padStart(5, '0')}`, date, userId, userName: u?.name ?? 'Système', role: r, orgId: u?.roles.find((g) => g.role === r)?.orgId, action, entity, entityId, ...extra })
  }
  assets.forEach((a) => log(a.acquisitionDate > ago(400) ? a.acquisitionDate : ago(int(380, 420)), ownerManager(a.ownerOrgId), `Véhicule enregistré (${a.inventoryCode})`, 'vehicule', a.id, { vehicleId: a.id }, 'proprietaire'))
  function ownerManager(oid: string) {
    return { 'ORG-INF': 'U-002', 'ORG-SAN': 'U-004', 'ORG-AGR': 'U-005', 'ORG-ATR': 'U-006', 'ORG-EDU': 'U-003', 'ORG-CEN': 'U-009', 'ORG-COM': 'U-007' }[oid] ?? 'U-001'
  }

  // ----- Inspections et affectations
  const inspections: Inspection[] = []
  const inspect = (vehicleId: string, userId: string, orgId: string, date: string, kind: Inspection['kind'], km: number, comment: string, defects: Partial<Record<InspectionItem, CheckValue>> = {}, affectationId?: string) => {
    const items = { ...emptyItems(), ...defects }
    const insp: Inspection = { id: `INS-${String(inspections.length + 1).padStart(4, '0')}`, vehicleId, userId, orgId, date, kind, km, fuelLevel: kind === 'depart' ? undefined : pick(['1/2', '3/4', 'Plein']), items, comment, critical: Object.values(items).includes('critique'), affectationId }
    inspections.push(insp)
    return insp
  }
  const affectations: Affectation[] = []
  const affect = (v: Asset, ben: string, status: Affectation['status'], startAgo: number, opts: Partial<Affectation> = {}) => {
    const id = `AFF-${String(affectations.length + 1).padStart(4, '0')}`
    const proposedAt = ago(Math.max(int(1, 3), startAgo + int(2, 6)))
    const a: Affectation = {
      id,
      vehicleId: v.id,
      ownerOrgId: v.ownerOrgId,
      beneficiaryOrgId: ben,
      start: ago(startAgo),
      conditions: 'Mise à disposition pour les missions de supervision. Entretien courant à la charge du bénéficiaire, réparations validées par le propriétaire au-delà du plafond délégué.',
      delegationMax: 250_000,
      receptionBy: 'beneficiaire',
      costBearer: 'beneficiaire',
      status,
      proposedBy: ownerManager(v.ownerOrgId),
      proposedAt,
      ...opts,
    }
    affectations.push(a)
    log(proposedAt, a.proposedBy, `Affectation proposée à ${org(ben).short}`, 'affectation', id, { vehicleId: v.id, after: `${org(ben).short} à partir du ${a.start.slice(0, 10)}` }, 'proprietaire')
    if (status !== 'proposee' && status !== 'annulee') {
      const decided = ago(startAgo + 1)
      a.decisionAt = decided
      a.decisionBy = ownerManager(ben)
      if (status === 'refusee') {
        a.decisionReason = opts.decisionReason ?? 'Besoin couvert par les véhicules de la direction'
        log(decided, a.decisionBy, 'Affectation refusée', 'affectation', id, { vehicleId: v.id, reason: a.decisionReason }, 'beneficiaire')
      } else {
        log(decided, a.decisionBy, 'Affectation acceptée', 'affectation', id, { vehicleId: v.id }, 'beneficiaire')
        const ins = inspect(v.id, a.decisionBy, ben, a.start, 'remise', Math.max(0, v.mileage - int(800, 6000)), 'État général correct, roue de secours et triangle présents.', {}, id)
        a.handoverInspectionId = ins.id
        a.localManagerId = ben === 'ORG-EDU' ? 'U-015' : a.decisionBy
        log(a.start, a.decisionBy, 'État des lieux de remise enregistré', 'inspection', ins.id, { vehicleId: v.id }, 'beneficiaire')
      }
    }
    return a
  }
  const activate = (v: Asset, a: Affectation, drivers: string[]) => {
    v.holderOrgId = a.beneficiaryOrgId
    v.affectationId = a.id
    v.localManagerId = a.localManagerId
    v.authorizedDriverIds = drivers
    v.site = SITES[a.beneficiaryOrgId][0]
    setStatus(v, 'affecte', Math.round((now.getTime() - new Date(a.start).getTime()) / DAY))
    drivers.forEach((d) => log(addDays(a.start, 1), a.localManagerId!, `Chauffeur autorisé : ${uName(d)}`, 'vehicule', v.id, { vehicleId: v.id, orgId: a.beneficiaryOrgId }, 'beneficiaire'))
  }

  // Affectations actives
  const inf = owned('ORG-INF')
  const san = owned('ORG-SAN')
  const agr = owned('ORG-AGR')
  const cen = owned('ORG-CEN')
  const edu = driversByOrg['ORG-EDU']
  const a1 = affect(inf[6], 'ORG-EDU', 'active', 120)
  activate(inf[6], a1, [edu[0], edu[1]]) // véhicule habituel de Boukary Compaoré
  const a2 = affect(inf[9], 'ORG-EDU', 'active', 75)
  activate(inf[9], a2, [edu[2]])
  const a3 = affect(san[4], 'ORG-EDU', 'active', 40, { delegationMax: 150_000 })
  activate(san[4], a3, [edu[3], edu[1]])
  const a4 = affect(san[6], 'ORG-COM', 'active', 90)
  activate(san[6], a4, [driversByOrg['ORG-COM'][0]])
  const a5 = affect(cen[2], 'ORG-SAN', 'active', 60, { receptionBy: 'proprietaire' })
  activate(cen[2], a5, [driversByOrg['ORG-SAN'][0]])
  const a6 = affect(cen[4], 'ORG-INF', 'active', 30)
  activate(cen[4], a6, [driversByOrg['ORG-INF'][2]])
  const a7 = affect(agr[2], 'ORG-ATR', 'active', 50)
  activate(agr[2], a7, [driversByOrg['ORG-ATR'][1]])
  // Restitution demandée par le bénéficiaire
  const a8 = affect(inf[13], 'ORG-COM', 'active', 150, { end: ahead(10) })
  activate(inf[13], a8, [driversByOrg['ORG-COM'][1]])
  a8.status = 'restitution'
  a8.restitutionRequestedBy = 'U-007'
  a8.restitutionReason = 'Fin de la campagne de recensement communal'
  log(ago(2), 'U-007', 'Restitution demandée', 'affectation', a8.id, { vehicleId: inf[13].id, reason: a8.restitutionReason }, 'beneficiaire')
  // Propositions en attente d'acceptation
  affect(agr[4], 'ORG-EDU', 'proposee', -5, { start: ahead(5), end: ahead(95), conditions: 'Appui aux examens scolaires de fin d’année : 3 mois.' })
  affect(inf[15], 'ORG-COM', 'proposee', -3, { start: ahead(3), conditions: 'Appui aux travaux de voirie de la commune.' })
  // Historique : affectations clôturées et refusées
  const closedAff = (v: Asset, ben: string, startAgo: number, days: number) => {
    const a = affect(v, ben, 'cloturee', startAgo)
    a.end = ago(startAgo - days)
    a.closedAt = a.end
    a.restitutionRequestedBy = ownerManager(ben)
    const ret = inspect(v.id, ownerManager(v.ownerOrgId), v.ownerOrgId, a.end, 'restitution', Math.max(0, v.mileage - int(200, 3000)), 'Véhicule restitué propre, rayure légère sur l’aile arrière gauche notée.', { carrosserie: 'defaut' }, a.id)
    a.returnInspectionId = ret.id
    log(a.end, ownerManager(v.ownerOrgId), 'Restitution enregistrée — affectation clôturée', 'affectation', a.id, { vehicleId: v.id }, 'proprietaire')
  }
  closedAff(inf[1], 'ORG-EDU', 320, 120)
  closedAff(san[1], 'ORG-AGR', 260, 60)
  closedAff(cen[0], 'ORG-INF', 200, 90)
  closedAff(inf[6], 'ORG-SAN', 300, 100)
  affect(inf[4], 'ORG-SAN', 'refusee', 180, { decisionReason: 'Véhicule inadapté : besoin d’un minibus pour les équipes mobiles' })

  // Chauffeurs autorisés sur les véhicules non affectés : chauffeurs de l'organisation propriétaire
  assets.forEach((v, i) => {
    if (v.holderOrgId || v.authorizedDriverIds.length) return
    const pool = driversByOrg[v.ownerOrgId] ?? []
    if (pool.length && i % 3 !== 2) v.authorizedDriverIds = [pool[i % pool.length]]
  })
  // Le véhicule du scénario : Hilux du MI, disponible, sans affectation
  const scen = inf[0]
  scen.status = 'disponible'
  scen.statusSince = ago(12)
  scen.authorizedDriverIds = ['U-002']
  scen.site = SITES['ORG-INF'][0]

  // ----- Déplacements passés et en cours
  const trips: Trip[] = []
  const destinations = ['Kaya', 'Koudougou', 'Ziniaré', 'Kongoussi', 'Bobo-Dioulasso', 'Ouahigouya', 'Tenkodogo', 'Manga', 'Réo', 'Dédougou', 'Fada N’Gourma', 'Boulsa']
  const reasons = ['Supervision des écoles', 'Mission administrative', 'Livraison de matériel', 'Réunion régionale', 'Inspection technique', 'Transport d’équipe', 'Campagne de vaccination', 'Suivi de chantier']
  assets.forEach((v, vi) => {
    if (!v.authorizedDriverIds.length || v.category === 'Camion') return
    const n = int(2, 5)
    let km = v.mileage - int(300, 2500)
    const opOrg = v.holderOrgId ?? v.ownerOrgId
    for (let k = 0; k < n; k++) {
      const dist = int(60, 420)
      const startAgoD = 4 + (n - k) * int(5, 12)
      const start = ago(startAgoD)
      const kmStart = Math.max(0, km - dist - int(50, 400))
      trips.unshift({ id: '', vehicleId: v.id, driverId: v.authorizedDriverIds[k % v.authorizedDriverIds.length], orgId: opOrg, start, kmStart, destination: destinations[(vi + k) % destinations.length], reason: reasons[(vi + k) % reasons.length], passengers: int(0, Math.min(6, v.seats - 1)), end: addDays(start, int(1, 3) / 2), kmEnd: kmStart + dist, status: 'terminee' })
      km = kmStart
    }
  })
  // Déplacements en cours : 6 véhicules en mission
  // véhicules réservés aux scénarios de réparation et d'incident (jamais en mission)
  const reserved = new Set([scen, inf[2], inf[3], inf[4], inf[6], inf[7], inf[9], inf[13], san[2], san[4], san[8], san[11], agr[6], agr[11], owned('ORG-ATR')[4]].map((v) => v.id))
  assets.filter((v) => (v.status === 'disponible' || v.status === 'affecte') && v.authorizedDriverIds.length && !reserved.has(v.id) && v.category !== 'Camion').slice(3, 9).forEach((v, k) => {
    const start = ago(k % 2 ? 0.2 : 1)
    trips.unshift({ id: '', vehicleId: v.id, driverId: v.authorizedDriverIds[0], orgId: v.holderOrgId ?? v.ownerOrgId, start, kmStart: v.mileage, destination: destinations[(k + 4) % destinations.length], reason: reasons[(k + 2) % reasons.length], passengers: int(0, 3), status: 'en_cours' })
    setStatus(v, 'mission', k % 2 ? 0.2 : 1)
  })
  trips.sort((a, b) => a.start.localeCompare(b.start)).forEach((t, i) => {
    t.id = `DEP-${String(i + 1).padStart(4, '0')}`
    log(t.start, t.driverId, `Départ — ${t.destination}`, 'deplacement', t.id, { vehicleId: t.vehicleId, orgId: t.orgId, after: `${t.kmStart} km` }, 'chauffeur')
    if (t.end) log(t.end, t.driverId, `Retour — ${t.destination}`, 'deplacement', t.id, { vehicleId: t.vehicleId, orgId: t.orgId, after: `${t.kmEnd} km` }, 'chauffeur')
  })

  // ----- Incidents et réparations
  const incidents: Incident[] = []
  const repairs: RepairOrder[] = []
  let rn = 40
  const line = (ref: string, label: string, qty: number, unitPrice: number) => ({ ref, label, qty, unitPrice })
  const repair = (v: Asset, status: RepairOrder['status'], daysAgo: number, description: string, garageId: string | undefined, o: Partial<RepairOrder> = {}, steps: [string, number, string][] = []) => {
    const id = `OR-${now.getUTCFullYear()}-${String(rn++).padStart(3, '0')}`
    const opOrg = v.holderOrgId ?? v.ownerOrgId
    const requester = ownerManager(opOrg)
    const lines = o.quoteLines ?? []
    const labor = o.labor ?? 0
    const quote = lines.length || labor ? lines.reduce((t, l) => t + l.qty * l.unitPrice, 0) + labor : undefined
    const r: RepairOrder = { id, assetId: v.id, orgId: opOrg, date: ago(daysAgo), requestedBy: requester, declarant: uName(requester), description, urgency: 'normale', garageId, status, estimate: o.estimate ?? Math.round(((quote ?? 150_000) * 0.9) / 5000) * 5000, quoteLines: lines, labor, quote: ['soumis', 'confie', 'diagnostic'].includes(status) ? undefined : quote, delayDays: 3, usedParts: [], supplements: [], history: [], ...o }
    r.history = [{ date: r.date, label: 'Demande de réparation enregistrée', by: r.declarant }, ...steps.map(([label, d, by]) => ({ date: ago(d), label, by }))]
    repairs.push(r)
    log(r.date, requester, 'Demande de réparation créée', 'reparation', id, { vehicleId: v.id, orgId: opOrg })
    steps.forEach(([label, d, by]) => {
      const uid = users.find((u) => u.name === by)?.id ?? requester
      log(ago(d), uid, label, label.toLowerCase().includes('devis') ? 'devis' : label.toLowerCase().includes('factur') ? 'facture' : 'reparation', id, { vehicleId: v.id })
    })
    return r
  }
  const G1 = 'Salif Kiemtoré'
  const G2 = 'Estelle Bationo'
  // Dossiers du Garage Wendpanga dans tous les états
  setStatus(inf[2], 'maintenance', 1)
  repair(inf[2], 'confie', 1, 'Bruit de roulement à l’avant droit au-delà de 60 km/h', 'GAR-01', {}, [['Dossier confié au Garage Wendpanga', 1, 'Issouf Ouédraogo']])
  setStatus(inf[3], 'maintenance', 3)
  repair(inf[3], 'diagnostic', 3, 'Voyant moteur allumé et perte de puissance en côte', 'GAR-01', { receivedAt: ago(2) }, [['Dossier confié au Garage Wendpanga', 3, 'Issouf Ouédraogo'], ['Véhicule réceptionné par le garage', 2, G1]])
  setStatus(inf[4], 'maintenance', 5)
  repair(inf[4], 'validation', 5, 'Embrayage qui patine, odeur de brûlé en démarrage', 'GAR-01', { receivedAt: ago(4), diagnosis: 'Disque et mécanisme d’embrayage usés, butée bruyante.', severity: 'moderee', urgency: 'haute', quoteLines: [line('DM-TOY-CL08', 'Kit d’embrayage Hilux', 1, 245_000), line('HM-75W90', 'Huile de boîte 75W90 (3 L)', 1, 24_000)], labor: 140_000, delayDays: 3 }, [['Dossier confié au Garage Wendpanga', 5, 'Issouf Ouédraogo'], ['Véhicule réceptionné par le garage', 4, G1], ['Diagnostic : embrayage usé', 3, G1], ['Devis détaillé soumis (409 000 FCFA)', 2, G1]])
  // Petit devis sur un véhicule affecté à la DRE-CN : approuvable par le bénéficiaire (délégation)
  setStatus(inf[9], 'maintenance', 2)
  repair(inf[9], 'validation', 2, 'Climatisation inopérante', 'GAR-01', { receivedAt: ago(2), diagnosis: 'Fuite sur raccord haute pression, recharge de gaz nécessaire.', severity: 'mineure', quoteLines: [line('CL-RAC-HP', 'Raccord haute pression', 1, 38_000), line('GAZ-R134A', 'Recharge gaz R134a', 1, 45_000)], labor: 35_000, delayDays: 1 }, [['Dossier confié au Garage Wendpanga', 2, 'Mariam Sawadogo'], ['Véhicule réceptionné par le garage', 2, G1], ['Devis détaillé soumis (118 000 FCFA)', 1, G1]])
  setStatus(san[2], 'maintenance', 6)
  repair(san[2], 'approuve', 6, 'Plaquettes et disques avant usés', 'GAR-01', { receivedAt: ago(5), diagnosis: 'Disques voilés, plaquettes à 2 mm.', severity: 'moderee', quoteLines: [line('PL-TOY-AV02', 'Plaquettes avant', 1, 26_000), line('DS-TOY-AV', 'Disques avant (paire)', 1, 96_000)], labor: 45_000, approved: 167_000, approvedBy: 'U-004' }, [['Dossier confié au Garage Wendpanga', 6, 'Pascal Zongo'], ['Véhicule réceptionné par le garage', 5, G1], ['Devis détaillé soumis (167 000 FCFA)', 4, G1], ['Devis approuvé (167 000 FCFA)', 3, 'Pascal Zongo']])
  setStatus(inf[7], 'maintenance', 9)
  repair(inf[7], 'en_cours', 9, 'Fuite d’huile moteur, joint de carter à remplacer', 'GAR-01', { receivedAt: ago(8), diagnosis: 'Joint de carter et bouchon de vidange défectueux.', severity: 'moderee', quoteLines: [line('JT-CARTER', 'Joint de carter', 1, 32_000), line('HM-15W40-20', 'Huile moteur 15W40 (20 L)', 1, 62_000)], labor: 70_000, approved: 164_000, approvedBy: 'U-002', waitingParts: true, garageNote: 'Joint commandé chez le fournisseur, livraison annoncée sous 48 h.' }, [['Dossier confié au Garage Wendpanga', 9, 'Issouf Ouédraogo'], ['Devis approuvé (164 000 FCFA)', 7, 'Issouf Ouédraogo'], ['Travaux démarrés', 6, G1], ['En attente de pièces : joint de carter', 5, G1]])
  // Travaux terminés en attente de réception par la DRE-CN (sans écart)
  setStatus(san[4], 'maintenance', 4)
  repair(san[4], 'reception', 7, 'Remplacement de la batterie et des balais d’essuie-glace', 'GAR-01', { receivedAt: ago(6), diagnosis: 'Batterie en fin de vie (test de charge négatif).', severity: 'mineure', quoteLines: [line('BAT-12V-100', 'Batterie 12V 100Ah', 1, 95_000), line('ESS-GL', 'Balais d’essuie-glace (paire)', 1, 12_000)], labor: 10_000, approved: 117_000, approvedBy: 'U-003', invoiced: 117_000, invoiceRef: 'FAC-WP-2026-118', workDone: 'Batterie et balais remplacés, système de charge contrôlé.', usedParts: [line('BAT-12V-100', 'Batterie 12V 100Ah', 1, 95_000), line('ESS-GL', 'Balais d’essuie-glace (paire)', 1, 12_000)] }, [['Dossier confié au Garage Wendpanga', 7, 'Mariam Sawadogo'], ['Devis approuvé (117 000 FCFA)', 5, 'Mariam Sawadogo'], ['Travaux démarrés', 4, G1], ['Travaux terminés, facture enregistrée (117 000 FCFA)', 1, G1]])
  // Écart facture / devis sur un véhicule du MS (Auto Service du Faso)
  setStatus(san[8], 'maintenance', 12)
  repair(san[8], 'en_cours', 12, 'Amortisseurs arrière défectueux (récidive)', 'GAR-02', { receivedAt: ago(11), diagnosis: 'Amortisseurs arrière HS.', severity: 'moderee', quoteLines: [line('AM-TOY-AR03', 'Amortisseur arrière', 2, 68_000)], labor: 74_000, approved: 210_000, approvedBy: 'U-004', supplements: [{ id: 'SUP-1', lines: [line('SB-AR', 'Silentblocs de pont arrière', 4, 14_500)], amount: 58_000, reason: 'Silentblocs de pont fissurés découverts au démontage : à remplacer, sinon les amortisseurs neufs s’useront en quelques semaines.', status: 'demande', requestedAt: ago(1) }] }, [['Dossier confié à Auto Service du Faso', 12, 'Pascal Zongo'], ['Devis approuvé (210 000 FCFA)', 10, 'Pascal Zongo'], ['Travaux démarrés', 8, G2], ['Supplément demandé avant travaux (58 000 FCFA) — silentblocs fissurés', 1, G2]])
  repair(san[8], 'cloture', 55, 'Amortisseurs arrière bruyants', 'GAR-02', { quoteLines: [line('AM-TOY-AR03', 'Amortisseur arrière', 2, 60_000)], labor: 55_000, approved: 175_000, approvedBy: 'U-004', invoiced: 175_000, invoiceRef: 'FAC-ASF-0331', workDone: 'Remplacement des amortisseurs arrière.' }, [['Devis approuvé (175 000 FCFA)', 53, 'Pascal Zongo'], ['Travaux terminés, facture enregistrée (175 000 FCFA)', 50, G2], ['Travaux réceptionnés — dossier clôturé', 48, 'Pascal Zongo']])
  repair(inf[1], 'refuse', 30, 'Remplacement complet de la sellerie', 'GAR-01', { quoteLines: [line('SEL-COMP', 'Sellerie complète', 1, 580_000)], labor: 200_000 }, [['Devis détaillé soumis (780 000 FCFA)', 28, G1], ['Devis refusé : intervention non prioritaire', 27, 'Issouf Ouédraogo']])
  // Panne signalée par un chauffeur de la commune, pas encore confiée
  const comV = inf[13]
  setStatus(comV, 'immobilise', 1, 'Panne signalée par le chauffeur')
  const rSoumis = repair(comV, 'soumis', 1, 'Démarrage impossible, voyant batterie allumé', undefined, { urgency: 'haute', declarant: uName(driversByOrg['ORG-COM'][1]) })
  // Historique clôturé (coûts) sur plusieurs véhicules
  const closedRepairs: [Asset, number, string, string, number][] = [
    [inf[5], 70, 'Remplacement des plaquettes et disques avant', 'GAR-01', 152_000],
    [inf[11], 95, 'Révision de la boîte de transfert', 'GAR-03', 420_000],
    [agr[0], 40, 'Remplacement des quatre pneumatiques', 'GAR-05', 472_000],
    [san[0], 120, 'Remplacement de la pompe à injection', 'GAR-02', 685_000],
    [owned('ORG-ATR')[1], 65, 'Réparation du vérin de benne', 'GAR-04', 540_000],
    [inf[6], 35, 'Remplacement de l’alternateur', 'GAR-01', 238_000],
    [cen[1], 80, 'Remplacement du radiateur', 'GAR-01', 196_000],
  ]
  closedRepairs.forEach(([v, d, desc, g, amount]) => {
    const gname = users.find((u) => u.roles.some((r) => r.garageId === g))?.name ?? G1
    repair(v, 'cloture', d, desc, g, { quoteLines: [line('PIECES', 'Pièces selon devis', 1, Math.round(amount * 0.65))], labor: amount - Math.round(amount * 0.65), approved: amount, approvedBy: ownerManager(v.ownerOrgId), invoiced: amount, invoiceRef: `FAC-${g.slice(-2)}-${d}`, workDone: desc }, [['Devis approuvé', d - 2, uName(ownerManager(v.ownerOrgId))], ['Travaux terminés, facture enregistrée', d - 5, gname], ['Travaux réceptionnés — dossier clôturé', d - 6, uName(ownerManager(v.ownerOrgId))]])
  })

  // Incidents
  const incident = (v: Asset, type: Incident['type'], severity: Incident['severity'], daysAgo: number, place: string, description: string, declaredBy: string, status: Incident['status'], cost: number, repairId?: string) => {
    const i: Incident = { id: `INC-${String(incidents.length + 11).padStart(4, '0')}`, assetId: v.id, orgId: v.holderOrgId ?? v.ownerOrgId, declaredBy, date: ago(daysAgo), place, type, description, severity, status, cost, repairId, history: [{ date: ago(daysAgo), label: 'Incident déclaré', by: uName(declaredBy) }] }
    if (status !== 'ouvert') i.history.push({ date: ago(Math.max(0, daysAgo - 1)), label: status === 'clos' ? 'Incident clos' : 'Incident pris en charge', by: uName(ownerManager(i.orgId)) })
    incidents.push(i)
    log(i.date, declaredBy, `Incident déclaré : ${type}`, 'incident', i.id, { vehicleId: v.id, orgId: i.orgId }, 'chauffeur')
    return i
  }
  const incCom = incident(comV, 'Panne', 'grave', 1, 'Secteur 4 — Koudougou', 'Démarrage impossible, voyant batterie allumé', driversByOrg['ORG-COM'][1], 'ouvert', 0, rSoumis.id)
  rSoumis.incidentId = incCom.id
  comV.safetyHold = { reason: 'Panne grave déclarée', since: ago(1), incidentId: incCom.id }
  const imm1 = agr[6]
  setStatus(imm1, 'immobilise', 21, 'Accident — en attente d’expertise')
  const incImm1 = incident(imm1, 'Accident', 'grave', 21, 'Route nationale 14, PK 38', 'Sortie de route sans blessé, face avant endommagée', driversByOrg['ORG-AGR'][0], 'en_traitement', 1_400_000)
  imm1.safetyHold = { reason: 'Accident grave — en attente d’expertise', since: ago(21), incidentId: incImm1.id }
  const imm2 = owned('ORG-ATR')[4]
  setStatus(imm2, 'immobilise', 230, 'Moteur hors service — devis supérieur à la valeur résiduelle')
  const incImm2 = incident(imm2, 'Immobilisation', 'grave', 230, 'Garage privé — Tampouy', 'Moteur hors service, devis de réparation supérieur à la valeur résiduelle', 'U-006', 'ouvert', 3_400_000)
  imm2.safetyHold = { reason: 'Moteur hors service', since: ago(230), incidentId: incImm2.id }
  incident(san[8], 'Panne', 'moderee', 12, 'District sanitaire de Ziniaré', 'Amortisseurs arrière à nouveau défaillants', driversByOrg['ORG-SAN'][1], 'en_traitement', 210_000, repairs.find((r) => r.assetId === san[8].id && r.status === 'reception')?.id)
  incident(inf[6], 'Crevaison', 'mineure', 26, 'Route de Kongoussi', 'Crevaison pneu arrière droit, roue de secours montée', edu[0], 'clos', 12_000)
  incident(cen[2], 'Dommage', 'mineure', 18, 'Parking du ministère', 'Rétroviseur arraché en stationnement', driversByOrg['ORG-SAN'][0], 'clos', 45_000)
  // Inspection avec défaut critique : véhicule immobilisé
  const imm3 = owned('ORG-SAN')[11]
  const crit = inspect(imm3.id, driversByOrg['ORG-SAN'][2], 'ORG-SAN', ago(2), 'depart', imm3.mileage, 'Freins très spongieux, pédale qui descend au plancher.', { freins: 'critique' })
  setStatus(imm3, 'immobilise', 2, 'Défaut critique à l’inspection avant départ (freins)')
  const incImm3 = incident(imm3, 'Défaut à l’inspection', 'grave', 2, 'District sanitaire de Tenkodogo', 'Freins défaillants signalés à l’inspection avant départ — départ bloqué', driversByOrg['ORG-SAN'][2], 'ouvert', 0)
  imm3.safetyHold = { reason: 'Défaut critique à l’inspection avant départ (freins)', since: ago(2), incidentId: incImm3.id }
  log(crit.date, crit.userId, 'Inspection avant départ : défaut critique (freins) — véhicule immobilisé', 'inspection', crit.id, { vehicleId: imm3.id, orgId: 'ORG-SAN' }, 'chauffeur')
  // Inspections avant départ correctes sur les derniers déplacements
  trips.slice(-12).forEach((t) => {
    const ins = inspect(t.vehicleId, t.driverId, t.orgId, t.start, 'depart', t.kmStart, 'RAS')
    t.inspectionId = ins.id
  })
  // Véhicule sorti du parc
  const out = agr[11]
  setStatus(out, 'sorti', 140, 'Réformé : coût de remise en état supérieur à la valeur')
  out.authorizedDriverIds = []
  log(ago(140), 'U-005', 'Sortie du parc : réforme', 'vehicule', out.id, { vehicleId: out.id, before: 'Disponible', after: 'Sorti du parc', reason: out.statusReason }, 'proprietaire')

  // ----- Maintenance préventive : 4 véhicules en retard, 3 proches de l'échéance
  ;[inf[10], san[3], agr[1], cen[3]].forEach((v, i) => {
    v.nextServiceDate = ago(6 + i * 7)
    v.nextServiceKm = Math.max(1000, Math.floor((v.mileage - 600 - i * 300) / 500) * 500)
    v.lastServiceDate = addDays(v.nextServiceDate, -DEFAULT_SERVICE_DAYS)
  })
  ;[inf[12], san[5], owned('ORG-ATR')[0]].forEach((v, i) => {
    v.nextServiceDate = ahead(8 + i * 6)
    v.nextServiceKm = Math.ceil((v.mileage + 400 + i * 200) / 100) * 100
  })
  const maintenance: MaintenanceTask[] = []
  assets.forEach((v) => {
    if (v.status === 'sorti') return
    maintenance.push({ id: '', assetId: v.id, type: 'Vidange et filtres', dueDate: v.lastServiceDate, dueKm: Math.max(0, (v.nextServiceKm ?? 0) - (v.serviceIntervalKm ?? DEFAULT_SERVICE_KM)), status: 'realise', doneDate: v.lastServiceDate, doneKm: Math.max(0, (v.nextServiceKm ?? 0) - (v.serviceIntervalKm ?? DEFAULT_SERVICE_KM)), cost: v.category === 'Moto' ? 12_000 : v.category === 'Camion' ? 185_000 : 65_000, by: 'Atelier ou garage agréé' })
    maintenance.push({ id: '', assetId: v.id, type: v.category === 'Moto' ? 'Entretien moto' : 'Vidange et filtres', dueDate: v.nextServiceDate, dueKm: v.nextServiceKm, status: 'planifie', cost: v.category === 'Moto' ? 12_000 : v.category === 'Camion' ? 195_000 : 70_000 })
  })
  maintenance.forEach((m, i) => (m.id = `MNT-${String(i + 1).padStart(4, '0')}`))

  // ----- Dépenses : carburant (organisation exploitante), entretien et réparations (propriétaire)
  const expenses: Expense[] = []
  const yearShare = daysYtd / 365
  assets.forEach((v, vi) => {
    if (v.status === 'sorti') return
    const rate = FUEL_RATE[v.category] ?? 11
    const usage = (MODELS[Object.keys(MODELS).find((k) => MODELS[k].model === v.model) ?? 'hilux'].kmPerYear) * (0.6 + rnd() * 0.5)
    const liters = rate * usage * 0.01 * yearShare
    const size = FILL_SIZE[v.category] ?? 60
    const n = Math.max(2, Math.round(liters / size))
    const aff = v.affectationId ? affectations.find((a) => a.id === v.affectationId) : undefined
    const fills: Expense[] = []
    for (let k = 0; k < n; k++) {
      const offset = Math.max(1, Math.round(daysYtd - ((k + 0.15 + rnd() * 0.7) / n) * (daysYtd - 1)))
      const date = ago(offset)
      const qty = Math.max(1, Math.round((liters / n) * (0.85 + rnd() * 0.3)))
      fills.push({ id: '', date, assetId: v.id, orgId: aff && date >= aff.start ? aff.beneficiaryOrgId : v.ownerOrgId, category: 'Carburant', supplier: FUEL_STATIONS[(vi + k) % FUEL_STATIONS.length], quantity: qty, unitPrice: FUEL_PRICE[v.fuel], amount: qty * FUEL_PRICE[v.fuel], status: offset < 4 && k % 2 === 0 ? 'attente' : 'valide', receipt: rnd() > 0.06, invoiceRef: `BC-${int(10000, 99999)}`, description: `Approvisionnement ${v.fuel.toLowerCase()}` })
    }
    // compteurs déduits des litres consommés
    fills.sort((a, b) => a.date.localeCompare(b.date))
    let m = v.mileage - int(0, 300)
    for (let k = fills.length - 1; k >= 0; k--) {
      fills[k].meter = Math.max(0, Math.round(m))
      if (k > 0) m -= ((fills[k - 1].quantity ?? 0) / rate) * 100 * (0.92 + rnd() * 0.16)
    }
    expenses.push(...fills)
    const cats: [ExpenseCategory, string, number][] = [['Entretien préventif', 'Vidange et remplacement des filtres', 65_000], ['Pneumatiques', 'Remplacement de pneumatiques', 240_000], ['Batterie', 'Remplacement batterie', 95_000], ['Pièces détachées', 'Achat de pièces', 60_000]]
    const nm = int(1, 3)
    for (let k = 0; k < nm; k++) {
      const [cat, desc, base] = pick(cats)
      const offset = int(5, daysYtd)
      expenses.push({ id: '', date: ago(offset), assetId: v.id, orgId: v.ownerOrgId, category: cat, supplier: cat === 'Pneumatiques' || cat === 'Batterie' ? 'Pneus & Services' : pick(['Garage Wendpanga', 'Auto Service du Faso', 'Garage Horizon']), amount: Math.round((base * (0.6 + rnd() * 0.9) * (v.category === 'Camion' ? 2.2 : v.category === 'Moto' ? 0.2 : 1)) / 500) * 500, status: 'valide', receipt: rnd() > 0.07, invoiceRef: `FAC-${int(1000, 9999)}`, description: desc })
    }
    if (vi % 2 === 0) expenses.push({ id: '', date: ago(int(10, daysYtd)), assetId: v.id, orgId: v.ownerOrgId, category: 'Assurance', supplier: 'Assurances Sahel (démo)', amount: Math.round((v.acquisitionValue * 0.018) / 500) * 500, status: 'valide', receipt: true, invoiceRef: `POL-${int(1000, 9999)}`, description: 'Prime d’assurance annuelle' })
  })
  repairs.filter((r) => r.invoiced && (r.status === 'cloture' || r.status === 'reception')).forEach((r) => {
    const v = V(r.assetId)
    if (r.status !== 'cloture') return // une dépense de réparation naît à la réception des travaux
    expenses.push({ id: '', date: r.history[r.history.length - 1].date, assetId: r.assetId, orgId: v.ownerOrgId, category: 'Réparation', supplier: GARAGES.find((g) => g.id === r.garageId)?.name ?? '—', amount: r.invoiced ?? 0, status: 'valide', receipt: true, invoiceRef: r.invoiceRef ?? '—', description: r.description, repairId: r.id, approvedBy: r.approvedBy })
  })
  expenses.sort((a, b) => a.date.localeCompare(b.date)).forEach((e, i) => (e.id = `DEP-${String(i + 1).padStart(5, '0')}`))

  // ----- Documents
  const documents: AssetDocument[] = []
  const doc = (d: Omit<AssetDocument, 'id'>) => documents.push({ ...d, id: `DOC-${String(documents.length + 1).padStart(4, '0')}` })
  assets.forEach((v, i) => {
    doc({ assetId: v.id, type: 'Carte grise', issued: v.acquisitionDate, missing: i === 31 })
    const ins = ago(int(40, 330))
    doc({ assetId: v.id, type: 'Assurance', issued: ins, expires: addDays(ins, 365) })
    const vt = ago(int(20, 170))
    doc({ assetId: v.id, type: 'Visite technique', issued: vt, expires: addDays(vt, 180) })
    doc({ assetId: v.id, type: "Facture d'achat", issued: v.acquisitionDate, ownerOnly: true, missing: i % 17 === 6 })
  })
  const insDocs = documents.filter((d) => d.type === 'Assurance')
  ;[insDocs[3], insDocs[14], insDocs[27]].forEach((d, i) => {
    d.expires = ahead(5 + i * 8)
    d.issued = addDays(d.expires, -365)
  })
  insDocs.forEach((d, i) => {
    if (![3, 14, 27].includes(i) && d.expires && new Date(d.expires).getTime() < now.getTime() + 30 * DAY) {
      d.expires = ahead(int(45, 300))
      d.issued = addDays(d.expires, -365)
    }
  })
  documents.filter((d) => d.type === 'Visite technique').forEach((d, i) => {
    if (d.expires && new Date(d.expires).getTime() < now.getTime() + 30 * DAY && i !== 8) {
      d.expires = ahead(int(40, 170))
      d.issued = addDays(d.expires, -180)
    }
    if (i === 8) {
      d.expires = ago(12)
      d.issued = addDays(d.expires, -180)
    }
  })
  affectations.filter((a) => a.handoverInspectionId).forEach((a) => doc({ assetId: a.vehicleId, type: 'État des lieux', issued: a.start }))
  repairs.filter((r) => r.status === 'cloture').forEach((r) => doc({ assetId: r.assetId, type: 'Facture de réparation', issued: r.history[r.history.length - 1].date, ownerOnly: true }))

  // Comptes et organisations dans le journal
  log(ago(420), 'U-008', 'Organisations initialisées (7)', 'organisation', 'ORG-*')
  log(ago(410), 'U-008', 'Garage Atelier Mécanique Central enregistré — en attente de validation', 'garage', 'GAR-06')
  log(ago(30), 'U-008', 'Rôle chauffeur ajouté au compte d’Issouf Ouédraogo', 'compte', 'U-002')
  audit.sort((a, b) => a.date.localeCompare(b.date)).forEach((e, i) => (e.id = `LOG-${String(i + 1).padStart(5, '0')}`))

  return {
    version: DATA_VERSION,
    settings: { platformName: 'FLEETWISE' },
    organizations: ORGS.map((o) => ({ ...o })),
    users,
    assets,
    affectations,
    trips,
    inspections,
    expenses,
    repairs,
    garages: GARAGES.map((g) => ({ ...g, authorizedOrgIds: [...g.authorizedOrgIds] })),
    documents,
    incidents,
    maintenance,
    audit,
    exceptionalAccess: [],
  }
}

/** Deuxième responsable de la DRE-CN : il réceptionne les travaux que Mariam Sawadogo a autorisés (séparation des tâches). */
export const RECEPTION_PROFILE = { role: 'beneficiaire' as Role, userId: 'U-015', orgId: 'ORG-EDU' }

/** Les six profils de démonstration proposés sur la page d'entrée. */
export const DEMO_PROFILES: { role: Role; userId: string; orgId?: string; garageId?: string }[] = [
  { role: 'centrale', userId: 'U-001', orgId: 'ORG-CEN' },
  { role: 'proprietaire', userId: 'U-002', orgId: 'ORG-INF' },
  { role: 'beneficiaire', userId: 'U-003', orgId: 'ORG-EDU' },
  { role: 'chauffeur', userId: 'U-020', orgId: 'ORG-EDU' },
  { role: 'garage', userId: 'U-010', garageId: 'GAR-01' },
  { role: 'admin', userId: 'U-008' },
]

export const SCENARIO_VEHICLE = 'VEH-0001'
