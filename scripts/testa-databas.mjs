// Kör schemat i en lokal Postgres (PGlite) och provar behörigheterna.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`create role anon; create role authenticated;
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
process.exit(fel ? 1 : 0);
