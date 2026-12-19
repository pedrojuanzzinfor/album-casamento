-- Álbum de fotos do casamento
-- Supabase → SQL Editor → New query → cole TUDO e clique em Run.
-- Pode rodar de novo sem medo: o script é idempotente.

create extension if not exists "pgcrypto";

-- ─────────────────────────────────────────────────────────────
-- 1) Anfitriões: quem pode aprovar, apagar e baixar fotos.
--    Ninguém lê esta tabela pela API; só a função is_host() abaixo.
--    Para adicionar o seu e-mail, rode depois o arquivo supabase/add-host.sql
-- ─────────────────────────────────────────────────────────────
create table if not exists public.hosts (
  email text primary key
);
alter table public.hosts enable row level security;

create or replace function public.is_host()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.hosts h
    where lower(h.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- 2) Configuração (uma linha só): exigir aprovação antes de publicar?
--    Começa desligado: as fotos aparecem no álbum assim que são enviadas.
--    Dá para ligar na página /anfitriao.
-- ─────────────────────────────────────────────────────────────
create table if not exists public.settings (
  id boolean primary key default true check (id),
  require_approval boolean not null default false
);
insert into public.settings (id) values (true) on conflict (id) do nothing;
alter table public.settings enable row level security;

drop policy if exists "settings_select_public" on public.settings;
create policy "settings_select_public"
  on public.settings for select
  to anon, authenticated
  using (true);

drop policy if exists "settings_update_host" on public.settings;
create policy "settings_update_host"
  on public.settings for update
  to authenticated
  using (public.is_host())
  with check (public.is_host());

-- ─────────────────────────────────────────────────────────────
-- 3) Fotos
-- ─────────────────────────────────────────────────────────────
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique check (char_length(storage_path) <= 80),
  submitted_by text check (submitted_by is null or char_length(submitted_by) <= 60),
  approved boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists photos_created_at_idx on public.photos (created_at desc);
alter table public.photos enable row level security;

-- O servidor decide se a foto nasce aprovada (convidado não consegue se auto-aprovar).
create or replace function public.photos_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_host() then
    new.approved := true;
  else
    new.approved := not coalesce(
      (select s.require_approval from public.settings s where s.id),
      false
    );
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists photos_before_insert on public.photos;
create trigger photos_before_insert
  before insert on public.photos
  for each row execute function public.photos_before_insert();

-- Convidado (anônimo): vê só as aprovadas e pode enviar. Não edita nem apaga nada.
drop policy if exists "photos_select" on public.photos;
create policy "photos_select"
  on public.photos for select
  to anon, authenticated
  using (approved or public.is_host());

drop policy if exists "photos_insert" on public.photos;
create policy "photos_insert"
  on public.photos for insert
  to anon, authenticated
  with check (true);

-- Anfitrião: aprova e apaga.
drop policy if exists "photos_update_host" on public.photos;
create policy "photos_update_host"
  on public.photos for update
  to authenticated
  using (public.is_host())
  with check (public.is_host());

drop policy if exists "photos_delete_host" on public.photos;
create policy "photos_delete_host"
  on public.photos for delete
  to authenticated
  using (public.is_host());

-- ─────────────────────────────────────────────────────────────
-- 4) Storage: bucket público só para leitura por link; limite de 6 MB por arquivo
--    e só JPG/PNG/WebP. Convidado envia, mas não lista nem apaga.
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wedding-photos',
  'wedding-photos',
  true,
  6291456,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "wedding_photos_insert" on storage.objects;
create policy "wedding_photos_insert"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'wedding-photos');

drop policy if exists "wedding_photos_select_host" on storage.objects;
create policy "wedding_photos_select_host"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'wedding-photos' and public.is_host());

drop policy if exists "wedding_photos_delete_host" on storage.objects;
create policy "wedding_photos_delete_host"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'wedding-photos' and public.is_host());

-- ─────────────────────────────────────────────────────────────
-- 5) Realtime: a galeria e o telão atualizam sozinhos
-- ─────────────────────────────────────────────────────────────
do $$
begin
  alter publication supabase_realtime add table public.photos;
exception
  when duplicate_object then null;
end $$;
