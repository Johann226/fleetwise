// Export CSV réel : fichier généré dans le navigateur (séparateur « ; » et BOM UTF-8 pour Excel en français).
export type CsvCell = string | number | undefined | null

const escape = (v: CsvCell) => {
  if (v === undefined || v === null) return ''
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(headers: string[], rows: CsvCell[][]) {
  return [headers, ...rows].map((r) => r.map(escape).join(';')).join('\r\n')
}

export function downloadCsv(filename: string, headers: string[], rows: CsvCell[][]) {
  const blob = new Blob(['﻿', toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
