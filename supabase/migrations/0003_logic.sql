-- =========================================================
-- FinaSave - logica de negocio (spec secao 5)
-- =========================================================

-- ---------------------------------------------------------
-- 5.1 Saldo das despesas abertas
-- security_invoker: a view respeita o RLS de quem consulta
-- ---------------------------------------------------------
create or replace view public.v_open_balances
with (security_invoker = on)
as
with paid as (
  select household_id, paid_by as user_id, sum(amount) as total_paid
  from public.expenses
  where settlement_id is null
  group by 1, 2
),
owed as (
  select e.household_id, s.user_id, sum(s.amount) as total_owed
  from public.expenses e
  join public.expense_shares s on s.expense_id = e.id
  where e.settlement_id is null
  group by 1, 2
)
select
  coalesce(p.household_id, o.household_id) as household_id,
  coalesce(p.user_id, o.user_id)           as user_id,
  coalesce(p.total_paid, 0)                as total_paid,
  coalesce(o.total_owed, 0)                as total_owed,
  coalesce(p.total_paid, 0) - coalesce(o.total_owed, 0) as balance
from paid p
full outer join owed o
  on p.household_id = o.household_id and p.user_id = o.user_id;

-- ---------------------------------------------------------
-- 5.2 Ultima vez que cada conta fixa foi paga
-- ---------------------------------------------------------
create or replace view public.v_recurring_status
with (security_invoker = on)
as
select distinct on (e.household_id, e.category_id)
  e.household_id,
  e.category_id,
  c.name as category_name,
  e.id   as last_expense_id,
  e.amount as last_amount,
  e.spent_on as last_paid_on,
  e.paid_by  as last_paid_by
from public.expenses e
join public.categories c on c.id = e.category_id
where c.is_recurring = true
order by e.household_id, e.category_id, e.spent_on desc, e.created_at desc;

-- ---------------------------------------------------------
-- 5.3 Fechar o periodo
-- ---------------------------------------------------------
create or replace function public.close_period(
  p_household uuid,
  p_label     text,
  p_notes     text default null
)
returns public.settlements
language plpgsql
security definer set search_path = public
as $$
declare
  v_settlement public.settlements;
  v_debtor     uuid;
  v_creditor   uuid;
  v_amount     numeric(12,2);
begin
  if not public.is_household_member(p_household) then
    raise exception 'Sem permissao nesta casa';
  end if;

  if not exists (
    select 1 from public.expenses
    where household_id = p_household and settlement_id is null
  ) then
    raise exception 'Nao ha despesas abertas para fechar';
  end if;

  -- Quem tem saldo negativo deve; quem tem positivo recebe
  select user_id into v_debtor
  from public.v_open_balances
  where household_id = p_household
  order by balance asc limit 1;

  select user_id, abs(balance) into v_creditor, v_amount
  from public.v_open_balances
  where household_id = p_household
  order by balance desc limit 1;

  insert into public.settlements (
    household_id, period_label, from_user, to_user, amount, closed_by, notes
  )
  values (
    p_household, p_label,
    case when v_amount > 0 then v_debtor end,
    case when v_amount > 0 then v_creditor end,
    coalesce(v_amount, 0), auth.uid(), p_notes
  )
  returning * into v_settlement;

  update public.expenses
  set settlement_id = v_settlement.id
  where household_id = p_household and settlement_id is null;

  return v_settlement;
end;
$$;

-- Reabrir um fechamento (spec 5.3, ultimo paragrafo)
create or replace function public.reopen_period(p_settlement uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_household uuid;
begin
  select household_id into v_household from public.settlements where id = p_settlement;
  if v_household is null then
    raise exception 'Fechamento nao encontrado';
  end if;
  if not public.is_household_member(v_household) then
    raise exception 'Sem permissao nesta casa';
  end if;

  update public.expenses set settlement_id = null where settlement_id = p_settlement;
  delete from public.settlements where id = p_settlement;
end;
$$;

-- ---------------------------------------------------------
-- 5.4 Criar despesa com rateio (uma transacao so)
-- ---------------------------------------------------------
create or replace function public.create_expense(
  p_household   uuid,
  p_description text,
  p_category    uuid,
  p_amount      numeric,
  p_paid_by     uuid,
  p_spent_on    date,
  p_quantity    numeric default null,
  p_shares      jsonb default null   -- [{"user_id":"...","amount":123.45}, ...]
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_expense_id uuid;
  v_members    uuid[];
  v_half       numeric(12,2);
  v_rest       numeric(12,2);
begin
  if not public.is_household_member(p_household) then
    raise exception 'Sem permissao nesta casa';
  end if;

  insert into public.expenses (
    household_id, description, category_id, amount,
    quantity, paid_by, spent_on, created_by
  )
  values (
    p_household, p_description, p_category, p_amount,
    p_quantity, p_paid_by, coalesce(p_spent_on, current_date), auth.uid()
  )
  returning id into v_expense_id;

  if p_shares is not null then
    insert into public.expense_shares (expense_id, user_id, amount)
    select v_expense_id, (s->>'user_id')::uuid, (s->>'amount')::numeric
    from jsonb_array_elements(p_shares) s;
  else
    -- Default 50/50, com o centavo sobrando indo para o primeiro membro
    select array_agg(user_id order by user_id) into v_members
    from public.household_members where household_id = p_household;

    v_half := round(p_amount / array_length(v_members, 1), 2);
    v_rest := p_amount - (v_half * array_length(v_members, 1));

    insert into public.expense_shares (expense_id, user_id, amount)
    select v_expense_id, m, v_half + case when m = v_members[1] then v_rest else 0 end
    from unnest(v_members) m;
  end if;

  return v_expense_id;
end;
$$;

-- ---------------------------------------------------------
-- Complemento: editar despesa mantendo despesa + rateio na
-- mesma transacao (a tela /historial precisa disso).
-- ---------------------------------------------------------
create or replace function public.update_expense(
  p_expense     uuid,
  p_description text,
  p_category    uuid,
  p_amount      numeric,
  p_paid_by     uuid,
  p_spent_on    date,
  p_quantity    numeric default null,
  p_shares      jsonb default null
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_household uuid;
  v_members   uuid[];
  v_half      numeric(12,2);
  v_rest      numeric(12,2);
begin
  select household_id into v_household from public.expenses where id = p_expense;
  if v_household is null then
    raise exception 'Despesa nao encontrada';
  end if;
  if not public.is_household_member(v_household) then
    raise exception 'Sem permissao nesta casa';
  end if;

  delete from public.expense_shares where expense_id = p_expense;

  update public.expenses set
    description = p_description,
    category_id = p_category,
    amount      = p_amount,
    quantity    = p_quantity,
    paid_by     = p_paid_by,
    spent_on    = coalesce(p_spent_on, spent_on)
  where id = p_expense;

  if p_shares is not null then
    insert into public.expense_shares (expense_id, user_id, amount)
    select p_expense, (s->>'user_id')::uuid, (s->>'amount')::numeric
    from jsonb_array_elements(p_shares) s;
  else
    select array_agg(user_id order by user_id) into v_members
    from public.household_members where household_id = v_household;

    v_half := round(p_amount / array_length(v_members, 1), 2);
    v_rest := p_amount - (v_half * array_length(v_members, 1));

    insert into public.expense_shares (expense_id, user_id, amount)
    select p_expense, m, v_half + case when m = v_members[1] then v_rest else 0 end
    from unnest(v_members) m;
  end if;

  return p_expense;
end;
$$;
