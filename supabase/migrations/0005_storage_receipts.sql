-- =========================================================
-- FinaSave - bucket de recibos (spec secao 9, fase 4, item 12)
-- Convencao de caminho: <household_id>/<arquivo>
-- =========================================================

insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy "ver recibos da casa" on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and public.is_household_member((storage.foldername(name))[1]::uuid)
  );

create policy "subir recibos da casa" on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and public.is_household_member((storage.foldername(name))[1]::uuid)
  );

create policy "apagar recibos da casa" on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and public.is_household_member((storage.foldername(name))[1]::uuid)
  );
