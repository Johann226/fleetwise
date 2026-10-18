import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { clsx } from 'clsx'
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, Package, Wallet, Wrench } from 'lucide-react'
import type { Part } from '../data/types'
import { useStore } from '../store/store'
import { useToast } from '../components/toast'
import { Badge, Button, Card, CardHeader, Field, Input, Kpi, Modal, PageHeader, Select } from '../components/ui'
import { DataTable, FilterBar } from '../components/DataTable'
import { ExportButton, SearchInput } from '../components/common'
import { fcfa, fmtDateTime, num } from '../lib/format'

export default function Stocks() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const alertOnly = params.get('vue') === 'alerte'
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [depot, setDepot] = useState('')
  const [move, setMove] = useState<{ part: Part; dir: 'in' | 'out' } | null>(null)

  // Quantités réservées par des ordres approuvés ou en attente de validation (pas encore sorties du stock)
  const reserved = useMemo(() => {
    const m = new Map<string, number>()
    state.repairs.filter((r) => ['validation', 'approuve'].includes(r.status)).forEach((r) => r.parts.forEach((p) => m.set(p.partId, (m.get(p.partId) ?? 0) + p.qty)))
    return m
  }, [state.repairs])

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return state.parts.filter((p) => (!alertOnly || p.qty <= p.min) && (!cat || p.category === cat) && (!depot || p.depot === depot) && (!t || [p.ref, p.name, p.compat, p.supplier].some((v) => v.toLowerCase().includes(t))))
  }, [state.parts, alertOnly, cat, depot, q])

  const low = state.parts.filter((p) => p.qty <= p.min)
  const value = state.parts.reduce((t, p) => t + p.qty * p.unitPrice, 0)
  const movements = state.activity.filter((a) => a.link === '/stocks' || /stock/i.test(a.label)).slice(0, 8)

  return (
    <>
      <PageHeader
        title="Stocks et pièces détachées"
        description="Pièces en dépôt, seuils d’alerte et mouvements. Les pièces affectées à une réparation sont sorties du stock au démarrage des travaux."
        actions={
          <ExportButton
            filename="stocks"
            headers={['Référence', 'Désignation', 'Catégorie', 'Compatibilité', 'Quantité', 'Seuil minimal', 'Prix unitaire (FCFA)', 'Valeur (FCFA)', 'Fournisseur', 'Dépôt']}
            rows={() => rows.map((p) => [p.ref, p.name, p.category, p.compat, p.qty, p.min, p.unitPrice, p.qty * p.unitPrice, p.supplier, p.depot])}
          />
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Package} label="Références suivies" value={num(state.parts.length)} onClick={() => setParams({}, { replace: true })} />
        <Kpi icon={Wallet} tone="blue" label="Valeur du stock" value={fcfa(value)} />
        <Kpi icon={AlertTriangle} tone="red" label="Sous le seuil minimal" value={num(low.length)} onClick={() => setParams({ vue: 'alerte' }, { replace: true })} />
        <Kpi icon={Wrench} tone="indigo" label="Pièces réservées (ordres)" value={num([...reserved.values()].reduce((t, n) => t + n, 0))} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <FilterBar>
            <SearchInput value={q} onChange={setQ} placeholder="Référence, désignation, compatibilité…" />
            <Select value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-40">
              <option value="">Toutes catégories</option>
              {[...new Set(state.parts.map((p) => p.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select value={depot} onChange={(e) => setDepot(e.target.value)} className="sm:w-40">
              <option value="">Tous les dépôts</option>
              {[...new Set(state.parts.map((p) => p.depot))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={alertOnly} onChange={(e) => setParams(e.target.checked ? { vue: 'alerte' } : {}, { replace: true })} /> Alertes uniquement
            </label>
          </FilterBar>
          <DataTable
            rows={rows}
            rowKey={(p) => p.id}
            initialSort={{ key: 'ref', dir: 'asc' }}
            columns={[
              { key: 'ref', header: 'Référence', sort: (p) => p.ref, render: (p) => <span className="font-mono text-xs">{p.ref}</span> },
              { key: 'name', header: 'Désignation', sort: (p) => p.name, render: (p) => <span><span className="font-medium text-slate-800">{p.name}</span><span className="block text-xs text-slate-500">{p.compat}</span></span> },
              { key: 'cat', header: 'Catégorie', sort: (p) => p.category, hideOnMobile: true, render: (p) => p.category },
              {
                key: 'qty',
                header: 'Quantité',
                align: 'right',
                sort: (p) => p.qty / Math.max(1, p.min),
                render: (p) => (
                  <span className="inline-flex flex-col items-end">
                    <span className={clsx('font-semibold', p.qty <= p.min ? 'text-red-600' : 'text-slate-900')}>{p.qty}</span>
                    <span className="mt-0.5 h-1 w-16 overflow-hidden rounded-full bg-slate-100">
                      <span className={clsx('block h-full', p.qty <= p.min ? 'bg-red-500' : 'bg-emerald-500')} style={{ width: `${Math.min(100, (p.qty / Math.max(1, p.min * 2)) * 100)}%` }} />
                    </span>
                  </span>
                ),
              },
              { key: 'min', header: 'Seuil', align: 'right', render: (p) => p.min },
              { key: 'res', header: 'Réservé', align: 'right', hideOnMobile: true, render: (p) => reserved.get(p.id) ?? '—' },
              { key: 'pu', header: 'Prix unitaire', align: 'right', sort: (p) => p.unitPrice, render: (p) => fcfa(p.unitPrice) },
              { key: 'sup', header: 'Fournisseur / dépôt', hideOnMobile: true, render: (p) => <span>{p.supplier}<span className="block text-xs text-slate-500">{p.depot}</span></span> },
              { key: 'st', header: 'État', render: (p) => (p.qty <= p.min ? <Badge tone="red">Stock faible</Badge> : <Badge tone="green">Suffisant</Badge>) },
              {
                key: 'act',
                header: '',
                align: 'right',
                render: (p) => (
                  <div className="flex justify-end gap-1">
                    <Button size="sm" icon={ArrowDownToLine} onClick={() => setMove({ part: p, dir: 'in' })} aria-label="Entrée">
                      Entrée
                    </Button>
                    <Button size="sm" icon={ArrowUpFromLine} onClick={() => setMove({ part: p, dir: 'out' })} aria-label="Sortie">
                      Sortie
                    </Button>
                  </div>
                ),
              },
            ]}
            mobileCard={(p) => (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{p.name}</span>
                  {p.qty <= p.min ? <Badge tone="red">{p.qty} / seuil {p.min}</Badge> : <Badge tone="green">{p.qty} en stock</Badge>}
                </div>
                <div className="text-xs text-slate-500">
                  {p.ref} · {fcfa(p.unitPrice)} · {p.depot}
                </div>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" icon={ArrowDownToLine} onClick={() => setMove({ part: p, dir: 'in' })}>Entrée</Button>
                  <Button size="sm" icon={ArrowUpFromLine} onClick={() => setMove({ part: p, dir: 'out' })}>Sortie</Button>
                </div>
              </div>
            )}
          />
        </Card>
        <Card>
          <CardHeader title="Derniers mouvements" subtitle="Entrées, sorties et consommations" action={<Boxes className="size-4 text-slate-400" />} />
          <ul className="divide-y divide-line">
            {movements.length ? (
              movements.map((m) => (
                <li key={m.id} className="px-4 py-2.5">
                  <div className="text-sm text-slate-700">{m.label}</div>
                  <div className="text-xs text-slate-400">{fmtDateTime(m.date)}</div>
                </li>
              ))
            ) : (
              <li className="px-4 py-6 text-center text-sm text-slate-500">Aucun mouvement depuis l’ouverture de la démonstration. Enregistrez une entrée ou démarrez une réparation.</li>
            )}
          </ul>
          <div className="border-t border-line px-4 py-2.5 text-xs text-slate-500">
            Les sorties liées aux réparations sont tracées dans l’historique de chaque <Link to="/reparations" className="text-brand-600 hover:underline">ordre</Link>.
          </div>
        </Card>
      </div>

      {move && <MoveModal part={move.part} dir={move.dir} onClose={() => setMove(null)} />}
    </>
  )
}

function MoveModal({ part, dir, onClose }: { part: Part; dir: 'in' | 'out'; onClose: () => void }) {
  const { state, stockMove } = useStore()
  const toast = useToast()
  const [qty, setQty] = useState('1')
  const [reason, setReason] = useState(dir === 'in' ? `Réception fournisseur — ${part.supplier}` : '')
  const [assetId, setAssetId] = useState('')
  const save = () => {
    const n = Math.floor(Number(qty))
    if (!n || n <= 0) return toast.error('La quantité doit être un entier positif.')
    const why = dir === 'out' ? [reason.trim() || 'Sortie manuelle', assetId && `pour ${assetId}`].filter(Boolean).join(' ') : reason.trim() || 'Entrée en stock'
    const r = stockMove(part.id, dir === 'in' ? n : -n, why)
    toast.result(r.ok ? { ok: true, message: `${dir === 'in' ? 'Entrée' : 'Sortie'} de ${n} × ${part.name} — stock : ${part.qty + (dir === 'in' ? n : -n)}` } : r)
    if (r.ok) onClose()
  }
  return (
    <Modal open onClose={onClose} title={dir === 'in' ? 'Entrée en stock' : 'Sortie de stock'} subtitle={`${part.ref} — ${part.name} · ${part.qty} en stock`} footer={<><Button variant="ghost" onClick={onClose}>Annuler</Button><Button variant="primary" onClick={save}>Enregistrer</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Quantité">
          <Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        {dir === 'out' && (
          <Field label="Actif destinataire (facultatif)">
            <Select value={assetId} onChange={(e) => setAssetId(e.target.value)}>
              <option value="">—</option>
              {state.assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} — {a.brand} {a.model}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Motif" className="sm:col-span-2">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={dir === 'out' ? 'Ex. entretien atelier interne' : ''} />
        </Field>
      </div>
    </Modal>
  )
}
