-- ============================================================================
-- SCHEMA SQL: MOTOLUCRO (SUPABASE POSTGRESQL)
-- Espelho atualizado do schema em produção (projeto acrpfisrulqqruwbfopz)
-- Pode ser executado em um projeto limpo no SQL Editor do Supabase
-- ============================================================================

-- 1. Configurações de Consumo e Combustível por Usuário
create table if not exists public.bike_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  bike_name text not null default 'Minha Moto (Tenere)'
    constraint chk_bike_settings_bike_name_len check (char_length(bike_name) <= 100),
  fuel_consumption_km_l numeric(10,2) not null default 30.00
    constraint chk_bike_settings_fuel_consumption_range check (fuel_consumption_km_l > 0 and fuel_consumption_km_l <= 200),
  fuel_price_per_liter numeric(10,2) not null default 5.89
    constraint chk_bike_settings_fuel_price_range check (fuel_price_per_liter > 0 and fuel_price_per_liter <= 100),
  updated_at timestamptz not null default now()
);

-- 2. Itens de Manutenção Preventiva / Desgaste por KM (Custos Fixos por KM)
create table if not exists public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null
    constraint chk_maintenance_items_name_len check (char_length(btrim(name)) > 0 and char_length(name) <= 120),
  cost numeric(10,2) not null
    constraint chk_maintenance_items_cost_range check (cost > 0 and cost <= 1000000),
  duration_km numeric(10,2) not null
    constraint chk_maintenance_items_duration_range check (duration_km > 0 and duration_km <= 1000000),
  created_at timestamptz not null default now()
);

-- 3. Registros Diários (KM Inicial, KM Final, Valor Obtido, Hora Início/Fim)
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  earnings numeric(10,2) not null default 0
    constraint chk_daily_logs_earnings_range check (earnings >= 0 and earnings <= 100000),
  km_start numeric(10,2) not null default 0
    constraint chk_daily_logs_km_start_range check (km_start >= 0 and km_start <= 9999999.99),
  km_end numeric(10,2) not null default 0,
  km_total numeric(10,2) not null default 0
    constraint chk_daily_logs_km_total_range check (km_total >= 0 and km_total <= 9999999.99),
  start_time text
    constraint chk_daily_logs_start_time_fmt check (start_time is null or start_time = '' or start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  end_time text
    constraint chk_daily_logs_end_time_fmt check (end_time is null or end_time = '' or end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  notes text
    constraint chk_daily_logs_notes_len check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  constraint chk_daily_logs_km_end_range check (km_end >= km_start and km_end <= 9999999.99)
);

-- 4. Gastos Inesperados / Manutenções Avulsas (Imprevistos)
create table if not exists public.unexpected_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expense_date date not null,
  description text not null
    constraint chk_unexpected_expenses_desc_len check (char_length(btrim(description)) > 0 and char_length(description) <= 200),
  amount numeric(10,2) not null
    constraint chk_unexpected_expenses_amount_range check (amount > 0 and amount <= 1000000),
  created_at timestamptz not null default now()
);

-- 5. Integração com Bot do Telegram (Vínculo, Códigos, Idempotência e Rate-Limit)
create table if not exists public.telegram_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telegram_user_id bigint unique not null,
  telegram_chat_id bigint unique not null,
  telegram_username text
    constraint chk_telegram_links_username_len check (telegram_username is null or char_length(telegram_username) <= 64),
  telegram_first_name text
    constraint chk_telegram_links_first_name_len check (telegram_first_name is null or char_length(telegram_first_name) <= 128),
  linked_at timestamptz not null default now(),
  constraint chk_telegram_links_ids_valid check (telegram_user_id > 0 and telegram_chat_id > 0)
);

create table if not exists public.telegram_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text unique not null
    constraint chk_telegram_link_codes_code_fmt check (code ~ '^[A-Z0-9]{8,16}$'),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  used_at timestamptz,
  created_at timestamptz not null default now(),
  constraint chk_telegram_link_codes_expiry_window check (
    expires_at > created_at and (expires_at - created_at) <= interval '15 minutes'
  )
);

create table if not exists public.telegram_processed_updates (
  update_id bigint primary key,
  processed_at timestamptz not null default now()
);

create table if not exists public.telegram_link_attempts (
  id bigint generated always as identity primary key,
  telegram_user_id bigint not null check (telegram_user_id > 0),
  attempted_at timestamptz not null default now()
);

-- ============================================================================
-- ÍNDICES COMPOSTOS (FK user_id + ordenações principais e limpeza operacional)
-- ============================================================================

