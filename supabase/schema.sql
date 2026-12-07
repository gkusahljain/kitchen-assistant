-- Ctrl + Kitchen — Permanent Cloud Database Schema (Supabase PostgreSQL)
-- Run this entire script inside the Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. PANTRY ITEMS
-- ============================================================================
create table if not exists public.pantry_items (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  device_id text not null,
  name text not null,
  brand text,
  category text not null default 'Pantry Staples',
  barcode text,
  quantity integer not null default 1 check (quantity >= 0),
  unit text not null default 'pack',
  weight_label text,
  min_threshold integer not null default 0 check (min_threshold >= 0),
  is_staple boolean not null default false,
  location text not null default 'Pantry',
  expiry_date date not null,
  mfg_date date,
  date_type text default 'ESTIMATED',
  confidence double precision,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pantry_items_device on public.pantry_items (device_id);
create index if not exists idx_pantry_items_user on public.pantry_items (user_id);
create index if not exists idx_pantry_items_expiry on public.pantry_items (expiry_date);

-- ============================================================================
-- 2. RESTOCK ITEMS
-- ============================================================================
create table if not exists public.restock_items (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  device_id text not null,
  name text not null,
  category text not null default 'Pantry Staples',
  quantity_needed text not null default '1 pack',
  reason text not null default 'low_stock',
  is_purchased boolean not null default false,
  source_item_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_restock_items_device on public.restock_items (device_id);
create index if not exists idx_restock_items_user on public.restock_items (user_id);

-- ============================================================================
-- 3. ALERT NOTIFICATIONS
-- ============================================================================
create table if not exists public.alert_notifications (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  device_id text not null,
  item_id text,
  type text not null,
  severity text not null default 'warning',
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_alert_notifications_device on public.alert_notifications (device_id);
create index if not exists idx_alert_notifications_user on public.alert_notifications (user_id);

-- ============================================================================
-- 4. WASTE & CONSUMPTION LOGS
-- ============================================================================
create table if not exists public.waste_logs (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  device_id text not null,
  item_name text not null,
  quantity integer not null default 1,
  unit text not null default 'pack',
  reason text not null default 'consumed',
  logged_at timestamptz not null default now()
);

create index if not exists idx_waste_logs_device on public.waste_logs (device_id);
create index if not exists idx_waste_logs_user on public.waste_logs (user_id);

-- ============================================================================
-- 5. UPDATED_AT TRIGGER & GUEST-TO-USER CLAIM HELPER
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_pantry_items_updated_at on public.pantry_items;
create trigger trg_pantry_items_updated_at
  before update on public.pantry_items
  for each row execute function public.set_updated_at();

-- Helper function to read x-device-id request header sent by Ctrl + Kitchen clients
create or replace function public.request_device_id()
returns text
language sql
stable
as $$
  select nullif(
    coalesce(
      (current_setting('request.headers', true)::json ->> 'x-device-id'),
      ''
    ),
    ''
  );
$$;

-- Links guest device rows to the signed-in user once authenticated
create or replace function public.claim_device_data(p_device_id text)
returns void
language plpgsql
security definer
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_device_id is null or p_device_id = '' then
    return;
  end if;

  update public.pantry_items set user_id = v_uid where device_id = p_device_id and user_id is null;
  update public.restock_items set user_id = v_uid where device_id = p_device_id and user_id is null;
  update public.alert_notifications set user_id = v_uid where device_id = p_device_id and user_id is null;
  update public.waste_logs set user_id = v_uid where device_id = p_device_id and user_id is null;
end;
$$;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- Supports both authenticated users (auth.uid() = user_id) and seamless
-- Guest/Device-ID mode (x-device-id header matches device_id).
-- ============================================================================
alter table public.pantry_items enable row level security;
alter table public.restock_items enable row level security;
alter table public.alert_notifications enable row level security;
alter table public.waste_logs enable row level security;

-- pantry_items
drop policy if exists "pantry_items_access" on public.pantry_items;
create policy "pantry_items_access" on public.pantry_items
  for all
  using (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  )
  with check (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  );

-- restock_items
drop policy if exists "restock_items_access" on public.restock_items;
create policy "restock_items_access" on public.restock_items
  for all
  using (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  )
  with check (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  );

-- alert_notifications
drop policy if exists "alert_notifications_access" on public.alert_notifications;
create policy "alert_notifications_access" on public.alert_notifications
  for all
  using (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  )
  with check (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  );

-- waste_logs
drop policy if exists "waste_logs_access" on public.waste_logs;
create policy "waste_logs_access" on public.waste_logs
  for all
  using (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  )
  with check (
    (auth.uid() is not null and auth.uid() = user_id)
    or (user_id is null and device_id = public.request_device_id())
  );
