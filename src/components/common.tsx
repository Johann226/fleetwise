import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Download, Search } from 'lucide-react'
import type { Asset, RepairStatus } from '../data/types'
import { REPAIR_LABEL, REPAIR_TONE, STATUS_LABEL, STATUS_TONE, assetPath } from '../lib/selectors'
import { downloadCsv } from '../lib/csv'
import { SANDBOX } from '../lib/format'
import type { CsvCell } from '../lib/csv'
import { useToast } from './toast'
import { Badge, Button, Input, Modal } from './ui'

export function AssetLink({ asset, id, sub = true }: { asset?: Asset; id?: string; sub?: boolean }) {
  if (!asset) return <span className="text-slate-500">{id ?? '—'}</span>
  return (
    <Link to={assetPath(asset)} onClick={(e) => e.stopPropagation()} className="group block min-w-0">
      <span className="font-medium text-slate-800 group-hover:text-brand-600 group-hover:underline">{asset.id}</span>
      {sub && (
        <span className="block truncate text-xs text-slate-500">
          {asset.brand} {asset.model}
          {asset.plate ? ` · ${asset.plate}` : ''}
        </span>
      )}
    </Link>
  )
}

export const AssetStatusBadge = ({ status }: { status: Asset['status'] }) => <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
export const RepairBadge = ({ status }: { status: RepairStatus }) => <Badge tone={REPAIR_TONE[status]}>{REPAIR_LABEL[status]}</Badge>

export function ExportButton({ filename, headers, rows, label = 'Exporter (CSV)' }: { filename: string; headers: string[]; rows: () => CsvCell[][]; label?: string }) {
  const toast = useToast()
  if (SANDBOX) return null
  return (
    <Button
      icon={Download}
      onClick={() => {
        const data = rows()
        if (!data.length) return toast.error('Aucune ligne à exporter avec ces filtres.')
        downloadCsv(filename, headers, data)
        toast.success(`${data.length} ligne${data.length > 1 ? 's' : ''} exportée${data.length > 1 ? 's' : ''} au format CSV`)
      }}
    >
      {label}
    </Button>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Rechercher…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  )
}

export function ConfirmModal({ open, onClose, onConfirm, title, children, confirmLabel = 'Confirmer', danger }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; children: ReactNode; confirmLabel?: string; danger?: boolean }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-slate-600">{children}</div>
    </Modal>
  )
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'red' | 'green' | 'orange' }) {
  return (
    <div className="rounded-md border border-line px-3 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`tnum mt-0.5 text-sm font-semibold ${tone === 'red' ? 'text-red-600' : tone === 'green' ? 'text-emerald-600' : tone === 'orange' ? 'text-amber-600' : 'text-slate-900'}`}>{value}</div>
    </div>
  )
}
