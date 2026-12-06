-- Document history for generated POA / MOA / letter pages.
-- Safe to run more than once.
-- The app writes here when NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
-- are configured. Otherwise history stays in the browser (IndexedDB).

create table if not exists public.document_history (
  id uuid primary key,
  document_type text not null,
  title text not null,
  route text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists document_history_updated_at_idx
  on public.document_history (updated_at desc);

create index if not exists document_history_document_type_idx
  on public.document_history (document_type);

alter table public.document_history enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'document_history'
      and policyname = 'document_history_anon_all'
  ) then
    create policy document_history_anon_all
      on public.document_history
      for all
      to anon, authenticated
      using (true)
      with check (true);
  end if;
end $$;

-- Verification
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'document_history'
order by ordinal_position;
