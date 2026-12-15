-- Gestão de Barbearia — esquema inicial (MVP)
-- Multi-tenant em esquema compartilhado: toda linha pertence a uma barbearia (barbershop_id)
-- e o isolamento é garantido por Row Level Security + funções security definer.

create extension if not exists btree_gist with schema extensions;

-- ───────────────────────── Tabelas ─────────────────────────

create table public.barbershops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name text not null check (char_length(name) between 2 and 80),
  tagline text check (char_length(tagline) <= 80),
  address text check (char_length(address) <= 160),
  whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  timezone text not null default 'America/Sao_Paulo',
  slot_minutes int not null default 30 check (slot_minutes in (10, 15, 20, 30, 60)),
  booking_window_days int not null default 30 check (booking_window_days between 1 and 90),
  min_notice_minutes int not null default 60 check (min_notice_minutes between 0 and 2880),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.memberships (
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  primary key (barbershop_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id);

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  specialty text check (char_length(specialty) <= 60),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, barbershop_id)
);
create index barbers_shop_idx on public.barbers(barbershop_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  description text check (char_length(description) <= 120),
  price_cents int not null check (price_cents between 0 and 10000000),
  duration_min int not null check (duration_min between 5 and 480),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, barbershop_id)
);
create index services_shop_idx on public.services(barbershop_id);

-- Um intervalo por dia da semana (0 = domingo). Dia sem linha = fechado.
create table public.business_hours (
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null,
  break_start time,
  break_end time,
  primary key (barbershop_id, weekday),
  check (opens < closes),
  check ((break_start is null) = (break_end is null)),
  check (break_start is null or (break_start < break_end and break_start >= opens and break_end <= closes))
);

-- Folgas, almoço avulso, férias. barber_id nulo = vale para a barbearia toda.
create table public.time_blocks (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  barber_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text check (char_length(reason) <= 80),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (barber_id, barbershop_id) references public.barbers(id, barbershop_id) on delete cascade
);
create index time_blocks_shop_idx on public.time_blocks(barbershop_id, starts_at);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (phone ~ '^[0-9]{10,13}$'),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  unique (barbershop_id, phone),
  unique (id, barbershop_id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  barber_id uuid not null,
  customer_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked', 'completed', 'canceled', 'no_show')),
  total_cents int not null check (total_cents >= 0),
  source text not null check (source in ('online', 'panel')),
  public_token uuid not null default gen_random_uuid() unique,
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  canceled_at timestamptz,
  check (ends_at > starts_at),
  foreign key (barber_id, barbershop_id) references public.barbers(id, barbershop_id),
  foreign key (customer_id, barbershop_id) references public.customers(id, barbershop_id),
  -- Nunca dois atendimentos ativos sobrepostos para o mesmo barbeiro (vale mesmo com cliques simultâneos)
  constraint appointments_no_overlap exclude using gist (
    barber_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('booked', 'completed'))
);
create index appointments_shop_start_idx on public.appointments(barbershop_id, starts_at);
create index appointments_customer_idx on public.appointments(customer_id);

create table public.appointment_services (
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  barbershop_id uuid not null,
  service_id uuid not null,
  name text not null,
  price_cents int not null check (price_cents >= 0),
  duration_min int not null check (duration_min > 0),
  primary key (appointment_id, service_id),
  foreign key (service_id, barbershop_id) references public.services(id, barbershop_id)
);
create index appointment_services_shop_idx on public.appointment_services(barbershop_id);

-- ───────────────────────── Funções de acesso ─────────────────────────

create function public.is_member(shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.barbershop_id = shop and m.user_id = (select auth.uid())
  );
$$;

create function public.is_owner(shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.barbershop_id = shop and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

create function public.is_published(shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select b.is_published from public.barbershops b where b.id = shop), false);
$$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.barbershops enable row level security;
alter table public.memberships enable row level security;
alter table public.barbers enable row level security;
alter table public.services enable row level security;
alter table public.business_hours enable row level security;
alter table public.time_blocks enable row level security;
alter table public.customers enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_services enable row level security;

