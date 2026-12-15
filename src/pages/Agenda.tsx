import { useCallback, useEffect, useMemo, useState } from 'react'
import { useShop } from '../lib/session'
import { fetchAppointments, useCatalog } from '../lib/data'
import { supabase, type Appointment, type Block } from '../lib/supabase'
import { addDays, dateOfISO, dayOfMonth, fmtDateLong, fmtTime, todayStr, weekdayOf, WEEKDAYS, zonedToISO } from '../lib/time'
import { firstName, initials } from '../lib/format'
import { errorMessage } from '../lib/errors'
import { AppointmentDetail, NewAppointment } from '../components/AppointmentSheets'
import { ErrorBox, Header, Loading } from '../components/ui'

export default function Agenda() {
  const shop = useShop()
  const tz = shop.timezone
  const today = todayStr(tz)
  const { barbers, services, loading } = useCatalog(shop.id)
  const [day, setDay] = useState(today)
  const [appts, setAppts] = useState<Appointment[] | null>(null)
  const [blocks, setBlocks] = useState<Block[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [open, setOpen] = useState<Appointment | null>(null)
  const [creating, setCreating] = useState(false)

  const days = useMemo(() => Array.from({ length: 21 }, (_, i) => addDays(today, i - 3)), [today])

  const load = useCallback(async () => {
    try {
      const from = zonedToISO(day, '00:00', tz)
      const to = zonedToISO(addDays(day, 1), '00:00', tz)
      const [a, b] = await Promise.all([
        fetchAppointments(shop.id, from, to),
        supabase.from('time_blocks').select('id,barber_id,starts_at,ends_at,reason').eq('barbershop_id', shop.id).lt('starts_at', to).gt('ends_at', from),
      ])
      if (b.error) throw b.error
      setAppts(a)
      setBlocks(b.data as Block[])
      setErr(null)
    } catch (e) {
      setErr(errorMessage(e))
    }
  }, [day, shop.id, tz])

  useEffect(() => {
    setAppts(null)
    load()
  }, [load])

  // Atualiza sozinho quando chega um agendamento novo pelo link
  useEffect(() => {
    const id = setInterval(load, 60000)
    return () => clearInterval(id)
  }, [load])

  if (loading) return <Loading />
  const active = barbers.filter((b) => b.active || appts?.some((a) => a.barber_id === b.id))
  const count = appts?.filter((a) => a.status !== 'canceled').length ?? 0

  return (
    <>
      <Header
        title="Agenda"
        sub={`${fmtDateLong(day)} · ${count} ${count === 1 ? 'atendimento' : 'atendimentos'}`}
        action={<button className="pill" onClick={() => setCreating(true)}>+ Agendar</button>}
      />
      <div className="days" role="tablist" aria-label="Dia">
        {days.map((d) => (
          <button key={d} className={d === day ? 'on' : ''} onClick={() => setDay(d)} aria-selected={d === day} role="tab">
            <small>{d === today ? 'Hoje' : WEEKDAYS[weekdayOf(d)]}</small>
            {dayOfMonth(d)}
          </button>
        ))}
      </div>
      <ErrorBox msg={err} />
      {!active.length ? (
        <div className="card empty"><p>Cadastre seus barbeiros na aba Equipe para ver a agenda.</p></div>
      ) : appts === null ? (
        <Loading />
      ) : (
        <div className="agcols" style={{ marginTop: 10 }}>
          {active.map((b) => {
            const mine = appts.filter((a) => a.barber_id === b.id)
            const myBlocks = blocks.filter((x) => x.barber_id === null || x.barber_id === b.id)
            const items = [
              ...mine.map((a) => ({ t: a.starts_at, a })),
              ...myBlocks.map((x) => ({ t: x.starts_at, x })),
            ].sort((p, q) => p.t.localeCompare(q.t))
            return (
              <section className="agcol card" key={b.id} style={{ padding: 14 }}>
                <h3>
                  <span className="av" style={{ width: 30, height: 30, fontSize: 11 }}>{initials(b.name)}</span>
                  {firstName(b.name)}
                  <span className="note" style={{ marginLeft: 'auto', fontWeight: 400 }}>{mine.filter((a) => a.status !== 'canceled').length}</span>
                </h3>
                {!items.length && <p className="note">Livre o dia todo.</p>}
                {items.map((it) =>
                  'a' in it && it.a ? (
                    <button key={it.a.id} className={`slot ${it.a.status}`} onClick={() => setOpen(it.a!)}>
                      <small>{fmtTime(it.a.starts_at, tz)}–{fmtTime(it.a.ends_at, tz)}{it.a.source === 'online' ? ' · online' : ''}</small>
                      <b>{it.a.customers?.name}</b>
                      <small>{it.a.appointment_services.map((s) => s.name).join(' + ')}</small>
                    </button>
                  ) : 'x' in it && it.x ? (
                    <div key={it.x.id} className="slot blk">
                      <small>
                        {dateOfISO(it.x.starts_at, tz) === day ? fmtTime(it.x.starts_at, tz) : 'Dia todo'}
                        {dateOfISO(it.x.ends_at, tz) === day ? `–${fmtTime(it.x.ends_at, tz)}` : ''}
                      </small>
                      <b>{it.x.reason || 'Bloqueado'}</b>
                    </div>
                  ) : null,
                )}
              </section>
            )
          })}
        </div>
      )}
      <p className="note" style={{ marginTop: 14 }}>A agenda atualiza sozinha a cada minuto. Toque num atendimento para concluir, marcar falta ou cancelar.</p>
      {open && <AppointmentDetail appt={open} barbers={barbers} shop={shop} onClose={() => setOpen(null)} onChanged={load} />}
      {creating && <NewAppointment shop={shop} barbers={barbers} services={services} date={day} onClose={() => setCreating(false)} onCreated={load} />}
    </>
  )
}
