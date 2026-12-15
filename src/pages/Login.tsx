import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/errors'
import { ErrorBox } from '../components/ui'

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setInfo(null)
    if (password.length < 8) return setErr('A senha precisa ter pelo menos 8 caracteres.')
    setBusy(true)
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
        })
        if (error) throw error
        if (!data.session) setInfo('Conta criada. Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre aqui.')
      }
    } catch (ex) {
      setErr(errorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="wrap" style={{ maxWidth: 420, paddingTop: 'max(60px, 10vh)' }}>
      <div className="brand" style={{ fontSize: 17, marginBottom: 28 }}>
        <i>GB</i>Gestão de Barbearia
      </div>
      <h1 style={{ fontSize: 34 }}>{mode === 'in' ? 'Entrar.' : 'Criar conta.'}</h1>
      <p className="note" style={{ fontSize: 15, margin: '8px 0 24px' }}>
        {mode === 'in' ? 'Acesse o painel da sua barbearia.' : 'Comece a organizar sua barbearia em poucos minutos.'}
      </p>
      <form className="card" onSubmit={submit}>
        <ErrorBox msg={err} />
        {info && <div className="okmsg">{info}</div>}
        <div className="fld">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="fld">
          <label htmlFor="pw">Senha</label>
          <input
            id="pw"
            type="password"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button className="pill full" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'in' ? 'Entrar' : 'Criar conta'}
        </button>
      </form>
      <p style={{ textAlign: 'center', marginTop: 18, fontSize: 15 }}>
        {mode === 'in' ? 'Ainda não tem conta? ' : 'Já tem conta? '}
        <button className="lnk" style={{ fontSize: 15 }} onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(null); setInfo(null) }}>
          {mode === 'in' ? 'Criar conta' : 'Entrar'}
        </button>
      </p>
    </main>
  )
}