-- Barbearia: dados públicos se publicada; edição só pelo dono. Criação via create_barbershop().
create policy shop_read on public.barbershops for select to anon, authenticated
  using (is_published or public.is_member(id));
create policy shop_update on public.barbershops for update to authenticated
  using (public.is_owner(id)) with check (public.is_owner(id));

create policy membership_read on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or public.is_member(barbershop_id));

-- Catálogo público (barbeiros, serviços, horários) + gestão pelos membros
create policy barbers_public_read on public.barbers for select to anon, authenticated
  using ((active and public.is_published(barbershop_id)) or public.is_member(barbershop_id));
create policy barbers_write on public.barbers for all to authenticated
  using (public.is_member(barbershop_id)) with check (public.is_member(barbershop_id));

create policy services_public_read on public.services for select to anon, authenticated
  using ((active and public.is_published(barbershop_id)) or public.is_member(barbershop_id));
create policy services_write on public.services for all to authenticated
  using (public.is_member(barbershop_id)) with check (public.is_member(barbershop_id));

create policy hours_public_read on public.business_hours for select to anon, authenticated
  using (public.is_published(barbershop_id) or public.is_member(barbershop_id));
create policy hours_write on public.business_hours for all to authenticated
  using (public.is_member(barbershop_id)) with check (public.is_member(barbershop_id));

-- Dados privados: só membros
create policy blocks_member on public.time_blocks for all to authenticated
  using (public.is_member(barbershop_id)) with check (public.is_member(barbershop_id));
create policy customers_member on public.customers for all to authenticated
  using (public.is_member(barbershop_id)) with check (public.is_member(barbershop_id));
create policy appt_member_read on public.appointments for select to authenticated
  using (public.is_member(barbershop_id));
create policy appt_member_update on public.appointments for update to authenticated
  using (public.is_member(barbershop_id)) with check (public.is_member(barbershop_id));
create policy appt_services_member_read on public.appointment_services for select to authenticated
  using (public.is_member(barbershop_id));
-- Inserção de agendamentos só pelas funções abaixo (preço e duração calculados no servidor).

-- Membros só podem alterar status e observações de um agendamento
revoke update on public.appointments from authenticated;
grant update (status, notes, canceled_at) on public.appointments to authenticated;

-- ───────────────────────── Regras de negócio ─────────────────────────

