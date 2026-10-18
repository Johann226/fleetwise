import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { clsx } from 'clsx'
import { BadgeCheck, Clock, FileSignature, MapPin, Phone, Send, ShieldOff, Star, Wallet, Warehouse, Wrench } from 'lucide-react'
import type { Garage, RepairOrder } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, DL, Drawer, Empty, Field, Input, Kpi, Modal, PageHeader, Select, Tabs } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { ExportButton, RepairBadge, Stat } from '../components/common'
import { fcfa, fmtDate, num, num1 } from '../lib/format'
import { garageStats, repairOverrun } from '../lib/selectors'

export default function Garages() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const selected = state.garages.find((g) => g.id === params.get('id'))
  const stats = useMemo(() => new Map(state.garages.map((g) => [g.id, garageStats(g, state.repairs)])), [state.garages, state.repairs])
  const total = [...stats.values()].reduce((t, s) => t + s.invoiced, 0)

  return (
    <>
      <PageHeader
        title="Garages et prestataires"
        description="Réseau de prestataires fictifs : spécialités, agrément, délais, notes et montants facturés."
        actions={
          <ExportButton
            filename="garages"
            headers={['Garage', 'Localisation', 'Téléphone (fictif)', 'Spécialités', 'Agréé', 'Interventions', 'Délai moyen (j)', 'Note', 'Montant facturé (FCFA)']}
            rows={() => state.garages.map((g) => [g.name, g.location, g.phone, g.specialties.join(', '), g.validated ? 'Oui' : 'Non', stats.get(g.id)!.count, g.avgDelay, g.rating, stats.get(g.id)!.invoiced])}
          />
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Warehouse} label="Prestataires référencés" value={num(state.garages.length)} hint={`${state.garages.filter((g) => g.validated).length} agréés`} />
        <Kpi icon={Wrench} tone="indigo" label="Ordres en cours chez les garages" value={num([...stats.values()].reduce((t, s) => t + s.open, 0))} />
        <Kpi icon={Wallet} tone="blue" label="Montant facturé (ordres suivis)" value={fcfa(total)} />
        <Kpi icon={Star} tone="orange" label="Note moyenne" value={`${num1(state.garages.reduce((t, g) => t + g.rating, 0) / state.garages.length)} / 5`} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {state.garages.map((g) => {
          const s = stats.get(g.id)!
          return (
            <button key={g.id} onClick={() => setParams({ id: g.id })} className="text-left">
              <Card className="h-full p-4 transition hover:border-brand-500/40 hover:shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">{g.name}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="size-3" /> {g.location}
                    </div>
                  </div>
                  {g.validated ? <Badge tone="green">Agréé</Badge> : <Badge tone="orange">En cours d’agrément</Badge>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {g.specialties.map((x) => (
                    <span key={x} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                      {x}
                    </span>
                  ))}
                </div>
                <div className="tnum mt-3 grid grid-cols-4 gap-2 border-t border-line pt-3 text-center text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{s.count}</div>
                    <div className="text-slate-500">interv.</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">{g.avgDelay} j</div>
                    <div className="text-slate-500">délai</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-0.5 font-semibold text-slate-900">
                      {num1(g.rating)} <Star className="size-3 fill-amber-400 text-amber-400" />
                    </div>
                    <div className="text-slate-500">note</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">{s.invoiced >= 1_000_000 ? `${num1(s.invoiced / 1_000_000)} M` : `${num(s.invoiced / 1000)} k`}</div>
                    <div className="text-slate-500">FCFA</div>
                  </div>
                </div>
              </Card>
            </button>
          )
        })}
      </div>

      {selected && <GarageDrawer key={selected.id} g={selected} onClose={() => setParams({}, { replace: true })} />}
    </>
  )
}

