import { useStore } from '../store/store'
import { Badge, Card, PageHeader } from '../components/ui'
import { ExportButton, Stat } from '../components/common'
import { fcfa, num1 } from '../lib/format'
import { garageStats, orgName } from '../lib/selectors'

export default function Garages() {
  const { state } = useStore()
  return (
    <>
      <PageHeader
        title="Garages autorisés"
        description="Prestataires enregistrés et validés par l’administrateur de la plateforme, avec les organisations pour lesquelles ils sont autorisés. Les statistiques sont calculées sur les dossiers réels de la démonstration."
        actions={<ExportButton filename="garages" headers={['Garage', 'Localisation', 'Téléphone', 'Validé', 'Organisations autorisées', 'Dossiers', 'Ouverts', 'Facturé (FCFA)', 'Factures > devis', 'Délai mesuré (j)']} rows={() => state.garages.map((g) => { const st = garageStats(g, state.repairs); return [g.name, g.location, g.phone, g.validated ? 'Oui' : 'Non', g.authorizedOrgIds.map((o) => orgName(state, o)).join(', '), st.count, st.open, st.invoiced, st.overruns, st.measuredDelay ? Math.round(st.measuredDelay) : ''] })} />}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {state.garages.map((g) => {
          const st = garageStats(g, state.repairs)
          return (
            <Card key={g.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{g.name}</div>
                  <div className="text-xs text-slate-500">
                    {g.location} · {g.phone}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{g.specialties.join(' · ')}</div>
                </div>
                {g.validated ? <Badge tone="green">Validé</Badge> : <Badge tone="orange">En attente de validation</Badge>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {g.authorizedOrgIds.length ? g.authorizedOrgIds.map((o) => <Badge key={o} tone="blue" dot={false}>{orgName(state, o)}</Badge>) : <span className="text-xs text-slate-400">Aucune organisation autorisée</span>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Dossiers" value={st.count} />
                <Stat label="Ouverts" value={st.open} />
                <Stat label="Facturé" value={fcfa(st.invoiced)} />
                <Stat label="Délai mesuré" value={st.measuredDelay ? `${num1(st.measuredDelay)} j` : '—'} tone={st.overruns ? 'orange' : undefined} />
              </div>
              {st.overruns > 0 && <p className="mt-2 text-xs text-amber-700">{st.overruns} facture(s) supérieure(s) au devis initial.</p>}
            </Card>
          )
        })}
      </div>
    </>
  )
}
