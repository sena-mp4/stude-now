-- Esquema inicial do aplicativo universitario de estudo (spec §5)
-- 6 entidades relacionais com Row Level Security (RLS) e funcao atomica consume_credit().

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'trial' check (plan in ('trial', 'free', 'semestral', 'anual', 'mensal', 'boost', 'turma')),
  area text not null default 'psicologia' check (area in ('psicologia', 'ciencias-sociais', 'humanas', 'exatas')),
  trial_ends_at timestamptz not null default (now() + interval '17 days'),
  plan_ends_at timestamptz,
  credits_used integer not null default 0 check (credits_used >= 0),
  credits_limit integer not null default 50 check (credits_limit >= 0),
  credits_period_start timestamptz not null default now(),
  streak_count integer not null default 0 check (streak_count >= 0),
  streak_freeze_available boolean not null default true,
  freeze_month text,
  last_study_date date,
  daily_goal integer not null default 5 check (daily_goal >= 1),
  created_at timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  share_slug text not null unique,
  title text not null,
  area_profile text not null check (area_profile in ('psicologia', 'ciencias-sociais', 'humanas', 'exatas')),
  exam_date date,
  is_public_link boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);

create table if not exists public.question_caches (
  content_hash text not null,
  area_profile text not null check (area_profile in ('psicologia', 'ciencias-sociais', 'humanas', 'exatas')),
  wave1_json jsonb not null default '[]'::jsonb,
  wave2_json jsonb not null default '[]'::jsonb,
  questions_json jsonb not null default '[]'::jsonb,
  is_complete boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (content_hash, area_profile)
);

create table if not exists public.generation_leases (
  generation_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  content_hash text not null,
  area_profile text not null check (area_profile in ('psicologia', 'ciencias-sociais', 'humanas', 'exatas')),
  status text not null default 'active' check (status in ('active', 'refunded', 'completed')),
  wave2_used boolean not null default false,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes (id) on delete set null,
  user_id uuid not null references auth.users (id) on delete cascade,
  title_tag text not null,
  stem text not null,
  hint text not null,
  options jsonb not null,
  correct_index integer not null check (correct_index between 0 and 4),
  explanation text not null,
  source_excerpt text not null,
  has_latex boolean not null default false,
  fsrs_state jsonb not null default '{}'::jsonb,
  due_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Indices uteis para consultas por usuario e vencimento FSRS
create index if not exists idx_classes_owner on public.classes (owner_id);
create index if not exists idx_class_members_user on public.class_members (user_id);
create index if not exists idx_questions_user_due on public.questions (user_id, due_at);
create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);

-- Row Level Security em todas as tabelas
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.question_caches enable row level security;
alter table public.generation_leases enable row level security;
alter table public.questions enable row level security;
alter table public.push_subscriptions enable row level security;

-- Bloqueio total do cache e leases para anon e authenticated (apenas servidor / service_role)
revoke all on table public.question_caches from anon, authenticated;
revoke all on table public.generation_leases from anon, authenticated;

-- profiles: leitura e update restrito a colunas seguras (sem alterar plano/creditos)
revoke update on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;
grant update (area, daily_goal, streak_count, streak_freeze_available, last_study_date, freeze_month)
  on table public.profiles to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- classes: dono gerencia tudo; membros podem ler
grant select, insert, update, delete on table public.classes to authenticated;

drop policy if exists classes_owner_all on public.classes;
create policy classes_owner_all on public.classes
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists classes_member_select on public.classes;
create policy classes_member_select on public.classes
  for select to authenticated
  using (
    exists (
      select 1 from public.class_members cm
      where cm.class_id = classes.id and cm.user_id = auth.uid()
    )
  );

-- class_members: apenas o proprio auth.uid()
grant select, insert, delete on table public.class_members to authenticated;

drop policy if exists class_members_select_own on public.class_members;
create policy class_members_select_own on public.class_members
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists class_members_insert_own on public.class_members;
create policy class_members_insert_own on public.class_members
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists class_members_delete_own on public.class_members;
create policy class_members_delete_own on public.class_members
  for delete to authenticated
  using (user_id = auth.uid());

