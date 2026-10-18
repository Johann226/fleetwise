import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Inbox } from 'lucide-react'
import { useStore } from '../store/store'
import { Badge, Card, CardHeader } from './ui'
import { fmtDate } from '../lib/format'
import { buildTasks, since, taskAge, taskLate } from '../lib/workflow'
import type { Task } from '../lib/workflow'

const ageLabel = (d: number) => (d <= 0 ? 'aujourd’hui' : d === 1 ? 'depuis 1 jour' : `depuis ${d} jours`)

/** Délai d'une étape : âge, délai attendu et retard, en texte (pas seulement en couleur). */
export function Delay({ from, sla }: { from: string; sla?: number }) {
  const d = since(from)
  const late = sla !== undefined && d > sla
  return (
    <span className={clsx('inline-flex items-center gap-1 text-xs', late ? 'font-medium text-red-700' : 'text-slate-500')}>
      <Clock className="size-3" />
      {ageLabel(d)}
      {sla !== undefined && (late ? ` — en retard (délai attendu ${sla} j)` : ` · délai attendu ${sla} j`)}
    </span>
  )
}

/** « Prochaine action » d'un dossier : qui doit agir, quoi, depuis quand, et les boutons du profil actif. */
export function NextAction({ step, actions, info, closed }: { step?: { who: string; what: string; since: string; sla?: number }; actions: ReactNode[]; info?: string; closed?: string }) {
  if (!step && closed)
    return (
      <div className="mb-4 flex items-start gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700 ring-1 ring-line ring-inset">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {closed}
      </div>
    )
  if (!step) return null
  const mine = actions.length > 0
  return (
    <section aria-label="Prochaine action" className={clsx('mb-4 rounded-lg px-4 py-3 ring-1 ring-inset', mine ? 'bg-brand-50/60 ring-brand-500/30' : 'bg-white ring-line')}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{mine ? 'À vous d’agir' : 'Prochaine étape'}</span>
        <Delay from={step.since} sla={step.sla} />
      </div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{step.what}</div>
      <div className="text-xs text-slate-600">
        Responsable : <span className="font-medium">{step.who}</span>
      </div>
      {info && (
        <p className="mt-2 flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-800 ring-1 ring-amber-600/20 ring-inset">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {info}
        </p>
      )}
      {mine ? <div className="mt-3 flex flex-wrap gap-2">{actions}</div> : <p className="mt-2 text-xs text-slate-500">Aucune action ne vous est demandée sur ce dossier pour le moment.</p>}
    </section>
  )
}

export function TaskRow({ t, showVehicle = true }: { t: Task; showVehicle?: boolean }) {
  const late = taskLate(t)
  return (
    <li>
      <Link to={t.to} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 focus-visible:bg-slate-50">
        <span className={clsx('mt-1 size-2 shrink-0 rounded-full', t.urgent || late ? 'bg-red-500' : 'bg-amber-400')} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-900">{t.title}</span>
            {t.urgent && <Badge tone="red">Urgent</Badge>}
            {late && <Badge tone="red">En retard</Badge>}
          </span>
          {showVehicle && <span className="block truncate text-xs text-slate-600">{t.detail}</span>}
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
            <span>{t.ref}</span>
            <span>
              {ageLabel(taskAge(t))} ({fmtDate(t.since)})
              {t.sla !== undefined && ` · délai attendu ${t.sla} j`}
            </span>
          </span>
        </span>
        <span className="hidden shrink-0 items-center gap-1 self-center text-xs font-medium text-brand-600 sm:inline-flex">
          {t.action} <ArrowRight className="size-3.5" />
        </span>
      </Link>
    </li>
  )
}

/** Boîte « À traiter » : tâches unitaires du profil actif, urgentes et en retard d'abord. */
export function TaskInbox({ limit = 6, vehicleId, title = 'À traiter', compact }: { limit?: number; vehicleId?: string; title?: string; compact?: boolean }) {
  const { state } = useStore()
  const all = buildTasks(state, state.session).filter((t) => !vehicleId || t.vehicleId === vehicleId)
  const late = all.filter(taskLate).length
  if (compact && !all.length) return null
  return (
    <Card className="mb-4">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Inbox className="size-4 text-slate-500" /> {title} ({all.length})
          </span>
        }
        subtitle={all.length ? `${late ? `${late} en retard · ` : ''}chaque ligne ouvre directement le dossier et l’action attendue` : undefined}
        action={
          !vehicleId &&
          all.length > limit && (
            <Link to="/a-traiter" className="text-xs font-medium text-brand-600 hover:underline">
              Tout voir
            </Link>
          )
        }
      />
      {all.length ? (
        <ul className="divide-y divide-line">
          {all.slice(0, limit).map((t) => (
            <TaskRow key={t.id} t={t} showVehicle={!vehicleId} />
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 px-4 py-4 text-sm text-slate-500">
          <CheckCircle2 className="size-4 text-emerald-600" /> Rien n’attend votre action{vehicleId ? ' sur ce véhicule' : ''}.
        </p>
      )}
    </Card>
  )
}
