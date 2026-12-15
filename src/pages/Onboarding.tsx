import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/errors'
import { useSession } from '../lib/session'
import { ErrorBox } from '../components/ui'

export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)

export default function Onboarding() {
  const { reloadShop } = useSession()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const finalSlug = touched ? slug : slugify(name)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(finalSlug)) return setErr('O link precisa ter de 3 a 40 letras, números ou hífens.')
    setBusy(true)
    const { error } = await supabase.rpc('create_barbershop', { p_name: name, p_slug: finalSlug })
    setBusy(false)
    if (error) return setErr(errorMessage(error))
    await reloadShop()
  }

  return (
    <main className="wrap" style={{ maxWidth: 460, paddingTop: 'max(60px, 10vh)' }}>
      <h1 style={{ fontSize: 34 }}>Sua barbearia.</h1>
      <p className="note" style={{ fontSize: 15, margin: '8px 0 24px' }}>
        Só o nome e o link. Serviços, equipe e horários você ajusta depois.
      </p>
      <form className="card" onSubmit={submit}>
        <ErrorBox msg={err} />
        <div className="fld">
          <label htmlFor="n">Nome da barbearia</label>
          <input id="n" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Dom Corte" />
        </div>
        <div className="fld">
          <label htmlFor="s">Link de agendamento</label>
          <input
            id="s"
            value={finalSlug}
            onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)) }}
            placeholder="dom-corte"
          />
          <span className="note">Seus clientes vão agendar em …/{finalSlug || 'seu-link'}</span>
        </div>
        <button className="pill full" disabled={busy || name.trim().length < 2}>
          {busy ? 'Criando…' : 'Criar barbearia'}
        </button>
      </form>
      <p style={{ textAlign: 'center', marginTop: 18 }}>
        <button className="lnk" onClick={() => supabase.auth.signOut()}>Sair da conta</button>
      </p>
    </main>
  )
}
