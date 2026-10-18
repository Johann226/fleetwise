import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { ArrowRight, Building2, HardHat, Landmark } from 'lucide-react'
import type { ProfileId } from '../data/types'
import { PROFILES } from '../data/demoData'
import { useStore } from '../store/store'
import { PHOTOS } from '../lib/photos'
import { num } from '../lib/format'

const KEY = 'fleetwise-accueil'
const META: Record<ProfileId, { icon: typeof Landmark; photo: string; pitch: string }> = {
  A: { icon: Landmark, photo: 'landcruiser', pitch: 'Véhicules administratifs affectés aux ministères, antennes régionales, immobilisations et réforme.' },
  C: { icon: HardHat, photo: 'bulldozer', pitch: 'Engins de terrassement et de bitumage par brigade : heures moteur, carburant, maintenance.' },
  B: { icon: Building2, photo: 'hilux', pitch: 'Entreprise de BTP : coûts, disponibilité des véhicules, chantiers et rentabilité.' },
}

export const welcomeSeen = () => {
  try {
    return !!localStorage.getItem(KEY)
  } catch {
    return true
  }
}

export function Welcome({ onClose }: { onClose: () => void }) {
  const { state, setProfile } = useStore()
  const nav = useNavigate()
  const [choice, setChoice] = useState<ProfileId>(state.settings.profile)
  const start = () => {
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* stockage indisponible : l'écran reviendra au prochain chargement */
    }
    if (choice !== state.settings.profile) setProfile(choice)
    onClose()
    nav('/')
  }
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-950/60 p-0 sm:items-center sm:p-6">
      <div role="dialog" aria-modal aria-labelledby="welcome-title" className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-xl bg-white shadow-2xl sm:rounded-xl">
        <div className="bg-ink-900 px-6 py-5 text-white">
          <div className="text-[11px] font-semibold tracking-wider text-amber-300 uppercase">Démonstration — données fictives</div>
          <h2 id="welcome-title" className="mt-1 text-lg font-semibold sm:text-xl">FLEETWISE · gestion intégrée des flottes et des équipements</h2>
          <p className="mt-1 hidden max-w-2xl text-sm text-slate-300 sm:block">Choisissez le scénario à présenter. Chaque scénario charge son propre parc, ses sites, ses dépenses et ses alertes. Vous pourrez en changer à tout moment dans les paramètres.</p>
        </div>
        <div className="grid grid-cols-1 min-h-0 auto-rows-max gap-3 overflow-y-auto p-4 sm:p-5 md:grid-cols-3">
          {(['A', 'C', 'B'] as ProfileId[]).map((p) => {
            const cfg = PROFILES[p]
            const m = META[p]
            return (
              <button key={p} onClick={() => setChoice(p)} className={clsx('flex overflow-hidden rounded-lg border text-left transition md:flex-col', choice === p ? 'border-brand-500 ring-2 ring-brand-500/25' : 'border-line hover:border-brand-500/40')}>
                <div className="aspect-[900/620] w-32 shrink-0 self-center border-line bg-white md:w-full md:border-b">{PHOTOS[m.photo] && <img src={PHOTOS[m.photo]} alt="" className="h-full w-full object-contain" />}</div>
                <div className="flex min-w-0 flex-1 flex-col p-3 md:p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <m.icon className="size-3.5" /> Scénario {p} · {cfg.orgType}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{cfg.orgName}</div>
                  <p className="mt-1.5 hidden flex-1 text-xs leading-relaxed text-slate-600 sm:block">{m.pitch}</p>
                  <div className="tnum mt-1.5 text-xs text-slate-500 md:mt-3">
                    {num(cfg.vehicles)} véhicules · {num(cfg.equipments)} équipements
                  </div>
                </div>
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-3 border-t border-line bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-slate-500">Scénarios de démonstration : ils ne signifient pas que les organisations citées ont adopté ou approuvé le produit. Aucune donnée réelle n’est utilisée.</p>
          <button onClick={start} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-ink-900 px-5 text-sm font-medium text-white hover:bg-ink-800">
            Commencer la démonstration <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
