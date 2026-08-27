-- =========================================================
-- FinaSave - seguranca / RLS (spec secao 4)
-- =========================================================

-- Helper: o usuario logado e membro desta casa?
create or replace function public.is_household_member(h uuid)
returns boolean
language sql
security definer stable set search_path = public
as $$
  select exists (
    select 1 from public.household_members
    where household_id = h and user_id = auth.uid()
  );
$$;

alter table public.profiles          enable row level security;
alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.categories        enable row level security;
alter table public.expenses          enable row level security;
alter table public.expense_shares    enable row level security;
alter table public.settlements       enable row level security;
alter table public.expense_audit     enable row level security;

-- Perfis: ve o proprio e o de quem divide casa com voce
create policy "ver perfis da casa" on public.profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1 from public.household_members m1
      join public.household_members m2 on m1.household_id = m2.household_id
      where m1.user_id = auth.uid() and m2.user_id = profiles.id
    )
  );

create policy "editar proprio perfil" on public.profiles for update
  using (id = auth.uid());

-- Casa
create policy "ver casa" on public.households for select
  using (public.is_household_member(id));

create policy "criar casa" on public.households for insert
  with check (true);

-- Membros
create policy "ver membros" on public.household_members for select
  using (public.is_household_member(household_id));

create policy "entrar na casa" on public.household_members for insert
  with check (user_id = auth.uid());

-- Categorias: membros leem e escrevem
create policy "categorias da casa" on public.categories for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- Despesas: qualquer membro cria, edita e apaga (o log registra tudo)
create policy "despesas da casa" on public.expenses for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- Rateios: seguem a despesa
create policy "rateios da casa" on public.expense_shares for all
  using (exists (
    select 1 from public.expenses e
    where e.id = expense_shares.expense_id and public.is_household_member(e.household_id)
  ))
  with check (exists (
    select 1 from public.expenses e
    where e.id = expense_shares.expense_id and public.is_household_member(e.household_id)
  ));

-- Fechamentos
create policy "fechamentos da casa" on public.settlements for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- Log: somente leitura pelos membros
create policy "ler log da casa" on public.expense_audit for select
  using (public.is_household_member(household_id));

-- ---------------------------------------------------------
-- Complemento nao listado na spec, necessario para a UI:
-- a tela /ajustes renomeia a casa.
-- ---------------------------------------------------------
create policy "editar casa" on public.households for update
  using (public.is_household_member(id))
  with check (public.is_household_member(id));
