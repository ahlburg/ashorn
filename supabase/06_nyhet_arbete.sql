-- En nyhet kan höra till ett vägarbete på kartan.
alter table public.inlagg add column arbete_id uuid references public.kartpunkter (id) on delete set null;
create index inlagg_arbete on public.inlagg (arbete_id) where arbete_id is not null;

-- Vägstatusen kan länka till en nyhet.
alter table public.vagstatus add column nyhet_id uuid references public.inlagg (id) on delete set null;
