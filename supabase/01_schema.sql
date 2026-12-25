-- Åshorns Samfällighetsförening: tabeller, behörigheter och fillagring.
-- Alla kan läsa publicerat innehåll. Bara den som är inloggad med en
-- bekräftad adress @ashorn.se kan skapa, ändra och ta bort.

create schema if not exists privat;
revoke all on schema privat from public;
grant usage on schema privat to anon, authenticated;

create function privat.ar_redaktor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
      and lower(u.email) like '%@ashorn.se'
  );
$$;
revoke all on function privat.ar_redaktor() from public;
grant execute on function privat.ar_redaktor() to anon, authenticated;

create table public.inlagg (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,120}$'),
  titel text not null check (length(trim(titel)) between 1 and 200),
  kategori text not null default 'Information' check (kategori in
    ('Information','Viktbegränsning','Vägarbete','Årsmöte','Regler och ansvar','Historia')),
  innehall text not null default '',
  datum date not null default current_date,
  publicerad boolean not null default false,
  fast boolean not null default false,
  skapad timestamptz not null default now()
);
create index inlagg_datum on public.inlagg (datum desc);

create table public.dokument (
  id uuid primary key default gen_random_uuid(),
  titel text not null check (length(trim(titel)) between 1 and 200),
  kategori text not null default 'Övrigt' check (kategori in
    ('Årsmöte','Stadgar','Blanketter','Ekonomi','Karta och väg','Övrigt')),
  datum date not null default current_date,
  sokvag text not null unique,
  filnamn text not null,
  storlek bigint not null default 0,
  skapad timestamptz not null default now()
);

create table public.personer (
  id uuid primary key default gen_random_uuid(),
  grupp text not null check (grupp in ('Styrelse','Valberedning','Revisorer')),
  namn text not null check (length(trim(namn)) between 1 and 120),
  roll text not null default '',
  telefon text not null default '',
  epost text not null default '',
  bild text not null default '',
  ordning int not null default 100
);

alter table public.inlagg enable row level security;
alter table public.dokument enable row level security;
alter table public.personer enable row level security;

grant select on public.inlagg, public.dokument, public.personer to anon;
grant select, insert, update, delete on public.inlagg, public.dokument, public.personer to authenticated;

create policy "läsa inlägg" on public.inlagg for select to anon, authenticated
  using (publicerad or (select privat.ar_redaktor()));
create policy "skapa inlägg" on public.inlagg for insert to authenticated
  with check ((select privat.ar_redaktor()));
create policy "ändra inlägg" on public.inlagg for update to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));
create policy "ta bort inlägg" on public.inlagg for delete to authenticated
  using ((select privat.ar_redaktor()));

create policy "läsa dokument" on public.dokument for select to anon, authenticated using (true);
create policy "skapa dokument" on public.dokument for insert to authenticated
  with check ((select privat.ar_redaktor()));
create policy "ändra dokument" on public.dokument for update to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));
create policy "ta bort dokument" on public.dokument for delete to authenticated
  using ((select privat.ar_redaktor()));

create policy "läsa personer" on public.personer for select to anon, authenticated using (true);
create policy "skapa personer" on public.personer for insert to authenticated
  with check ((select privat.ar_redaktor()));
create policy "ändra personer" on public.personer for update to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));
create policy "ta bort personer" on public.personer for delete to authenticated
  using ((select privat.ar_redaktor()));

-- Filer. Båda mapparna är publika att läsa; uppladdning kräver redaktör.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('dokument', 'dokument', true, 26214400, array[
    'application/pdf', 'application/msword', 'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg', 'image/png']),
  ('bilder', 'bilder', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "redaktör läser filer" on storage.objects for select to authenticated
  using (bucket_id in ('dokument', 'bilder') and (select privat.ar_redaktor()));
create policy "redaktör laddar upp" on storage.objects for insert to authenticated
  with check (bucket_id in ('dokument', 'bilder') and (select privat.ar_redaktor()));
create policy "redaktör tar bort filer" on storage.objects for delete to authenticated
  using (bucket_id in ('dokument', 'bilder') and (select privat.ar_redaktor()));