-- questions: apenas o proprio auth.uid()
grant select, insert, update, delete on table public.questions to authenticated;

drop policy if exists questions_own_all on public.questions;
create policy questions_own_all on public.questions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- push_subscriptions: apenas o proprio auth.uid()
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

drop policy if exists push_subscriptions_own_all on public.push_subscriptions;
create policy push_subscriptions_own_all on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Trigger de criacao automatica de profile com Trial Reverso de 17 dias
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, plan, trial_ends_at, credits_limit, credits_period_start)
  values (new.id, 'trial', now() + interval '17 days', 50, now())
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Funcao atomica de consumo de credito por generation_id antes de acionar o Gemini (apenas service_role)
create or replace function public.consume_credit(
  p_user_id uuid,
  p_generation_id uuid,
  p_content_hash text,
  p_area_profile text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_is_paid boolean;
  v_in_trial boolean;
  v_window interval;
  v_limit integer;
  v_updated integer;
begin
  if p_user_id is null or p_generation_id is null then
    return false;
  end if;

  if exists (
    select 1 from public.generation_leases
    where generation_id = p_generation_id
      and user_id = p_user_id
      and status = 'active'
      and expires_at > now()
  ) then
    return true;
  end if;

  select * into v_profile from public.profiles where id = p_user_id;
  if not found then
    return false;
  end if;

  v_is_paid := v_profile.plan not in ('trial', 'free')
    and v_profile.plan_ends_at is not null
    and v_profile.plan_ends_at > now();
  v_in_trial := v_profile.trial_ends_at > now();

  if v_is_paid or v_in_trial then
    v_window := interval '30 days';
    v_limit := 50;
  else
    v_window := interval '7 days';
    v_limit := 1;
  end if;

  update public.profiles
  set
    credits_used = case
      when now() - credits_period_start >= v_window then 1
      else credits_used + 1
    end,
    credits_period_start = case
      when now() - credits_period_start >= v_window then now()
      else credits_period_start
    end,
    credits_limit = v_limit
  where id = p_user_id
    and (
      now() - credits_period_start >= v_window
      or credits_used < v_limit
    );

  get diagnostics v_updated = row_count;
  if v_updated = 1 then
    insert into public.generation_leases (generation_id, user_id, content_hash, area_profile, status, wave2_used, expires_at)
    values (p_generation_id, p_user_id, coalesce(p_content_hash, ''), coalesce(p_area_profile, 'psicologia'), 'active', false, now() + interval '15 minutes')
    on conflict (generation_id) do nothing;
  end if;

  return v_updated = 1;
end;
$$;

revoke all on function public.consume_credit(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.consume_credit(uuid, uuid, text, text) to service_role;

-- Valida uso unico e TTL da onda 2 para uma geracao ja autorizada e cobrada (apenas service_role)
create or replace function public.verify_generation_auth(
  p_user_id uuid,
  p_generation_id uuid,
  p_content_hash text,
  p_area_profile text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if p_user_id is null or p_generation_id is null then
    return false;
  end if;

  update public.generation_leases
  set wave2_used = true
  where generation_id = p_generation_id
    and user_id = p_user_id
    and content_hash = p_content_hash
    and area_profile = p_area_profile
    and status = 'active'
    and wave2_used = false
    and expires_at > now();

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.verify_generation_auth(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.verify_generation_auth(uuid, uuid, text, text) to service_role;

-- Estorna 1 credito uma unica vez caso a onda 1 falhe por erro de API/timeout (apenas service_role)
create or replace function public.refund_credit(
  p_user_id uuid,
  p_generation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if p_user_id is null or p_generation_id is null then
    return false;
  end if;

  update public.generation_leases
  set status = 'refunded'
  where generation_id = p_generation_id
    and user_id = p_user_id
    and status = 'active';

  get diagnostics v_updated = row_count;
  if v_updated = 1 then
    update public.profiles
    set credits_used = greatest(0, credits_used - 1)
    where id = p_user_id;
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.refund_credit(uuid, uuid) from public, anon, authenticated;
grant execute on function public.refund_credit(uuid, uuid) to service_role;