create index if not exists idx_daily_logs_user_date
  on public.daily_logs (user_id, log_date desc);

create index if not exists idx_maintenance_items_user_created
  on public.maintenance_items (user_id, created_at asc);

create index if not exists idx_unexpected_expenses_user_date
  on public.unexpected_expenses (user_id, expense_date desc);

create index if not exists idx_telegram_link_codes_user_created
  on public.telegram_link_codes (user_id, created_at desc);

create index if not exists idx_telegram_link_codes_expires_at
  on public.telegram_link_codes (expires_at);

create index if not exists idx_telegram_processed_updates_processed_at
  on public.telegram_processed_updates (processed_at desc);

create index if not exists idx_telegram_link_attempts_user_time
  on public.telegram_link_attempts (telegram_user_id, attempted_at desc);

-- ============================================================================
-- PRIVILÉGIOS (Princípio do menor privilégio)
-- Nenhum privilégio de tabela para anon/PUBLIC; apenas CRUD necessário para authenticated
-- ============================================================================

revoke all on table public.bike_settings from public, anon, authenticated;
revoke all on table public.maintenance_items from public, anon, authenticated;
revoke all on table public.daily_logs from public, anon, authenticated;
revoke all on table public.unexpected_expenses from public, anon, authenticated;
revoke all on table public.telegram_links from public, anon, authenticated;
revoke all on table public.telegram_link_codes from public, anon, authenticated;
revoke all on table public.telegram_processed_updates from public, anon, authenticated;
revoke all on table public.telegram_link_attempts from public, anon, authenticated;

grant select, insert, update, delete on table public.bike_settings to authenticated;
grant select, insert, update, delete on table public.maintenance_items to authenticated;
grant select, insert, update, delete on table public.daily_logs to authenticated;
grant select, insert, update, delete on table public.unexpected_expenses to authenticated;
grant select, delete on table public.telegram_links to authenticated;
grant select, insert, delete on table public.telegram_link_codes to authenticated;

do $$
declare
  v_seq text;
begin
  v_seq := pg_get_serial_sequence('public.telegram_link_attempts', 'id');
  if v_seq is not null then
    execute format('revoke all on sequence %s from public, anon, authenticated', v_seq);
  end if;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) - ENABLE + FORCE em TODAS as tabelas
-- Usa (select auth.uid()) para evitar reavaliação por linha (initPlan)
-- ============================================================================

alter table public.bike_settings enable row level security;
alter table public.bike_settings force row level security;

alter table public.maintenance_items enable row level security;
alter table public.maintenance_items force row level security;

alter table public.daily_logs enable row level security;
alter table public.daily_logs force row level security;

alter table public.unexpected_expenses enable row level security;
alter table public.unexpected_expenses force row level security;

alter table public.telegram_links enable row level security;
alter table public.telegram_links force row level security;

alter table public.telegram_link_codes enable row level security;
alter table public.telegram_link_codes force row level security;

alter table public.telegram_processed_updates enable row level security;
alter table public.telegram_processed_updates force row level security;

alter table public.telegram_link_attempts enable row level security;
alter table public.telegram_link_attempts force row level security;

drop policy if exists "Users manage own bike_settings" on public.bike_settings;
create policy "Users manage own bike_settings" on public.bike_settings
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own maintenance_items" on public.maintenance_items;
create policy "Users manage own maintenance_items" on public.maintenance_items
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own daily_logs" on public.daily_logs;
create policy "Users manage own daily_logs" on public.daily_logs
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own unexpected_expenses" on public.unexpected_expenses;
create policy "Users manage own unexpected_expenses" on public.unexpected_expenses
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users view own telegram_links" on public.telegram_links;
create policy "Users view own telegram_links" on public.telegram_links
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users delete own telegram_links" on public.telegram_links;
create policy "Users delete own telegram_links" on public.telegram_links
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users view own telegram_link_codes" on public.telegram_link_codes;
create policy "Users view own telegram_link_codes" on public.telegram_link_codes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own telegram_link_codes" on public.telegram_link_codes;
create policy "Users insert own telegram_link_codes" on public.telegram_link_codes
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and used_at is null
    and expires_at > now()
    and expires_at <= now() + interval '15 minutes'
  );

drop policy if exists "Users delete own telegram_link_codes" on public.telegram_link_codes;
create policy "Users delete own telegram_link_codes" on public.telegram_link_codes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- TRIGGER BEFORE INSERT: Integridade e anti-clock-skew em telegram_link_codes
-- ============================================================================

