import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSession, useShop } from '../lib/session'
import { supabase, type Block, type Hours, type Shop } from '../lib/supabase'
import { useCatalog } from '../lib/data'
import { formatPhone, onlyDigits, firstName } from '../lib/format'
import { dateOfISO, fmtDateShort, fmtTime, hhmm, todayStr, WEEKDAYS_LONG, zonedToISO } from '../lib/time'
import { errorMessage } from '../lib/errors'
import { ErrorBox, Header, Loading, Sheet, Switch } from '../components/ui'

const CLIENT_URL = ((import.meta.env.VITE_CLIENT_URL as string) || window.location.origin).replace(/\/$/, '')
export const publicLink = (slug: string) => `${CLIENT_URL}/${slug}`

export default function Ajustes() {
  const shop = useShop()
  return (
    <>
      <Header title="Ajustes" sub="Seu link, dados da barbearia e horários." />
      <LinkCard shop={shop} />
      <ShopForm shop={shop} />
      <HoursEditor shop={shop} />
      <Blocks shop={shop} />
      <section className="sec">
        <button className="pill red full" onClick={() => supabase.auth.signOut()}>Sair da conta</button>
      </section>
    </>
  )
}

function LinkCard({ shop }: { shop: Shop }) {
  const [copied, setCopied] = useState(false)
  const link = publicLink(shop.slug)
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* navegador sem permissão de cópia */
    }
  }
  return (
    <section className="sec" style={{ paddingTop: 0 }}>
      <h2>Link de agendamento</h2>
      <div className="card">
        <b style={{ overflowWrap: 'anywhere', display: 'block', marginBottom: 4 }}>{link}</b>
        <p className="note" style={{ marginBottom: 14 }}>Coloque na bio do Instagram e na mensagem automática do WhatsApp.</p>
        <div className="two">
          <button className="pill" onClick={copy}>{copied ? 'Copiado' : 'Copiar link'}</button>
          <a className="pill gh" href={link} target="_blank" rel="noreferrer">Abrir página</a>
        </div>
      </div>
    </section>
  )
}

