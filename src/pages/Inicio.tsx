import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useShop } from '../lib/session'
import { fetchAppointments, STATUS_LABEL, useCatalog } from '../lib/data'
import type { Appointment } from '../lib/supabase'
import { addDays, fmtDateLong, fmtTime, todayStr, zonedToISO } from '../lib/time'
import { brl, firstName } from '../lib/format'
import { errorMessage } from '../lib/errors'
import { AppointmentDetail } from '../components/AppointmentSheets'
import { ErrorBox, Header, Loading } from '../components/ui'
import { publicLink } from './Ajustes'

export default function Inicio() {
  const shop = useShop()
  const tz = shop.timezone
  const today = todayStr(tz)
  const { barbers, services, loading } = useCatalog(shop.id)
  const [todayAppts, setTodayAppts] = useState<Appointment[] | null>(null)
  const [month, setMonth] = useState<Appointment[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [open, setOpen] = useState<Appointment | null>(null)

  const load = useCallback(async () => {
    try {
      const monthStart = today.slice(0, 8) + '01'
      const [t, m] = await Promise.all([
        fetchAppointments(shop.id, zonedToISO(today, '00:00', tz), zonedToISO(addDays(today, 1), '00:00', tz)),
        fetchAppointments(shop.id, zonedToISO(monthStart, '00:00', tz), zonedToISO(addDays(today, 1), '00:00', tz)),
      ])
      setTodayAppts(t)
      setMonth(m)
    } catch (e) {
      setErr(errorMessage(e))
    }
  }, [shop.id, today, tz])

  useEffect(() => {
    load()
  }, [load])

  if (loading || (todayAppts === null && !err)) return <Loading />
  const live = (todayAppts ?? []).filter((a) => a.status === 'booked' || a.status === 'completed')
  const expected = live.reduce((s, a) => s + a.total_cents, 0)
  const done = month.filter((a) => a.status === 'completed')
  const monthRevenue = done.reduce((s, a) => s + a.total_cents, 0)
  const ticket = done.length ? Math.round(monthRevenue / done.length) : 0
  const noShows = month.filter((a) => a.status === 'no_show').length
  const now = new Date().toISOString()
  const next = (todayAppts ?? []).filter((a) => a.status === 'booked' && a.ends_at > now).slice(0, 6)
  const setupMissing = !barbers.length || !services.length

  return (
    <>
      <Header title="Início" sub={`${fmtDateLong(today)} · ${live.length} ${live.length === 1 ? 'atendimento' : 'atendimentos'} hoje`} />
      <ErrorBox msg={err} />
      {setupMissing && (
        <div className="card" style={{ marginBottom: 14, display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="grow"><b>Falta pouco para abrir a agenda</b><small>Cadastre {!services.length ? 'seus serviços' : ''}{!services.length && !barbers.length ? ' e ' : ''}{!barbers.length ? 'sua equipe' : ''} para os clientes conseguirem agendar.</small></div>
          <Link className="pill" to={!services.length ? '/servicos' : '/equipe'}>Configurar</Link>
        </div>
      )}
      <section className="sec" style={{ paddingTop: 0 }}>
        <h2>Hoje<span>{shop.name}</span></h2>
        <div className="kg">
          <div className="card kpi dark"><small>Previsto hoje</small><b>{brl(expected, false)}</b><p>{live.length} atendimentos</p></div>
          <div className="card kpi"><small>Faturado no mês</small><b>{brl(monthRevenue, false)}</b><p>{done.length} concluídos</p></div>
          <div className="card kpi"><small>Ticket médio</small><b>{brl(ticket)}</b><p>no mês</p></div>
          <div className="card kpi"><small>Faltas no mês</small><b>{noShows}</b><p>clientes que não vieram</p></div>
        </div>
      </section>
      <section className="sec">
        <h2>Próximos<Link to="/agenda" className="lnk">Ver agenda ›</Link></h2>
        {next.length ? (
          <div className="card list">
            {next.map((a) => {
              const [label, cls] = STATUS_LABEL[a.status]
              return (
                <button className="row" key={a.id} onClick={() => setOpen(a)}>
                  <div className="av">{fmtTime(a.starts_at, tz)}</div>
                  <div className="grow">
                    <b>{a.customers?.name}</b>
                    <small>{a.appointment_services.map((s) => s.name).join(' + ')} · {firstName(barbers.find((b) => b.id === a.barber_id)?.name ?? '')}</small>
                  </div>
                  <span className={`tag ${cls}`}>{label}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="card empty"><p>Nenhum atendimento pela frente hoje.</p></div>
        )}
      </section>
      <section className="sec">
        <h2>Seu link</h2>
        <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="grow"><b>Agendamento online</b><small style={{ overflowWrap: 'anywhere' }}>{publicLink(shop.slug)}</small></div>
          <Link className="pill gh" to="/ajustes">Compartilhar</Link>
        </div>
      </section>
      {open && <AppointmentDetail appt={open} barbers={barbers} shop={shop} onClose={() => setOpen(null)} onChanged={load} />}
    </>
  )
}
