-- Styrelsen bestämmer ordningen på dokumenten. Lägst först, nya hamnar överst.
alter table public.dokument add column ordning int not null default 0;
update public.dokument d set ordning = n.nr * 10
  from (select id, row_number() over (order by datum desc, skapad desc) as nr from public.dokument) n where n.id = d.id;