create or replace function public.enforce_telegram_link_code_integrity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_active_count integer;
begin
  new.code := upper(btrim(coalesce(new.code, '')));
  new.created_at := now();
  new.expires_at := now() + interval '10 minutes';
  new.used_at := null;

  select count(*)
    into v_active_count
    from public.telegram_link_codes tlc
   where tlc.user_id = new.user_id
     and tlc.used_at is null
     and tlc.expires_at > now();

  if v_active_count >= 5 then
    raise exception 'Too many active telegram link codes'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_telegram_link_code_integrity()
  from public, anon;

drop trigger if exists trg_enforce_telegram_link_code_integrity on public.telegram_link_codes;
create trigger trg_enforce_telegram_link_code_integrity
  before insert on public.telegram_link_codes
  for each row
  execute function public.enforce_telegram_link_code_integrity();

-- ============================================================================
-- FUNÇÃO ATÔMICA SECURITY DEFINER: Resgate seguro de código Telegram
-- ============================================================================

create or replace function public.redeem_telegram_link_code(
  p_code text,
  p_telegram_user_id bigint,
  p_telegram_chat_id bigint,
  p_telegram_username text default null,
  p_telegram_first_name text default null
)
returns table (
  status text,
  linked_user_id uuid
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_recent_attempts integer;
  v_code_id uuid;
  v_target_user_id uuid;
  v_clean_username text;
  v_clean_first_name text;
  v_constraint_name text;
begin
  if p_telegram_user_id is null or p_telegram_user_id <= 0
     or p_telegram_chat_id is null or p_telegram_chat_id <= 0 then
    return query select 'invalid_or_expired'::text, null::uuid;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('tg_link_user:' || p_telegram_user_id::text, 0));

  select count(*)
    into v_recent_attempts
    from public.telegram_link_attempts a
   where a.telegram_user_id = p_telegram_user_id
     and a.attempted_at > now() - interval '15 minutes';

  if v_recent_attempts >= 5 then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  if exists (
    select 1
      from public.telegram_links tl
     where tl.telegram_user_id = p_telegram_user_id
        or tl.telegram_chat_id = p_telegram_chat_id
  ) then
    return query select 'already_linked_telegram'::text, null::uuid;
    return;
  end if;

  v_code := upper(btrim(coalesce(p_code, '')));
  if v_code !~ '^[A-Z0-9]{8,16}$' then
    insert into public.telegram_link_attempts (telegram_user_id)
    values (p_telegram_user_id);
    return query select 'invalid_or_expired'::text, null::uuid;
    return;
  end if;

  select tlc.id, tlc.user_id
    into v_code_id, v_target_user_id
    from public.telegram_link_codes tlc
   where tlc.code = v_code
     and tlc.used_at is null
     and tlc.expires_at > now()
   for update;

  if not found then
    insert into public.telegram_link_attempts (telegram_user_id)
    values (p_telegram_user_id);
    return query select 'invalid_or_expired'::text, null::uuid;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('tg_link_uid:' || v_target_user_id::text, 0));

  if exists (
    select 1
      from public.telegram_links tl
     where tl.user_id = v_target_user_id
  ) then
    return query select 'already_linked_user'::text, null::uuid;
    return;
  end if;

  update public.telegram_link_codes
     set used_at = now()
   where id = v_code_id;

  v_clean_username := left(nullif(btrim(coalesce(p_telegram_username, '')), ''), 64);
  v_clean_first_name := left(nullif(btrim(coalesce(p_telegram_first_name, '')), ''), 128);

  insert into public.telegram_links (
    user_id,
    telegram_user_id,
    telegram_chat_id,
    telegram_username,
    telegram_first_name,
    linked_at
  ) values (
    v_target_user_id,
    p_telegram_user_id,
    p_telegram_chat_id,
    v_clean_username,
    v_clean_first_name,
    now()
  );

  delete from public.telegram_link_attempts
   where telegram_user_id = p_telegram_user_id
      or attempted_at < now() - interval '24 hours';

  delete from public.telegram_link_codes
   where expires_at < now() - interval '24 hours';

  delete from public.telegram_processed_updates
   where processed_at < now() - interval '7 days';

  return query select 'linked'::text, v_target_user_id;
exception
  when unique_violation then
    get stacked diagnostics v_constraint_name = constraint_name;
    if v_constraint_name = 'telegram_links_pkey' then
      return query select 'already_linked_user'::text, null::uuid;
    else
      return query select 'already_linked_telegram'::text, null::uuid;
    end if;
end;
$$;

revoke all on function public.redeem_telegram_link_code(text, bigint, bigint, text, text)
  from public, anon, authenticated;
grant execute on function public.redeem_telegram_link_code(text, bigint, bigint, text, text)
  to service_role;
