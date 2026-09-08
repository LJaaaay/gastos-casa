-- =========================================================
-- FinaSave - reparo do onboarding
--
-- Sintoma: "Could not find the function public.create_household(p_name)
-- in the schema cache" ao criar a casa.
--
-- Causa: as funcoes de onboarding vivem em 0004_onboarding_and_seed.sql,
-- que nao chegou a ser aplicado neste banco (o README manda rodar os
-- arquivos um a um no SQL Editor). Este arquivo e auto-contido: aplica-lo
-- sozinho conserta um banco parado no 0003, e e idempotente num banco
-- que ja tenha o 0004.
--
-- Mudanca de comportamento pedida: create_household agora tambem grava
-- display_name e avatar_color do criador, na mesma transacao, e devolve
-- o id da casa em vez da linha inteira.
-- =========================================================

-- ---------------------------------------------------------
-- Seed padrao da spec secao 8 (identico ao 0004)
-- ---------------------------------------------------------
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

-- ---------------------------------------------------------
-- Criar casa: casa + membro + perfil + categorias, tudo numa
-- transacao so (o corpo da funcao ja e uma).
--
-- Precisa de drop: o 0004 devolvia public.households, e o tipo de
-- retorno nao pode mudar com create or replace. O drop tambem evita
-- ambiguidade de sobrecarga com a versao de 1 argumento.
--
-- Os dois parametros novos tem default null, entao a chamada atual do
-- app -- rpc("create_household", { p_name }) -- continua resolvendo
-- para esta funcao sem mudar o client.
-- ---------------------------------------------------------
drop function if exists public.create_household(text);
drop function if exists public.create_household(text, text, text);

create function public.create_household(
  p_name         text,
  p_display_name text default null,
  p_avatar_color text default null
)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_user      uuid := auth.uid();
  v_household uuid;
begin
  if v_user is null then
    raise exception 'Sem sessao';
  end if;

  if coalesce(trim(p_name), '') = '' then
    raise exception 'A casa precisa de um nome';
  end if;

  insert into public.households (name)
  values (trim(p_name))
  returning id into v_household;

  insert into public.household_members (household_id, user_id)
  values (v_household, v_user);

  -- display_name e not null: so sobrescreve se veio valor de verdade.
  update public.profiles
  set display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
      avatar_color = coalesce(nullif(trim(p_avatar_color), ''), avatar_color)
  where id = v_user;

  perform public.seed_default_categories(v_household);

  return v_household;
end;
$$;

grant execute on function public.create_household(text, text, text) to authenticated;

-- ---------------------------------------------------------
-- Entrar por codigo (identico ao 0004; repetido para que este
-- arquivo sozinho baste num banco parado no 0003)
-- ---------------------------------------------------------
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

-- O erro original era do cache do PostgREST; forca o reload.
notify pgrst, 'reload schema';
