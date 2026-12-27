-- Project Lithium database and access rules
-- Run this entire file in Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;

create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'Other',
  version text not null default 'Latest',
  size text not null default '',
  storage_path text not null,
  filename text not null,
  created_at timestamptz not null default now()
);

alter table public.downloads enable row level security;

drop policy if exists "Anyone can view published downloads" on public.downloads;
create policy "Anyone can view published downloads"
on public.downloads for select
to anon, authenticated
using (true);

drop policy if exists "Admins can add downloads" on public.downloads;
create policy "Admins can add downloads"
on public.downloads for insert
to authenticated
with check (public.is_site_admin());

drop policy if exists "Admins can edit downloads" on public.downloads;
create policy "Admins can edit downloads"
on public.downloads for update
to authenticated
using (public.is_site_admin())
with check (public.is_site_admin());

drop policy if exists "Admins can delete downloads" on public.downloads;
create policy "Admins can delete downloads"
on public.downloads for delete
to authenticated
using (public.is_site_admin());

-- Only administrators may upload, replace, or remove files in the downloads bucket.
drop policy if exists "Admins can upload download files" on storage.objects;
create policy "Admins can upload download files"
on storage.objects for insert
to authenticated
with check (bucket_id = 'downloads' and public.is_site_admin());

drop policy if exists "Admins can update download files" on storage.objects;
create policy "Admins can update download files"
on storage.objects for update
to authenticated
using (bucket_id = 'downloads' and public.is_site_admin())
with check (bucket_id = 'downloads' and public.is_site_admin());

drop policy if exists "Admins can delete download files" on storage.objects;
create policy "Admins can delete download files"
on storage.objects for delete
to authenticated
using (bucket_id = 'downloads' and public.is_site_admin());

-- IMPORTANT: after running the script, add your own Supabase Auth user to admin_users.
-- Replace YOUR_LOGIN_EMAIL with the exact email used in Authentication -> Users:
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'YOUR_LOGIN_EMAIL'
-- on conflict do nothing;
