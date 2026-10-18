import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, SearchX } from 'lucide-react'
import { Empty } from './ui'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sort?: (row: T) => string | number
  align?: 'left' | 'right'
  className?: string
  hideOnMobile?: boolean
}

export function DataTable<T>({ rows, columns, rowKey, onRowClick, pageSize = 12, mobileCard, initialSort, emptyText = 'Aucun résultat ne correspond à ces filtres.' }: {
  rows: T[]
  columns: Column<T>[]
  rowKey: (r: T) => string
  onRowClick?: (r: T) => void
  pageSize?: number
  mobileCard?: (r: T) => ReactNode
  initialSort?: { key: string; dir: 'asc' | 'desc' }
  emptyText?: string
}) {
  const [sort, setSort] = useState(initialSort)
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key)
    if (!col?.sort) return rows
    const f = col.sort
    return [...rows].sort((a, b) => {
      const x = f(a)
      const y = f(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fr')
      return sort!.dir === 'asc' ? r : -r
    })
  }, [rows, columns, sort])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const p = Math.min(page, pages - 1)
  const slice = sorted.slice(p * pageSize, (p + 1) * pageSize)

  const toggle = (key: string) => setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))

  if (!rows.length) return <Empty icon={SearchX} title="Aucun élément" text={emptyText} />

  return (
    <div>
      <div className={clsx('overflow-x-auto', mobileCard && 'hidden md:block')}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-slate-50/70 text-left text-xs font-medium text-slate-500">
              {columns.map((c) => (
                <th key={c.key} className={clsx('px-4 py-2.5 font-medium whitespace-nowrap', c.align === 'right' && 'text-right', c.hideOnMobile && 'hidden lg:table-cell')}>
                  {c.sort ? (
                    <button onClick={() => toggle(c.key)} className={clsx('inline-flex items-center gap-1 hover:text-slate-800', sort?.key === c.key && 'text-slate-800')}>
                      {c.header}
                      {sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((r) => (
              <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={clsx('border-b border-line/70 last:border-0', onRowClick && 'cursor-pointer hover:bg-brand-50/50')}>
                {columns.map((c) => (
                  <td key={c.key} className={clsx('tnum px-4 py-2.5 whitespace-nowrap text-slate-700', c.align === 'right' && 'text-right', c.hideOnMobile && 'hidden lg:table-cell', c.className)}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {mobileCard && (
        <div className="divide-y divide-line md:hidden">
          {slice.map((r) => (
            <div key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={clsx('px-4 py-3', onRowClick && 'cursor-pointer active:bg-slate-50')}>
              {mobileCard(r)}
            </div>
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-slate-500">
          <span className="tnum">
            {p * pageSize + 1}–{Math.min((p + 1) * pageSize, sorted.length)} sur {sorted.length}
          </span>
          <div className="flex items-center gap-1">
            <button disabled={p === 0} onClick={() => setPage(p - 1)} className="rounded p-1 hover:bg-slate-100 disabled:opacity-40" aria-label="Page précédente">
              <ChevronLeft className="size-4" />
            </button>
            <span className="tnum px-1">
              {p + 1} / {pages}
            </span>
            <button disabled={p >= pages - 1} onClick={() => setPage(p + 1)} className="rounded p-1 hover:bg-slate-100 disabled:opacity-40" aria-label="Page suivante">
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>
}
