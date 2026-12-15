// Datas são tratadas no fuso da barbearia, não no do navegador.
export const DEFAULT_TZ = 'America/Sao_Paulo'
export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const WEEKDAYS_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Data de hoje (YYYY-MM-DD) no fuso informado. */
export function todayStr(tz = DEFAULT_TZ, base = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(base)
}

/** Diferença do fuso em relação ao UTC, em minutos, num instante. */
function offsetMinutes(tz: string, at: Date) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
  const m = name.match(/GMT([+-])(\d{2}):?(\d{2})?/)
  if (!m) return 0
  const sign = m[1] === '-' ? -1 : 1
  return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0))
}

/** "2026-12-21" + "09:30" no fuso da barbearia → ISO em UTC. */
export function zonedToISO(date: string, time: string, tz = DEFAULT_TZ) {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  const off = offsetMinutes(tz, new Date(guess))
  return new Date(guess - off * 60000).toISOString()
}

export function addDays(date: string, n: number) {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}

export const weekdayOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export const dayOfMonth = (date: string) => Number(date.slice(8, 10))

export const fmtTime = (iso: string, tz = DEFAULT_TZ) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

export const dateOfISO = (iso: string, tz = DEFAULT_TZ) => todayStr(tz, new Date(iso))

export function fmtDateLong(date: string) {
  const [, m, d] = date.split('-').map(Number)
  return `${WEEKDAYS_LONG[weekdayOf(date)]}, ${d} de ${MONTHS[m - 1]}`
}

export const fmtDateShort = (date: string) => {
  const [, m, d] = date.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

/** "09:00:00" → "09:00" */
export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '')
