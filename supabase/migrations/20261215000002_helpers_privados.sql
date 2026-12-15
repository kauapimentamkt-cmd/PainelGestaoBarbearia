-- Move as funções auxiliares de RLS para um schema que não é exposto pela API.
-- As políticas continuam funcionando (referenciam a função, não o nome).
create schema if not exists private;
grant usage on schema private to anon, authenticated;

alter function public.is_member(uuid) set schema private;
alter function public.is_owner(uuid) set schema private;
alter function public.is_published(uuid) set schema private;

create or replace function public.panel_create_appointment(
  p_shop uuid, p_barber_id uuid, p_service_ids uuid[], p_starts_at timestamptz,
  p_name text, p_phone text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_appt public.appointments;
begin
  if not private.is_member(p_shop) then raise exception 'forbidden'; end if;
  v_appt := public._create_appointment(p_shop, p_barber_id, p_service_ids, p_starts_at, p_name, p_phone, 'panel');
  return v_appt.id;
end $$;
