// Données de démonstration FLEETWISE : entièrement fictives, générées de façon déterministe par profil.
import type {
  Activity,
  Asset,
  AssetDocument,
  AssetStatus,
  Assignment,
  DemoState,
  Driver,
  Expense,
  ExpenseCategory,
  Garage,
  Incident,
  MaintenanceRule,
  MaintenanceTask,
  Mission,
  Part,
  ProfileId,
  RepairOrder,
} from './types'
import { DAY, addDays } from '../lib/format'

export const DATA_VERSION = 5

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

// ---------- Profils ----------
interface ProfileConfig {
  orgName: string
  orgType: string
  vehicles: number
  equipments: number
  fuelTarget: number
  maintenanceTarget: number
  sites: string[]
  services: string[]
  vehicleMix: Record<string, number>
  equipmentMix: Record<string, number>
  highlights: string[]
}

export const PROFILES: Record<ProfileId, ProfileConfig> = {
  A: {
    orgName: 'Parc automobile de l’État — Démonstration',
    orgType: 'Administration publique',
    vehicles: 120,
    equipments: 12,
    fuelTarget: 165_000_000,
    maintenanceTarget: 88_000_000,
    sites: ['Parc central — Ouagadougou', 'Garage administratif — Ouaga 2000', 'Antenne de Bobo-Dioulasso', 'Antenne de Koudougou', 'Antenne de Kaya', 'Antenne de Fada N’Gourma'],
    services: ['Présidence et Primature', 'Économie et Finances', 'Infrastructures', 'Santé', 'Éducation nationale', 'Administration territoriale', 'Agriculture'],
    vehicleMix: { hilux: 20, landcruiser: 12, prado: 10, lc79: 10, corolla: 14, fortuner: 8, hiace: 6, coaster: 4, l200: 8, patrol: 4, duster: 6, h1: 4, moto: 12, camion: 2 },
    equipmentMix: { groupe: 12 },
    highlights: ['Inventaire du parc de l’État', 'Affectation par ministère', 'Immobilisations et réforme', 'Contrôle documentaire', 'Traçabilité des dépenses'],
  },
  B: {
    orgName: 'Faso Bâtiments & Infrastructures',
    orgType: 'Entreprise privée',
    vehicles: 86,
    equipments: 24,
    fuelTarget: 18_700_000,
    maintenanceTarget: 12_450_000,
    sites: ['Siège Ouaga 2000', 'Dépôt Kossodo', 'Chantier Ouaga–Kaya', 'Chantier Bobo-Dioulasso', 'Agence Koudougou'],
    services: ['Direction générale', 'Travaux', 'Logistique', 'Commercial', 'Topographie'],
    vehicleMix: { hilux: 7, landcruiser: 3, corolla: 2, hiace: 2, l200: 4, patrol: 1, duster: 2, h1: 2, camion: 4, moto: 3 },
    equipmentMix: { groupe: 6, bulldozer: 2, niveleuse: 2, compacteur: 3, excavatrice: 3, chargeuse: 2, tractopelle: 1, compresseur: 3, eclairage: 2 },
    highlights: ['Maîtrise des coûts', 'Disponibilité des véhicules', 'Rentabilité des actifs', 'Suivi des chantiers'],
  },
  C: {
    orgName: 'Faso Mêbo — Démonstration',
    orgType: 'Agence publique de travaux routiers',
    vehicles: 72,
    equipments: 100,
    fuelTarget: 760_000_000,
    maintenanceTarget: 285_000_000,
    sites: ['Base logistique — Ouagadougou', 'Brigade Nakambé', 'Brigade Djôrô', 'Brigade Nando', 'Brigade Tannounyan'],
    services: ['Direction technique', 'Terrassement', 'Revêtement et bitumage', 'Logistique et transport', 'Maintenance des engins'],
    vehicleMix: { hilux: 10, lc79: 12, landcruiser: 2, benne: 18, citerne: 7, grue: 4, portechar: 5, atelier: 4, betonniere: 4, repandeuse: 3, moto: 3 },
    equipmentMix: { bulldozer: 16, niveleuse: 10, excavatrice: 10, chargeuse: 8, tractopelle: 4, compacteur: 10, tandem: 8, pneu: 8, finisseur: 4, balayeuse: 4, compresseur: 5, groupe: 6, eclairage: 7 },
    highlights: ['Engins par brigade', 'Disponibilité des engins', 'Heures moteur', 'Carburant des chantiers', 'Maintenance et pièces'],
  },
}

// ---------- Catalogues ----------
interface Model {
  brand: string
  model: string
  category: string
  fuel: 'Gasoil' | 'Essence'
  value: number
  kmPerYear: number
  photo: string
}

const VEHICLE_MODELS: Record<string, Model[]> = {
  hilux: [{ brand: 'Toyota', model: 'Hilux double cabine', category: 'Pick-up', fuel: 'Gasoil', value: 23_500_000, kmPerYear: 32_000, photo: 'hilux' }],
  lc79: [{ brand: 'Toyota', model: 'Land Cruiser 79 simple cabine', category: 'Pick-up 4x4', fuel: 'Gasoil', value: 34_000_000, kmPerYear: 30_000, photo: 'lc79' }],
  landcruiser: [{ brand: 'Toyota', model: 'Land Cruiser 300', category: '4x4', fuel: 'Gasoil', value: 62_000_000, kmPerYear: 28_000, photo: 'landcruiser' }],
  prado: [{ brand: 'Toyota', model: 'Land Cruiser Prado', category: '4x4', fuel: 'Gasoil', value: 45_000_000, kmPerYear: 26_000, photo: 'prado' }],
  corolla: [{ brand: 'Toyota', model: 'Corolla', category: 'Berline', fuel: 'Essence', value: 15_500_000, kmPerYear: 22_000, photo: 'corolla' }],
  fortuner: [{ brand: 'Toyota', model: 'Fortuner', category: 'SUV', fuel: 'Gasoil', value: 32_000_000, kmPerYear: 25_000, photo: 'fortuner' }],
  hiace: [{ brand: 'Toyota', model: 'Hiace', category: 'Minibus', fuel: 'Gasoil', value: 26_000_000, kmPerYear: 35_000, photo: 'hiace' }],
  coaster: [{ brand: 'Toyota', model: 'Coaster', category: 'Autobus', fuel: 'Gasoil', value: 48_000_000, kmPerYear: 40_000, photo: 'coaster' }],
  l200: [{ brand: 'Mitsubishi', model: 'L200 simple cabine', category: 'Pick-up', fuel: 'Gasoil', value: 19_800_000, kmPerYear: 30_000, photo: 'l200' }],
  patrol: [{ brand: 'Nissan', model: 'Patrol', category: '4x4', fuel: 'Gasoil', value: 41_000_000, kmPerYear: 26_000, photo: 'patrol' }],
  duster: [{ brand: 'Renault', model: 'Duster', category: 'SUV', fuel: 'Essence', value: 12_900_000, kmPerYear: 24_000, photo: 'duster' }],
  h1: [{ brand: 'Hyundai', model: 'H-1 (Grand Starex)', category: 'Fourgon', fuel: 'Gasoil', value: 18_500_000, kmPerYear: 30_000, photo: 'h1' }],
  camion: [
    { brand: 'Mercedes-Benz', model: 'Actros 2653', category: 'Camion', fuel: 'Gasoil', value: 62_000_000, kmPerYear: 48_000, photo: 'actros' },
    { brand: 'Renault Trucks', model: 'Kerax 460', category: 'Camion', fuel: 'Gasoil', value: 55_000_000, kmPerYear: 42_000, photo: 'kerax' },
    { brand: 'Sinotruk', model: 'Howo 336 benne', category: 'Camion', fuel: 'Gasoil', value: 38_000_000, kmPerYear: 40_000, photo: 'howo' },
  ],
  benne: [
    { brand: 'Sinotruk', model: 'Howo 371 benne 6x4', category: 'Camion-benne', fuel: 'Gasoil', value: 42_000_000, kmPerYear: 42_000, photo: 'howo' },
    { brand: 'Renault Trucks', model: 'Kerax benne 6x4', category: 'Camion-benne', fuel: 'Gasoil', value: 58_000_000, kmPerYear: 40_000, photo: 'kerax' },
  ],
  citerne: [{ brand: 'Isuzu', model: 'Giga citerne 20 000 L', category: 'Camion-citerne', fuel: 'Gasoil', value: 45_000_000, kmPerYear: 38_000, photo: 'citerne' }],
  grue: [{ brand: 'DAF', model: 'CF grue auxiliaire', category: 'Camion-grue', fuel: 'Gasoil', value: 75_000_000, kmPerYear: 25_000, photo: 'grue' }],
  portechar: [{ brand: 'Tracteur', model: '6x4 + porte-char surbaissé 60 t', category: 'Porte-char', fuel: 'Gasoil', value: 92_000_000, kmPerYear: 35_000, photo: 'portechar' }],
  atelier: [{ brand: 'Mercedes-Benz', model: 'Atego 4x4 atelier mobile', category: 'Camion atelier', fuel: 'Gasoil', value: 55_000_000, kmPerYear: 28_000, photo: 'atelier' }],
  betonniere: [{ brand: 'CAMC', model: 'Toupie 10 m³', category: 'Bétonnière', fuel: 'Gasoil', value: 48_000_000, kmPerYear: 30_000, photo: 'betonniere' }],
  repandeuse: [{ brand: 'Weiro', model: 'répandeuse automotrice de liant', category: 'Répandeuse', fuel: 'Gasoil', value: 68_000_000, kmPerYear: 22_000, photo: 'repandeuse' }],
  moto: [
    { brand: 'Yamaha', model: 'AG 200', category: 'Moto', fuel: 'Essence', value: 2_450_000, kmPerYear: 14_000, photo: 'moto' },
    { brand: 'Honda', model: 'XL 125 V Varadero', category: 'Moto', fuel: 'Essence', value: 1_550_000, kmPerYear: 15_000, photo: 'moto2' },
  ],
}