-- Cria a barbearia do usuário logado, já com horário padrão
create function public.create_barbershop(p_name text, p_slug text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  insert into public.barbershops(name, slug) values (trim(p_name), lower(trim(p_slug))) returning id into v_id;
  insert into public.memberships(barbershop_id, user_id, role) values (v_id, (select auth.uid()), 'owner');
  insert into public.business_hours(barbershop_id, weekday, opens, closes, break_start, break_end)
  select v_id, d::smallint, time '09:00', time '19:00', time '12:00', time '13:00' from generate_series(1, 5) d
  union all select v_id, 6::smallint, time '08:00', time '18:00', null::time, null::time;
  return v_id;
exception when unique_violation then
  raise exception 'slug_taken';
end $$;

-- Horários livres de um dia para um conjunto de serviços (não expõe dados de clientes)
create function public.get_availability(p_slug text, p_date date, p_service_ids uuid[], p_barber_id uuid default null)
returns table (starts_at timestamptz, barber_id uuid)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_shop public.barbershops;
  v_hours public.business_hours;
  v_duration int;
  v_count int;
begin
  select * into v_shop from public.barbershops b where b.slug = p_slug and b.is_published;
  if not found then raise exception 'shop_not_found'; end if;

  select coalesce(sum(s.duration_min), 0), count(*) into v_duration, v_count
  from public.services s
  where s.barbershop_id = v_shop.id and s.active and s.id = any(p_service_ids);
  if v_count = 0 or v_count <> coalesce(array_length(p_service_ids, 1), 0) then raise exception 'invalid_services'; end if;

  if p_date < (now() at time zone v_shop.timezone)::date
     or p_date > (now() at time zone v_shop.timezone)::date + v_shop.booking_window_days then
    return;
  end if;

  select * into v_hours from public.business_hours h
  where h.barbershop_id = v_shop.id and h.weekday = extract(dow from p_date)::smallint;
  if not found then return; end if;

  return query
  with slots as (
    select (ts at time zone v_shop.timezone) as s_start,
           (ts at time zone v_shop.timezone) + make_interval(mins => v_duration) as s_end,
           ts as local_ts
    from generate_series(p_date + v_hours.opens,
                         p_date + v_hours.closes - make_interval(mins => v_duration),
                         make_interval(mins => v_shop.slot_minutes)) ts
  )
  select sl.s_start, br.id
  from slots sl
  cross join public.barbers br
  where br.barbershop_id = v_shop.id and br.active
    and (p_barber_id is null or br.id = p_barber_id)
    and sl.s_start >= now() + make_interval(mins => v_shop.min_notice_minutes)
    and (v_hours.break_start is null
         or not (sl.local_ts < p_date + v_hours.break_end
                 and sl.local_ts + make_interval(mins => v_duration) > p_date + v_hours.break_start))
    and not exists (
      select 1 from public.appointments a
      where a.barber_id = br.id and a.status in ('booked', 'completed')
        and a.starts_at < sl.s_end and a.ends_at > sl.s_start)
    and not exists (
      select 1 from public.time_blocks tb
      where tb.barbershop_id = v_shop.id and (tb.barber_id is null or tb.barber_id = br.id)
        and tb.starts_at < sl.s_end and tb.ends_at > sl.s_start)
  order by sl.s_start, br.sort, br.name;
end $$;

-- Núcleo de criação de agendamento (interno)
create function public._create_appointment(
  p_shop uuid, p_barber_id uuid, p_service_ids uuid[], p_starts_at timestamptz,
  p_name text, p_phone text, p_source text
) returns public.appointments
language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_name text := trim(coalesce(p_name, ''));
  v_duration int; v_total int; v_count int;
  v_customer uuid;
  v_appt public.appointments;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then raise exception 'invalid_name'; end if;
  if v_phone !~ '^[0-9]{10,13}$' then raise exception 'invalid_phone'; end if;

  select coalesce(sum(s.duration_min), 0), coalesce(sum(s.price_cents), 0), count(*)
  into v_duration, v_total, v_count
  from public.services s
  where s.barbershop_id = p_shop and s.active and s.id = any(p_service_ids);
  if v_count = 0 or v_count <> coalesce(array_length(p_service_ids, 1), 0) then raise exception 'invalid_services'; end if;

  if not exists (select 1 from public.barbers b where b.id = p_barber_id and b.barbershop_id = p_shop and b.active) then
    raise exception 'invalid_barber';
  end if;

  insert into public.customers(barbershop_id, name, phone) values (p_shop, v_name, v_phone)
  on conflict (barbershop_id, phone) do update set name = excluded.name
  returning id into v_customer;

  if p_source = 'online' and (
    select count(*) from public.appointments a
    where a.customer_id = v_customer and a.status = 'booked' and a.starts_at > now()) >= 3 then
    raise exception 'too_many_bookings';
  end if;

  begin
    insert into public.appointments(barbershop_id, barber_id, customer_id, starts_at, ends_at, total_cents, source)
    values (p_shop, p_barber_id, v_customer, p_starts_at, p_starts_at + make_interval(mins => v_duration), v_total, p_source)
    returning * into v_appt;
  exception when exclusion_violation then
    raise exception 'slot_taken';
  end;

  insert into public.appointment_services(appointment_id, barbershop_id, service_id, name, price_cents, duration_min)
  select v_appt.id, p_shop, s.id, s.name, s.price_cents, s.duration_min
  from public.services s where s.barbershop_id = p_shop and s.id = any(p_service_ids);

  return v_appt;
end $$;
revoke all on function public._create_appointment(uuid, uuid, uuid[], timestamptz, text, text, text) from public, anon, authenticated;

-- Agendamento online pelo cliente (link público)
create function public.book_appointment(
  p_slug text, p_service_ids uuid[], p_starts_at timestamptz, p_barber_id uuid,
  p_name text, p_phone text
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_shop public.barbershops;
  v_barber uuid;
  v_appt public.appointments;
begin
  select * into v_shop from public.barbershops b where b.slug = p_slug and b.is_published;
  if not found then raise exception 'shop_not_found'; end if;

  select av.barber_id into v_barber
  from public.get_availability(p_slug, (p_starts_at at time zone v_shop.timezone)::date, p_service_ids, p_barber_id) av
  where av.starts_at = p_starts_at
  limit 1;
  if v_barber is null then raise exception 'slot_unavailable'; end if;

  v_appt := public._create_appointment(v_shop.id, v_barber, p_service_ids, p_starts_at, p_name, p_phone, 'online');

  return json_build_object(
    'token', v_appt.public_token, 'starts_at', v_appt.starts_at, 'ends_at', v_appt.ends_at,
    'total_cents', v_appt.total_cents,
    'barber_name', (select b.name from public.barbers b where b.id = v_appt.barber_id));
end $$;

-- Agendamento lançado pelo painel (sem regra de horário de funcionamento; ainda sem sobreposição)
create function public.panel_create_appointment(
  p_shop uuid, p_barber_id uuid, p_service_ids uuid[], p_starts_at timestamptz,
  p_name text, p_phone text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_appt public.appointments;
begin
  if not public.is_member(p_shop) then raise exception 'forbidden'; end if;
  v_appt := public._create_appointment(p_shop, p_barber_id, p_service_ids, p_starts_at, p_name, p_phone, 'panel');
  return v_appt.id;
end $$;

-- "Meus horários" do cliente: só por tokens que o próprio navegador guardou
create function public.get_public_appointments(p_tokens uuid[])
returns table (token uuid, starts_at timestamptz, ends_at timestamptz, status text, total_cents int,
               barber_name text, services text, shop_slug text, shop_name text)
language sql stable security definer set search_path = '' as $$
  select a.public_token, a.starts_at, a.ends_at, a.status, a.total_cents, br.name,
         (select string_agg(x.name, ' + ' order by x.name) from public.appointment_services x where x.appointment_id = a.id),
         b.slug, b.name
  from public.appointments a
  join public.barbershops b on b.id = a.barbershop_id
  join public.barbers br on br.id = a.barber_id
  where a.public_token = any(p_tokens[1:20])
  order by a.starts_at;
$$;

create function public.cancel_public_appointment(p_token uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.appointments set status = 'canceled', canceled_at = now()
  where public_token = p_token and status = 'booked' and starts_at > now();
  return found;
end $$;

grant execute on function public.get_availability(text, date, uuid[], uuid) to anon, authenticated;
grant execute on function public.book_appointment(text, uuid[], timestamptz, uuid, text, text) to anon, authenticated;
grant execute on function public.get_public_appointments(uuid[]) to anon, authenticated;
grant execute on function public.cancel_public_appointment(uuid) to anon, authenticated;
revoke execute on function public.create_barbershop(text, text) from public, anon;
revoke execute on function public.panel_create_appointment(uuid, uuid, uuid[], timestamptz, text, text) from public, anon;
grant execute on function public.create_barbershop(text, text) to authenticated;
grant execute on function public.panel_create_appointment(uuid, uuid, uuid[], timestamptz, text, text) to authenticated;
