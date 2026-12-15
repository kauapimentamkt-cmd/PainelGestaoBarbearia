import { useEffect, useState } from 'react'
import { useShop } from '../lib/session'
import { supabase } from '../lib/supabase'
import { formatPhone, brl } from '../lib/format'
import { dateOfISO, fmtDateShort, fmtTime } from '../lib/time'
import { errorMessage } from '../lib/errors'
import { STATUS_LABEL } from '../lib/data'
import { ErrorBox, Header, Loading, Sheet } from '../components/ui'

type Row = {
  id: string
  name: string
  phone: string
  notes: string | null
  created_at: string
  visits: { count: number }[]
  last: { starts_at: string }[]
}
type Hist = { id: string; starts_at: string; status: string; total_cents: number; appointment_services: { name: string }[] }

export default function Clientes() {
  const shop = useShop()
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [total, setTotal] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  const [open, setOpen] = useState<Row | null>(null)

  useEffect(() => {
    const term = q.replace(/[^\p{L}\p{N} ]/gu, '').trim()
    const t = setTimeout(async () => {
      let query = supabase
        .from('customers')
        .select('id,name,phone,notes,created_at,visits:appointments(count),last:appointments(starts_at)', { count: 'exact' })
        .eq('barbershop_id', shop.id)
        .order('name')
        .order('starts_at', { referencedTable: 'last', ascending: false })
        .limit(1, { referencedTable: 'last' })
        .limit(200)
      if (term) {
        const digits = term.replace(/\D/g, '')
        query = digits.length >= 3 ? query.or(`name.ilike.%${term}%,phone.ilike.%${digits}%`) : query.ilike('name', `%${term}%`)
      }
      const { data, error, count } = await query
      if (error) return setErr(errorMessage(error))
      setRows(data as unknown as Row[])
      setTotal(count ?? 0)
      setErr(null)
    }, 250)
    return () => clearTimeout(t)
  }, [q, shop.id])

  return (
    <>
      <Header title="Clientes" sub={rows ? `${total} ${total === 1 ? 'cliente cadastrado' : 'clientes cadastrados'}` : undefined} />
      <input
        type="search"
        placeholder="Buscar por nome ou telefone"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={{ marginBottom: 14, borderRadius: 99, background: 'var(--sf)', boxShadow: 'var(--sh)' }}
        aria-label="Buscar cliente"
      />
      <ErrorBox msg={err} />
      {rows === null ? (
        <Loading />
      ) : !rows.length ? (
        <div className="card empty"><p>{q ? 'Nenhum cliente encontrado.' : 'Os clientes aparecem aqui assim que fizerem o primeiro agendamento.'}</p></div>
      ) : (
        <div className="card list">
          {rows.map((c) => (
            <button className="row" key={c.id} onClick={() => setOpen(c)}>
              <div className="grow">
                <b>{c.name}</b>
                <small>{formatPhone(c.phone)}{c.last[0] ? ` · última visita ${fmtDateShort(dateOfISO(c.last[0].starts_at, shop.timezone))}` : ''}</small>
              </div>
              <span className="tag">{c.visits[0]?.count ?? 0} {c.visits[0]?.count === 1 ? 'visita' : 'visitas'}</span>
            </button>
          ))}
        </div>
      )}
      {open && <ClientSheet c={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function ClientSheet({ c, onClose }: { c: Row; onClose: () => void }) {
  const shop = useShop()
  const [hist, setHist] = useState<Hist[] | null>(null)
  const [notes, setNotes] = useState(c.notes ?? '')
  const [saved, setSaved] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('appointments')
      .select('id,starts_at,status,total_cents,appointment_services(name)')
      .eq('customer_id', c.id)
      .order('starts_at', { ascending: false })
      .limit(20)
      .then(({ data, error }) => (error ? setErr(errorMessage(error)) : setHist(data as Hist[])))
  }, [c.id])

  async function save() {
    const { error } = await supabase.from('customers').update({ notes: notes.trim() || null }).eq('id', c.id)
    if (error) return setErr(errorMessage(error))
    c.notes = notes
    setSaved(true)
  }

  return (
    <Sheet title={c.name} onClose={onClose}>
      <ErrorBox msg={err} />
      <div className="card list" style={{ marginBottom: 14 }}>
        <div className="row">
          <span className="grow">WhatsApp</span>
          <a href={`https://wa.me/55${c.phone}`} target="_blank" rel="noreferrer">{formatPhone(c.phone)}</a>
        </div>
        <div className="row"><span className="grow">Cliente desde</span><span>{fmtDateShort(dateOfISO(c.created_at, shop.timezone))}</span></div>
      </div>
      <div className="fld">
        <label htmlFor="nt">Anotações</label>
        <textarea id="nt" rows={3} maxLength={500} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false) }} placeholder="Corte preferido, alergias a produtos, aniversário…" />
      </div>
      <button className="pill gh full" onClick={save} disabled={saved}>{saved ? 'Salvo' : 'Salvar anotações'}</button>
      <section className="sec">
        <h2>Histórico</h2>
        {hist === null ? <Loading /> : !hist.length ? <p className="note">Sem atendimentos ainda.</p> : (
          <div className="card list">
            {hist.map((h) => {
              const [label, cls] = STATUS_LABEL[h.status]
              return (
                <div className="row" key={h.id}>
                  <div className="grow">
                    <b>{h.appointment_services.map((s) => s.name).join(' + ')}</b>
                    <small>{fmtDateShort(dateOfISO(h.starts_at, shop.timezone))} às {fmtTime(h.starts_at, shop.timezone)} · {brl(h.total_cents)}</small>
                  </div>
                  <span className={`tag ${cls}`}>{label}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </Sheet>
  )
}
