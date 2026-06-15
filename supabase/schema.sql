create table if not exists public.collections (
  id text primary key,
  name text not null,
  slug text unique not null,
  image text not null default ''
);

alter table public.collections add column if not exists name text;
alter table public.collections add column if not exists slug text;
alter table public.collections add column if not exists image text;

create table if not exists public.products (
  id text primary key,
  title text not null,
  slug text unique not null,
  price bigint not null default 0,
  compare bigint,
  collection text not null default '',
  image text not null default '',
  images jsonb not null default '[]'::jsonb,
  video text not null default '',
  sizes jsonb not null default '[]'::jsonb,
  status text not null default 'active',
  "desc" text not null default ''
);

alter table public.products add column if not exists title text;
alter table public.products add column if not exists slug text;
alter table public.products add column if not exists price bigint;
alter table public.products add column if not exists compare bigint;
alter table public.products add column if not exists collection text;
alter table public.products add column if not exists image text;
alter table public.products add column if not exists images jsonb;
alter table public.products add column if not exists video text;
alter table public.products add column if not exists sizes jsonb;
alter table public.products add column if not exists status text;
alter table public.products add column if not exists "desc" text;

create table if not exists public.stories (
  id text primary key,
  title text not null,
  date text not null default '',
  image text not null default '',
  excerpt text not null default '',
  content text not null default ''
);

alter table public.stories add column if not exists title text;
alter table public.stories add column if not exists date text;
alter table public.stories add column if not exists image text;
alter table public.stories add column if not exists excerpt text;
alter table public.stories add column if not exists content text;

create table if not exists public.hero (
  id text primary key,
  image text not null default '',
  type text not null default 'image',
  title text not null default '',
  "desc" text not null default '',
  btn text not null default '',
  "order" integer not null default 0
);

alter table public.hero add column if not exists image text;
alter table public.hero add column if not exists type text;
alter table public.hero add column if not exists title text;
alter table public.hero add column if not exists "desc" text;
alter table public.hero add column if not exists btn text;
alter table public.hero add column if not exists "order" integer;

create table if not exists public.subscribers (
  id text primary key,
  email text unique not null,
  created_at timestamptz not null default now()
);

alter table public.subscribers add column if not exists email text;
alter table public.subscribers add column if not exists created_at timestamptz;

create table if not exists public.site_settings (
  id text primary key,
  sitename text not null default '',
  email text not null default '',
  instagram text not null default '',
  whatsapp text not null default '',
  announce text not null default '',
  footer_about text not null default '',
  newsletter_title text not null default '',
  newsletter_desc text not null default '',
  copyright text not null default ''
);

alter table public.site_settings add column if not exists sitename text;
alter table public.site_settings add column if not exists email text;
alter table public.site_settings add column if not exists instagram text;
alter table public.site_settings add column if not exists whatsapp text;
alter table public.site_settings add column if not exists announce text;
alter table public.site_settings add column if not exists footer_about text;
alter table public.site_settings add column if not exists newsletter_title text;
alter table public.site_settings add column if not exists newsletter_desc text;
alter table public.site_settings add column if not exists copyright text;

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = excluded.public;

alter table storage.objects enable row level security;

do $$ begin
  create policy "public_read_media" on storage.objects for select using (bucket_id = 'media');
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public_write_media" on storage.objects for insert with check (bucket_id = 'media');
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public_update_media" on storage.objects for update using (bucket_id = 'media') with check (bucket_id = 'media');
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public_delete_media" on storage.objects for delete using (bucket_id = 'media');
exception when duplicate_object then null; end $$;

alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.stories enable row level security;
alter table public.hero enable row level security;
alter table public.subscribers enable row level security;
alter table public.site_settings enable row level security;

do $$ begin
  create policy "public_select_collections" on public.collections for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_select_products" on public.products for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_select_stories" on public.stories for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_select_hero" on public.hero for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_select_subscribers" on public.subscribers for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_select_site_settings" on public.site_settings for select using (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public_write_collections" on public.collections for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_write_products" on public.products for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_write_stories" on public.stories for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_write_hero" on public.hero for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_write_subscribers" on public.subscribers for all using (true) with check (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public_write_site_settings" on public.site_settings for all using (true) with check (true);
exception when duplicate_object then null; end $$;

alter publication supabase_realtime add table public.collections;
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.stories;
alter publication supabase_realtime add table public.hero;
alter publication supabase_realtime add table public.subscribers;
alter publication supabase_realtime add table public.site_settings;
