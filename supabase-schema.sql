-- Run this script in Supabase Dashboard > SQL Editor.
-- WARNING: this creates a public, no-login schedule. Anyone with the app URL can read,
-- add, change, or delete schedule rows. Do not store confidential information here.

create extension if not exists pgcrypto;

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
alter table public.jadwal_piket enable row level security;

drop policy if exists "active users read schedule" on public.jadwal_piket;
drop policy if exists "admins insert schedule" on public.jadwal_piket;
drop policy if exists "admins update schedule" on public.jadwal_piket;
drop policy if exists "admins delete schedule" on public.jadwal_piket;
drop policy if exists "public read schedule" on public.jadwal_piket;
drop policy if exists "public insert schedule" on public.jadwal_piket;
drop policy if exists "public update schedule" on public.jadwal_piket;
drop policy if exists "public delete schedule" on public.jadwal_piket;

create policy "public read schedule" on public.jadwal_piket
for select to anon, authenticated using (true);
create policy "public insert schedule" on public.jadwal_piket
for insert to anon, authenticated with check (true);
create policy "public update schedule" on public.jadwal_piket
for update to anon, authenticated using (true) with check (true);
create policy "public delete schedule" on public.jadwal_piket
for delete to anon, authenticated using (true);

grant select, insert, update, delete on public.jadwal_piket to anon, authenticated;
