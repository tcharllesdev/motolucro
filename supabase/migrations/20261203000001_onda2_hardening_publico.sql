-- ============================================================================
-- MIGRATION: 20261203000001_onda2_hardening_publico.sql
-- Projeto: MotoLucro (Supabase: acrpfisrulqqruwbfopz)
-- Objetivo: Hardening completo para lançamento público:
--   1. FORCE ROW LEVEL SECURITY em todas as tabelas
--   2. Privilégios estritos (zero anon, zero INSERT/UPDATE em telegram_links,
--      zero UPDATE em telegram_link_codes)
--   3. RLS reforçada em telegram_link_codes (used_at IS NULL, janela <= 15 min)
--   4. CHECK constraints de integridade, tamanho de texto e limites numéricos
--   5. Tabela telegram_link_attempts + RPC atômica SECURITY DEFINER
--      (redeem_telegram_link_code) com proteção anti-brute-force,
--      anti-race-condition e anti-sequestro de vínculo (Account-Linking Hijack)
-- Características: 100% idempotente, sem perda de dados.
-- ============================================================================

-- 1. Tabela interna de rate-limit de tentativas inválidas de vínculo Telegram
--    (acesso exclusivo via service_role / função SECURITY DEFINER)
create table if not exists public.telegram_link_attempts (
  id bigint generated always as identity primary key,
  telegram_user_id bigint not null check (telegram_user_id > 0),
  attempted_at timestamptz not null default now()
);

create index if not exists idx_telegram_link_attempts_user_time
  on public.telegram_link_attempts (telegram_user_id, attempted_at desc);

create index if not exists idx_telegram_link_codes_expires_at
  on public.telegram_link_codes (expires_at);

create index if not exists idx_telegram_processed_updates_processed_at
  on public.telegram_processed_updates (processed_at desc);

-- Default seguro de 10 minutos para expiração de códigos de pareamento
alter table public.telegram_link_codes
  alter column expires_at set default (now() + interval '10 minutes');

-- 2. ENABLE + FORCE ROW LEVEL SECURITY em TODAS as tabelas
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

-- 3. Reafirmar privilégios mínimos (zero acesso para PUBLIC e anon)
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

-- telegram_links: client web só consulta e desvincula (nunca insere/atualiza direto)
grant select, delete on table public.telegram_links to authenticated;

-- telegram_link_codes: client web só cria, consulta e limpa próprios códigos (nunca altera used_at)
grant select, insert, delete on table public.telegram_link_codes to authenticated;

-- Revoga privilégios na sequence implícita de telegram_link_attempts (defesa em profundidade)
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

-- 4. Reafirmar e endurecer políticas RLS (USING + WITH CHECK estritos)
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

-- telegram_links: remove qualquer policy permissiva de escrita caso exista
drop policy if exists "Users manage own telegram_links" on public.telegram_links;
drop policy if exists "Users insert own telegram_links" on public.telegram_links;
drop policy if exists "Users update own telegram_links" on public.telegram_links;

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

-- telegram_link_codes: bloqueia UPDATE e restringe INSERT (used_at NULL e validade <= 15 min)
drop policy if exists "Users manage own telegram_link_codes" on public.telegram_link_codes;
drop policy if exists "Users update own telegram_link_codes" on public.telegram_link_codes;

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

-- 5. CHECK constraints de integridade e anti-abuso (adicionadas de forma idempotente)
do $$
declare
  rec record;
