-- =========================================================
-- FinaSave - conserta assert_shares_match_total
--
-- Uma funcao so atende os dois constraint triggers (expense_shares e
-- expenses.amount), e a versao do 0001 pegava a chave com
--   coalesce(new.expense_id, old.expense_id, new.id, old.id)
-- Isso nao funciona: o plpgsql resolve os campos de NEW/OLD quando
-- compila o bloco, nao em runtime. No trigger de expenses estoura
-- 'record "new" has no field "expense_id"', e em DELETE o NEW sequer
-- esta atribuido -- o coalesce nunca chega a ser avaliado.
--
-- Aplicado a mao no banco de producao; este arquivo existe para os
-- bancos que ja rodaram o 0001 e nao receberam o hotfix. O 0001
-- tambem foi atualizado, para instalacoes do zero. create or replace
-- torna as duas rotas idempotentes.
--
-- Os triggers nao precisam ser recriados: apontam para a funcao pelo
-- nome e pegam o corpo novo.
-- =========================================================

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

notify pgrst, 'reload schema';