function ShopForm({ shop }: { shop: Shop }) {
  const { setShop } = useSession()
  const [f, setF] = useState({
    name: shop.name,
    tagline: shop.tagline ?? '',
    address: shop.address ?? '',
    whatsapp: formatPhone(shop.whatsapp ?? ''),
    slot_minutes: shop.slot_minutes,
    min_notice_minutes: shop.min_notice_minutes,
    booking_window_days: shop.booking_window_days,
    is_published: shop.is_published,
  })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF({ ...f, [k]: v }); setMsg(null) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const wa = onlyDigits(f.whatsapp)
    if (wa && (wa.length < 10 || wa.length > 13)) return setErr('Informe o WhatsApp com DDD.')
    setBusy(true)
    const row = { ...f, tagline: f.tagline.trim() || null, address: f.address.trim() || null, whatsapp: wa || null, name: f.name.trim() }
    const { data, error } = await supabase.from('barbershops').update(row).eq('id', shop.id).select().single()
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    setShop(data as Shop)
    setMsg('Alterações salvas.')
  }

  return (
    <section className="sec">
      <h2>Barbearia</h2>
      <form className="card" onSubmit={submit}>
        <ErrorBox msg={err} />
        {msg && <div className="okmsg">{msg}</div>}
        <div className="fld"><label htmlFor="an">Nome</label><input id="an" required minLength={2} maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
        <div className="fld"><label htmlFor="at">Frase curta (opcional)</label><input id="at" maxLength={80} value={f.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Barbearia · Centro" /></div>
        <div className="fld"><label htmlFor="aa">Endereço</label><input id="aa" maxLength={160} value={f.address} onChange={(e) => set('address', e.target.value)} placeholder="Rua do Comércio, 120 · Centro" /></div>
        <div className="fld"><label htmlFor="aw">WhatsApp da barbearia</label><input id="aw" inputMode="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', formatPhone(e.target.value))} /></div>
        <div className="fgrid">
          <div className="fld">
            <label htmlFor="as">Intervalo da agenda</label>
            <select id="as" value={f.slot_minutes} onChange={(e) => set('slot_minutes', Number(e.target.value))}>
              {[10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>de {m} em {m} min</option>)}
            </select>
          </div>
          <div className="fld">
            <label htmlFor="ann">Antecedência mínima</label>
            <select id="ann" value={f.min_notice_minutes} onChange={(e) => set('min_notice_minutes', Number(e.target.value))}>
              {[[0, 'Nenhuma'], [30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas'], [1440, '1 dia']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>
        <div className="fld">
          <label htmlFor="aj">Até quantos dias à frente o cliente pode marcar</label>
          <select id="aj" value={f.booking_window_days} onChange={(e) => set('booking_window_days', Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} dias</option>)}
          </select>
        </div>
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="grow"><b>Agendamento online ativo</b><small>Desligado, o link fica fora do ar para os clientes.</small></div>
          <Switch on={f.is_published} onChange={(v) => set('is_published', v)} label="Agendamento online ativo" />
        </div>
        <button className="pill full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
      </form>
    </section>
  )
}

type DayForm = { open: boolean; opens: string; closes: string; brk: boolean; bs: string; be: string }

function HoursEditor({ shop }: { shop: Shop }) {
  const [days, setDays] = useState<DayForm[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('business_hours').select('*').eq('barbershop_id', shop.id).then(({ data, error }) => {
      if (error) return setErr(errorMessage(error))
      const rows = data as Hours[]
      setDays(
        Array.from({ length: 7 }, (_, wd) => {
          const h = rows.find((r) => r.weekday === wd)
          return h
            ? { open: true, opens: hhmm(h.opens), closes: hhmm(h.closes), brk: !!h.break_start, bs: hhmm(h.break_start) || '12:00', be: hhmm(h.break_end) || '13:00' }
            : { open: false, opens: '09:00', closes: '19:00', brk: false, bs: '12:00', be: '13:00' }
        }),
      )
    })
  }, [shop.id])

  if (!days) return <section className="sec"><h2>Horário de funcionamento</h2>{err ? <ErrorBox msg={err} /> : <Loading />}</section>
  const upd = (i: number, p: Partial<DayForm>) => { setDays(days.map((d, j) => (j === i ? { ...d, ...p } : d))); setMsg(null) }

  async function save() {
    setErr(null)
    for (const [i, d] of days!.entries()) {
      if (!d.open) continue
      if (d.opens >= d.closes) return setErr(`${WEEKDAYS_LONG[i]}: o horário de abrir precisa ser antes do de fechar.`)
      if (d.brk && !(d.bs < d.be && d.bs >= d.opens && d.be <= d.closes)) return setErr(`${WEEKDAYS_LONG[i]}: o intervalo precisa estar dentro do expediente.`)
    }
    setBusy(true)
    const rows = days!
      .map((d, wd) => ({ d, wd }))
      .filter(({ d }) => d.open)
      .map(({ d, wd }) => ({ barbershop_id: shop.id, weekday: wd, opens: d.opens, closes: d.closes, break_start: d.brk ? d.bs : null, break_end: d.brk ? d.be : null }))
    const closed = days!.map((d, wd) => (d.open ? -1 : wd)).filter((wd) => wd >= 0)
    const up = rows.length ? await supabase.from('business_hours').upsert(rows) : { error: null }
    const del = closed.length ? await supabase.from('business_hours').delete().eq('barbershop_id', shop.id).in('weekday', closed) : { error: null }
    setBusy(false)
    if (up.error || del.error) return setErr(errorMessage(up.error ?? del.error))
    setMsg('Horários salvos.')
  }

  return (
    <section className="sec">
      <h2>Horário de funcionamento</h2>
      <div className="card list hours">
        <ErrorBox msg={err} />
        {msg && <div className="okmsg" style={{ marginTop: 12 }}>{msg}</div>}
        {days.map((d, i) => (
          <div className="row" key={i} style={{ gap: 10 }}>
            <div className="grow" style={{ flexBasis: 130 }}><b>{WEEKDAYS_LONG[i]}</b><small>{d.open ? (d.brk ? `intervalo ${d.bs}–${d.be}` : 'sem intervalo') : 'Fechado'}</small></div>
            {d.open && (
              <>
                <input type="time" aria-label={`${WEEKDAYS_LONG[i]} abre`} value={d.opens} onChange={(e) => upd(i, { opens: e.target.value })} />
                <span className="note">às</span>
                <input type="time" aria-label={`${WEEKDAYS_LONG[i]} fecha`} value={d.closes} onChange={(e) => upd(i, { closes: e.target.value })} />
                <button type="button" className="tag" onClick={() => upd(i, { brk: !d.brk })}>{d.brk ? 'Tirar intervalo' : '+ Intervalo'}</button>
                {d.brk && (
                  <>
                    <input type="time" aria-label="Início do intervalo" value={d.bs} onChange={(e) => upd(i, { bs: e.target.value })} />
                    <input type="time" aria-label="Fim do intervalo" value={d.be} onChange={(e) => upd(i, { be: e.target.value })} />
                  </>
                )}
              </>
            )}
            <Switch on={d.open} onChange={(v) => upd(i, { open: v })} label={`${WEEKDAYS_LONG[i]} aberto`} />
          </div>
        ))}
        <div style={{ padding: '14px 0' }}><button className="pill full" onClick={save} disabled={busy}>{busy ? 'Salvando…' : 'Salvar horários'}</button></div>
      </div>
    </section>
  )
}

function Blocks({ shop }: { shop: Shop }) {
  const tz = shop.timezone
  const { barbers } = useCatalog(shop.id)
  const [list, setList] = useState<Block[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('time_blocks')
      .select('id,barber_id,starts_at,ends_at,reason')
      .eq('barbershop_id', shop.id)
      .gte('ends_at', new Date().toISOString())
      .order('starts_at')
      .limit(50)
    if (error) return setErr(errorMessage(error))
    setList(data as Block[])
  }, [shop.id])
  useEffect(() => { load() }, [load])

  async function remove(id: string) {
    const { error } = await supabase.from('time_blocks').delete().eq('id', id)
    if (error) return setErr(errorMessage(error))
    load()
  }

  return (
    <section className="sec">
      <h2>Folgas e bloqueios<button className="lnk" onClick={() => setAdding(true)}>+ Bloquear</button></h2>
      <ErrorBox msg={err} />
      {list === null ? <Loading /> : !list.length ? (
        <div className="card empty"><p>Nenhum bloqueio. Use para feriados, folgas ou férias de um barbeiro.</p></div>
      ) : (
        <div className="card list">
          {list.map((b) => (
            <div className="row" key={b.id}>
              <div className="grow">
                <b>{b.reason || 'Bloqueado'} · {b.barber_id ? firstName(barbers.find((x) => x.id === b.barber_id)?.name ?? '') : 'Toda a barbearia'}</b>
                <small>{fmtDateShort(dateOfISO(b.starts_at, tz))} {fmtTime(b.starts_at, tz)} até {fmtDateShort(dateOfISO(b.ends_at, tz))} {fmtTime(b.ends_at, tz)}</small>
              </div>
              <button className="lnk" style={{ color: 'var(--bad)' }} onClick={() => remove(b.id)}>Remover</button>
            </div>
          ))}
        </div>
      )}
      {adding && <BlockForm shop={shop} barbers={barbers.filter((b) => b.active)} onClose={() => setAdding(false)} onSaved={load} />}
    </section>
  )
}

