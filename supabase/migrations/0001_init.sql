-- All tables: id text PK, created_at/updated_at, data jsonb (flexible document), accessed only with the service-role key.
do $$
declare t text;
begin
  foreach t in array array['businesses','connections','cartoons','clips','campaigns','posts','audiences','analytics','activity','commands','settings','fingerprints','budget_ledger'] loop
    execute format('create table if not exists public.%I (id text primary key, created_at timestamptz not null default now(), updated_at timestamptz, data jsonb not null default ''{}''::jsonb)', t);
    execute format('alter table public.%I enable row level security', t);  -- no policies: anon/authenticated roles get nothing
  end loop;
end $$;

-- Permanent no-duplicate guarantee, enforced by the database itself.
create unique index if not exists fingerprints_unique on public.fingerprints ((data->>'fingerprint'), (data->>'platform'));
create index if not exists posts_status on public.posts ((data->>'status'), (data->>'scheduled_for'));
create index if not exists activity_created on public.activity (created_at desc);

-- Public bucket for rendered Reels (platforms must fetch videos from a public HTTPS URL).
insert into storage.buckets (id, name, public) values ('clips', 'clips', true) on conflict (id) do nothing;
