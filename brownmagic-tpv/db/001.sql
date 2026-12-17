-- Brown Magic. Run once as the database administrator.
begin;
set local lock_timeout='3s';
create schema brownmagic;
revoke all on schema brownmagic from public,anon,authenticated;
create table brownmagic.devices (
  digest text primary key, can_write boolean not null
);
insert into brownmagic.devices values (:'writer_hash',true),(:'reader_hash',false);
create table brownmagic.sales (
  id bigint primary key, business_day date not null, sold_at time not null,
  method smallint not null check(method between 0 and 2),
  total_cents integer not null check(total_cents>0),
  paid_cents integer not null check(paid_cents>=total_cents),
  items jsonb not null check(jsonb_array_length(items)>0),
  voided boolean not null default false, created_at timestamptz not null default now()
);
create index on brownmagic.sales(business_day,method) where not voided;
create table brownmagic.drawers (
  business_day date primary key, opening_cents integer not null check(opening_cents>=0),
  closed boolean not null, counted_cents integer check(counted_cents>=0)
);
create table brownmagic.journal (
  revision bigint generated always as identity primary key,
  event_id uuid unique not null, payload jsonb not null,
  recorded_at timestamptz not null default now()
);
alter table brownmagic.devices enable row level security;
alter table brownmagic.sales enable row level security;
alter table brownmagic.drawers enable row level security;
alter table brownmagic.journal enable row level security;
revoke all on all tables in schema brownmagic from public,anon,authenticated;
create view brownmagic.daily as
with totals as (select business_day,
  sum(total_cents) as revenue,
  sum(total_cents) filter(where method=0) as cash,
  sum(total_cents) filter(where method=1) as card,
  sum(total_cents) filter(where method=2) as bizum
  from brownmagic.sales where not voided group by business_day)
select business_day,coalesce(revenue,0) revenue_cents, coalesce(cash,0) cash_cents,
  coalesce(card,0) card_cents, coalesce(bizum,0) bizum_cents,
  opening_cents,opening_cents+coalesce(cash,0) expected_cents, counted_cents, closed
from totals full join brownmagic.drawers using(business_day);

create function public.bm_tpv_sync(device_key text, after_revision bigint, changes jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  writable boolean;
  e jsonb;
  d date;
  v jsonb;
  batch jsonb;
  latest bigint;
begin
  select can_write into writable from brownmagic.devices
  where digest=encode(sha256(convert_to(device_key,'UTF8')),'hex');
  if writable is null or (not writable and changes <> '[]'::jsonb) then
    raise insufficient_privilege using message='Acceso denegado';
  end if;
  if jsonb_array_length(changes)>100 or octet_length(changes::text)>2000000 then
    raise exception 'Lote demasiado grande';
  end if;
  if jsonb_array_length(changes)>0 then
    perform pg_advisory_xact_lock(832139754001);
  end if;
  for e in select value from jsonb_array_elements(changes) loop
    if exists(select from brownmagic.journal where event_id=(e->>'uid')::uuid and payload=e) then continue; end if;
    d := (e->>'day')::date;
    v := e->'value';
    if e->>'day' is null or d::text <> e->>'day' then raise exception 'Fecha incorrecta'; end if;
    if exists(select from brownmagic.drawers where business_day=d and closed)
       and (e->>'kind') is distinct from 'reopen' then raise exception 'Caja cerrada'; end if;
    case e->>'kind'
    when 'sale' then
      if v->>'day' is distinct from e->>'day' or (v->>'total')::int is distinct from
        (select sum((r->>'total')::int) from jsonb_array_elements(v->'rows') r)
        or exists(select from jsonb_array_elements(v->'rows') r where
          coalesce((r->>'qty')::int,0)<=0 or coalesce((r->>'total')::int,0)<=0 or r->>'id' is null)
        then raise exception 'Ticket incorrecto'; end if;
      insert into brownmagic.sales(id,business_day,sold_at,method,total_cents,paid_cents,items,voided)
      values((v->>'id')::bigint,d,(v->>'time')::time,(v->>'method')::smallint,
        (v->>'total')::int,(v->>'paid')::int,v->'rows',coalesce((v->>'void')::boolean,false));
    when 'void' then
      update brownmagic.sales set voided=true where id=(v->>'id')::bigint and business_day=d;
      if not found then raise exception 'Venta desconocida'; end if;
    when 'drawer','reopen' then
      insert into brownmagic.drawers values(d,(v->>'opening')::int,
        coalesce((v->>'closed')::boolean,false),(v->>'counted')::int)
      on conflict(business_day) do update set opening_cents=excluded.opening_cents,
        closed=excluded.closed,counted_cents=excluded.counted_cents;
    else raise exception 'Evento desconocido';
    end case;
    insert into brownmagic.journal(event_id,payload) values((e->>'uid')::uuid,e);
  end loop;
  select max(revision) into latest from brownmagic.journal;
  select coalesce(jsonb_agg(jsonb_build_object('rev',revision,'event',payload) order by revision),'[]')
    into batch from (select revision,payload from brownmagic.journal
      where revision>after_revision and revision<=latest order by revision limit 100) q;
  return jsonb_build_object('write',writable,'changes',batch,'latest',coalesce(latest,0));
end $$;
revoke all on function public.bm_tpv_sync(text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.bm_tpv_sync(text,bigint,jsonb) to anon;
notify pgrst,'reload schema';
commit;
