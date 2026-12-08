-- Live Expense & Reimbursement Management System Migration
-- Preserves all existing public.expenses columns & rows; adds integer paise,
-- payment clearance state, Google Sheets sync tracking, attachments, audit log,
-- and private Supabase Storage bucket (expense-receipts).

do $$
begin
  if to_regclass('public.expenses') is not null then
    alter table public.expenses add column if not exists amount_paise bigint;
    alter table public.expenses add column if not exists currency text not null default 'INR';
    alter table public.expenses add column if not exists subcategory text;
    alter table public.expenses add column if not exists description text;
    alter table public.expenses add column if not exists transaction_reference text;
    alter table public.expenses add column if not exists payment_status text not null default 'PENDING';
    alter table public.expenses add column if not exists check_mark boolean not null default false;
    alter table public.expenses add column if not exists receipt_attached boolean not null default false;
    alter table public.expenses add column if not exists verified boolean not null default false;
    alter table public.expenses add column if not exists cleared_at timestamptz;
    alter table public.expenses add column if not exists cleared_by text;
    alter table public.expenses add column if not exists deleted_at timestamptz;
    alter table public.expenses add column if not exists google_sheet_row integer;
    alter table public.expenses add column if not exists google_sheet_sync_status text not null default 'PENDING';
    alter table public.expenses add column if not exists google_sheet_synced_at timestamptz;
    alter table public.expenses add column if not exists sync_error text;
  end if;
end $$;

create index if not exists idx_expenses_user_date on public.expenses (user_id, date desc);
create index if not exists idx_expenses_payment_status on public.expenses (user_id, payment_status) where deleted_at is null;
create index if not exists idx_expenses_sheet_sync on public.expenses (user_id, google_sheet_sync_status) where deleted_at is null;

create table if not exists public.expense_attachments (
  id uuid primary key,
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  file_size bigint not null check (file_size >= 0),
  attachment_type text not null default 'RECEIPT'
    check (attachment_type in ('RECEIPT', 'INVOICE', 'PAYMENT_PROOF', 'CLEARANCE_PROOF', 'OTHER')),
  uploaded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expense_attachments_expense on public.expense_attachments (expense_id);
create index if not exists idx_expense_attachments_user on public.expense_attachments (user_id, uploaded_at desc);

alter table public.expense_attachments enable row level security;

drop policy if exists "expense_attachments_owner_select" on public.expense_attachments;
create policy "expense_attachments_owner_select" on public.expense_attachments
  for select using ((select auth.uid()) = user_id);

drop policy if exists "expense_attachments_owner_insert" on public.expense_attachments;
create policy "expense_attachments_owner_insert" on public.expense_attachments
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "expense_attachments_owner_update" on public.expense_attachments;
create policy "expense_attachments_owner_update" on public.expense_attachments
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "expense_attachments_owner_delete" on public.expense_attachments;
create policy "expense_attachments_owner_delete" on public.expense_attachments
  for delete using ((select auth.uid()) = user_id);

create table if not exists public.expense_audit_logs (
  id uuid primary key,
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  previous_value jsonb,
  new_value jsonb,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_expense_audit_logs_expense on public.expense_audit_logs (expense_id, created_at desc);
create index if not exists idx_expense_audit_logs_user on public.expense_audit_logs (user_id, created_at desc);

alter table public.expense_audit_logs enable row level security;

drop policy if exists "expense_audit_logs_owner_select" on public.expense_audit_logs;
create policy "expense_audit_logs_owner_select" on public.expense_audit_logs
  for select using ((select auth.uid()) = user_id);

drop policy if exists "expense_audit_logs_owner_insert" on public.expense_audit_logs;
create policy "expense_audit_logs_owner_insert" on public.expense_audit_logs
  for insert with check ((select auth.uid()) = user_id);

-- Private storage bucket for expense bills, invoices, and clearance proofs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'expense-receipts',
  'expense-receipts',
  false,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists "expense_receipts_owner_select" on storage.objects;
create policy "expense_receipts_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'expense-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "expense_receipts_owner_insert" on storage.objects;
create policy "expense_receipts_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'expense-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "expense_receipts_owner_update" on storage.objects;
create policy "expense_receipts_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'expense-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "expense_receipts_owner_delete" on storage.objects;
create policy "expense_receipts_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'expense-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