function GarageDrawer({ g, onClose }: { g: Garage; onClose: () => void }) {
  const { state, updateGarage } = useStore()
  const toast = useToast()
  const [tab, setTab] = useState<'historique' | 'devis' | 'factures'>('historique')
  const [modal, setModal] = useState<'devis' | 'attribuer' | 'saisie' | null>(null)
  const s = garageStats(g, state.repairs)
  const rate = (n: number) => {
    updateGarage(g.id, { rating: n })
    toast.success(`${g.name} noté ${n}/5`)
  }
  return (
    <Drawer
      open
      onClose={onClose}
      title={g.name}
      subtitle={
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <MapPin className="size-3.5" /> {g.location}
          </span>
          <span className="flex items-center gap-1">
            <Phone className="size-3.5" /> {g.phone}
          </span>
        </span>
      }
      actions={
        <>
          <Button size="sm" icon={Send} onClick={() => setModal('devis')}>
            Demande de devis
          </Button>
          <Button size="sm" icon={Wrench} onClick={() => setModal('attribuer')}>
            Attribuer un ordre
          </Button>
          <Button size="sm" icon={FileSignature} onClick={() => setModal('saisie')}>
            Saisir un devis
          </Button>
          <Button
            size="sm"
            variant={g.validated ? 'danger' : 'success'}
            icon={g.validated ? ShieldOff : BadgeCheck}
            onClick={() => {
              updateGarage(g.id, { validated: !g.validated })
              toast.success(g.validated ? `${g.name} suspendu de la liste des prestataires agréés` : `${g.name} agréé`)
            }}
          >
            {g.validated ? 'Suspendre l’agrément' : 'Agréer'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Interventions" value={s.count} />
        <Stat label="Délai moyen" value={`${g.avgDelay} j`} />
        <Stat label="Délai mesuré" value={s.measuredDelay ? `${num1(s.measuredDelay)} j` : '—'} />
        <Stat label="Factures > devis" value={s.overruns} tone={s.overruns ? 'red' : undefined} />
      </div>
      <div className="mt-4">
        <DL
          items={[
            ['Spécialités', g.specialties.join(', ')],
            ['Catégories prises en charge', g.categories.join(', ')],
            ['Statut', g.validated ? 'Agréé' : 'En cours d’agrément'],
            ['Montant cumulé facturé', fcfa(s.invoiced)],
          ]}
        />
      </div>
      <div className="mt-4 flex items-center gap-2">
        <span className="text-xs text-slate-500">Noter le prestataire :</span>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => rate(n)} aria-label={`${n} sur 5`}>
            <Star className={clsx('size-5', n <= Math.round(g.rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
          </button>
        ))}
        <span className="tnum text-sm font-medium text-slate-700">{num1(g.rating)}</span>
      </div>

      <div className="mt-5">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'historique', label: 'Historique', count: s.list.length },
            { id: 'devis', label: 'Devis', count: s.quotes.length },
            { id: 'factures', label: 'Factures', count: s.list.filter((r) => r.invoiced !== undefined).length },
          ]}
        />
        <Card className="mt-3">
          {s.list.length === 0 ? (
            <Empty icon={Clock} title="Aucun ordre pour ce prestataire" text="Attribuez un ordre de réparation pour démarrer l’historique." />
          ) : (
            <DataTable
              rows={tab === 'historique' ? s.list : tab === 'devis' ? s.quotes : s.list.filter((r) => r.invoiced !== undefined)}
              rowKey={(r) => r.id}
              pageSize={8}
              columns={[
                { key: 'id', header: 'Ordre', render: (r) => <Link to={`/reparations/${r.id}`} className="font-medium text-brand-600 hover:underline">{r.id}</Link> },
                { key: 'asset', header: 'Actif', render: (r) => r.assetId },
                { key: 'date', header: 'Date', render: (r) => fmtDate(r.date) },
                ...(tab === 'historique'
                  ? [{ key: 'st', header: 'Statut', render: (r: RepairOrder) => <RepairBadge status={r.status} /> }]
                  : tab === 'devis'
                    ? [
                        { key: 'q', header: 'Devis', align: 'right' as const, render: (r: RepairOrder) => fcfa(r.quote ?? 0) },
                        { key: 'ap', header: 'Approuvé', align: 'right' as const, render: (r: RepairOrder) => (r.approved !== undefined ? fcfa(r.approved) : r.status === 'refuse' ? 'Refusé' : 'En attente') },
                      ]
                    : [
                        { key: 'inv', header: 'Facturé', align: 'right' as const, render: (r: RepairOrder) => fcfa(r.invoiced ?? 0) },
                        { key: 'gap', header: 'Écart', align: 'right' as const, render: (r: RepairOrder) => (repairOverrun(r) ? <span className="text-red-600">+{fcfa(repairOverrun(r))}</span> : '—') },
                      ]),
              ]}
            />
          )}
        </Card>
      </div>

      {modal && <GarageActionModal g={g} kind={modal} onClose={() => setModal(null)} />}
    </Drawer>
  )
}

function GarageActionModal({ g, kind, onClose }: { g: Garage; kind: 'devis' | 'attribuer' | 'saisie'; onClose: () => void }) {
  const { state, assignGarage, repairAction } = useStore()
  const toast = useToast()
  const candidates = state.repairs.filter((r) => (kind === 'saisie' ? ['soumis', 'diagnostic', 'devis_recu'].includes(r.status) && r.garageId === g.id : ['brouillon', 'soumis', 'diagnostic', 'devis_recu'].includes(r.status)))
  const [repairId, setRepairId] = useState(candidates[0]?.id ?? '')
  const [quote, setQuote] = useState('')
  const [labor, setLabor] = useState('')
  const title = kind === 'devis' ? 'Demander un devis' : kind === 'attribuer' ? 'Attribuer un ordre de réparation' : 'Saisir un devis reçu'
  const save = () => {
    if (!repairId) return toast.error('Sélectionnez un ordre.')
    if (kind === 'saisie') {
      const q = Number(quote)
      if (!q || q <= 0) return toast.error('Saisissez le montant du devis.')
      const r = state.repairs.find((x) => x.id === repairId)!
      toast.result(repairAction(repairId, { type: 'quote', quote: q, labor: Number(labor) || 0, parts: r.parts, garageId: g.id }))
    } else {
      assignGarage(repairId, g.id)
      toast.success(kind === 'devis' ? `Demande de devis enregistrée pour ${repairId} (aucun envoi réel)` : `${repairId} attribué à ${g.name}`)
    }
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={title} subtitle={`${g.name} — simulation, aucun message n’est envoyé`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save} disabled={!candidates.length}>Valider</Button></>}>
      {candidates.length ? (
        <div className="space-y-4">
          <Field label="Ordre de réparation">
            <Select value={repairId} onChange={(e) => setRepairId(e.target.value)}>
              {candidates.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.assetId} — {r.description}
                </option>
              ))}
            </Select>
          </Field>
          {kind === 'saisie' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Montant du devis (FCFA)">
                <Input type="number" min={0} value={quote} onChange={(e) => setQuote(e.target.value)} />
              </Field>
              <Field label="Dont main-d’œuvre (FCFA)">
                <Input type="number" min={0} value={labor} onChange={(e) => setLabor(e.target.value)} />
              </Field>
            </div>
          )}
        </div>
      ) : (
        <Empty title="Aucun ordre éligible" text={kind === 'saisie' ? 'Aucun ordre attribué à ce garage n’attend de devis.' : 'Aucun ordre en attente d’attribution.'} />
      )}
    </Modal>
  )
}
