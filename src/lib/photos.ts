// Photos d'illustration sur fond blanc (Wikimedia Commons, licences libres, détourées) : voir credits.json
import credits from '../assets/vehicles/credits.json'

const files = import.meta.glob('../assets/vehicles/*.webp', { eager: true, import: 'default' }) as Record<string, string>

export const PHOTOS: Record<string, string> = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]))

export interface PhotoCredit {
  file: string
  author: string
  license: string
  source: string
}
export const PHOTO_CREDITS = credits as Record<string, PhotoCredit>

// Photo par défaut d'une catégorie (actifs ajoutés pendant la démonstration)
const CATEGORY_PHOTO: Record<string, string> = {
  'Pick-up': 'hilux',
  '4x4': 'landcruiser',
  'Pick-up 4x4': 'lc79',
  Berline: 'corolla',
  SUV: 'fortuner',
  Minibus: 'hiace',
  Autobus: 'coaster',
  Fourgon: 'h1',
  Camion: 'howo',
  'Camion-benne': 'howo',
  'Camion-citerne': 'citerne',
  'Camion-grue': 'grue',
  'Porte-char': 'portechar',
  'Camion atelier': 'atelier',
  Bétonnière: 'betonniere',
  Répandeuse: 'repandeuse',
  Moto: 'moto',
  'Groupe électrogène': 'groupe',
  Bulldozer: 'bulldozer',
  Niveleuse: 'niveleuse',
  Compacteur: 'compacteur',
  'Rouleau tandem': 'tandem',
  'Rouleau pneumatique': 'pneu',
  Excavatrice: 'excavatrice',
  Chargeuse: 'chargeuse',
  'Chargeuse-pelleteuse': 'tractopelle',
  Finisseur: 'finisseur',
  Balayeuse: 'balayeuse',
  Foreuse: 'foreuse',
  Compresseur: 'compresseur',
  Pompe: 'pompe',
  'Tour d’éclairage': 'eclairage',
  Recycleuse: 'recycleuse',
}

export const photoKey = (a: { photo?: string; category: string }) => (a.photo && PHOTOS[a.photo] ? a.photo : CATEGORY_PHOTO[a.category])
export const photoFor = (a: { photo?: string; category: string }) => PHOTOS[photoKey(a) ?? '']
