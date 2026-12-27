-- Migracao incremental M2: materiais do usuario, eventos de pagamento Pix e campos de e-mail/notificacao em profiles.
-- Preserva integralmente 0001_init.sql e todas as politicas existentes.

-- 1. Campos de e-mail e controle idempotente de notificacoes em profiles
alter table public.profiles
  add column if not exists email text,
  add column if not exists trial_ending_notified_at timestamptz,
  add column if not exists soft_wall_notified_at timestamptz,
  add column if not exists last_review_email_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, plan, trial_ends_at, credits_limit, credits_period_start)
  values (new.id, new.email, 'trial', now() + interval '17 days', 50, now())
  on conflict (id) do update
    set email = coalesce(public.profiles.email, excluded.email);
  return new;
end;
$$;

update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id
  and p.email is null
  and u.email is not null;

-- 2. Tabela de materiais enviados pelo usuario (Início -> Estudar)
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  class_id uuid references public.classes (id) on delete set null,
  kind text not null check (kind in ('nota', 'pdf', 'foto', 'audio')),
  label text not null,
  content_hash text not null,
  excerpt text,
  status text not null default 'ready' check (status in ('ready', 'partial', 'pending')),
  created_at timestamptz not null default now()
);

create index if not exists idx_materials_user_created
  on public.materials (user_id, created_at desc);

alter table public.materials enable row level security;

revoke all on table public.materials from anon;
grant select, insert, update, delete on table public.materials to authenticated;

drop policy if exists materials_own_all on public.materials;
create policy materials_own_all on public.materials
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 3. Vinculo opcional de questions ao material de origem e hash de conteudo
alter table public.questions
  add column if not exists material_id uuid references public.materials (id) on delete set null,
  add column if not exists content_hash text;

create index if not exists idx_questions_material
  on public.questions (material_id);

-- 4. Eventos de pagamento (AbacatePay Pix) - leitura apenas pelo dono, escrita apenas via service_role
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'abacatepay',
  external_id text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  plan_id text not null check (plan_id in ('boost', 'mensal', 'semestral', 'turma', 'anual')),
  amount_cents integer not null check (amount_cents > 0),
  status text not null check (status in ('pending', 'paid', 'expired', 'refunded')),
  paid_at timestamptz,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_events_user_created
  on public.payment_events (user_id, created_at desc);

alter table public.payment_events enable row level security;

revoke all on table public.payment_events from anon, authenticated;
grant select on table public.payment_events to authenticated;
grant all on table public.payment_events to service_role;

drop policy if exists payment_events_select_own on public.payment_events;
create policy payment_events_select_own on public.payment_events
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 5. RPC atomico e idempotente para ativar plano apos confirmacao de pagamento (apenas service_role)
create or replace function public.activate_plan_from_payment(
  p_external_id text,
  p_user_id uuid,
  p_plan_id text,
  p_amount_cents integer,
  p_duration_days integer,
  p_raw_payload jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if p_external_id is null
     or length(btrim(p_external_id)) = 0
     or p_user_id is null
     or p_plan_id is null
     or p_plan_id not in ('boost', 'mensal', 'semestral', 'turma', 'anual')
     or p_amount_cents is null
     or p_amount_cents <= 0
     or p_duration_days is null
     or p_duration_days <= 0 then
    return false;
  end if;

  perform 1 from public.profiles where id = p_user_id for update;
  if not found then
    return false;
  end if;

  insert into public.payment_events (
    provider,
    external_id,
    user_id,
    plan_id,
    amount_cents,
    status,
    paid_at,
    raw_payload
  )
  values (
    'abacatepay',
    p_external_id,
    p_user_id,
    p_plan_id,
    p_amount_cents,
    'paid',
    now(),
    coalesce(p_raw_payload, '{}'::jsonb)
  )
  on conflict (external_id) do update
    set amount_cents = excluded.amount_cents,
        status = 'paid',
        paid_at = coalesce(public.payment_events.paid_at, now()),
        raw_payload = excluded.raw_payload
    where public.payment_events.status <> 'paid'
      and public.payment_events.user_id = p_user_id
      and public.payment_events.plan_id = p_plan_id;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return false;
  end if;

  update public.profiles
  set
    plan = p_plan_id,
    plan_ends_at = greatest(coalesce(plan_ends_at, now()), now()) + make_interval(days => p_duration_days),
    credits_used = 0,
    credits_limit = 50,
    credits_period_start = now()
  where id = p_user_id;

  return true;
end;
$$;

revoke all on function public.activate_plan_from_payment(text, uuid, text, integer, integer, jsonb) from public, anon, authenticated;
grant execute on function public.activate_plan_from_payment(text, uuid, text, integer, integer, jsonb) to service_role;
