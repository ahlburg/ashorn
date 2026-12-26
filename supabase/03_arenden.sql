-- Vägstatus, felanmälan och dispensansökan.

create table public.vagstatus (
  id int primary key default 1 check (id = 1),
  begransningar text[] not null default '{}' check (begransningar <@ array['vikt','arbete','framkomlighet','avstangd']),
  text text not null default '' check (length(text) <= 300),
  uppdaterad timestamptz
);
insert into public.vagstatus (id) values (1);
alter table public.vagstatus enable row level security;
revoke all on public.vagstatus from anon, authenticated;
grant select on public.vagstatus to anon, authenticated;
grant update on public.vagstatus to authenticated;
create policy "läsa vägstatus" on public.vagstatus for select to anon, authenticated using (true);
create policy "ändra vägstatus" on public.vagstatus for update to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));

-- Ärenden innehåller personuppgifter: besökare har ingen åtkomst alls.
create table public.arenden (
  id uuid primary key default gen_random_uuid(),
  nummer int generated always as identity unique,
  typ text not null check (typ in ('fel', 'dispens')),
  status text not null default 'ny' check (status in ('ny', 'pagar', 'klar', 'beviljad', 'avslagen')),
  namn text not null default '',
  telefon text not null default '',
  epost text not null default '',
  uppgifter jsonb not null default '{}',
  bilder text[] not null default '{}',
  anteckning text not null default '',
  skapad timestamptz not null default now()
);
create index arenden_skapad on public.arenden (skapad desc);
alter table public.arenden enable row level security;
revoke all on public.arenden from anon, authenticated;
grant select, delete on public.arenden to authenticated;
grant update (status, anteckning) on public.arenden to authenticated;
grant select, update on public.arenden to service_role;
create policy "redaktör läser ärenden" on public.arenden for select to authenticated using ((select privat.ar_redaktor()));
create policy "redaktör ändrar ärenden" on public.arenden for update to authenticated
  using ((select privat.ar_redaktor())) with check ((select privat.ar_redaktor()));
create policy "redaktör tar bort ärenden" on public.arenden for delete to authenticated using ((select privat.ar_redaktor()));

-- Spärr mot massutskick: hashad avsändare, sparas i ett dygn.
create table privat.inskick (avsandare text not null, tid timestamptz not null default now());
create index inskick_tid on privat.inskick (tid);

create function public.ny_arende(p_avsandare text, p_typ text, p_namn text, p_telefon text, p_epost text, p_uppgifter jsonb, p_bilder text[])
returns table (id uuid, nummer int) language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('ny_arende'));
  delete from privat.inskick i where i.tid < now() - interval '1 day';
  if (select count(*) from privat.inskick i where i.avsandare = p_avsandare and i.tid > now() - interval '1 hour') >= 6
     or (select count(*) from privat.inskick) >= 150 then
    raise exception 'for_manga';
  end if;
  insert into privat.inskick (avsandare) values (p_avsandare);
  return query insert into public.arenden as a (typ, namn, telefon, epost, uppgifter, bilder)
    values (p_typ, p_namn, p_telefon, p_epost, p_uppgifter, p_bilder) returning a.id, a.nummer;
end $$;
revoke all on function public.ny_arende(text, text, text, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.ny_arende(text, text, text, text, text, jsonb, text[]) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('arenden', 'arenden', false, 4194304, array['image/jpeg']);
create policy "redaktör läser ärendebilder" on storage.objects for select to authenticated
  using (bucket_id = 'arenden' and (select privat.ar_redaktor()));
create policy "redaktör tar bort ärendebilder" on storage.objects for delete to authenticated
  using (bucket_id = 'arenden' and (select privat.ar_redaktor()));
