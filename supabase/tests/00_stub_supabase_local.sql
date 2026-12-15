-- Simula o mínimo do Supabase (auth.uid, papéis anon/authenticated) para rodar os testes num Postgres local.
-- Uso: psql -d teste -f 00_stub_supabase_local.sql -f ../migrations/*.sql -f 10_isolamento_e_agendamento.sql
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
end $$;
create schema auth; create schema extensions;
create table auth.users(id uuid primary key);

create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema public, auth, extensions to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
