export type Visit = {
  archerId: number
  field: 'ARCUM' | 'UAT'
  shift: 'mañana' | 'tarde'
}

export function summarize(visits: Visit[]) {
  const unique = (field?: Visit['field']) =>
    new Set(visits.filter(v => !field || v.field === field).map(v => v.archerId)).size
  return { total: unique(), ARCUM: unique('ARCUM'), UAT: unique('UAT') }
}

export function offset(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}
