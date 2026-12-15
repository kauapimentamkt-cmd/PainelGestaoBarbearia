import { useState, type FormEvent } from 'react'
import { supabase, type Appointment, type Barber, type Service, type Shop, type Status } from '../lib/supabase'
import { brl, formatPhone, firstName } from '../lib/format'
import { fmtDateLong, fmtTime, dateOfISO, zonedToISO } from '../lib/time'
import { errorMessage } from '../lib/errors'
import { STATUS_LABEL } from '../lib/data'
import { ErrorBox, Sheet } from './ui'

/** Detalhes de um agendamento + ações de status. */
export function AppointmentDetail({
  appt, barbers, shop, onClose, onChanged,
}: { appt: Appointment; barbers: Barber[]; shop: Shop; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const barber = barbers.find((b) => b.id === appt.barber_id)
  const [label, cls] = STATUS_LABEL[appt.status]

  async function setStatus(status: Status) {
    setBusy(true)
    setErr(null)
    const { error } = await supabase
      .from('appointments')
      .update({ status, canceled_at: status === 'canceled' ? new Date().toISOString() : null })
      .eq('id', appt.id)
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    onChanged()
    onClose()
  }

  const phone = appt.customers?.phone ?? ''
  return (
    <Sheet title={appt.customers?.name ?? 'Agendamento'} onClose={onClose}>
      <ErrorBox msg={err} />
      <div className="card list" style={{ marginBottom: 14 }}>
        <div className="row"><span className="grow">Status</span><span className={`tag ${cls}`}>{label}</span></div>
        <div className="row"><span className="grow">Quando</span><b>{fmtDateLong(dateOfISO(appt.starts_at, shop.timezone))}, {fmtTime(appt.starts_at, shop.timezone)}–{fmtTime(appt.ends_at, shop.timezone)}</b></div>
        <div className="row"><span className="grow">Serviços</span><b style={{ textAlign: 'right' }}>{appt.appointment_services.map((s) => s.name).join(' + ')}</b></div>
        <div className="row"><span className="grow">Barbeiro</span><b>{barber ? barber.name : '—'}</b></div>
        <div className="row"><span className="grow">Valor</span><b>{brl(appt.total_cents)}</b></div>
        <div className="row">
          <span className="grow">WhatsApp</span>
          <a href={`https://wa.me/55${phone}`} target="_blank" rel="noreferrer">{formatPhone(phone)}</a>
        </div>
        <div className="row"><span className="grow">Origem</span><span>{appt.source === 'online' ? 'Link online' : 'Painel'}</span></div>
      </div>
      {appt.status === 'booked' ? (
        <div style={{ display: 'grid', gap: 10 }}>
          <button className="pill full" disabled={busy} onClick={() => setStatus('completed')}>Marcar como concluído</button>
          <div className="two">
            <button className="pill gh" disabled={busy} onClick={() => setStatus('no_show')}>Cliente faltou</button>
            <button className="pill red" disabled={busy} onClick={() => setStatus('canceled')}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button className="pill gh full" disabled={busy} onClick={() => setStatus('booked')}>Voltar para agendado</button>
      )}
    </Sheet>
  )
}

/** Novo agendamento lançado pela barbearia. Preço e duração são calculados no servidor. */
export function NewAppointment({
  shop, barbers, services, date, onClose, onCreated,
}: { shop: Shop; barbers: Barber[]; services: Service[]; date: string; onClose: () => void; onCreated: () => void }) {
  const activeBarbers = barbers.filter((b) => b.active)
  const activeServices = services.filter((s) => s.active)
  const [barberId, setBarberId] = useState(activeBarbers[0]?.id ?? '')
  const [sel, setSel] = useState<string[]>([])
  const [day, setDay] = useState(date)
  const [time, setTime] = useState('09:00')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const total = activeServices.filter((s) => sel.includes(s.id)).reduce((a, s) => a + s.price_cents, 0)
  const dur = activeServices.filter((s) => sel.includes(s.id)).reduce((a, s) => a + s.duration_min, 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!barberId) return setErr('Cadastre um barbeiro na aba Equipe primeiro.')
    if (!sel.length) return setErr('Escolha pelo menos um serviço.')
    setBusy(true)
    const { error } = await supabase.rpc('panel_create_appointment', {
      p_shop: shop.id,
      p_barber_id: barberId,
      p_service_ids: sel,
      p_starts_at: zonedToISO(day, time, shop.timezone),
      p_name: name,
      p_phone: phone,
    })
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    onCreated()
    onClose()
  }

  if (!activeBarbers.length || !activeServices.length)
    return (
      <Sheet title="Novo agendamento" onClose={onClose}>
        <div className="card empty">
          <p>Antes de agendar, cadastre pelo menos um barbeiro (aba Equipe) e um serviço (aba Serviços).</p>
        </div>
      </Sheet>
    )

  return (
    <Sheet title="Novo agendamento" onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox msg={err} />
        <div className="fld">
          <label>Barbeiro</label>
          <div className="chips">
            {activeBarbers.map((b) => (
              <button type="button" key={b.id} className={b.id === barberId ? 'on' : ''} onClick={() => setBarberId(b.id)}>
                {firstName(b.name)}
              </button>
            ))}
          </div>
        </div>
        <div className="fld">
          <label>Serviços</label>
          <div className="chips">
            {activeServices.map((s) => (
              <button
                type="button"
                key={s.id}
                className={sel.includes(s.id) ? 'on' : ''}
                onClick={() => setSel(sel.includes(s.id) ? sel.filter((x) => x !== s.id) : [...sel, s.id])}
              >
                {s.name} · {brl(s.price_cents, false)}
              </button>
            ))}
          </div>
        </div>
        <div className="fgrid">
          <div className="fld"><label htmlFor="d">Dia</label><input id="d" type="date" required value={day} onChange={(e) => setDay(e.target.value)} /></div>
          <div className="fld"><label htmlFor="t">Horário</label><input id="t" type="time" required step={300} value={time} onChange={(e) => setTime(e.target.value)} /></div>
        </div>
        <div className="fld"><label htmlFor="cn">Nome do cliente</label><input id="cn" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="fld">
          <label htmlFor="cp">WhatsApp</label>
          <input id="cp" required inputMode="tel" placeholder="(24) 99999-0000" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} />
        </div>
        <button className="pill full" disabled={busy}>
          {busy ? 'Salvando…' : sel.length ? `Agendar · ${brl(total)} · ${dur} min` : 'Agendar'}
        </button>
      </form>
    </Sheet>
  )
}
