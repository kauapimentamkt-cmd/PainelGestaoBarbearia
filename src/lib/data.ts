import { useCallback, useEffect, useState } from 'react'
import { supabase, type Appointment, type Barber, type Service } from './supabase'
import { errorMessage } from './errors'

/** Barbeiros e serviços da barbearia (o RLS já limita à barbearia do usuário; filtramos por id também). */
export function useCatalog(shopId: string) {
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const [b, s] = await Promise.all([
      supabase.from('barbers').select('*').eq('barbershop_id', shopId).order('sort').order('name'),
      supabase.from('services').select('*').eq('barbershop_id', shopId).order('sort').order('name'),
    ])
    if (b.error || s.error) setError(errorMessage(b.error ?? s.error))
    else {
      setBarbers(b.data as Barber[])
      setServices(s.data as Service[])
      setError(null)
    }
    setLoading(false)
  }, [shopId])

  useEffect(() => {
    reload()
  }, [reload])

  return { barbers, services, loading, error, reload }
}

export const APPT_SELECT =
  'id,barber_id,customer_id,starts_at,ends_at,status,total_cents,source,notes,customers(name,phone),appointment_services(name)'

export async function fetchAppointments(shopId: string, fromISO: string, toISO: string) {
  const { data, error } = await supabase
    .from('appointments')
    .select(APPT_SELECT)
    .eq('barbershop_id', shopId)
    .gte('starts_at', fromISO)
    .lt('starts_at', toISO)
    .order('starts_at')
    .limit(500)
  if (error) throw error
  return data as unknown as Appointment[]
}

export const STATUS_LABEL: Record<string, [string, string]> = {
  booked: ['Agendado', 'ac'],
  completed: ['Concluído', 'ok'],
  canceled: ['Cancelado', ''],
  no_show: ['Faltou', 'bad'],
}