const EQUIPMENT_MODELS: Record<string, Model[]> = {
  groupe: [
    { brand: 'Kirloskar', model: 'groupe insonorisé', category: 'Groupe électrogène', fuel: 'Gasoil', value: 12_500_000, kmPerYear: 2_400, photo: 'groupe2' },
    { brand: 'SDMO', model: 'J88K insonorisé', category: 'Groupe électrogène', fuel: 'Gasoil', value: 9_500_000, kmPerYear: 1_800, photo: 'groupe2' },
    { brand: 'Cummins', model: 'C275 D5 sur remorque', category: 'Groupe électrogène', fuel: 'Gasoil', value: 28_000_000, kmPerYear: 2_900, photo: 'groupe' },
  ],
  bulldozer: [
    { brand: 'Caterpillar', model: 'D6T', category: 'Bulldozer', fuel: 'Gasoil', value: 180_000_000, kmPerYear: 1_500, photo: 'bulldozer' },
    { brand: 'Shantui', model: 'SD17', category: 'Bulldozer', fuel: 'Gasoil', value: 120_000_000, kmPerYear: 1_500, photo: 'bulldozer2' },
  ],
  niveleuse: [
    { brand: 'Caterpillar', model: '140K', category: 'Niveleuse', fuel: 'Gasoil', value: 150_000_000, kmPerYear: 1_300, photo: 'niveleuse' },
    { brand: 'Caterpillar', model: '120K', category: 'Niveleuse', fuel: 'Gasoil', value: 118_000_000, kmPerYear: 1_300, photo: 'niveleuse' },
  ],
  compacteur: [
    { brand: 'Bomag', model: 'BW 213 DH', category: 'Compacteur', fuel: 'Gasoil', value: 72_000_000, kmPerYear: 1_200, photo: 'compacteur' },
    { brand: 'Bomag', model: 'BW 213 D-5', category: 'Compacteur', fuel: 'Gasoil', value: 68_000_000, kmPerYear: 1_200, photo: 'compacteur' },
  ],
  tandem: [{ brand: 'Hamm', model: 'HD CompactLine tandem', category: 'Rouleau tandem', fuel: 'Gasoil', value: 64_000_000, kmPerYear: 1_100, photo: 'tandem' }],
  pneu: [{ brand: 'Bomag', model: 'BW 27 RH pneumatique', category: 'Rouleau pneumatique', fuel: 'Gasoil', value: 60_000_000, kmPerYear: 1_100, photo: 'pneu' }],
  excavatrice: [
    { brand: 'Caterpillar', model: '320 GC', category: 'Excavatrice', fuel: 'Gasoil', value: 125_000_000, kmPerYear: 1_600, photo: 'excavatrice' },
    { brand: 'Caterpillar', model: '323 GC', category: 'Excavatrice', fuel: 'Gasoil', value: 138_000_000, kmPerYear: 1_600, photo: 'excavatrice' },
  ],
  chargeuse: [{ brand: 'Kawasaki', model: '80ZV chargeuse sur pneus', category: 'Chargeuse', fuel: 'Gasoil', value: 115_000_000, kmPerYear: 1_500, photo: 'chargeuse' }],
  tractopelle: [{ brand: 'JCB', model: '3CX', category: 'Chargeuse-pelleteuse', fuel: 'Gasoil', value: 48_000_000, kmPerYear: 1_400, photo: 'tractopelle' }],
  finisseur: [{ brand: 'Vögele', model: 'Super 1800-3', category: 'Finisseur', fuel: 'Gasoil', value: 210_000_000, kmPerYear: 1_000, photo: 'finisseur' }],
  balayeuse: [{ brand: 'Elgin', model: 'Broom Bear', category: 'Balayeuse', fuel: 'Gasoil', value: 28_000_000, kmPerYear: 900, photo: 'balayeuse' }],
  compresseur: [{ brand: 'Atlas Copco', model: 'XAS 37', category: 'Compresseur', fuel: 'Gasoil', value: 21_000_000, kmPerYear: 900, photo: 'compresseur' }],
  eclairage: [{ brand: 'Magnum', model: 'MLT tour d’éclairage', category: 'Tour d’éclairage', fuel: 'Gasoil', value: 9_000_000, kmPerYear: 1_800, photo: 'eclairage' }],
}

const FIRST = ['Issouf', 'Aminata', 'Boukary', 'Salif', 'Mariam', 'Adama', 'Rasmané', 'Fatimata', 'Moussa', 'Awa', 'Hamidou', 'Clarisse', 'Wendkouni', 'Ousmane', 'Alizèta', 'Souleymane', 'Pascal', 'Habibou', 'Inoussa', 'Rokia', 'Daouda', 'Estelle', 'Lassané', 'Bintou', 'Karim', 'Noëlie', 'Seydou', 'Pélagie', 'Abdoulaye', 'Judith']
const LAST = ['Ouédraogo', 'Sawadogo', 'Kaboré', 'Compaoré', 'Traoré', 'Zongo', 'Ouattara', 'Nikiéma', 'Kiemtoré', 'Ilboudo', 'Sana', 'Tapsoba', 'Yaméogo', 'Zoungrana', 'Bationo', 'Somé', 'Dabiré', 'Kinda', 'Bamogo', 'Belem']
const ROLES = ['Chauffeur', 'Chauffeur', 'Chauffeur', 'Chauffeur poids lourd', 'Conducteur d’engins', 'Chef de chantier', 'Responsable logistique', 'Technicien', 'Chef de service']

export const GARAGES: Garage[] = [
  { id: 'GAR-01', name: 'Garage Wendpanga', location: 'Ouagadougou, Gounghin', phone: '+226 70 00 41 12', specialties: ['Mécanique générale', 'Diagnostic électronique'], categories: ['Pick-up', 'Pick-up 4x4', '4x4', 'Berline', 'SUV'], validated: true, rating: 4.6, avgDelay: 3 },
  { id: 'GAR-02', name: 'Auto Service du Faso', location: 'Ouagadougou, Zone du Bois', phone: '+226 70 00 52 87', specialties: ['Entretien', 'Climatisation', 'Freinage'], categories: ['Berline', 'SUV', 'Minibus', 'Autobus', 'Fourgon'], validated: true, rating: 4.2, avgDelay: 2 },
  { id: 'GAR-03', name: 'Garage Horizon', location: 'Bobo-Dioulasso, Accart-Ville', phone: '+226 76 00 13 45', specialties: ['Mécanique générale', 'Carrosserie'], categories: ['Pick-up', 'Pick-up 4x4', '4x4', 'Camion', 'Camion-benne', 'Camion-citerne', 'Porte-char'], validated: true, rating: 3.9, avgDelay: 5 },
  { id: 'GAR-04', name: 'Centre Technique Ouaga', location: 'Ouagadougou, Kossodo', phone: '+226 78 00 66 21', specialties: ['Poids lourds', 'Engins de chantier', 'Hydraulique'], categories: ['Camion', 'Camion-benne', 'Camion-grue', 'Camion atelier', 'Bétonnière', 'Répandeuse', 'Bulldozer', 'Niveleuse', 'Compacteur', 'Rouleau tandem', 'Rouleau pneumatique', 'Excavatrice', 'Chargeuse', 'Chargeuse-pelleteuse', 'Finisseur', 'Balayeuse', 'Foreuse'], validated: true, rating: 4.4, avgDelay: 6 },
  { id: 'GAR-05', name: 'Pneus & Services', location: 'Ouagadougou, Tampouy', phone: '+226 70 00 78 09', specialties: ['Pneumatiques', 'Géométrie', 'Batteries'], categories: ['Pick-up', 'Pick-up 4x4', '4x4', 'Berline', 'SUV', 'Minibus', 'Autobus', 'Camion', 'Camion-benne', 'Moto'], validated: true, rating: 4.1, avgDelay: 1 },
  { id: 'GAR-06', name: 'Atelier Mécanique Central', location: 'Ouagadougou, Larlé', phone: '+226 75 00 30 58', specialties: ['Groupes électrogènes', 'Moteurs diesel', 'Électricité'], categories: ['Groupe électrogène', 'Pompe', 'Compresseur', 'Tour d’éclairage', 'Moto'], validated: false, rating: 3.7, avgDelay: 4 },
]

