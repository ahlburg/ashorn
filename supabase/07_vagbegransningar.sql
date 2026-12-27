-- Begränsningar på vägen med start och slut. Ersätter begransningar, text och nyhet_id i vagstatus,
-- där bara uppdaterad används numera. Besökare får bara läsa det som gäller just nu, enligt databasens klocka.
create table public.vagbegransningar (
  id uuid primary key default gen_random_uuid(),
  begransningar text[] not null default '{}' check (begransningar <@ array['vikt','arbete','framkomlighet','avstangd']),
  text text not null default '' check (length(text) <= 300),
  nyhet_id uuid references public.inlagg (id) on delete set null,
  fran timestamptz not null default now(),
  till timestamptz,
  skapad timestamptz not null default now(),
  check (till is null or till > fran),
  check (cardinality(begransningar) > 0 or text <> '')
);
create index vagbegransningar_nyhet on public.vagbegransningar (nyhet_id) where nyhet_id is not null;
alter table public.vagbegransningar enable row level security;
revoke all on public.vagbegransningar from anon, authenticated;
grant select on public.vagbegransningar to anon, authenticated;
grant insert, update, delete on public.vagbegransningar to authenticated;
create policy "besökare läser det som gäller" on public.vagbegransningar for select to anon
  using (fran <= now() and (till is null or till > now()));
create policy "inloggad läser begränsningar" on public.vagbegransningar for select to authenticated
  using ((fran <= now() and (till is null or till > now())) or (select privat.ar_redaktor()));
create policy "skapa begränsning" on public.vagbegransningar for insert to authenticated with check ((select privat.ar_redaktor()));
create policy "ändra begränsning" on public.vagbegransningar for update to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));
create policy "ta bort begränsning" on public.vagbegransningar for delete to authenticated using ((select privat.ar_redaktor()));

insert into public.vagbegransningar (begransningar, text, nyhet_id, fran)
  select begransningar, text, nyhet_id, coalesce(uppdaterad, now()) from public.vagstatus
  where cardinality(begransningar) > 0 or text <> '';

-- Planerade begränsningar kan visas för besökare i förväg.
alter table public.vagbegransningar add column visa_innan boolean not null default false;
alter policy "besökare läser det som gäller" on public.vagbegransningar
  using ((fran <= now() or visa_innan) and (till is null or till > now()));
alter policy "inloggad läser begränsningar" on public.vagbegransningar
  using (((fran <= now() or visa_innan) and (till is null or till > now())) or (select privat.ar_redaktor()));
