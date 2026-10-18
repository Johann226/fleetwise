import type { ReactNode } from 'react'
import { ResponsiveContainer } from 'recharts'
import { compactFcfa, fcfa } from '../lib/format'

export const PALETTE = ['#12384f', '#2f74c0', '#3aa3a0', '#e0a43a', '#8a6fd1', '#d4615a', '#7a8ca3', '#5bb36a']
export const C = { fuel: '#2f74c0', maint: '#12384f', other: '#9fb3c8' }

export const STATUS_COLOR: Record<string, string> = {
  disponible: '#16a34a',
  affecte: '#2f74c0',
  mission: '#6366f1',
  maintenance: '#f59e0b',
  immobilise: '#dc2626',
  sorti: '#94a3b8',
}

export const axisFcfa = (v: number) => compactFcfa(v)

export function ChartBox({ height = 260, children }: { height?: number; children: ReactNode }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  )
}

interface TipPayload {
  name?: string
  value?: number
  color?: string
  payload?: { fill?: string }
}

export function FcfaTooltip({ active, payload, label, unit }: { active?: boolean; payload?: TipPayload[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-line bg-white px-3 py-2 text-xs shadow-md">
      {label && <div className="mb-1 font-medium text-slate-700">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="tnum flex items-center gap-2 text-slate-600">
          <span className="size-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          {p.name} : <span className="font-medium text-slate-900">{unit ? `${p.value?.toLocaleString('fr-FR')} ${unit}` : fcfa(p.value ?? 0)}</span>
        </div>
      ))}
    </div>
  )
}
