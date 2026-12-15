import { useState, type FormEvent } from 'react'
import { useShop } from '../lib/session'
import { useCatalog } from '../lib/data'
import { supabase, type Service } from '../lib/supabase'
import { brl, centsToInput, parseBRL } from '../lib/format'
import { errorMessage } from '../lib/errors'
import { ErrorBox, Header, Loading, Sheet, Switch } from '../components/ui'

export default function Servicos() {
  const shop = useShop()
  const { services, loading, error, reload } = useCatalog(shop.id)
  const [edit, setEdit] = useState<Service | 'new' | null>(null)

  if (loading) return <Loading />
  return (
    <>
      <Header title="Serviços" sub="Preço e duração que o cliente vê no link." action={<button className="pill" onClick={() => setEdit('new')}>+ Serviço</button>} />
      <ErrorBox msg={error} />
      {!services.length ? (
        <div className="card empty">
          <p>Nenhum serviço cadastrado. Comece pelo corte mais pedido.</p>
          <button className="pill" onClick={() => setEdit('new')}>Cadastrar serviço</button>
        </div>
      ) : (
        <div className="card list">
          {services.map((s) => (
            <button className="row" key={s.id} onClick={() => setEdit(s)} style={{ opacity: s.active ? 1 : 0.5 }}>
              <div className="grow">
                <b>{s.name}</b>
                <small>{s.duration_min} min{s.description ? ` · ${s.description}` : ''}{s.active ? '' : ' · desativado'}</small>
              </div>
              <span className="pr">{brl(s.price_cents)}</span>
            </button>
          ))}
        </div>
      )}
      {edit && <ServiceForm shopId={shop.id} svc={edit === 'new' ? null : edit} sort={services.length} onClose={() => setEdit(null)} onSaved={reload} />}
    </>
  )
}

function ServiceForm({ shopId, svc, sort, onClose, onSaved }: { shopId: string; svc: Service | null; sort: number; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(svc?.name ?? '')
  const [desc, setDesc] = useState(svc?.description ?? '')
  const [price, setPrice] = useState(svc ? centsToInput(svc.price_cents) : '')
  const [dur, setDur] = useState(String(svc?.duration_min ?? 30))
  const [active, setActive] = useState(svc?.active ?? true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const cents = parseBRL(price)
    const minutes = Number(dur)
    if (cents === null) return setErr('Informe um preço válido, por exemplo 45 ou 45,90.')
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) return setErr('A duração deve ser entre 5 e 480 minutos.')
    setBusy(true)
    const row = { name: name.trim(), description: desc.trim() || null, price_cents: cents, duration_min: minutes, active }
    const { error } = svc
      ? await supabase.from('services').update(row).eq('id', svc.id)
      : await supabase.from('services').insert({ ...row, barbershop_id: shopId, sort })
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    onSaved()
    onClose()
  }

  async function remove() {
    if (!svc) return
    setBusy(true)
    const { error } = await supabase.from('services').delete().eq('id', svc.id)
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    onSaved()
    onClose()
  }

  return (
    <Sheet title={svc ? 'Editar serviço' : 'Novo serviço'} onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox msg={err} />
        <div className="fld"><label htmlFor="sn">Nome</label><input id="sn" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Corte masculino" /></div>
        <div className="fld"><label htmlFor="sd">Descrição (opcional)</label><input id="sd" maxLength={120} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Tesoura ou máquina, com lavagem" /></div>
        <div className="fgrid">
          <div className="fld"><label htmlFor="sp">Preço (R$)</label><input id="sp" required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="45,00" /></div>
          <div className="fld"><label htmlFor="sm">Duração (min)</label><input id="sm" required type="number" min={5} max={480} step={5} value={dur} onChange={(e) => setDur(e.target.value)} /></div>
        </div>
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="grow"><b>Ativo</b><small>Serviços desativados somem do link do cliente.</small></div>
          <Switch on={active} onChange={setActive} label="Serviço ativo" />
        </div>
        <button className="pill full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
        {svc && <button type="button" className="pill red full" style={{ marginTop: 10 }} disabled={busy} onClick={remove}>Apagar serviço</button>}
      </form>
    </Sheet>
  )
}
