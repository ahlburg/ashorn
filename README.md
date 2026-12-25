# ashorn.se

Webbplats för Åshorns Samfällighetsförening. Statiska filer i `public/`, databas, inloggning och fillagring i Supabase. Inget byggsteg.

## Driftsätta
1. Skapa ett Supabase-projekt och kör `supabase/01_schema.sql` och sedan `supabase/02_innehall.sql`.
2. Stäng av nyregistrering under Authentication och låt "Confirm email" vara påslaget.
3. Skriv projektets adress och publika nyckel i `public/config.js`. Med tomma värden körs sidan i demoläge.
4. Koppla GitHub-repot till Cloudflare. `wrangler.jsonc` pekar ut mappen `public`.

## Behörighet
Bara konton med en bekräftad adress `@ashorn.se` kan skriva. Skapa konton i Supabase under Authentication, Users. Databasen kontrollerar detta, inte bara sidan. Alla dokument är publika.

## Bra att veta
- Gamla länkar från WordPress (`/2026/04/13/titel/`, `/blog/`, `/nedladdningar/`) fungerar.
- Föreningens namn, medlemsantal, snöröjningskontakt och rutan "Bra att veta" ligger i `public/app.js`.
- `npm run seed` bygger om `02_innehall.sql` och `demo.js` från `content/`.
- `npm test` provar databasens behörigheter lokalt.
