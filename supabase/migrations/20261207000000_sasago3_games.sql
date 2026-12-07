begin;

create schema sasago3;
revoke all on schema sasago3 from public, anon, authenticated;
grant usage on schema sasago3 to service_role;

create table sasago3.players (
  id text primary key,
  revision bigint not null check (revision >= 0),
  -- Keep the engine's serialized key order, matching the SQLite and D1 stores.
  state text not null check (jsonb_typeof(state::jsonb) = 'object'),
  updated_at timestamptz not null default now()
);
create table sasago3.receipts (
  player text not null references sasago3.players(id),
  key uuid not null,
  hash text not null,
  revision bigint not null,
  created_at timestamptz not null default now(),
  primary key (player, key)
);
create table sasago3.rate_limits (
  id text primary key,
  window_minute bigint not null,
  count integer not null
);
create index on sasago3.rate_limits (window_minute);

alter table sasago3.players enable row level security;
alter table sasago3.receipts enable row level security;
alter table sasago3.rate_limits enable row level security;
revoke all on all tables in schema sasago3 from public, anon, authenticated;
grant select, insert, update on all tables in schema sasago3 to service_role;

create function public.sasago3_get(p_player text)
returns text language sql stable set search_path = '' as $$
  select state from sasago3.players where id = p_player;
$$;

create function public.sasago3_create(p_player text, p_revision bigint, p_state text)
returns void language sql set search_path = '' as $$
  insert into sasago3.players(id, revision, state)
  values (p_player, p_revision, p_state)
  on conflict (id) do nothing;
$$;

create function public.sasago3_receipt(p_player text, p_key uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('hash', hash, 'revision', revision)
  from sasago3.receipts where player = p_player and key = p_key;
$$;

create function public.sasago3_commit(
  p_player text, p_expected bigint, p_revision bigint, p_state text, p_key uuid, p_hash text
)
returns boolean language plpgsql set search_path = '' as $$
declare
  current_revision bigint;
begin
  select revision into current_revision from sasago3.players where id = p_player for update;
  if not found or current_revision <> p_expected or p_revision <> p_expected + 1 then
    return false;
  end if;
  if exists (select 1 from sasago3.receipts where player = p_player and key = p_key) then
    return false;
  end if;

  update sasago3.players
  set revision = p_revision, state = p_state, updated_at = now()
  where id = p_player;
  insert into sasago3.receipts(player, key, hash, revision)
  values (p_player, p_key, p_hash, p_revision);
  return true;
end;
$$;

create function public.sasago3_take_rate(p_id text, p_window bigint, p_limit integer)
returns boolean language sql set search_path = '' as $$
  insert into sasago3.rate_limits as rate(id, window_minute, count)
  values (p_id, p_window, 1)
  on conflict (id) do update set
    count = case when rate.window_minute < excluded.window_minute then 1 else rate.count + 1 end,
    window_minute = greatest(rate.window_minute, excluded.window_minute)
  returning count <= p_limit;
$$;

revoke execute on function public.sasago3_get(text),
  public.sasago3_create(text, bigint, text),
  public.sasago3_receipt(text, uuid),
  public.sasago3_commit(text, bigint, bigint, text, uuid, text),
  public.sasago3_take_rate(text, bigint, integer)
from public, anon, authenticated;
grant execute on function public.sasago3_get(text),
  public.sasago3_create(text, bigint, text),
  public.sasago3_receipt(text, uuid),
  public.sasago3_commit(text, bigint, bigint, text, uuid, text),
  public.sasago3_take_rate(text, bigint, integer)
to service_role;

commit;
