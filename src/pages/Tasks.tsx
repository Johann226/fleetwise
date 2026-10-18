import { useState } from 'react'
import { useStore } from '../store/store'
import { Card, CardHeader, PageHeader } from '../components/ui'
import { TaskRow } from '../components/tasks'
import { buildTasks, taskLate } from '../lib/workflow'
import { ROLE_META } from '../lib/access'

type Filter = 'tout' | 'retard' | 'urgent'

/** Boîte de travail du profil : chaque tâche ouvre le dossier concerné sur l'action attendue. */
export default function Tasks() {
  const { state } = useStore()
  const sess = state.session!
  const [f, setF] = useState<Filter>('tout')
  const all = buildTasks(state, sess)
  const list = all.filter((t) => (f === 'retard' ? taskLate(t) : f === 'urgent' ? t.urgent : true))
  const central = sess.role === 'centrale'
  return (
    <>
      <PageHeader
        title={central ? 'Dossiers en retard' : 'À traiter'}
        description={central ? 'Supervision : les étapes qui dépassent leur délai attendu, et chez qui elles attendent. La direction centrale suit, elle ne décide pas à la place des organisations.' : `Ce qui attend une décision ou une action de votre part (${ROLE_META[sess.role].short}). Les tâches urgentes et en retard sont en tête.`}
      />
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filtrer les tâches">
        {(
          [
            ['tout', `Toutes (${all.length})`],
            ['retard', `En retard (${all.filter(taskLate).length})`],
            ['urgent', `Urgentes (${all.filter((t) => t.urgent).length})`],
          ] as [Filter, string][]
        ).map(([k, label]) => (
          <button key={k} onClick={() => setF(k)} aria-pressed={f === k} className={`h-8 rounded-full px-3 text-xs font-medium ring-1 ${f === k ? 'bg-ink-900 text-white ring-ink-900' : 'bg-white text-slate-600 ring-line hover:bg-slate-50'}`}>
            {label}
          </button>
        ))}
      </div>
      <Card>
        <CardHeader title={`${list.length} tâche${list.length > 1 ? 's' : ''}`} subtitle="Délais attendus de la démonstration : décision sur un devis 3 j, supplément 2 j, réception 2 j, proposition d’affectation 5 j" />
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((t) => (
              <TaskRow key={t.id} t={t} />
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-slate-500">{all.length ? 'Aucune tâche avec ce filtre.' : 'Rien n’attend votre action. Les nouvelles demandes apparaîtront ici.'}</p>
        )}
      </Card>
    </>
  )
}
