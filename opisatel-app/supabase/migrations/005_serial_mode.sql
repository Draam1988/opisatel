-- 005_serial_mode.sql
-- Add serial mode flag to publishers

alter table public.publishers
  add column if not exists is_serial boolean not null default false;
