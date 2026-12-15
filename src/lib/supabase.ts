import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!url || !key) throw new Error('Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env')

export const supabase = createClient(url, key)

export type Shop = {
  id: string
  slug: string
  name: string
  tagline: string | null
  address: string | null
  whatsapp: string | null
  timezone: string
  slot_minutes: number
  booking_window_days: number
  min_notice_minutes: number
  is_published: boolean
}

export type Barber = { id: string; barbershop_id: string; name: string; specialty: string | null; active: boolean; sort: number }

export type Service = {
  id: string
  barbershop_id: string
  name: string
  description: string | null
  price_cents: number
  duration_min: number
  active: boolean
  sort: number
}

export type Hours = {
  barbershop_id: string
  weekday: number
  opens: string
  closes: string
  break_start: string | null
  break_end: string | null
}

export type Status = 'booked' | 'completed' | 'canceled' | 'no_show'

export type Appointment = {
  id: string
  barber_id: string
  customer_id: string
  starts_at: string
  ends_at: string
  status: Status
  total_cents: number
  source: 'online' | 'panel'
  notes: string | null
  customers: { name: string; phone: string } | null
  appointment_services: { name: string }[]
}

export type Block = { id: string; barber_id: string | null; starts_at: string; ends_at: string; reason: string | null }
