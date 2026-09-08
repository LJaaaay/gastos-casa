-- =========================================================
-- FinaSave - schema base (spec secao 3)
-- =========================================================

-- =========================================================
-- PERFIS
-- =========================================================
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_color text default '#6366f1',
  created_at  timestamptz not null default now()
);

-- Cria o profile automaticamente quando um usuario se registra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================
-- CASA E MEMBROS
-- =========================================================
create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text unique not null default encode(gen_random_bytes(6), 'hex'),
  created_at  timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index on public.household_members (user_id);

-- =========================================================
-- CATEGORIAS
-- =========================================================
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null,
  icon         text,
  is_recurring boolean not null default false,  -- true = conta fixa mensal
  tracks_qty   boolean not null default false,  -- true = registra quantidade (garrafones)
  sort_order   int not null default 0,
  unique (household_id, name)
);

-- =========================================================
-- FECHAMENTOS (SETTLEMENTS)
-- =========================================================
create table public.settlements (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  period_label text not null,               -- ex: '2026-08'
  from_user    uuid references public.profiles(id),  -- quem paga a diferenca
  to_user      uuid references public.profiles(id),  -- quem recebe
  amount       numeric(12,2) not null default 0,
  closed_by    uuid not null references public.profiles(id),
  closed_at    timestamptz not null default now(),
  notes        text
);

create index on public.settlements (household_id, closed_at desc);

-- =========================================================
-- DESPESAS
-- =========================================================
create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  description   text not null,
  category_id   uuid references public.categories(id) on delete set null,
  amount        numeric(12,2) not null check (amount > 0),
  quantity      numeric(10,2),                       -- opcional: garrafones, kg de gas
  paid_by       uuid not null references public.profiles(id),
  spent_on      date not null default current_date,
  receipt_url   text,                                -- foto do recibo (Supabase Storage)
  settlement_id uuid references public.settlements(id) on delete set null,
  created_by    uuid not null references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index on public.expenses (household_id, spent_on desc);
create index on public.expenses (household_id, settlement_id);
create index on public.expenses (household_id, category_id, spent_on desc);

-- =========================================================
-- RATEIO (quem deve quanto de cada despesa)
-- =========================================================
create table public.expense_shares (
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  amount     numeric(12,2) not null check (amount >= 0),
  primary key (expense_id, user_id)
);

create index on public.expense_shares (user_id);

-- Garante que a soma dos rateios bate com o total da despesa.
-- Constraint trigger DEFERRABLE permite inserir despesa + shares na mesma transacao.
create or replace function public.assert_shares_match_total()
returns trigger
language plpgsql
as $$
declare
  v_expense_id uuid;
  v_total      numeric(12,2);
  v_shares     numeric(12,2);
begin
  -- A mesma funcao atende dois triggers, em tabelas com colunas
  -- diferentes. NEW/OLD sao resolvidos quando o plpgsql compila o
  -- bloco, nao em runtime: um coalesce(new.expense_id, new.id) estoura
  -- com "record new has no field ..." do lado errado, e em DELETE o
  -- NEW nem esta atribuido. Por isso ramifica em tg_table_name e so
  -- toca no campo que existe naquela tabela.
  if tg_table_name = 'expense_shares' then
    if tg_op = 'DELETE' then
      v_expense_id := old.expense_id;
    else
      v_expense_id := new.expense_id;
    end if;
  else
    if tg_op = 'DELETE' then
      v_expense_id := old.id;
    else
      v_expense_id := new.id;
    end if;
  end if;

  select amount into v_total from public.expenses where id = v_expense_id;
  if v_total is null then
    return null;  -- despesa foi deletada, nada a validar
  end if;

  select coalesce(sum(amount), 0) into v_shares
  from public.expense_shares where expense_id = v_expense_id;

  if v_shares <> v_total then
    raise exception 'Rateio (%) nao bate com o total da despesa (%)', v_shares, v_total;
  end if;

  return null;
end;
$$;

create constraint trigger trg_shares_match_total
  after insert or update or delete on public.expense_shares
  deferrable initially deferred
  for each row execute function public.assert_shares_match_total();

create constraint trigger trg_expense_amount_match
  after update of amount on public.expenses
  deferrable initially deferred
  for each row execute function public.assert_shares_match_total();

-- =========================================================
-- LOG DE ALTERACOES
-- =========================================================
create table public.expense_audit (
  id           bigserial primary key,
  expense_id   uuid not null,
  household_id uuid not null,
  action       text not null check (action in ('create','update','delete')),
  actor        uuid references public.profiles(id),
  before       jsonb,
  after        jsonb,
  at           timestamptz not null default now()
);

create index on public.expense_audit (household_id, at desc);

create or replace function public.log_expense_change()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.expense_audit (expense_id, household_id, action, actor, after)
    values (new.id, new.household_id, 'create', auth.uid(), to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    insert into public.expense_audit (expense_id, household_id, action, actor, before, after)
    values (new.id, new.household_id, 'update', auth.uid(), to_jsonb(old), to_jsonb(new));
    new.updated_at := now();
    return new;
  else
    insert into public.expense_audit (expense_id, household_id, action, actor, before)
    values (old.id, old.household_id, 'delete', auth.uid(), to_jsonb(old));
    return old;
  end if;
end;
$$;

create trigger trg_log_expense
  after insert or delete on public.expenses
  for each row execute function public.log_expense_change();

create trigger trg_log_expense_update
  before update on public.expenses
  for each row execute function public.log_expense_change();
