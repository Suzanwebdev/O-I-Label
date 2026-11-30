-- Separate add-to-cart from checkout/payment.
-- Backfill: cart matches checkout so behavior stays unchanged until toggled apart.
alter table public.store_settings
  add column if not exists cart_enabled boolean not null default true;

update public.store_settings
set cart_enabled = checkout_enabled
where id = 1;

-- Recreate public view so cart_enabled can be inserted without renaming an existing column.
drop view if exists public.store_settings_public;

create view public.store_settings_public as
select
  id,
  store_status,
  maintenance_message,
  supporting_message,
  reopening_date,
  presale_date,
  launch_date,
  banner_text,
  banner_enabled,
  cart_enabled,
  checkout_enabled,
  browsing_enabled,
  countdown_enabled,
  presale_cta_label,
  presale_hero_image_url,
  maintenance_hero_image_url,
  launch_hero_image_url,
  instagram_url,
  whatsapp_url,
  scheduled_activate_at,
  scheduled_deactivate_at,
  scheduled_status,
  scheduled_timezone,
  revert_status,
  show_waitlist_count,
  maintenance_use_503,
  updated_at
from public.store_settings
where id = 1;

grant select on public.store_settings_public to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.store_settings_public from anon, authenticated;
