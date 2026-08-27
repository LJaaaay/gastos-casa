# Spec: App de Despesas Compartilhadas da Casa

## 1. Contexto e objetivo

Dois roommates dividem uma casa e pagam contas de forma alternada e desorganizada. O objetivo é ter uma fonte única de verdade que responda, sem depender de memória:

- Quem pagou qual conta e quando
- Quanto cada um gastou no período corrente
- Quem deve quanto pra quem no fechamento do mês
- Histórico de consumo de itens recorrentes (garrafões, gás, produtos de limpeza)

Moeda: MXN. Idioma da interface: espanhol (os dois moram no México). Fuso: America/Mexico_City.

Regra de divisão: 50/50 por padrão, com possibilidade de ajustar caso a caso (70/30, 100/0, etc).

## 2. Stack

| Camada | Escolha | Motivo |
|---|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript | SSR, rotas simples, deploy trivial |
| UI | Tailwind + shadcn/ui | Componentes prontos, mobile first |
| Backend/DB | Supabase (Postgres + Auth + RLS) | Free tier, auth magic link, sem servidor pra manter |
| Deploy | Vercel | Free tier, CI automático via git push |
| PWA | next-pwa ou manifest manual | Instalar na tela inicial do celular |

Auth: magic link por email. Sem senha, sem cadastro complicado. São dois usuários.

## 3. Modelo de dados

### 3.1 Schema SQL

```sql
-- =========================================================
-- PERFIS
-- =========================================================
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_color text default '#6366f1',
  created_at  timestamptz not null default now()
);

-- Cria o profile automaticamente quando um usuário se registra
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
  tracks_qty   boolean not null default false,  -- true = registra quantidade (garrafões)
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
  from_user    uuid references public.profiles(id),  -- quem paga a diferença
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
  quantity      numeric(10,2),                       -- opcional: nº de garrafões, kg de gás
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
-- Constraint trigger DEFERRABLE permite inserir despesa + shares na mesma transação.
create or replace function public.assert_shares_match_total()
returns trigger
language plpgsql
as $$
declare
  v_expense_id uuid;
  v_total      numeric(12,2);
  v_shares     numeric(12,2);
begin
  v_expense_id := coalesce(new.expense_id, old.expense_id, new.id, old.id);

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
-- LOG DE ALTERAÇÕES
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
```

### 3.2 Por que `settlement_id` na despesa e não corte por data

Vai acontecer de fechar agosto e no dia seguinte aparecer um recibo de agosto. Se o fechamento fosse por intervalo de datas, você teria que reabrir o mês. Com `settlement_id`:

- Despesa com `settlement_id = null` está aberta e conta no saldo atual
- Despesa com `settlement_id` preenchido já foi acertada e sai da conta
- Um lançamento retroativo entra aberto e cai no próximo fechamento, sem mexer no passado

## 4. Segurança (RLS)

```sql
-- Helper: o usuário logado é membro desta casa?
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

-- Perfis: vê o próprio e o de quem divide casa com você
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
```

## 5. Lógica de negócio

### 5.1 Cálculo do saldo

O saldo de cada pessoa, considerando apenas despesas abertas:

```
saldo(X) = (tudo que X pagou) - (tudo que cabe a X pagar)
```

Positivo significa crédito (a pessoa pagou além da parte dela). Com dois moradores os saldos são espelhados, então a diferença a acertar é `abs(saldo)` de qualquer um dos dois.

```sql
create or replace view public.v_open_balances as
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
```

### 5.2 Última vez que cada conta fixa foi paga

Alimenta a tela que responde "é a minha vez de pagar a luz?".

```sql
create or replace view public.v_recurring_status as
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
```

### 5.3 Fechar o período

Roda como RPC transacional. Calcula quem deve quanto, cria o settlement e carimba todas as despesas abertas.

```sql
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
```

Reabrir um fechamento (caso alguém erre): `update expenses set settlement_id = null where settlement_id = X` seguido de `delete from settlements where id = X`.

### 5.4 Criar despesa com rateio

Sempre numa transação só, para o trigger de validação passar. Como o Supabase JS não expõe transação direta, faz por RPC:

```sql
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
```

Atenção ao arredondamento: nunca usar float. `numeric(12,2)` no banco, e o centavo residual de uma divisão ímpar vai sempre para o mesmo lado, para a soma bater exata.

## 6. Telas

### `/login`
Campo de email, botão de magic link. Se o usuário já tem sessão, redireciona para `/`.

### `/onboarding`
Só na primeira vez. Ou cria uma casa (gera `invite_code`) ou entra numa existente colando o código. Depois pede o `display_name`.

