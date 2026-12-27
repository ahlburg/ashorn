// Kör schemat i en lokal Postgres (PGlite) och provar behörigheterna.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
create schema storage; create table storage.buckets(id text, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated, anon; grant all on storage.objects to authenticated, anon;
insert into auth.users values
('00000000-0000-0000-0000-000000000001','henrik@ashorn.se',now()),
('00000000-0000-0000-0000-000000000002','annan@example.com',now()),
('00000000-0000-0000-0000-000000000003','fejk@ashorn.se',null),
('00000000-0000-0000-0000-000000000004','x@ashorn.se.example.com',now());`);
await db.exec(readFileSync('supabase/01_schema.sql', 'utf8'));
await db.exec(readFileSync('supabase/02_innehall.sql', 'utf8'));
await db.exec(readFileSync('supabase/03_arenden.sql', 'utf8'));
await db.exec(readFileSync('supabase/04_karta.sql', 'utf8'));
await db.exec(readFileSync('supabase/05_risktrad.sql', 'utf8'));
await db.exec(readFileSync('supabase/06_nyhet_arbete.sql', 'utf8'));
await db.exec(readFileSync('supabase/07_vagbegransningar.sql', 'utf8'));
await db.exec(`grant usage on schema public to anon, authenticated, service_role`);
await db.exec(`insert into public.inlagg(slug,titel,publicerad) values('utkast','Utkast',false)`);
let fel = 0;
const som = async (roll, n, sql) => {
  await db.exec(`select set_config('t.uid','${n ? '00000000-0000-0000-0000-00000000000' + n : ''}',false); set role ${roll}`);
  try { const r = await db.query(sql); return r.rows.length || r.affectedRows || 0; } catch (e) { return 'nekad'; }
  finally { await db.exec('reset role'); }
};
const prov = async (namn, vantat, ...a) => { const r = await som(...a); const ok = r === vantat; if (!ok) fel++; console.log(ok ? 'OK ' : 'FEL', namn, '->', r); };
const ny = s => `insert into public.inlagg(slug,titel) values('${s}','T')`;
const fil = `insert into storage.objects(bucket_id,name) values('dokument','a.pdf')`;
await prov('besökare ser publicerade, inte utkast', 17, 'anon', 0, 'select * from public.inlagg');
await prov('redaktör ser även utkast', 18, 'authenticated', 1, 'select * from public.inlagg');
await prov('besökare ser personer', 12, 'anon', 0, 'select * from public.personer');
await prov('besökare kan inte skriva', 'nekad', 'anon', 0, ny('a'));
await prov('redaktör kan skriva', 1, 'authenticated', 1, ny('b'));
await prov('redaktör kan ändra', 1, 'authenticated', 1, `update public.inlagg set titel='N' where slug='b'`);
for (const [n, vem] of [[2, 'annan adress'], [3, 'obekräftad @ashorn.se'], [4, 'liknande domän']]) {
  await prov(vem + ' kan inte skriva', 'nekad', 'authenticated', n, ny('c' + n));
  await prov(vem + ' kan inte ta bort', 0, 'authenticated', n, 'delete from public.inlagg');
  await prov(vem + ' kan inte ladda upp', 'nekad', 'authenticated', n, fil);
}
await prov('besökare kan inte ladda upp', 'nekad', 'anon', 0, fil);
await prov('redaktör kan ladda upp', 1, 'authenticated', 1, fil);
await prov('redaktör kan ta bort', 1, 'authenticated', 1, `delete from public.inlagg where slug='b'`);
const nytt = `select * from public.ny_arende('ip1','fel','A','','','{}','{}')`;
await prov('besökare kan inte anropa ny_arende direkt', 'nekad', 'anon', 0, nytt);
await prov('inloggad kan inte anropa ny_arende direkt', 'nekad', 'authenticated', 1, nytt);
for (let i = 1; i <= 6; i++) await prov('server-funktionen sparar ärende ' + i, 1, 'service_role', 0, nytt);
await prov('sjunde på en timme spärras', 'nekad', 'service_role', 0, nytt);
await prov('annan avsändare går igenom', 1, 'service_role', 0, nytt.replace('ip1', 'ip2'));
await prov('besökare kan inte läsa ärenden', 'nekad', 'anon', 0, 'select * from public.arenden');
await prov('besökare kan inte skriva ärenden', 'nekad', 'anon', 0, `insert into public.arenden(typ) values('fel')`);
await prov('annan adress ser inga ärenden', 0, 'authenticated', 2, 'select * from public.arenden');
await prov('redaktör läser ärenden', 7, 'authenticated', 1, 'select * from public.arenden');
await prov('redaktör ändrar status', 7, 'authenticated', 1, `update public.arenden set status='klar'`);
await prov('redaktör kan inte ändra uppgifter', 'nekad', 'authenticated', 1, `update public.arenden set namn='X'`);
await prov('besökare läser vägstatus', 1, 'anon', 0, 'select * from public.vagstatus');
await prov('besökare ändrar inte vägstatus', 'nekad', 'anon', 0, `update public.vagstatus set text='x'`);
await prov('annan adress ändrar inte vägstatus', 0, 'authenticated', 2, `update public.vagstatus set text='x'`);
await prov('redaktör ändrar vägstatus', 1, 'authenticated', 1, `update public.vagstatus set begransningar='{vikt,arbete}'`);
await prov('okänd status nekas', 'nekad', 'authenticated', 1, `update public.vagstatus set begransningar='{hej}'`);
const punkt = `insert into public.kartpunkter(typ,lat,lon) values('mote',58.87,17.5)`;
await prov('besökare kan inte lägga in kartpunkt', 'nekad', 'anon', 0, punkt);
await prov('annan adress kan inte lägga in kartpunkt', 'nekad', 'authenticated', 2, punkt);
await prov('redaktör lägger in kartpunkt', 1, 'authenticated', 1, punkt);
await prov('trumma med skick', 1, 'authenticated', 1, `insert into public.kartpunkter(typ,lat,lon,skick,ny_datum) values('trumma',58.87,17.5,'byt','2026-05-01')`);
await prov('skick på mötesplats nekas', 'nekad', 'authenticated', 1, `insert into public.kartpunkter(typ,lat,lon,skick) values('mote',58.87,17.5,'bra')`);
await prov('annan adress ser inte trumman', 1, 'authenticated', 2, 'select * from public.kartpunkter');
await prov('redaktör ser trumman', 2, 'authenticated', 1, 'select * from public.kartpunkter');
await prov('besökare ser mötesplats men inte trumma', 1, 'anon', 0, 'select * from public.kartpunkter');
const trad = `insert into public.risktrad(lat,lon,agare) values(58.87,17.5,'A')`;
const tbild = `insert into storage.objects(bucket_id,name) values('risktrad','t.jpg')`;
await prov('redaktör lägger in riskträd', 1, 'authenticated', 1, trad);
await prov('redaktör laddar upp trädbild', 1, 'authenticated', 1, tbild);
await prov('redaktör lägger in vägskada', 1, 'authenticated', 1, `insert into public.risktrad(typ,lat,lon) values('skada',58.87,17.5)`);
await prov('vägskada kan lagas', 1, 'authenticated', 1, `update public.risktrad set lagad_datum='2026-12-26' where typ='skada'`);
await prov('träd kan inte lagas', 'nekad', 'authenticated', 1, `update public.risktrad set lagad_datum='2026-12-26' where typ='trad'`);
await prov('besökare kan inte läsa riskträd', 'nekad', 'anon', 0, 'select * from public.risktrad');
await prov('annan adress ser inga riskträd', 0, 'authenticated', 2, 'select * from public.risktrad');
await prov('annan adress kan inte lägga in riskträd', 'nekad', 'authenticated', 2, trad);
await prov('besökare ser inga trädbilder', 0, 'anon', 0, `select * from storage.objects where bucket_id='risktrad'`);
await prov('annan adress ser inga trädbilder', 0, 'authenticated', 2, `select * from storage.objects where bucket_id='risktrad'`);
await prov('nyhet kopplas till vägarbete', 1, 'authenticated', 1, `insert into public.inlagg(slug,titel,publicerad,arbete_id) select 'arb','T',true,id from public.kartpunkter limit 1`);
await prov('kartpunkten kan tas bort', 2, 'authenticated', 1, 'delete from public.kartpunkter');
await prov('nyheten finns kvar utan koppling', 1, 'anon', 0, `select * from public.inlagg where slug='arb' and arbete_id is null`);
const grans = (fran, till) => `insert into public.vagbegransningar(begransningar,fran,till) values('{vikt}',now() + interval '${fran}',${till ? `now() + interval '${till}'` : 'null'})`;
await prov('besökare lägger inte in begränsning', 'nekad', 'anon', 0, grans('0 h'));
await prov('annan adress lägger inte in begränsning', 'nekad', 'authenticated', 2, grans('0 h'));
await prov('begränsning som gäller', 1, 'authenticated', 1, grans('-1 h', '1 h'));
await prov('planerad begränsning', 1, 'authenticated', 1, grans('1 h', '2 h'));
await prov('avslutad begränsning', 1, 'authenticated', 1, grans('-2 h', '-1 h'));
await prov('slut före start nekas', 'nekad', 'authenticated', 1, grans('2 h', '1 h'));
await prov('tom begränsning nekas', 'nekad', 'authenticated', 1, `insert into public.vagbegransningar(text) values('')`);
await prov('besökare ser bara det som gäller', 1, 'anon', 0, 'select * from public.vagbegransningar');
await prov('annan adress ser bara det som gäller', 1, 'authenticated', 2, 'select * from public.vagbegransningar');
await prov('redaktör ser alla begränsningar', 3, 'authenticated', 1, 'select * from public.vagbegransningar');
await prov('planerad begränsning visas i förväg', 1, 'authenticated', 1, `update public.vagbegransningar set visa_innan=true where fran > now()`);
await prov('avslutad kan inte visas', 1, 'authenticated', 1, `update public.vagbegransningar set visa_innan=true where till < now()`);
await prov('besökare ser gällande och på gång', 2, 'anon', 0, 'select * from public.vagbegransningar');
await prov('besökare tar inte bort begränsning', 'nekad', 'anon', 0, 'delete from public.vagbegransningar');
await prov('redaktör tar bort begränsning', 3, 'authenticated', 1, 'delete from public.vagbegransningar');
process.exit(fel ? 1 : 0);
