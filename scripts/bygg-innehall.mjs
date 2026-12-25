// Gör om content/ till supabase/02_innehall.sql och public/demo.js
import { readFileSync, writeFileSync } from 'node:fs';
import { marked } from 'marked';
const raw = readFileSync('content/inlagg.txt', 'utf8');
const inlagg = raw.split(/^=== /m).slice(1).map(b => {
  const nl = b.indexOf('\n');
  const [datum, slug, kategori, titel] = b.slice(0, nl).split(' | ');
  const innehall = marked.parse(b.slice(nl + 1).trim(), { breaks: true }).trim();
  return { datum, slug, kategori, titel, innehall, publicerad: true, fast: false };
});
const personer = JSON.parse(readFileSync('content/personer.json', 'utf8')).map((p, i) => ({ ...p, ordning: (i + 1) * 10 }));
const q = v => typeof v === 'boolean' || typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`;
const ins = (t, cols, rows, tail) => `insert into public.${t} (${cols.join(', ')}) values\n` +
  rows.map(r => '(' + cols.map(c => q(r[c])).join(', ') + ')').join(',\n') + `\n${tail};\n`;
writeFileSync('supabase/02_innehall.sql',
  '-- Innehållet från gamla ashorn.se. Körs en gång, efter 01_schema.sql.\n' +
  ins('inlagg', ['datum', 'slug', 'kategori', 'titel', 'innehall', 'publicerad', 'fast'], inlagg, 'on conflict (slug) do nothing') + '\n' +
  ins('personer', ['grupp', 'namn', 'roll', 'telefon', 'epost', 'bild', 'ordning'], personer, ''));
writeFileSync('public/demo.js', '// Används bara i demoläget (när config.js saknar Supabase-uppgifter).\nwindow.DEMO = ' +
  JSON.stringify({ inlagg, personer }, null, 1) + ';\n');
console.log(inlagg.length, 'inlägg,', personer.length, 'personer');