begin
  for rec in
    select *
    from (
      values
        -- bike_settings
        ('public.bike_settings', 'chk_bike_settings_bike_name_len',
          'char_length(bike_name) <= 100'),
        ('public.bike_settings', 'chk_bike_settings_fuel_consumption_range',
          'fuel_consumption_km_l > 0 and fuel_consumption_km_l <= 200'),
        ('public.bike_settings', 'chk_bike_settings_fuel_price_range',
          'fuel_price_per_liter > 0 and fuel_price_per_liter <= 100'),

        -- maintenance_items
        ('public.maintenance_items', 'chk_maintenance_items_name_len',
          'char_length(btrim(name)) > 0 and char_length(name) <= 120'),
        ('public.maintenance_items', 'chk_maintenance_items_cost_range',
          'cost > 0 and cost <= 1000000'),
        ('public.maintenance_items', 'chk_maintenance_items_duration_range',
          'duration_km > 0 and duration_km <= 1000000'),

        -- daily_logs
        ('public.daily_logs', 'chk_daily_logs_earnings_range',
          'earnings >= 0 and earnings <= 100000'),
        ('public.daily_logs', 'chk_daily_logs_km_start_range',
          'km_start >= 0 and km_start <= 9999999.99'),
        ('public.daily_logs', 'chk_daily_logs_km_end_range',
          'km_end >= km_start and km_end <= 9999999.99'),
        ('public.daily_logs', 'chk_daily_logs_km_total_range',
          'km_total >= 0 and km_total <= 9999999.99'),
        ('public.daily_logs', 'chk_daily_logs_start_time_fmt',
          'start_time is null or start_time = '''' or start_time ~ ''^([01][0-9]|2[0-3]):[0-5][0-9]$'''),
        ('public.daily_logs', 'chk_daily_logs_end_time_fmt',
          'end_time is null or end_time = '''' or end_time ~ ''^([01][0-9]|2[0-3]):[0-5][0-9]$'''),
        ('public.daily_logs', 'chk_daily_logs_notes_len',
          'notes is null or char_length(notes) <= 500'),

        -- unexpected_expenses
        ('public.unexpected_expenses', 'chk_unexpected_expenses_desc_len',
          'char_length(btrim(description)) > 0 and char_length(description) <= 200'),
        ('public.unexpected_expenses', 'chk_unexpected_expenses_amount_range',
          'amount > 0 and amount <= 1000000'),

        -- telegram_links (chats privados no Telegram possuem ID estritamente positivo)
        ('public.telegram_links', 'chk_telegram_links_ids_valid',
          'telegram_user_id > 0 and telegram_chat_id > 0'),
        ('public.telegram_links', 'chk_telegram_links_username_len',
          'telegram_username is null or char_length(telegram_username) <= 64'),
        ('public.telegram_links', 'chk_telegram_links_first_name_len',
          'telegram_first_name is null or char_length(telegram_first_name) <= 128'),

        -- telegram_link_codes (expressão 100% IMMUTABLE via subtração de timestamptz)
        ('public.telegram_link_codes', 'chk_telegram_link_codes_code_fmt',
          'code ~ ''^[A-Z0-9]{8,16}$'''),
        ('public.telegram_link_codes', 'chk_telegram_link_codes_expiry_window',
          'expires_at > created_at and (expires_at - created_at) <= interval ''15 minutes''')
    ) as t(table_name, constraint_name, check_expr)
  loop
    if not exists (
      select 1
        from pg_constraint c
       where c.conname = rec.constraint_name
         and c.conrelid = rec.table_name::regclass
    ) then
      execute format(
        'alter table %s add constraint %I check (%s) not valid',
        rec.table_name,
        rec.constraint_name,
        rec.check_expr
      );
    end if;

    begin
      execute format(
        'alter table %s validate constraint %I',
        rec.table_name,
        rec.constraint_name
      );
    exception
      when check_violation then
        raise notice 'Constraint % aplicada para novas gravações em % (há registros legados fora da faixa).',
          rec.constraint_name, rec.table_name;
    end;
  end loop;
end;
$$;

-- 6. Trigger BEFORE INSERT em telegram_link_codes:
--    - Impõe created_at/expires_at no relógio oficial do servidor (elimina falha por clock skew do celular)
--    - Garante used_at = null e normalização do código
--    - Limita a no máximo 5 códigos ativos simultâneos por usuário (anti-flooding)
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

-- 7. RPC atômica SECURITY DEFINER para resgate seguro de código Telegram
--    Previne: race condition de uso duplo, brute-force e sequestro de vínculo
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
  -- Apenas chats privados (IDs positivos no Telegram) são aceitos
  if p_telegram_user_id is null or p_telegram_user_id <= 0
     or p_telegram_chat_id is null or p_telegram_chat_id <= 0 then
    return query select 'invalid_or_expired'::text, null::uuid;
    return;
  end if;

  -- Serializa tentativas simultâneas do mesmo usuário Telegram (advisory lock 64-bit)
  perform pg_advisory_xact_lock(hashtextextended('tg_link_user:' || p_telegram_user_id::text, 0));

  -- Rate-limit persistente: máx. 5 tentativas inválidas em janela móvel de 15 minutos
  select count(*)
    into v_recent_attempts
    from public.telegram_link_attempts a
   where a.telegram_user_id = p_telegram_user_id
     and a.attempted_at > now() - interval '15 minutes';

  if v_recent_attempts >= 5 then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  -- Proteção contra sequestro de vínculo (Login CSRF via link /start):
  -- nunca sobrescreve silenciosamente um Telegram já conectado a outra conta.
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

  -- Bloqueia exclusivamente a linha do código válido (uso único atômico)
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

  -- Serializa o user_id alvo e impede sequestro se a conta MotoLucro já tiver vínculo ativo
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

  -- Limpeza oportunista de registros operacionais expirados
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
