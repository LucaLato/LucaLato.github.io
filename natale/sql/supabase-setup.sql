-- Esegui questo script una volta nel SQL Editor del tuo progetto Supabase.
-- Sostituisci TUA_EMAIL_ADMIN con l'email che userai per entrare in /natale/admin.html.
-- NOTA: l'upload crea foto pubbliche raggiungibili tramite link. Non caricare foto private o di persone senza autorizzazione.
-- Sostituisci TUA_EMAIL_ADMIN in entrambe le policy admin prima di eseguire lo script.

create extension if not exists pgcrypto;

create table if not exists public.christmas_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  visitor_id text not null,
  event_type text not null check (event_type in ('page_view','invitation_created','photo_uploaded')),
  recipient_name text,
  photo_url text,
  page_path text
);

alter table public.christmas_events enable row level security;
grant insert on public.christmas_events to anon, authenticated;
grant select, delete on public.christmas_events to authenticated;

drop policy if exists "Allow opt-in event inserts" on public.christmas_events;
create policy "Allow opt-in event inserts"
on public.christmas_events for insert to anon, authenticated
with check (
  char_length(visitor_id) between 10 and 80
  and event_type in ('page_view','invitation_created','photo_uploaded')
  and (recipient_name is null or char_length(recipient_name) <= 24)
  and (photo_url is null or (photo_url like 'https://%.supabase.co/storage/v1/object/public/christmas-photos/%'))
  and (page_path is null or char_length(page_path) <= 300)
);

drop policy if exists "Admin can read events" on public.christmas_events;
create policy "Admin can read events"
on public.christmas_events for select to authenticated
using ((auth.jwt() ->> 'email') = 'TUA_EMAIL_ADMIN');

drop policy if exists "Admin can delete events" on public.christmas_events;
create policy "Admin can delete events"
on public.christmas_events for delete to authenticated
using ((auth.jwt() ->> 'email') = 'TUA_EMAIL_ADMIN');

-- Bucket pubblico per le foto usate nei biglietti: limite 5 MB e sole immagini.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('christmas-photos', 'christmas-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Visitors can upload Christmas photos" on storage.objects;
create policy "Visitors can upload Christmas photos"
on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'christmas-photos'
  and (storage.foldername(name))[1] = 'invites'
);

