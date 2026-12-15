-- Permissões explícitas por papel. O RLS continua decidindo QUAIS linhas cada um vê;
-- estes grants decidem QUAIS operações a API aceita.

grant usage on schema public to anon, authenticated;
grant execute on function private.is_member(uuid), private.is_owner(uuid), private.is_published(uuid) to anon, authenticated;

-- Visitante (link público): só leitura do catálogo
grant select on public.barbershops, public.barbers, public.services, public.business_hours to anon;

-- Dono / equipe (logados)
grant select on public.barbershops, public.memberships, public.appointments, public.appointment_services to authenticated;
grant update (name, tagline, address, whatsapp, slot_minutes, booking_window_days, min_notice_minutes, is_published)
  on public.barbershops to authenticated;
grant select, insert, update, delete on public.barbers, public.services, public.business_hours, public.time_blocks to authenticated;
grant select, insert, update on public.customers to authenticated;
grant update (status, notes, canceled_at) on public.appointments to authenticated;
