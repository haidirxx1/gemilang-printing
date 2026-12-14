-- GEMILANG PRINTING CLOUD DATABASE
-- Run this file in Supabase SQL Editor after creating a project.

create type public.app_role as enum ('owner','admin','employee');
create type public.production_category as enum ('Outdoor','Indoor','DTF','DTF + KAOS');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role public.app_role not null default 'employee',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.production_reports (
  id uuid primary key default gen_random_uuid(),
  report_no text not null,
  report_date date not null,
  notes text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(report_no, report_date)
);

create table public.production_items (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.production_reports(id) on delete cascade,
  category public.production_category not null,
  material text not null,
  product_type text not null default 'Cetak Biasa',
  width_cm numeric(10,2) check(width_cm > 0),
  length_cm numeric(10,2) check(length_cm > 0),
  qty integer not null default 1 check(qty > 0),
  area_m2 numeric(14,4) generated always as ((width_cm * length_cm * qty) / 10000) stored,
  notes text,
  material_source text not null default 'Bahan Toko' check(material_source in ('Bahan Toko','Bahan Customer')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index production_reports_date_idx on public.production_reports(report_date desc);
create index production_items_report_idx on public.production_items(report_id);

create or replace function public.current_app_role()
returns public.app_role language sql stable security definer set search_path=public
as $$ select role from public.profiles where id=auth.uid() and active=true $$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and active=true) $$;

alter table public.profiles enable row level security;
alter table public.production_reports enable row level security;
alter table public.production_items enable row level security;

create policy "Users read own profile; owners and admins read all" on public.profiles
for select to authenticated using (id=auth.uid() or public.current_app_role() in ('owner','admin'));
create policy "Owners manage profiles" on public.profiles
for all to authenticated using (public.current_app_role()='owner') with check (public.current_app_role()='owner');

create policy "Active users read reports" on public.production_reports
for select to authenticated using (public.is_active_user());
create policy "Active users create reports" on public.production_reports
for insert to authenticated with check (public.is_active_user() and created_by=auth.uid());
create policy "Owner admin update reports; employee own reports" on public.production_reports
for update to authenticated using (public.current_app_role() in ('owner','admin') or (created_by=auth.uid() and public.current_app_role()='employee'))
with check (public.is_active_user());
create policy "Owner admin delete reports" on public.production_reports
for delete to authenticated using (public.current_app_role() in ('owner','admin'));

create policy "Active users read items" on public.production_items
for select to authenticated using (public.is_active_user());
create policy "Active users insert items" on public.production_items
for insert to authenticated with check (public.is_active_user() and created_by=auth.uid());
create policy "Owner admin update items; employee own items" on public.production_items
for update to authenticated using (public.current_app_role() in ('owner','admin') or (created_by=auth.uid() and public.current_app_role()='employee'))
with check (public.is_active_user());
create policy "Owner admin delete items" on public.production_items
for delete to authenticated using (public.current_app_role() in ('owner','admin'));

-- Create profile records automatically when an Auth user is added.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$ begin
  insert into public.profiles(id,full_name,role)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''), 'employee');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

