import { useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { CheckCircle2, ChevronLeft, ChevronRight, Compass, X } from 'lucide-react'
import { useStore } from '../store/store'
import { PROFILE_LABEL, PROFILE_OF, SCENARIO, isProfile, setGuide, useGuide } from '../lib/scenario'
import { ROLE_META } from '../lib/access'

/** Bandeau du parcours guidé : étape courante, profil attendu, bascule de profil en un clic. */
export function ScenarioBar({ dark }: { dark?: boolean }) {
  const { state, login } = useStore()
  const nav = useNavigate()
  const g = useGuide()
  if (!g.on) return null
  const st = SCENARIO[g.step]
  const done = st.done?.(state)
  const here = isProfile(state.session, st.profile)
  const go = () => {
    if (!here) login(PROFILE_OF[st.profile])
    nav(st.path)
  }
  const btn = clsx('grid size-8 shrink-0 place-items-center rounded-md disabled:opacity-30', dark ? 'hover:bg-white/10' : 'hover:bg-indigo-100')
  return (
    <div role="region" aria-label="Parcours de démonstration guidé" className={clsx('mb-4 rounded-lg px-3 py-2.5 ring-1 ring-inset print:hidden', dark ? 'bg-indigo-950 text-indigo-50 ring-indigo-400/30' : 'bg-indigo-50 text-indigo-950 ring-indigo-600/20')}>
      <div className="flex items-start gap-2">
        <Compass className="mt-1.5 size-4 shrink-0 opacity-70" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold tracking-wide uppercase opacity-80">
            <span>
              Parcours guidé · étape {g.step + 1}/{SCENARIO.length}
            </span>
            <span>· profil {PROFILE_LABEL[st.profile]}</span>
            {done && (
              <span className="inline-flex items-center gap-1 text-emerald-700 normal-case">
                <CheckCircle2 className="size-3.5" /> étape réalisée
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[13px] leading-snug sm:text-sm">{st.text}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button onClick={go} className={clsx('h-8 rounded-md px-3 text-xs font-medium', dark ? 'bg-white text-indigo-950 hover:bg-indigo-100' : 'bg-indigo-700 text-white hover:bg-indigo-800')}>
              {here ? 'Aller à l’écran de l’étape' : `Passer au profil ${PROFILE_LABEL[st.profile]} (${ROLE_META[PROFILE_OF[st.profile].role].short})`}
            </button>
            {done && g.step < SCENARIO.length - 1 && (
              <button onClick={() => setGuide({ step: g.step + 1 })} className="h-8 rounded-md px-3 text-xs font-medium underline-offset-2 hover:underline">
                Étape suivante →
              </button>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center">
          <button className={btn} disabled={g.step === 0} onClick={() => setGuide({ step: g.step - 1 })} aria-label="Étape précédente">
            <ChevronLeft className="size-4" />
          </button>
          <button className={btn} disabled={g.step === SCENARIO.length - 1} onClick={() => setGuide({ step: g.step + 1 })} aria-label="Étape suivante">
            <ChevronRight className="size-4" />
          </button>
          <button className={btn} onClick={() => setGuide({ on: false })} aria-label="Masquer le parcours guidé">
            <X className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
