-- Mötesplatser, trummor och vägarbeten på kartan.
create table public.kartpunkter (
  id uuid primary key default gen_random_uuid(),
  typ text not null check (typ in ('mote', 'trumma', 'arbete', 'annat')),
  namn text not null default '' check (length(namn) <= 120),
  beskrivning text not null default '' check (length(beskrivning) <= 1000),
  lat double precision not null check (lat between 58.7 and 59.1),
  lon double precision not null check (lon between 17.2 and 17.8),
  till_lat double precision check (till_lat between 58.7 and 59.1),
  till_lon double precision check (till_lon between 17.2 and 17.8),
  startdatum date,
  slutdatum date,
  skapad timestamptz not null default now(),
  check ((till_lat is null) = (till_lon is null)),
  check (slutdatum is null or startdatum is null or slutdatum >= startdatum)
);
alter table public.kartpunkter enable row level security;
revoke all on public.kartpunkter from anon, authenticated;
grant select on public.kartpunkter to anon, authenticated;
grant insert, update, delete on public.kartpunkter to authenticated;
create policy "läsa karta" on public.kartpunkter for select to anon, authenticated using (true);
create policy "skapa kartpunkt" on public.kartpunkter for insert to authenticated with check ((select privat.ar_redaktor()));
create policy "ändra kartpunkt" on public.kartpunkter for update to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));
create policy "ta bort kartpunkt" on public.kartpunkter for delete to authenticated using ((select privat.ar_redaktor()));

-- Skick och bytesdatum, bara för trummor.
alter table public.kartpunkter
  add column skick text check (skick in ('bra', 'daligt', 'byt')),
  add column ny_datum date,
  add check (typ = 'trumma' or (skick is null and ny_datum is null));

-- Trummor visas bara för styrelsen.
drop policy "läsa karta" on public.kartpunkter;
create policy "besökare läser karta" on public.kartpunkter for select to anon using (typ <> 'trumma');
create policy "inloggad läser karta" on public.kartpunkter for select to authenticated
  using (typ <> 'trumma' or (select privat.ar_redaktor()));
