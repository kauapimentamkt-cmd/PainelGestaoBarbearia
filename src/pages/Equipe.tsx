import { useState, type FormEvent } from 'react'
import { useShop } from '../lib/session'
import { useCatalog } from '../lib/data'
import { supabase, type Barber } from '../lib/supabase'
import { initials } from '../lib/format'
import { errorMessage } from '../lib/errors'
import { ErrorBox, Header, Loading, Sheet, Switch } from '../components/ui'

export default function Equipe() {
  const shop = useShop()
  const { barbers, loading, error, reload } = useCatalog(shop.id)
  const [edit, setEdit] = useState<Barber | 'new' | null>(null)

  if (loading) return <Loading />
  return (
    <>
      <Header title="Equipe" sub="Barbeiros ilimitados no seu plano." action={<button className="pill" onClick={() => setEdit('new')}>+ Barbeiro</button>} />
      <ErrorBox msg={error} />
      {!barbers.length ? (
        <div className="card empty">
          <p>Cadastre quem atende na barbearia. Cada barbeiro tem a própria agenda.</p>
          <button className="pill" onClick={() => setEdit('new')}>Cadastrar barbeiro</button>
        </div>
      ) : (
        <div className="card list">
          {barbers.map((b) => (
            <button className="row" key={b.id} onClick={() => setEdit(b)} style={{ opacity: b.active ? 1 : 0.5 }}>
              <div className="av">{initials(b.name)}</div>
              <div className="grow"><b>{b.name}</b><small>{b.specialty || 'Barbeiro'}{b.active ? '' : ' · desativado'}</small></div>
              <span className="lnk">Editar</span>
            </button>
          ))}
        </div>
      )}
      <p className="note" style={{ marginTop: 14 }}>Comissões e acesso individual para cada barbeiro chegam na próxima versão.</p>
      {edit && <BarberForm shopId={shop.id} b={edit === 'new' ? null : edit} sort={barbers.length} onClose={() => setEdit(null)} onSaved={reload} />}
    </>
  )
}

function BarberForm({ shopId, b, sort, onClose, onSaved }: { shopId: string; b: Barber | null; sort: number; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(b?.name ?? '')
  const [spec, setSpec] = useState(b?.specialty ?? '')
  const [active, setActive] = useState(b?.active ?? true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const row = { name: name.trim(), specialty: spec.trim() || null, active }
    const { error } = b ? await supabase.from('barbers').update(row).eq('id', b.id) : await supabase.from('barbers').insert({ ...row, barbershop_id: shopId, sort })
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    onSaved()
    onClose()
  }

  async function remove() {
    if (!b) return
    setBusy(true)
    const { error } = await supabase.from('barbers').delete().eq('id', b.id)
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    onSaved()
    onClose()
  }

  return (
    <Sheet title={b ? 'Editar barbeiro' : 'Novo barbeiro'} onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox msg={err} />
        <div className="fld"><label htmlFor="bn">Nome</label><input id="bn" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rafael Costa" /></div>
        <div className="fld"><label htmlFor="bs">Especialidade (opcional)</label><input id="bs" maxLength={60} value={spec} onChange={(e) => setSpec(e.target.value)} placeholder="Degradê e navalha" /></div>
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="grow"><b>Atendendo</b><small>Desative quando o barbeiro sair ou entrar de férias longas.</small></div>
          <Switch on={active} onChange={setActive} label="Barbeiro ativo" />
        </div>
        <button className="pill full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
        {b && <button type="button" className="pill red full" style={{ marginTop: 10 }} disabled={busy} onClick={remove}>Apagar barbeiro</button>}
      </form>
    </Sheet>
  )
}
