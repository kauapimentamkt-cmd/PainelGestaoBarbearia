\set ON_ERROR_STOP 0
insert into auth.users values ('aaaaaaaa-0000-0000-0000-000000000001'),('bbbbbbbb-0000-0000-0000-000000000002');
-- Dono A
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
select public.create_barbershop('Dom Corte','dom-corte') as shop_a \gset
insert into barbers(barbershop_id,name) values (:'shop_a','Rafael Costa') returning id as barber_a \gset
insert into barbers(barbershop_id,name) values (:'shop_a','Diego Lima');
insert into services(barbershop_id,name,price_cents,duration_min) values (:'shop_a','Corte',4500,40) returning id as svc_a \gset
insert into services(barbershop_id,name,price_cents,duration_min) values (:'shop_a','Barba',3500,30) returning id as svc_b \gset
-- Dono B
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select public.create_barbershop('Outra','outra') as shop_b \gset
\echo '--- B tenta ler/escrever dados de A (esperado: 0 linhas e erros)'
select count(*) as b_sees_a_barbers_private from barbers where barbershop_id=:'shop_a' and not active;
insert into barbers(barbershop_id,name) values (:'shop_a','Invasor');
insert into services(barbershop_id,name,price_cents,duration_min) values (:'shop_a','X',1,10);
update barbershops set name='hack' where id=:'shop_a';
select name from barbershops where id=:'shop_a';
select public.panel_create_appointment(:'shop_a',:'barber_a',array[:'svc_a']::uuid[],now()+interval '2 day','X Y','24999990000');
\echo '--- B usa slug duplicado'
select public.create_barbershop('Dup','dom-corte');
reset role;
-- Cliente anônimo
set role anon; select set_config('request.jwt.claim.sub','',false);
\echo '--- anon: disponibilidade próxima segunda'
select (date_trunc('week', now()) + interval '7 day')::date as d \gset
select count(*) as slots, min(starts_at) from get_availability('dom-corte',:'d',array[:'svc_a',:'svc_b']::uuid[]);
select starts_at as s1 from get_availability('dom-corte',:'d',array[:'svc_a']::uuid[],:'barber_a') limit 1 \gset
select book_appointment('dom-corte',array[:'svc_a',:'svc_b']::uuid[],:'s1',null,'Lucas Martins','(24) 99812-4410') as r1 \gset
\echo :r1
\echo '--- mesmo horário com o mesmo barbeiro (esperado: slot_unavailable)'
select book_appointment('dom-corte',array[:'svc_a']::uuid[],:'s1',:'barber_a','Pedro','24999990001');
\echo '--- mesmo horário sem preferência (deve ir pro outro barbeiro)'
select book_appointment('dom-corte',array[:'svc_a']::uuid[],:'s1',null,'Pedro H','24999990001')->>'barber_name';
\echo '--- terceiro no mesmo horário (esperado: slot_unavailable)'
select book_appointment('dom-corte',array[:'svc_a']::uuid[],:'s1',null,'Joao','24999990002');
\echo '--- serviço de outra barbearia / horário fora do expediente'
select book_appointment('outra',array[:'svc_a']::uuid[],:'s1',null,'Joao','24999990002');
select book_appointment('dom-corte',array[:'svc_a']::uuid[],(:'d'::date + time '03:00') at time zone 'America/Sao_Paulo',null,'Joao','24999990002');
\echo '--- anon lê tabelas privadas (esperado 0)'
select count(*) from appointments; select count(*) from customers;
insert into appointments(barbershop_id,barber_id,customer_id,starts_at,ends_at,total_cents,source) values (:'shop_a',:'barber_a',gen_random_uuid(),now(),now()+interval '1h',0,'online');
\echo '--- meus horários e cancelamento'
select (:'r1'::json->>'token') as tok \gset
select status, services, total_cents, barber_name from get_public_appointments(array[:'tok']::uuid[]);
select cancel_public_appointment(:'tok'); select status from get_public_appointments(array[:'tok']::uuid[]);
select cancel_public_appointment(gen_random_uuid());
reset role;
-- Dono A vê e tenta alterar preço
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
select count(*) as a_sees_appts, sum(total_cents) from appointments;
update appointments set total_cents=1 where barbershop_id=:'shop_a';
update appointments set status='completed' where status='booked';
select status,count(*) from appointments group by 1;
