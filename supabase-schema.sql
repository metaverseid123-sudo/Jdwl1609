-- Run this whole script in Supabase Dashboard > SQL Editor.
-- The schedule table stores one row per person per date, allowing multiple personnel on a date.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, active)
  values (new.id, 'user', false)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and active = true
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and active = true
  );
$$;

create table if not exists public.jadwal_piket (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null,
  id_personel text not null,
  nama text not null,
  koramil text not null default '',
  keterangan text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint jadwal_piket_tanggal_personel_unique unique (tanggal, id_personel)
);

create index if not exists jadwal_piket_tanggal_idx on public.jadwal_piket (tanggal);

alter table public.profiles enable row level security;
alter table public.jadwal_piket enable row level security;

drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "active users read schedule" on public.jadwal_piket;
create policy "active users read schedule" on public.jadwal_piket
for select to authenticated
using ((select public.is_active_user()));

drop policy if exists "admins insert schedule" on public.jadwal_piket;
create policy "admins insert schedule" on public.jadwal_piket
for insert to authenticated
with check ((select public.is_admin()) and created_by = (select auth.uid()));

drop policy if exists "admins update schedule" on public.jadwal_piket;
create policy "admins update schedule" on public.jadwal_piket
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "admins delete schedule" on public.jadwal_piket;
create policy "admins delete schedule" on public.jadwal_piket
for delete to authenticated
using ((select public.is_admin()));

grant select on public.profiles to authenticated;
grant update (role, active) on public.profiles to authenticated;
grant select, insert, update, delete on public.jadwal_piket to authenticated;
