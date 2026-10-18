// Parcours de démonstration guidé : 15 étapes à travers les profils, avec détection de l'étape réalisée.
import { useSyncExternalStore } from 'react'
import type { DemoState, Session } from '../data/types'
import { DEMO_PROFILES, RECEPTION_PROFILE, SCENARIO_VEHICLE } from '../data/demoData'

const V = SCENARIO_VEHICLE
const rep = (s: DemoState) => s.repairs.find((r) => r.assetId === V && r.requestedBy === 'U-020')

export interface ScenarioStep {
  /** Profil de démonstration (lettre), C2 = second responsable de la DRE-CN. */
  profile: 'A' | 'B' | 'C' | 'C2' | 'D' | 'E'
  text: string
  path: string
  done?: (s: DemoState) => boolean
}

export const SCENARIO: ScenarioStep[] = [
  { profile: 'A', path: `/parc/${V}`, text: `Ouvrir la fiche ${V} : propriétaire MI, aucune affectation, aucune action en attente.` },
  { profile: 'B', path: `/parc/${V}`, text: `« Proposer une affectation » à la DRE-CN : délégation de devis 250 000 FCFA, réparations payées et réceptionnées par le bénéficiaire.`, done: (s) => s.affectations.some((a) => a.vehicleId === V && a.status !== 'annulee' && a.status !== 'refusee') },
  { profile: 'C', path: '/a-traiter', text: '« À traiter » : accepter la proposition, puis faire l’état des lieux de remise (« Tout est conforme ») en désignant Rasmané Tapsoba responsable local.', done: (s) => s.assets.find((a) => a.id === V)?.holderOrgId === 'ORG-EDU' },
  { profile: 'C', path: `/parc/${V}`, text: 'Désigner Boukary Compaoré chauffeur autorisé (un chauffeur au permis expiré ne peut pas l’être).', done: (s) => !!s.assets.find((a) => a.id === V)?.authorizedDriverIds.includes('U-020') },
  { profile: 'D', path: '/chauffeur', text: `Choisir ${V}, contrôler les six points, puis démarrer le déplacement (destination, motif, nombre de passagers).`, done: (s) => s.trips.some((t) => t.vehicleId === V && t.driverId === 'U-020') },
  { profile: 'D', path: '/chauffeur', text: 'Terminer le déplacement : un kilométrage de retour inférieur au départ est refusé.', done: (s) => s.trips.some((t) => t.vehicleId === V && t.driverId === 'U-020' && t.status === 'terminee') },
  { profile: 'D', path: '/chauffeur', text: 'Déclarer une panne (gravité modérée). Le chauffeur ne peut plus repartir tant qu’un garage ne l’a pas prise en charge.', done: (s) => !!rep(s) },
  { profile: 'C', path: '/a-traiter', text: 'La panne apparaît dans « À traiter » : la confier au Garage Wendpanga.', done: (s) => !!rep(s)?.garageId },
  { profile: 'E', path: '/a-traiter', text: 'Réceptionner le véhicule, saisir le diagnostic, puis le devis détaillé (moins de 250 000 FCFA) et le soumettre. Le garage n’a aucun bouton d’approbation.', done: (s) => rep(s)?.quote !== undefined },
  { profile: 'C', path: '/a-traiter', text: 'Approuver le devis : le récapitulatif montre le montant, la délégation et l’organisation qui paiera.', done: (s) => !!rep(s)?.approvedBy },
  { profile: 'E', path: '/a-traiter', text: 'Démarrer les travaux. Un besoin non prévu apparaît : « Demander un supplément » avant de le réaliser (le nouveau total dépasse la délégation).', done: (s) => !!rep(s)?.supplements.length },
  { profile: 'B', path: '/a-traiter', text: 'Le nouveau total dépasse la délégation de la DRE-CN : seul le propriétaire peut autoriser le supplément. L’autoriser.', done: (s) => !!rep(s)?.supplements.some((x) => x.status !== 'demande') },
  { profile: 'E', path: '/a-traiter', text: 'Terminer les travaux : une facture supérieure au total autorisé est refusée ; facturer le montant autorisé.', done: (s) => ['reception', 'cloture'].includes(rep(s)?.status ?? '') },
  { profile: 'C2', path: '/a-traiter', text: 'Mariam Sawadogo a approuvé la dépense, elle ne peut pas réceptionner. Rasmané Tapsoba atteste le service fait : dossier clôturé, dépense imputée à la DRE-CN, véhicule remis en service.', done: (s) => rep(s)?.status === 'cloture' },
  { profile: 'A', path: `/parc/${V}`, text: `Fiche ${V} : historique complet (affectation, déplacement, panne, devis, supplément, facture, coûts, journal).` },
]

export const PROFILE_OF: Record<ScenarioStep['profile'], Session> = {
  A: DEMO_PROFILES[0],
  B: DEMO_PROFILES[1],
  C: DEMO_PROFILES[2],
  C2: RECEPTION_PROFILE,
  D: DEMO_PROFILES[3],
  E: DEMO_PROFILES[4],
}
export const PROFILE_LABEL: Record<ScenarioStep['profile'], string> = { A: 'A · Centrale', B: 'B · Propriétaire', C: 'C · Bénéficiaire (Mariam)', C2: 'C · Bénéficiaire (Rasmané)', D: 'D · Chauffeur', E: 'E · Garage' }

export const isProfile = (sess: Session | undefined, p: ScenarioStep['profile']) => {
  const x = PROFILE_OF[p]
  return !!sess && sess.userId === x.userId && sess.role === x.role
}

// ---------- État du parcours (préférence locale du navigateur, sans incidence sur les données) ----------
type Guide = { on: boolean; step: number }
const KEY = 'fleetwise-parcours'
let mem: Guide = (() => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Guide
  } catch {
    /* stockage indisponible */
  }
  return { on: false, step: 0 }
})()
const subs = new Set<() => void>()
export function setGuide(g: Partial<Guide>) {
  mem = { ...mem, ...g, step: Math.max(0, Math.min(SCENARIO.length - 1, g.step ?? mem.step)) }
  try {
    localStorage.setItem(KEY, JSON.stringify(mem))
  } catch {
    /* préférence non conservée */
  }
  subs.forEach((f) => f())
}
export const useGuide = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => mem,
  )
