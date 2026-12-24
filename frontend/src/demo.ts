import type { Visit } from './attendance'

export const visits: Visit[][] = [13,18,12,20,23,17,11,15,21,16,19,26,14,22].map(n => {
  const rows: Visit[] = Array.from({length:n}, (_, i) => ({
    archerId:i, field:i % 3 ? 'ARCUM' : 'UAT', shift:'mañana'
  }))
  rows.push({ archerId:0, field:'ARCUM', shift:'tarde' })
  return rows
})

export const events = [
  { days:0, title:'Clínica de técnica', detail:'ARCUM · 17:00' },
  { days:1, title:'Control de 50 metros', detail:'UAT · 08:00' },
  { days:3, title:'Torneo interno', detail:'UAT · 09:30' }
]
export const birthdays = [
  { days:1, title:'Lucía Silva', detail:'Arquera' },
  { days:4, title:'Marco Luna', detail:'Entrenador' },
  { days:8, title:'Julia Torres', detail:'Arquera' }
]