const FUEL_STATIONS = ['Station Faso Énergie — Ouaga 2000', 'Station Sahel Carburants — Kossodo', 'Station Wend-Kuuni — Tampouy', 'Station du Kadiogo — Pissy']
const FUEL_PRICE = { Gasoil: 675, Essence: 850 }
// Consommation de référence : L/100 km pour les véhicules, L/h pour les équipements
const FUEL_RATE: Record<string, number> = {
  'Pick-up': 11, 'Pick-up 4x4': 12.5, '4x4': 13, Berline: 7.5, SUV: 8.5, Minibus: 12, Autobus: 20, Fourgon: 11, Camion: 34, Moto: 3,
  'Camion-benne': 38, 'Camion-citerne': 36, 'Camion-grue': 35, 'Porte-char': 45, 'Camion atelier': 22, Bétonnière: 40, Répandeuse: 36,
  'Groupe électrogène': 9, Bulldozer: 22, Niveleuse: 16, Compacteur: 11, 'Rouleau tandem': 9, 'Rouleau pneumatique': 10, Excavatrice: 17,
  Chargeuse: 14, 'Chargeuse-pelleteuse': 8, Finisseur: 16, Balayeuse: 6, Foreuse: 14, Pompe: 1.2, Compresseur: 6, 'Tour d’éclairage': 1.5,
}
// Usage annuel théorique (km pour les véhicules, heures pour les équipements) et taille d'un plein (L)
const VEHICLE_USAGE: Record<string, number> = { Moto: 14_000, Berline: 22_000, Autobus: 40_000, Camion: 45_000, 'Camion-benne': 42_000, 'Camion-citerne': 38_000, 'Porte-char': 35_000, 'Camion-grue': 25_000, 'Camion atelier': 28_000, Bétonnière: 30_000, Répandeuse: 22_000 }
const EQUIPMENT_USAGE: Record<string, number> = { 'Groupe électrogène': 2_400, 'Tour d’éclairage': 1_800, Pompe: 700, Compresseur: 900, Foreuse: 900, Balayeuse: 900, Finisseur: 1_000 }
const FILL_SIZE: Record<string, number> = {
  Moto: 8, Berline: 45, SUV: 55, Fourgon: 60, Minibus: 65, 'Pick-up': 65, 'Pick-up 4x4': 80, '4x4': 85, Autobus: 95, Camion: 260, 'Camion-benne': 280, 'Camion-citerne': 260, 'Camion-grue': 220,
  'Porte-char': 380, 'Camion atelier': 160, Bétonnière: 250, Répandeuse: 220, 'Groupe électrogène': 160, Bulldozer: 320, Niveleuse: 220, Compacteur: 150, 'Rouleau tandem': 110, 'Rouleau pneumatique': 130,
  Excavatrice: 260, Chargeuse: 230, 'Chargeuse-pelleteuse': 90, Finisseur: 200, Balayeuse: 60, Foreuse: 160, Pompe: 20, Compresseur: 100, 'Tour d’éclairage': 45,
}

const PARTS_BASE: Omit<Part, 'id' | 'qty'>[] = [
  { ref: 'FH-TOY-0412', name: 'Filtre à huile Toyota', category: 'Filtres', compat: 'Hilux, Land Cruiser, Hiace', min: 12, unitPrice: 8_500, supplier: 'CFAO Pièces (démo)', depot: 'Dépôt central' },
  { ref: 'FA-TOY-1780', name: 'Filtre à air Toyota', category: 'Filtres', compat: 'Hilux, Land Cruiser', min: 8, unitPrice: 14_000, supplier: 'CFAO Pièces (démo)', depot: 'Dépôt central' },
  { ref: 'FG-UNI-0090', name: 'Filtre à gasoil', category: 'Filtres', compat: 'Véhicules diesel', min: 10, unitPrice: 11_500, supplier: 'Sahel Auto Pièces', depot: 'Dépôt central' },
  { ref: 'FH-CAT-1R07', name: 'Filtre à huile engins', category: 'Filtres', compat: 'Caterpillar, Komatsu', min: 6, unitPrice: 32_000, supplier: 'Équip’Engins Ouaga', depot: 'Dépôt chantier' },
  { ref: 'BAT-12V-100', name: 'Batterie 12V 100Ah', category: 'Batteries', compat: 'Pick-up, 4x4, groupes', min: 4, unitPrice: 95_000, supplier: 'Pneus & Services', depot: 'Dépôt central' },
  { ref: 'BAT-12V-200', name: 'Batterie 12V 200Ah', category: 'Batteries', compat: 'Camions, engins', min: 2, unitPrice: 185_000, supplier: 'Pneus & Services', depot: 'Dépôt chantier' },
  { ref: 'PN-265-65R17', name: 'Pneu 265/65 R17', category: 'Pneus', compat: 'Hilux, L200', min: 8, unitPrice: 118_000, supplier: 'Pneus & Services', depot: 'Dépôt central' },
  { ref: 'PN-315-80R22', name: 'Pneu 315/80 R22.5', category: 'Pneus', compat: 'Camions', min: 6, unitPrice: 365_000, supplier: 'Pneus & Services', depot: 'Dépôt chantier' },
  { ref: 'PL-TOY-AV02', name: 'Plaquettes de frein avant', category: 'Freinage', compat: 'Hilux, Land Cruiser, Corolla', min: 10, unitPrice: 26_000, supplier: 'Sahel Auto Pièces', depot: 'Dépôt central' },
  { ref: 'HM-15W40-20', name: 'Huile moteur 15W40 (20 L)', category: 'Huiles', compat: 'Diesel', min: 10, unitPrice: 62_000, supplier: 'Lubrifiants du Faso', depot: 'Dépôt central' },
  { ref: 'HH-46-208', name: 'Huile hydraulique HV46 (208 L)', category: 'Huiles', compat: 'Engins', min: 2, unitPrice: 540_000, supplier: 'Lubrifiants du Faso', depot: 'Dépôt chantier' },
  { ref: 'CR-TOY-AC11', name: 'Courroie d’accessoires', category: 'Courroies', compat: 'Hilux, Hiace', min: 5, unitPrice: 21_000, supplier: 'Sahel Auto Pièces', depot: 'Dépôt central' },
  { ref: 'BG-NGK-BKR6', name: 'Bougies NGK (jeu de 4)', category: 'Allumage', compat: 'Corolla, Duster, motos', min: 6, unitPrice: 16_000, supplier: 'Sahel Auto Pièces', depot: 'Dépôt central' },
  { ref: 'KT-GE-250H', name: 'Kit entretien groupe 250 h', category: 'Kits entretien', compat: 'SDMO, Perkins', min: 4, unitPrice: 78_000, supplier: 'Atelier Mécanique Central', depot: 'Dépôt central' },
  { ref: 'DM-TOY-CL08', name: 'Kit d’embrayage', category: 'Transmission', compat: 'Hilux, L200', min: 2, unitPrice: 245_000, supplier: 'CFAO Pièces (démo)', depot: 'Dépôt central' },
  { ref: 'AM-TOY-AR03', name: 'Amortisseur arrière', category: 'Suspension', compat: 'Hilux, Land Cruiser', min: 4, unitPrice: 68_000, supplier: 'Sahel Auto Pièces', depot: 'Dépôt central' },
]
const PART_QTY = [34, 18, 7, 9, 3, 1, 22, 4, 6, 25, 3, 11, 14, 2, 3, 8]

