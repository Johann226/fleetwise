import { Link } from 'react-router-dom'
import { clsx } from 'clsx'
import { QrCode } from 'lucide-react'
import type { RepairOrder } from '../../data/types'
import { useStore } from '../../store/store'
import { Button, Card, CardHeader, PageHeader } from '../../components/ui'
import { RepairBadge } from '../../components/common'
import { fcfa, fmtDate } from '../../lib/format'
import { visibleRepairs } from '../../lib/access'
import { garageName } from '../../lib/selectors'
import { pendingSupplement } from '../../lib/workflow'
import { TaskInbox } from '../../components/tasks'

const BUCKETS: { key: string; title: string; hint: string; tone: string; test: (r: RepairOrder) => boolean }[] = [
  { key: 'rec', title: 'Véhicules à réceptionner', hint: 'Dossiers confiés, véhicule attendu', tone: 'border-t-blue-500', test: (r) => r.status === 'confie' },
  { key: 'diag', title: 'À diagnostiquer', hint: 'Véhicule reçu', tone: 'border-t-blue-500', test: (r) => r.status === 'diagnostic' && !r.diagnosis },
  { key: 'quote', title: 'Devis à préparer', hint: 'Diagnostic fait ou modification demandée', tone: 'border-t-indigo-500', test: (r) => (r.status === 'diagnostic' && !!r.diagnosis) || r.status === 'devis_recu' },
  { key: 'wait', title: 'Devis soumis', hint: 'En attente de la décision du responsable', tone: 'border-t-amber-500', test: (r) => r.status === 'validation' },
  { key: 'ok', title: 'Travaux autorisés', hint: 'Devis approuvé : à démarrer', tone: 'border-t-emerald-500', test: (r) => r.status === 'approuve' },
  { key: 'run', title: 'Travaux en cours', hint: '', tone: 'border-t-indigo-500', test: (r) => r.status === 'en_cours' && !r.waitingParts && !pendingSupplement(r) },
  { key: 'sup', title: 'Supplément en attente d’accord', hint: 'Ne pas réaliser avant la décision', tone: 'border-t-amber-500', test: (r) => r.status === 'en_cours' && !!pendingSupplement(r) },
  { key: 'parts', title: 'En attente de pièces', hint: '', tone: 'border-t-amber-500', test: (r) => r.status === 'en_cours' && !!r.waitingParts },
  { key: 'done', title: 'Terminés, en attente de réception', hint: 'Facture transmise', tone: 'border-t-amber-500', test: (r) => r.status === 'reception' },
  { key: 'closed', title: 'Clôturés', hint: 'Réception validée', tone: 'border-t-slate-400', test: (r) => r.status === 'cloture' },
  { key: 'ko', title: 'Refusés ou annulés', hint: '', tone: 'border-t-red-500', test: (r) => r.status === 'refuse' || r.status === 'annule' },
]

export default function GarageHome() {
  const { state } = useStore()
  const sess = state.session!
  const mine = visibleRepairs(state, sess).slice().sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      <PageHeader
        title={garageName(state, sess.garageId)}
        description="Dossiers confiés à votre garage. Vous voyez uniquement les informations nécessaires à l’intervention ; l’approbation des devis appartient toujours au responsable du véhicule."
        actions={
          <Link to="/garage/qr">
            <Button variant="primary" icon={QrCode}>
              Retrouver un véhicule (QR)
            </Button>
          </Link>
        }
      />
      <TaskInbox title="À faire par le garage" limit={5} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {BUCKETS.map((b) => {
          const list = mine.filter(b.test)
          return (
            <Card key={b.key} className={clsx('border-t-4', b.tone, b.key === 'closed' || b.key === 'ko' ? 'opacity-90' : '')}>
              <CardHeader title={`${b.title} (${list.length})`} subtitle={b.hint || undefined} />
              <ul className="divide-y divide-line">
                {list.slice(0, b.key === 'closed' ? 4 : 8).map((r) => {
                  const v = state.assets.find((a) => a.id === r.assetId)
                  return (
                    <li key={r.id}>
                      <Link to={`/reparations/${r.id}`} className="block px-3 py-2.5 hover:bg-slate-50">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-800">{r.id}</span>
                          <span className="text-xs text-slate-500">{fmtDate(r.date)}</span>
                        </div>
                        <div className="truncate text-xs text-slate-600">
                          {v?.plate} · {v?.brand} {v?.model}
                        </div>
                        <div className="truncate text-xs text-slate-500">{r.description}</div>
                        {(r.quote !== undefined || r.invoiced !== undefined) && (
                          <div className="tnum mt-0.5 text-xs text-slate-600">
                            {r.invoiced !== undefined ? `Facturé ${fcfa(r.invoiced)}` : `Devis ${fcfa(r.quote ?? 0)}`}
                            {pendingSupplement(r) && <span className="font-medium text-amber-700"> · supplément {fcfa(pendingSupplement(r)!.amount)} en attente</span>}
                          </div>
                        )}
                      </Link>
                    </li>
                  )
                })}
                {!list.length && <li className="px-3 py-3 text-xs text-slate-400">Aucun dossier</li>}
              </ul>
            </Card>
          )
        })}
      </div>
      <Card className="mt-4">
        <CardHeader title="Historique des interventions" subtitle={`${mine.length} dossier(s) au total`} />
        <ul className="divide-y divide-line">
          {mine.slice(0, 12).map((r) => (
            <li key={r.id}>
              <Link to={`/reparations/${r.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                <span className="w-24 shrink-0 text-sm font-medium text-slate-800">{r.id}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-600">
                  {r.assetId} — {r.description}
                </span>
                <RepairBadge status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