### `/` (Home)
- Card grande no topo: saldo atual. Texto direto tipo "Fulano te debe $340" ou "Estan a mano".
- Botão flutuante de adicionar despesa.
- Lista dos últimos 10 lançamentos: ícone da categoria, descrição, valor, avatar de quem pagou, data.
- Link para o histórico completo.

### `/nueva` (Lançar despesa)
Formulário curto, otimizado para três toques no caso comum:
- Valor (teclado numérico, foco automático)
- Categoria (chips horizontais, não dropdown)
- Quem pagou (dois avatares, default = usuário logado)
- Data (default hoje, escondida atrás de "cambiar fecha")
- Campo quantidade aparece só se `categories.tracks_qty = true`
- Seção "dividir" recolhida mostrando "50/50". Ao expandir, dois sliders ou dois inputs que se ajustam para somar o total.
- Opcional: anexar foto do recibo

### `/fijos` (Contas fixas)
Uma linha por categoria com `is_recurring = true`, alimentada por `v_recurring_status`:
- Nome da conta, ícone
- "Ultimo pago: Leo, 12 ago, $480"
- Badge de alerta se passou mais de 35 dias sem lançamento
- Botão de atalho para lançar essa conta já com categoria preenchida

### `/historial`
Lista completa com filtros por mês, categoria e pessoa. Agrupada por mês. Cada item abre um detalhe com opção de editar, apagar e ver o log de alterações. Despesas já acertadas aparecem com um selo de "liquidado".

### `/cerrar` (Fechar mês)
- Resumo: total gasto no período, quanto cada um pagou, quanto cabia a cada um
- Frase de conclusão: "Leo debe $340 a Fulano"
- Breakdown por categoria
- Botão de confirmação com aviso claro de que o pagamento precisa acontecer de verdade fora do app
- Após confirmar, chama `close_period` e mostra a tela zerada

### `/ajustes`
Editar nome e cor do avatar, gerenciar categorias, ver código de convite, sair.

## 7. Componentes principais

```
components/
  BalanceCard.tsx        // saldo em destaque, muda de cor conforme credor/devedor
  ExpenseRow.tsx         // linha de despesa reutilizada em home e histórico
  ExpenseForm.tsx        // formulário de criar e editar
  SplitEditor.tsx        // ajuste do rateio, garante soma == total
  CategoryChips.tsx      // seleção horizontal de categoria
  RecurringStatusList.tsx
  SettlementSummary.tsx
  MoneyInput.tsx         // input em centavos, formatação MXN, zero float
  PersonAvatar.tsx
```

## 8. Seed inicial de categorias

```sql
insert into public.categories (household_id, name, icon, is_recurring, tracks_qty, sort_order) values
  (:hid, 'Agua',        'droplet',  true,  false, 1),
  (:hid, 'Luz',         'zap',      true,  false, 2),
  (:hid, 'Gas',         'flame',    true,  true,  3),
  (:hid, 'Internet',    'wifi',     true,  false, 4),
  (:hid, 'Garrafones',  'cup-soda', false, true,  5),
  (:hid, 'Limpieza',    'spray-can',false, false, 6),
  (:hid, 'Renta',       'home',     true,  false, 7),
  (:hid, 'Otros',       'package',  false, false, 99);
```

## 9. Ordem de implementação

**Fase 1: fundação**
1. `npx create-next-app` com TypeScript, Tailwind, App Router
2. Projeto no Supabase, rodar todo o SQL das seções 3, 4 e 5
3. Auth com magic link e middleware de sessão
4. Onboarding: criar casa e entrar por código

**Fase 2: núcleo**
5. RPC `create_expense` conectada ao formulário
6. Home com `v_open_balances` e lista de lançamentos
7. Histórico com filtros

**Fase 3: o que resolve a dor**
8. Tela de contas fixas com `v_recurring_status`
9. Fechamento de mês com `close_period`
10. Edição, exclusão e visualização do log

**Fase 4: acabamento**
11. Manifest PWA e ícones
12. Upload de recibo no Supabase Storage
13. Deploy na Vercel, domínio, teste no celular dos dois

## 10. Fora de escopo na v1

Não construir agora, mas o schema já aguenta se um dia fizer sentido:

- Mais de dois moradores (o modelo já suporta, só a UI que assume dois)
- Despesas recorrentes lançadas automaticamente
- Notificações push
- Exportar CSV
- Integração com banco
- Múltiplas moedas

## 11. Testes que valem escrever

- Rateio 50/50 de valor ímpar (ex: $101.01) soma exatamente o total
- Rateio manual que não soma o total é rejeitado pelo trigger
- Saldo após fechamento é zero
- Despesa retroativa lançada após o fechamento não altera o settlement anterior
- Usuário de outra casa não enxerga nem consegue alterar as despesas (teste de RLS com dois usuários)