const MAINT_SHARE: [ExpenseCategory, number][] = [
  ['Réparation', 0.42],
  ['Entretien préventif', 0.28],
  ['Pneumatiques', 0.14],
  ['Batterie', 0.05],
  ['Pièces détachées', 0.11],
]

export const MAINTENANCE_CATEGORIES: ExpenseCategory[] = MAINT_SHARE.map(([c]) => c)

export const DEFAULT_RULES: MaintenanceRule[] = [
  { id: 'R-01', label: 'Vidange moteur véhicule', appliesTo: 'vehicule', trigger: 'km', interval: 10_000 },
  { id: 'R-02', label: 'Révision générale véhicule', appliesTo: 'vehicule', trigger: 'date', interval: 365 },
  { id: 'R-03', label: 'Entretien périodique engin / groupe', appliesTo: 'equipement', trigger: 'heures', interval: 250 },
  { id: 'R-04', label: 'Révision annuelle engin', appliesTo: 'equipement', trigger: 'date', interval: 365 },
]

// ---------- Construction ----------
export function buildDemoState(profile: ProfileId, now = new Date()): DemoState {
  const cfg = PROFILES[profile]
  const rnd = mulberry32(profile.charCodeAt(0) * 7919)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]
  const int = (a: number, b: number) => Math.floor(a + rnd() * (b - a + 1))
  const ago = (d: number) => new Date(now.getTime() - d * DAY).toISOString()
  const ahead = (d: number) => new Date(now.getTime() + d * DAY).toISOString()
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 8)).getTime()
  const daysYtd = Math.max(30, Math.floor((now.getTime() - yearStart) / DAY))

  // --- Conducteurs
  const drivers: Driver[] = []
  const driverCount = Math.round(cfg.vehicles * 0.45) + 6
  for (let i = 0; i < driverCount; i++) {
    const name = `${FIRST[(i * 7) % FIRST.length]} ${LAST[(i * 3 + Math.floor(i / 20)) % LAST.length]}`
    drivers.push({
      id: `CND-${String(i + 1).padStart(3, '0')}`,
      name,
      role: i < 4 ? ['Responsable du parc', 'Chef de service', 'Chef de chantier', 'Responsable logistique'][i] : pick(ROLES),
      service: cfg.services[i % cfg.services.length],
      phone: `+226 7${int(0, 8)} 00 ${String(int(10, 99))} ${String(int(10, 99))}`,
      status: 'actif',
    })
  }

  // --- Actifs
  // Date d'acquisition dans l'année de mise en service, jamais postérieure à aujourd'hui
  const acquired = (year: number) => {
    const d = new Date(Date.UTC(year, int(0, 11), int(1, 28)))
    return (d.getTime() > now.getTime() - 20 * DAY ? new Date(now.getTime() - int(20, 200) * DAY) : d).toISOString()
  }
  const assets: Asset[] = []
  const expandMix = (mix: Record<string, number>, total: number) => {
    const keys = Object.keys(mix)
    const weight = keys.reduce((s, k) => s + mix[k], 0)
    const seq: string[] = []
    keys.forEach((k) => {
      const n = Math.max(1, Math.round((mix[k] / weight) * total))
      for (let j = 0; j < n; j++) seq.push(k)
    })
    while (seq.length > total) seq.splice(seq.lastIndexOf(keys[0]), 1)
    while (seq.length < total) seq.push(keys[0])
    // Mélange stable pour éviter les blocs homogènes, en gardant le premier type en tête
    for (let j = seq.length - 1; j > 1; j--) {
      const k = 1 + Math.floor(rnd() * j)
      ;[seq[j], seq[k]] = [seq[k], seq[j]]
    }
    return seq
  }

  const vehicleSeq = expandMix(cfg.vehicleMix, cfg.vehicles)
  // Garantir un parcours de démo cohérent : VEH-0001 est un Hilux, VEH-0002 un Land Cruiser, VEH-0003 un Hilux
  const forced: Record<number, string> = { 0: 'hilux', 1: 'landcruiser', 2: 'hilux', 4: 'corolla', 7: 'l200', 11: 'hilux' }
  Object.entries(forced).forEach(([idx, k]) => {
    const i = Number(idx)
    const swap = vehicleSeq.indexOf(k, i + 1)
    if (vehicleSeq[i] !== k && swap > -1) [vehicleSeq[i], vehicleSeq[swap]] = [vehicleSeq[swap], vehicleSeq[i]]
  })

  vehicleSeq.forEach((key, i) => {
    const m = pick(VEHICLE_MODELS[key] ?? VEHICLE_MODELS.hilux)
    const year = profile === 'C' ? Math.min(now.getUTCFullYear(), int(2023, 2026)) : int(2014, 2025)
    const ageYears = now.getUTCFullYear() - year + 0.5
    const mileage = Math.round((m.kmPerYear * ageYears * (0.7 + rnd() * 0.6)) / 10) * 10
    const last = ago(int(10, 160))
    assets.push({
      id: `VEH-${String(i + 1).padStart(4, '0')}`,
      kind: 'vehicule',
      category: m.category,
      brand: m.brand,
      model: m.model,
      year,
      fuel: m.fuel,
      plate: `DM-${String(1000 + ((i * 37) % 9000)).padStart(4, '0')}-BF`,
      mileage,
      site: cfg.sites[i % cfg.sites.length],
      service: cfg.services[(i * 2) % cfg.services.length],
      status: 'disponible',
      statusSince: ago(int(1, 40)),
      acquisitionValue: Math.round((m.value * (0.85 + rnd() * 0.3)) / 50_000) * 50_000,
      acquisitionDate: acquired(year),
      lastServiceDate: last,
      nextServiceDate: addDays(last, 180),
      nextServiceKm: Math.ceil((mileage + int(1500, 9000)) / 500) * 500,
      hue: (i * 47) % 360,
      photo: m.photo,
    })
  })

  const equipmentSeq = expandMix(cfg.equipmentMix, cfg.equipments)
  equipmentSeq.forEach((key, i) => {
    const m = pick(EQUIPMENT_MODELS[key])
    const year = profile === 'C' ? Math.min(now.getUTCFullYear(), int(2024, 2026)) : int(2013, 2024)
    const hours = Math.round(m.kmPerYear * (now.getUTCFullYear() - year + 0.5) * (0.7 + rnd() * 0.5))
    const last = ago(int(15, 120))
    const kva = m.category === 'Groupe électrogène' ? pick([60, 100, 150, 250, 275, 400]) : undefined
    assets.push({
      id: `EQP-${String(i + 1).padStart(4, '0')}`,
      kind: 'equipement',
      category: m.category,
      brand: m.brand,
      model: m.model,
      year,
      fuel: m.fuel,
      hours,
      kva,
      site: cfg.sites[(i + 1) % cfg.sites.length],
      service: cfg.services[(i + 1) % cfg.services.length],
      status: 'disponible',
      statusSince: ago(int(1, 40)),
      acquisitionValue: Math.round((m.value * (0.85 + rnd() * 0.3)) / 50_000) * 50_000,
      acquisitionDate: acquired(year),
      lastServiceDate: last,
      nextServiceDate: addDays(last, 180),
      nextServiceHours: Math.ceil((hours + int(40, 240)) / 10) * 10,
      hue: (i * 83 + 20) % 360,
      photo: m.photo,
    })
  })

  const veh = (n: number) => assets[Math.min(n, cfg.vehicles) - 1]
  const eqp = (n: number) => assets[cfg.vehicles + Math.min(n, cfg.equipments) - 1]
  const setStatus = (a: Asset, s: AssetStatus, sinceDays: number) => {
    a.status = s
    a.statusSince = ago(sinceDays)
  }

  // --- Statuts imposés par les scénarios
  // Maintenance : actifs ayant un ordre de réparation ouvert (+ entretiens en cours)
  const maintenanceVeh = [3, 15, 8, 12, 21, 26].map(veh)
  maintenanceVeh.forEach((a, i) => setStatus(a, 'maintenance', 2 + i))
  setStatus(eqp(3), 'maintenance', 4)
  setStatus(eqp(Math.min(6, cfg.equipments)), 'maintenance', 2)
  // Immobilisés
  setStatus(veh(30), 'immobilise', 9)
  setStatus(veh(41), 'immobilise', 5)
  setStatus(veh(17), 'immobilise', 3)
  setStatus(eqp(Math.min(9, cfg.equipments)), 'immobilise', 6)
  // Profil A : véhicules immobilisés de longue date dans des garages privés (à examiner pour réforme)
  const longImmob = profile === 'A' ? [52, 67, 88].map(veh) : []
  longImmob.forEach((a, i) => setStatus(a, 'immobilise', 215 + i * 85))

  // Missions en cours et affectations
  const free = () => assets.filter((a) => a.status === 'disponible')
  const missionCount = Math.round(assets.length * 0.07)
  const assignCount = Math.round(assets.length * 0.2)
  const freeVehicles = free().filter((a) => a.kind === 'vehicule' && a.id !== 'VEH-0001')
  freeVehicles.slice(0, missionCount).forEach((a) => setStatus(a, 'mission', int(0, 3)))
  const assignPool = free().filter((a) => a.id !== 'VEH-0001')
  for (let i = 0; i < assignCount; i++) {
    const a = assignPool[(i * 3) % assignPool.length]
    if (a.status === 'disponible') setStatus(a, 'affecte', int(5, 120))
  }

  // Révisions en retard : 4 véhicules + 1 groupe électrogène
  const overdueVeh = [5, 9, 23, 34].map(veh)
  overdueVeh.forEach((a, i) => {
    a.nextServiceDate = ago(6 + i * 5)
    a.nextServiceKm = Math.max(500, Math.floor(((a.mileage ?? 0) - 800 - i * 400) / 500) * 500)
    a.lastServiceDate = addDays(a.nextServiceDate, -180)
  })
  const genset = assets.find((a) => a.category === 'Groupe électrogène' && a.status !== 'immobilise' && a.status !== 'maintenance') ?? eqp(2)
  genset.nextServiceDate = ago(4)
  genset.nextServiceHours = Math.floor(((genset.hours ?? 0) - 35) / 10) * 10

  // --- Affectations
  const assignments: Assignment[] = []
  let dIdx = 4
  assets
    .filter((a) => a.status === 'affecte' || a.status === 'mission')
    .forEach((a, i) => {
      const mode = a.kind === 'equipement' ? 'chantier' : (['personne', 'service', 'personne', 'chantier'] as const)[i % 4]
      const driver = mode === 'personne' || a.kind === 'vehicule' ? drivers[dIdx++ % drivers.length] : undefined
      if (driver) {
        driver.assetId = a.id
        a.responsibleId = driver.id
      }
      assignments.push({
        id: `AFF-${String(assignments.length + 1).padStart(4, '0')}`,
        assetId: a.id,
        driverId: driver?.id,
        mode,
        service: a.service,
        site: a.site,
        start: a.statusSince,
        reason: mode === 'chantier' ? `Affectation au ${a.site}` : mode === 'service' ? `Véhicule de service — ${a.service}` : 'Affectation nominative',
      })
    })
  // Historique d'affectations clôturées
  assets.slice(0, 30).forEach((a, i) => {
    assignments.push({
      id: `AFF-${String(assignments.length + 1).padStart(4, '0')}`,
      assetId: a.id,
      driverId: drivers[(i + 9) % drivers.length].id,
      mode: 'pool',
      service: cfg.services[(i + 3) % cfg.services.length],
      site: cfg.sites[(i + 2) % cfg.sites.length],
      start: ago(int(200, 320)),
      end: ago(int(60, 190)),
      reason: 'Mise à disposition temporaire',
    })
  })
  assets
    .filter((a) => !a.responsibleId)
    .forEach((a, i) => {
      a.responsibleId = drivers[i % 4].id
    })

  // --- Dépenses (carburant + maintenance + autres), puis mise à l'échelle sur les objectifs du profil
  const expenses: Expense[] = []
  let expSeq = 1
  const expId = () => `DEP-${String(expSeq++).padStart(5, '0')}`
  // Carburant : volume annuel théorique par actif (consommation de référence × usage), mis à l'échelle sur
  // l'objectif du profil, puis découpé en pleins de taille réaliste pour la catégorie
  const fuelRaw: Expense[] = []
  const yearShare = daysYtd / 365
  const usageOf = (a: Asset) => (VEHICLE_USAGE[a.category] ?? EQUIPMENT_USAGE[a.category] ?? (a.kind === 'vehicule' ? 30_000 : 1_200)) * (0.75 + rnd() * 0.5)
  const theoretical = assets.map((a) => {
    const rate = FUEL_RATE[a.category] ?? (a.kind === 'vehicule' ? 11 : 10)
    const liters = rate * usageOf(a) * (a.kind === 'vehicule' ? 0.01 : 1) * yearShare
    return { a, liters }
  })
  const fuelScale = cfg.fuelTarget / theoretical.reduce((t, x) => t + x.liters * FUEL_PRICE[x.a.fuel], 0)
  theoretical.forEach(({ a, liters }, ai) => {
    const total = liters * fuelScale
    const size = FILL_SIZE[a.category] ?? (a.kind === 'vehicule' ? 60 : 150)
    const n = Math.max(2, Math.round(total / size))
    const price = FUEL_PRICE[a.fuel]
    for (let k = 0; k < n; k++) {
      const offset = Math.max(1, Math.round(daysYtd - ((k + 0.15 + rnd() * 0.7) / n) * (daysYtd - 1)))
      const qty = Math.max(1, Math.round((total / n) * (0.85 + rnd() * 0.3)))
      fuelRaw.push({
        id: '',
        date: ago(offset),
        assetId: a.id,
        category: 'Carburant',
        supplier: FUEL_STATIONS[(ai + k) % FUEL_STATIONS.length],
        quantity: qty,
        unitPrice: price,
        amount: qty * price,
        status: offset < 4 && k % 2 === 0 ? 'attente' : 'valide',
        receipt: rnd() > 0.06,
        invoiceRef: `BC-${String(int(10000, 99999))}`,
        description: `Approvisionnement ${a.fuel.toLowerCase()}`,
      })
    }
  })
  // Anomalie de consommation illustrative sur VEH-0019 : pleins plus fréquents le mois dernier
  const anomaly = veh(19)
  for (let k = 0; k < 4; k++) {
    const offset = 8 + k * 6
    fuelRaw.push({
      id: '',
      date: ago(offset),
      assetId: anomaly.id,
      category: 'Carburant',
      supplier: FUEL_STATIONS[k % FUEL_STATIONS.length],
      quantity: 70,
      unitPrice: FUEL_PRICE[anomaly.fuel],
      amount: 70 * FUEL_PRICE[anomaly.fuel],
      status: 'valide',
      receipt: k !== 2,
      invoiceRef: `BC-${String(int(10000, 99999))}`,
      description: 'Approvisionnement complémentaire',
    })
  }

  // Compteurs aux pleins : déduits des litres et d'une consommation de référence par catégorie (L/100 km ou L/h)
  assets.forEach((a) => {
    const rate = FUEL_RATE[a.category] ?? (a.kind === 'vehicule' ? 11 : 10)
    const list = fuelRaw.filter((e) => e.assetId === a.id).sort((x, y) => x.date.localeCompare(y.date))
    let m = (a.kind === 'vehicule' ? (a.mileage ?? 0) : (a.hours ?? 0)) - int(0, a.kind === 'vehicule' ? 300 : 12)
    for (let k = list.length - 1; k >= 0; k--) {
      list[k].meter = Math.max(0, Math.round(m))
      const prev = list[k - 1]
      if (!prev) break
      const efficiency = prev.description === 'Approvisionnement complémentaire' ? 0.4 : 0.92 + rnd() * 0.16
      m -= ((prev.quantity ?? 0) / rate) * (a.kind === 'vehicule' ? 100 : 1) * efficiency
    }
  })

  // Maintenance
  const maintRaw: Expense[] = []
  const heavy = new Set([veh(8).id, veh(12).id, eqp(1).id])
  assets.forEach((a) => {
    const n = Math.max(1, Math.round(((heavy.has(a.id) ? 7 : int(1, 4)) * daysYtd) / 300))
    for (let k = 0; k < n; k++) {
      const r = rnd()
      let acc = 0
      let cat: ExpenseCategory = 'Réparation'
      for (const [c, s] of MAINT_SHARE) {
        acc += s
        if (r <= acc) {
          cat = c
          break
        }
      }
      const offset = int(3, daysYtd)
      const weight = (a.kind === 'equipement' ? 2.2 : a.category === 'Camion' ? 2 : a.category === 'Moto' ? 0.2 : 1) * (heavy.has(a.id) ? 3.5 : 1)
      maintRaw.push({
        id: '',
        date: ago(offset),
        assetId: a.id,
        category: cat,
        supplier: cat === 'Pneumatiques' || cat === 'Batterie' ? 'Pneus & Services' : a.kind === 'equipement' ? 'Centre Technique Ouaga' : pick(GARAGES.slice(0, 3)).name,
        amount: Math.round((40_000 + rnd() * 160_000) * weight),
        status: offset < 6 && k % 2 === 0 ? 'attente' : 'valide',
        receipt: rnd() > 0.08,
        invoiceRef: `FAC-${String(int(1000, 9999))}`,
        description:
          cat === 'Entretien préventif' ? 'Vidange et remplacement des filtres' : cat === 'Pneumatiques' ? 'Remplacement de pneumatiques' : cat === 'Batterie' ? 'Remplacement batterie' : cat === 'Pièces détachées' ? 'Achat de pièces' : 'Réparation mécanique',
      })
    }
  })

  // --- Ordres de réparation (scénarios)
  const g = (i: number) => GARAGES[i].id
  const managers = drivers.slice(0, 4).map((d) => d.name)
  const mk = (
    n: number,
    a: Asset,
    status: RepairOrder['status'],
    daysAgo: number,
    description: string,
    urgency: RepairOrder['urgency'],
    garage: number,
    estimate: number,
    quote: number | undefined,
    approved: number | undefined,
    invoiced: number | undefined,
    parts: RepairOrder['parts'],
    labor: number,
    steps: [string, number][],
  ): RepairOrder => ({
    id: `OR-${now.getUTCFullYear()}-${String(n).padStart(3, '0')}`,
    assetId: a.id,
    date: ago(daysAgo),
    declarant: drivers[(n * 5) % drivers.length].name,
    description,
    urgency,
    garageId: g(garage),
    status,
    estimate,
    quote,
    approved,
    invoiced,
    labor,
    parts,
    delayDays: GARAGES[garage].avgDelay + 1,
    history: steps.map(([label, d], i) => ({ date: ago(d), label, by: i === 0 ? drivers[(n * 5) % drivers.length].name : managers[i % managers.length] })),
  })
  const gar = (a: Asset) => (a.kind === 'equipement' ? (a.category === 'Groupe électrogène' ? 5 : 3) : a.category === 'Camion' ? 3 : 0)

  const repairs: RepairOrder[] = [
    mk(41, veh(3), 'validation', 3, 'Bruit au niveau de l’embrayage, patinage en côte', 'haute', 0, 420_000, 485_000, undefined, undefined, [{ partId: 'PRT-15', qty: 1 }], 140_000, [['Panne déclarée', 3], ['Diagnostic réalisé : kit d’embrayage usé', 2], ['Devis reçu du Garage Wendpanga', 1], ['Devis soumis à validation financière', 1]]),
    mk(42, veh(15), 'validation', 4, 'Climatisation inopérante et ventilateur bruyant', 'normale', 1, 250_000, 312_000, undefined, undefined, [], 95_000, [['Panne déclarée', 4], ['Diagnostic réalisé', 3], ['Devis reçu d’Auto Service du Faso', 2], ['Devis soumis à validation', 2]]),
    mk(38, veh(8), 'en_cours', 9, 'Fuite d’huile moteur et joint de culasse à vérifier', 'haute', 0, 650_000, 720_000, 720_000, undefined, [{ partId: 'PRT-10', qty: 1 }, { partId: 'PRT-01', qty: 1 }], 260_000, [['Panne déclarée', 9], ['Diagnostic réalisé', 8], ['Devis reçu', 7], ['Devis approuvé', 6], ['Réparation démarrée', 5]]),
    mk(35, veh(12), 'termine', 14, 'Amortisseurs arrière défectueux (récidive)', 'normale', 2, 180_000, 210_000, 210_000, 268_000, [{ partId: 'PRT-16', qty: 2 }], 70_000, [['Panne déclarée', 14], ['Devis reçu', 12], ['Devis approuvé', 11], ['Réparation démarrée', 9], ['Travaux terminés — facture supérieure au devis', 1]]),
    mk(36, eqp(3), 'reception', 12, a3Desc(eqp(3)), 'haute', gar(eqp(3)), 900_000, 1_150_000, 1_150_000, 1_385_000, [{ partId: 'PRT-04', qty: 2 }, { partId: 'PRT-11', qty: 1 }], 380_000, [['Panne déclarée', 12], ['Diagnostic réalisé', 11], ['Devis reçu', 10], ['Devis approuvé', 9], ['Réparation démarrée', 7], ['Travaux terminés, en attente de réception', 1]]),
    mk(43, veh(21), 'diagnostic', 2, 'Voyant moteur allumé, perte de puissance', 'normale', 0, 150_000, undefined, undefined, undefined, [], 0, [['Panne déclarée', 2], ['Véhicule déposé au garage pour diagnostic', 1]]),
    mk(44, veh(30), 'soumis', 9, 'Choc avant après sortie de route, radiateur endommagé', 'critique', 2, 1_200_000, undefined, undefined, undefined, [], 0, [['Panne déclarée — véhicule immobilisé', 9]]),
    mk(29, veh(12), 'cloture', 52, 'Amortisseurs arrière bruyants', 'normale', 2, 160_000, 175_000, 175_000, 175_000, [{ partId: 'PRT-16', qty: 2 }], 55_000, [['Panne déclarée', 52], ['Devis approuvé', 50], ['Réparation terminée', 47], ['Ordre clôturé', 45]]),
    mk(31, veh(5), 'refuse', 30, 'Remplacement complet de la sellerie', 'faible', 1, 600_000, 780_000, undefined, undefined, [], 200_000, [['Demande déclarée', 30], ['Devis reçu', 28], ['Devis refusé : intervention non prioritaire', 27]]),
    mk(27, veh(40), 'cloture', 70, 'Remplacement des plaquettes et disques avant', 'normale', 1, 140_000, 152_000, 152_000, 150_000, [{ partId: 'PRT-09', qty: 1 }], 45_000, [['Panne déclarée', 70], ['Devis approuvé', 69], ['Réparation terminée', 67], ['Ordre clôturé', 66]]),
    mk(45, veh(2), 'brouillon', 0, 'Contrôle du train avant avant mission longue distance', 'faible', 0, 90_000, undefined, undefined, undefined, [], 0, [['Brouillon créé', 0]]),
    mk(33, veh(26), 'approuve', 5, 'Remplacement des quatre pneumatiques', 'normale', 4, 470_000, 472_000, 472_000, undefined, [{ partId: 'PRT-07', qty: 4 }], 20_000, [['Demande déclarée', 5], ['Devis reçu', 4], ['Devis approuvé', 3]]),
  ]
  // Factures des ordres terminés ou clôturés → dépenses rattachées
  repairs
    .filter((r) => r.invoiced && (r.status === 'cloture' || r.status === 'termine' || r.status === 'reception'))
    .forEach((r) => {
      const garage = GARAGES.find((x) => x.id === r.garageId)
      maintRaw.push({
        id: '',
        date: r.history[r.history.length - 1].date,
        assetId: r.assetId,
        category: 'Réparation',
        supplier: garage?.name ?? '—',
        amount: r.invoiced ?? 0,
        status: r.status === 'cloture' ? 'valide' : 'attente',
        receipt: true,
        invoiceRef: `FAC-${r.id.slice(-3)}${int(10, 99)}`,
        description: r.description,
        repairId: r.id,
      })
    })
  const linked = maintRaw.filter((e) => e.repairId)
  const free_ = maintRaw.filter((e) => !e.repairId)
  const linkedSum = linked.reduce((s, e) => s + e.amount, 0)
  const freeSum = free_.reduce((s, e) => s + e.amount, 0)
  const mScale = (cfg.maintenanceTarget - linkedSum) / freeSum
  free_.forEach((e) => (e.amount = Math.round((e.amount * mScale) / 500) * 500))

  // Autres dépenses : assurance, visite technique, péages
  const otherRaw: Expense[] = []
  assets.forEach((a, i) => {
    if (a.kind === 'vehicule' && i % 3 === 0) {
      otherRaw.push({ id: '', date: ago(int(10, daysYtd)), assetId: a.id, category: 'Assurance', supplier: 'Assurances Sahel Démo', amount: Math.round((a.acquisitionValue * 0.018) / 500) * 500, status: 'valide', receipt: true, invoiceRef: `POL-${int(1000, 9999)}`, description: 'Prime d’assurance annuelle' })
    }
    if (a.kind === 'vehicule' && i % 4 === 1) {
      otherRaw.push({ id: '', date: ago(int(10, daysYtd)), assetId: a.id, category: 'Visite technique', supplier: 'Centre de contrôle technique (démo)', amount: a.category === 'Camion' ? 32_000 : 15_500, status: 'valide', receipt: true, invoiceRef: `VT-${int(1000, 9999)}`, description: 'Visite technique périodique' })
    }
    if (a.category === 'Camion' || (a.kind === 'vehicule' && i % 5 === 2)) {
      for (let k = 0; k < 3; k++) otherRaw.push({ id: '', date: ago(int(2, daysYtd)), assetId: a.id, category: 'Péages et déplacements', supplier: 'Péage / frais de mission', amount: int(2, 12) * 1_000, status: 'valide', receipt: rnd() > 0.2, invoiceRef: `PG-${int(1000, 9999)}`, description: 'Péages et frais de route' })
    }
  })
  otherRaw.push({ id: '', date: ago(2), assetId: veh(17).id, category: 'Autres dépenses', supplier: 'Dépannage Express (démo)', amount: 85_000, status: 'attente', receipt: true, invoiceRef: 'REM-0412', description: 'Remorquage vers le garage' })

  // Compteurs des autres dépenses : interpolés sur la chronologie des pleins de l'actif
  ;[...maintRaw, ...otherRaw].forEach((e) => {
    const a = assets.find((x) => x.id === e.assetId)!
    const pts = fuelRaw.filter((f) => f.assetId === e.assetId && f.meter !== undefined).sort((x, y) => x.date.localeCompare(y.date))
    if (pts.length < 2) return
    const t = (iso: string) => new Date(iso).getTime()
    const first = pts[0]
    const last = pts[pts.length - 1]
    const perMs = ((last.meter ?? 0) - (first.meter ?? 0)) / Math.max(DAY, t(last.date) - t(first.date))
    const next = pts.find((f) => f.date >= e.date)
    const prev = [...pts].reverse().find((f) => f.date <= e.date)
    const v = prev && next && prev !== next ? (prev.meter ?? 0) + (((next.meter ?? 0) - (prev.meter ?? 0)) * (t(e.date) - t(prev.date))) / Math.max(1, t(next.date) - t(prev.date)) : (prev ?? next ?? last).meter! + perMs * (t(e.date) - t((prev ?? next ?? last).date))
    e.meter = Math.max(0, Math.min(a.kind === 'vehicule' ? (a.mileage ?? 0) : (a.hours ?? 0), Math.round(v)))
  })

  ;[...fuelRaw, ...maintRaw, ...otherRaw]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((e) => {
      e.id = expId()
      expenses.push(e)
    })

  // --- Pièces
  const parts: Part[] = PARTS_BASE.map((p, i) => ({ ...p, id: `PRT-${String(i + 1).padStart(2, '0')}`, qty: PART_QTY[i] }))

  // --- Documents
  const documents: AssetDocument[] = []
  let docSeq = 1
  const docId = () => `DOC-${String(docSeq++).padStart(4, '0')}`
  assets.forEach((a, i) => {
    if (a.kind === 'vehicule') {
      documents.push({ id: docId(), assetId: a.id, type: 'Carte grise', issued: a.acquisitionDate, missing: i === 44 })
      const insIssued = ago(int(40, 330))
      documents.push({ id: docId(), assetId: a.id, type: 'Assurance', issued: insIssued, expires: addDays(insIssued, 365) })
      const vtIssued = ago(int(20, 170))
      documents.push({ id: docId(), assetId: a.id, type: 'Visite technique', issued: vtIssued, expires: addDays(vtIssued, 180) })
    } else {
      const insIssued = ago(int(40, 330))
      documents.push({ id: docId(), assetId: a.id, type: 'Assurance', issued: insIssued, expires: addDays(insIssued, 365) })
    }
    documents.push({ id: docId(), assetId: a.id, type: "Facture d'achat", issued: a.acquisitionDate, missing: i % 17 === 6 })
    if (now.getUTCFullYear() - a.year <= 2) documents.push({ id: docId(), assetId: a.id, type: 'Garantie', issued: a.acquisitionDate, expires: addDays(a.acquisitionDate, 3 * 365) })
  })
  // Échéances imposées : 3 assurances bientôt échues, 2 expirées, 1 visite technique expirée
  const ins = documents.filter((d) => d.type === 'Assurance')
  const expireSoon = [ins[6], ins[13], ins[27]]
  expireSoon.forEach((d, i) => {
    d.expires = ahead(5 + i * 7)
    d.issued = addDays(d.expires, -365)
  })
  ins.forEach((d) => {
    if (!expireSoon.includes(d) && d.expires && new Date(d.expires).getTime() < now.getTime() + 30 * DAY) {
      d.expires = ahead(int(45, 300))
      d.issued = addDays(d.expires, -365)
    }
  })
  ;[ins[19], ins[33]].forEach((d, i) => {
    d.expires = ago(3 + i * 9)
    d.issued = addDays(d.expires, -365)
  })
  documents
    .filter((d) => d.type === 'Visite technique')
    .forEach((d, i) => {
      if (d.expires && new Date(d.expires).getTime() < now.getTime() + 30 * DAY && i !== 10) {
        d.expires = ahead(int(40, 170))
        d.issued = addDays(d.expires, -180)
      }
      if (i === 10) {
        d.expires = ago(12)
        d.issued = addDays(d.expires, -180)
      }
    })
  repairs
    .filter((r) => r.status === 'cloture')
    .forEach((r) => documents.push({ id: docId(), assetId: r.assetId, type: 'Facture de réparation', issued: r.history[r.history.length - 1].date }))
  documents.push({ id: docId(), assetId: veh(1).id, type: 'Rapport de maintenance', issued: veh(1).lastServiceDate })
  documents.push({ id: docId(), assetId: eqp(1).id, type: 'Contrat', issued: ago(200), expires: ahead(165) })

  // --- Maintenance planifiée
  const maintenance: MaintenanceTask[] = []
  let mtSeq = 1
  const mtId = () => `MNT-${String(mtSeq++).padStart(4, '0')}`
  assets.forEach((a, i) => {
    const isVeh = a.kind === 'vehicule'
    maintenance.push({
      id: mtId(),
      assetId: a.id,
      type: isVeh ? 'Vidange et filtres' : 'Entretien périodique',
      trigger: 'date',
      dueDate: a.lastServiceDate,
      dueMeter: isVeh ? (a.nextServiceKm ?? 0) - 10_000 : (a.nextServiceHours ?? 0) - 250,
      responsible: drivers[i % 4].name,
      status: 'realise',
      doneDate: a.lastServiceDate,
      cost: isVeh ? (a.category === 'Moto' ? 12_000 : a.category === 'Camion' ? 185_000 : 65_000) : 145_000,
    })
    maintenance.push({
      id: mtId(),
      assetId: a.id,
      type: isVeh ? (i % 5 === 0 ? 'Révision générale' : 'Vidange et filtres') : i % 2 ? 'Entretien 250 h' : 'Révision annuelle',
      trigger: isVeh ? (i % 5 === 0 ? 'date' : 'km') : 'heures',
      dueDate: a.nextServiceDate,
      dueMeter: isVeh ? a.nextServiceKm : a.nextServiceHours,
      responsible: drivers[i % 4].name,
      status: a.id === eqp(Math.min(6, cfg.equipments)).id || a.id === veh(26).id ? 'en_cours' : 'planifie',
      cost: isVeh ? (a.category === 'Moto' ? 12_000 : a.category === 'Camion' ? 195_000 : 70_000) : 160_000,
    })
  })

  // --- Incidents
  const places = ['Route nationale 3, sortie Ouaga', 'Boulevard des Tensoba', 'Chantier — zone de terrassement', 'Avenue Kwame Nkrumah', 'Route de Pô, PK 42', 'Dépôt — aire de stationnement']
  const incidents: Incident[] = [
    { id: 'INC-0018', assetId: veh(30).id, date: ago(9), place: places[4], type: 'Accident', description: 'Sortie de route sans blessé, face avant endommagée', severity: 'grave', status: 'en_traitement', cost: 1_200_000, repairId: repairs[6].id, history: [{ date: ago(9), label: 'Incident déclaré', by: drivers[7].name }, { date: ago(8), label: 'Déclaration transmise à l’assureur (simulation)', by: managers[0] }] },
    { id: 'INC-0017', assetId: veh(41).id, date: ago(5), place: places[0], type: 'Panne majeure', description: 'Boîte de vitesses bloquée, véhicule remorqué', severity: 'grave', status: 'ouvert', cost: 950_000, history: [{ date: ago(5), label: 'Incident déclaré', by: drivers[11].name }] },
    { id: 'INC-0016', assetId: veh(17).id, date: ago(3), place: places[1], type: 'Immobilisation', description: 'Démarrage impossible, faisceau électrique endommagé', severity: 'moderee', status: 'ouvert', cost: 180_000, history: [{ date: ago(3), label: 'Incident déclaré', by: drivers[13].name }] },
    { id: 'INC-0015', assetId: eqp(Math.min(9, cfg.equipments)).id, date: ago(6), ...(eqp(Math.min(9, cfg.equipments)).category === 'Groupe électrogène' ? { place: 'Site d’installation du groupe', type: 'Panne majeure' as const, description: 'Surchauffe de l’alternateur, arrêt de sécurité en charge' } : { place: places[2], type: 'Incident de chantier' as const, description: 'Flexible hydraulique rompu en cours d’utilisation' }), severity: 'moderee', status: 'en_traitement', cost: 420_000, history: [{ date: ago(6), label: 'Incident déclaré', by: drivers[15].name }, { date: ago(5), label: 'Équipement mis en sécurité', by: managers[2] }] },
    { id: 'INC-0014', assetId: veh(6).id, date: ago(18), place: places[3], type: 'Dommage', description: 'Rétroviseur arraché en stationnement', severity: 'mineure', status: 'clos', cost: 45_000, history: [{ date: ago(18), label: 'Incident déclaré', by: drivers[9].name }, { date: ago(12), label: 'Incident clos', by: managers[0] }] },
    { id: 'INC-0013', assetId: veh(10).id, date: ago(25), place: places[4], type: 'Crevaison', description: 'Crevaison pneu arrière droit', severity: 'mineure', status: 'clos', cost: 12_000, history: [{ date: ago(25), label: 'Incident déclaré', by: drivers[10].name }, { date: ago(25), label: 'Incident clos', by: managers[1] }] },
    { id: 'INC-0012', assetId: veh(12).id, date: ago(14), place: places[5], type: 'Panne majeure', description: 'Amortisseurs arrière à nouveau défaillants', severity: 'moderee', status: 'en_traitement', cost: 268_000, repairId: repairs[3].id, history: [{ date: ago(14), label: 'Incident déclaré', by: drivers[12].name }] },
    { id: 'INC-0011', assetId: veh(33).id, date: ago(40), place: places[0], type: 'Accident', description: 'Accrochage léger, pare-chocs arrière', severity: 'mineure', status: 'clos', cost: 95_000, history: [{ date: ago(40), label: 'Incident déclaré', by: drivers[14].name }, { date: ago(30), label: 'Incident clos', by: managers[0] }] },
  ]

  longImmob.forEach((a, i) =>
    incidents.push({ id: `INC-00${String(9 - i).padStart(2, '0')}`, assetId: a.id, date: a.statusSince, place: ['Garage privé — Gounghin', 'Garage privé — Tampouy', 'Garage privé — Dassasgho'][i], type: 'Immobilisation', description: ['Moteur hors service, devis de réparation supérieur à la valeur résiduelle', 'Boîte de vitesses en attente de pièces depuis plusieurs mois', 'Véhicule accidenté, carrosserie et train avant à reprendre'][i], severity: 'grave', status: 'ouvert', cost: [3_400_000, 1_850_000, 2_600_000][i], history: [{ date: a.statusSince, label: 'Véhicule déposé au garage', by: managers[1] }, { date: addDays(a.statusSince, 60), label: 'Relance du garage : aucune intervention engagée', by: managers[0] }] }),
  )

  // --- Missions
  const destinations = ['Koudougou', 'Bobo-Dioulasso', 'Kaya', 'Ouahigouya', 'Fada N’Gourma', 'Tenkodogo', 'Ziniaré', 'Manga', 'Réo', 'Dédougou']
  const reasons = ['Supervision de chantier', 'Livraison de matériaux', 'Mission administrative', 'Réunion régionale', 'Inspection technique', 'Transport d’équipe']
  const missions: Mission[] = []
  let msSeq = 1
  const msId = () => `MIS-${String(msSeq++).padStart(4, '0')}`
  assets
    .filter((a) => a.status === 'mission')
    .forEach((a, i) => {
      const start = ago(int(0, 2))
      missions.push({ id: msId(), requester: drivers[i % 4].name, assetId: a.id, destination: destinations[i % destinations.length], reason: reasons[i % reasons.length], start, end: addDays(start, int(1, 4)), status: 'en_cours', driverId: a.responsibleId, kmStart: a.mileage })
    })
  for (let i = 0; i < 4; i++) {
    const start = ahead(int(1, 9))
    missions.push({ id: msId(), requester: drivers[(i + 5) % drivers.length].name, destination: destinations[(i + 3) % destinations.length], reason: reasons[(i + 2) % reasons.length], start, end: addDays(start, int(1, 3)), status: 'demande' })
  }
  const pool = assets.filter((a) => a.status === 'disponible' && a.kind === 'vehicule' && a.id !== 'VEH-0001')
  for (let i = 0; i < 3; i++) {
    const a = pool[i]
    const start = ahead(int(2, 10))
    missions.push({ id: msId(), requester: drivers[(i + 8) % drivers.length].name, assetId: a.id, destination: destinations[(i + 6) % destinations.length], reason: reasons[(i + 4) % reasons.length], start, end: addDays(start, int(1, 3)), status: 'approuvee', driverId: drivers[(i + 20) % drivers.length].id })
  }
  for (let i = 0; i < 7; i++) {
    const a = pool[(i + 3) % pool.length]
    const start = ago(int(8, 60))
    const km = int(180, 900)
    missions.push({ id: msId(), requester: drivers[(i + 2) % drivers.length].name, assetId: a.id, destination: destinations[i % destinations.length], reason: reasons[i % reasons.length], start, end: addDays(start, int(1, 3)), status: i < 2 ? 'terminee' : 'cloturee', driverId: drivers[(i + 12) % drivers.length].id, kmStart: (a.mileage ?? 0) - km - int(100, 2000), kmEnd: (a.mileage ?? 0) - int(100, 2000) })
  }
  missions.forEach((m) => {
    if (m.status === 'en_cours' && m.driverId) {
      const d = drivers.find((x) => x.id === m.driverId)
      if (d) d.status = 'en_mission'
    }
  })
  drivers[drivers.length - 2].status = 'conge'

  // --- Activité récente
  const activity: Activity[] = [
    { id: 'ACT-12', date: ago(0.1), label: `Vidange enregistrée sur ${veh(1).id} — ${veh(1).brand} ${veh(1).model}`, kind: 'maintenance', link: `/parc/${veh(1).id}` },
    { id: 'ACT-11', date: ago(0.4), label: `Devis ${repairs[0].id} soumis à validation (485 000 FCFA)`, kind: 'repair', link: `/reparations/${repairs[0].id}` },
    { id: 'ACT-10', date: ago(1), label: `${veh(9).id} affecté — ${cfg.sites[2]}`, kind: 'assignment', link: `/parc/${veh(9).id}` },
    { id: 'ACT-09', date: ago(1.3), label: `Facture ajoutée pour ${repairs[3].id} — écart avec le devis`, kind: 'expense', link: `/reparations/${repairs[3].id}` },
    { id: 'ACT-08', date: ago(2), label: `Inspection réalisée sur ${eqp(1).id} — ${eqp(1).category}`, kind: 'inspection', link: `/equipements/${eqp(1).id}` },
    { id: 'ACT-07', date: ago(2.5), label: `${eqp(4).id} remis en service après entretien`, kind: 'service', link: `/equipements/${eqp(4).id}` },
    { id: 'ACT-06', date: ago(3), label: `Réparation approuvée : ${repairs[11].id} (pneumatiques)`, kind: 'repair', link: `/reparations/${repairs[11].id}` },
    { id: 'ACT-05', date: ago(5), label: `Panne majeure déclarée sur ${veh(41).id}`, kind: 'repair', link: `/incidents` },
  ]

  return {
    version: DATA_VERSION,
    settings: { profile, orgName: cfg.orgName, orgType: cfg.orgType },
    assets,
    drivers,
    assignments,
    expenses,
    repairs,
    garages: GARAGES.map((x) => ({ ...x })),
    parts,
    documents,
    incidents,
    missions,
    maintenance,
    rules: DEFAULT_RULES.map((r) => ({ ...r })),
    activity,
  }
}

function a3Desc(a: Asset) {
  if (a.category === 'Groupe électrogène') return 'Surchauffe moteur et arrêt en charge, régulateur à remplacer'
  return 'Fuite hydraulique sur vérin principal, perte de pression'
}
