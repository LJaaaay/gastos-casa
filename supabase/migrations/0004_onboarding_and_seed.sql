-- =========================================================
-- FinaSave - onboarding e seed de categorias (spec secoes 6 e 8)
--
-- Por que RPC e nao insert direto do client: o RLS da casa so
-- deixa ver o que voce ja e membro. No momento de criar a casa
-- (ou de entrar por codigo) voce ainda nao e membro, entao o
-- insert...returning e o lookup por invite_code falhariam.
-- =========================================================

-- Seed padrao da spec secao 8
create or replace function public.seed_default_categories(p_household uuid)
returns void
language sql
security definer set search_path = public
as $$
  insert into public.categories (household_id, name, icon, is_recurring, tracks_qty, sort_order)
  values
    (p_household, 'Agua',        'droplet',   true,  false, 1),
    (p_household, 'Luz',         'zap',       true,  false, 2),
    (p_household, 'Gas',         'flame',     true,  true,  3),
    (p_household, 'Internet',    'wifi',      true,  false, 4),
    (p_household, 'Garrafones',  'cup-soda',  false, true,  5),
    (p_household, 'Limpieza',    'spray-can', false, false, 6),
    (p_household, 'Renta',       'home',      true,  false, 7),
    (p_household, 'Otros',       'package',   false, false, 99)
  on conflict (household_id, name) do nothing;
$$;

create or replace function public.create_household(p_name text)
returns public.households
language plpgsql
security definer set search_path = public
as $$
declare
  v_household public.households;
begin
  if auth.uid() is null then
    raise exception 'Sem sessao';
  end if;

  insert into public.households (name) values (p_name)
  returning * into v_household;

  insert into public.household_members (household_id, user_id)
  values (v_household.id, auth.uid());

  perform public.seed_default_categories(v_household.id);

  return v_household;
end;
$$;

create or replace function public.join_household(p_code text)
returns public.households
language plpgsql
security definer set search_path = public
as $$
declare
  v_household public.households;
begin
  if auth.uid() is null then
    raise exception 'Sem sessao';
  end if;

  select * into v_household
  from public.households
  where invite_code = lower(trim(p_code));

  if v_household.id is null then
    raise exception 'Codigo invalido';
  end if;

  insert into public.household_members (household_id, user_id)
  values (v_household.id, auth.uid())
  on conflict do nothing;

  return v_household;
end;
$$;