function BlockForm({ shop, barbers, onClose, onSaved }: { shop: Shop; barbers: { id: string; name: string }[]; onClose: () => void; onSaved: () => void }) {
  const today = todayStr(shop.timezone)
  const [barber, setBarber] = useState<string>('')
  const [d1, setD1] = useState(today)
  const [t1, setT1] = useState('00:00')
  const [d2, setD2] = useState(today)
  const [t2, setT2] = useState('23:59')
  const [reason, setReason] = useState('Folga')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const s = zonedToISO(d1, t1, shop.timezone)
    const en = zonedToISO(d2, t2, shop.timezone)
    if (en <= s) return setErr('O fim precisa ser depois do início.')
    setBusy(true)
    const { error } = await supabase.from('time_blocks').insert({ barbershop_id: shop.id, barber_id: barber || null, starts_at: s, ends_at: en, reason: reason.trim() || null })
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    onSaved()
    onClose()
  }

  return (
    <Sheet title="Bloquear horário" onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox msg={err} />
        <div className="fld">
          <label>Para quem</label>
          <div className="chips">
            <button type="button" className={barber === '' ? 'on' : ''} onClick={() => setBarber('')}>Toda a barbearia</button>
            {barbers.map((b) => <button type="button" key={b.id} className={barber === b.id ? 'on' : ''} onClick={() => setBarber(b.id)}>{firstName(b.name)}</button>)}
          </div>
        </div>
        <div className="fgrid">
          <div className="fld"><label htmlFor="d1">De</label><input id="d1" type="date" required value={d1} onChange={(e) => { setD1(e.target.value); if (e.target.value > d2) setD2(e.target.value) }} /></div>
          <div className="fld"><label htmlFor="t1">Hora</label><input id="t1" type="time" required value={t1} onChange={(e) => setT1(e.target.value)} /></div>
          <div className="fld"><label htmlFor="d2">Até</label><input id="d2" type="date" required value={d2} onChange={(e) => setD2(e.target.value)} /></div>
          <div className="fld"><label htmlFor="t2">Hora</label><input id="t2" type="time" required value={t2} onChange={(e) => setT2(e.target.value)} /></div>
        </div>
        <div className="fld"><label htmlFor="br">Motivo</label><input id="br" maxLength={80} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        <button className="pill full" disabled={busy}>{busy ? 'Salvando…' : 'Bloquear'}</button>
      </form>
    </Sheet>
  )
}
