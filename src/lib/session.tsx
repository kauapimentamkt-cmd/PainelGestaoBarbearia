import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Shop } from './supabase'

type Ctx = {
  session: Session | null
  shop: Shop | null
  loading: boolean
  reloadShop: () => Promise<void>
  setShop: (s: Shop) => void
}

const SessionContext = createContext<Ctx | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [shop, setShop] = useState<Shop | null>(null)
  const [loading, setLoading] = useState(true)

  const loadShop = useCallback(async (s: Session | null) => {
    if (!s) {
      setShop(null)
      return
    }
    // A barbearia vem da associação (membership) do usuário logado, nunca de um id vindo da URL.
    const { data } = await supabase
      .from('memberships')
      .select('barbershops(*)')
      .eq('user_id', s.user.id)
      .order('created_at')
      .limit(1)
      .maybeSingle()
    setShop((data?.barbershops as unknown as Shop) ?? null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadShop(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setTimeout(() => loadShop(s), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadShop])

  const reloadShop = useCallback(() => loadShop(session), [loadShop, session])

  return (
    <SessionContext.Provider value={{ session, shop, loading, reloadShop, setShop }}>{children}</SessionContext.Provider>
  )
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession fora do SessionProvider')
  return ctx
}

/** Para páginas internas: a barbearia sempre existe aqui. */
export function useShop() {
  const { shop } = useSession()
  if (!shop) throw new Error('Barbearia não carregada')
  return shop
}
