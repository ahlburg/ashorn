-- Riskträd: bara för styrelsen, eftersom fastighetsägare namnges.
create table public.risktrad (
  id uuid primary key default gen_random_uuid(),
  namn text not null default '' check (length(namn) <= 120),
  beskrivning text not null default '' check (length(beskrivning) <= 1000),
  lat double precision not null check (lat between 58.7 and 59.1),
  lon double precision not null check (lon between 17.2 and 17.8),
  agare text not null default '' check (length(agare) <= 200),
  informerad boolean not null default false,
  informerad_datum date,
  bilder text[] not null default '{}' check (cardinality(bilder) <= 10),
  skapad timestamptz not null default now(),
  check (informerad or informerad_datum is null)
);
alter table public.risktrad enable row level security;
revoke all on public.risktrad from anon, authenticated;
grant select, insert, update, delete on public.risktrad to authenticated;
create policy "redaktör hanterar riskträd" on public.risktrad for all to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('risktrad', 'risktrad', false, 5242880, array['image/jpeg']);
create policy "redaktör hanterar trädbilder" on storage.objects for all to authenticated
  using (bucket_id = 'risktrad' and (select privat.ar_redaktor()))
  with check (bucket_id = 'risktrad' and (select privat.ar_redaktor()));

-- Samma tabell används för potthål och vägskador, som också bara styrelsen ser.
alter table public.risktrad
  add column typ text not null default 'trad' check (typ in ('trad', 'skada')),
  add check (typ = 'trad' or (agare = '' and not informerad));
comment on table public.risktrad is 'Interna kartpunkter för styrelsen: riskträd (trad) och potthål/vägskador (skada).';

-- Lagningsdatum för vägskador, och koppling till felanmälan.
alter table public.risktrad
  add column lagad_datum date,
  add column arende_id uuid references public.arenden (id) on delete set null,
  add check (typ = 'skada' or lagad_datum is null);
create index risktrad_arende on public.risktrad (arende_id) where arende_id is not null;
