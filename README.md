# ashorn.se

Webbplats för Åshorns Samfällighetsförening. Statiska filer i `public/`, databas, inloggning och fillagring i Supabase. Inget byggsteg.

## Driftsätta
1. Skapa ett Supabase-projekt och kör `supabase/01_schema.sql` och sedan `supabase/02_innehall.sql` , `supabase/03_arenden.sql` , `supabase/04_karta.sql` , `supabase/05_risktrad.sql` och `supabase/06_nyhet_arbete.sql`. Lägg ut funktionen i `supabase/functions/skicka-arende` utan JWT-krav.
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

## Ärenden
Felanmälan och dispens tas emot av funktionen `skicka-arende`, som granskar, spärrar massutskick och sparar i tabellen `arenden`. Mejl till styrelsen skickas via Resend när hemligheterna `RESEND_API_KEY` och `MEJL_FRAN` finns i Supabase. Mottagarna står överst i funktionen.

Formulären skyddas av Cloudflare Turnstile. Den publika nyckeln ligger i `public/config.js` (`turnstileKey`), den hemliga i Supabase (`TURNSTILE_SECRET`). Sätt den publika först.

## Karta
Vägens linje ligger i `public/karta.js` och kommer från OpenStreetMap, som också levererar kartbilderna. Mötesplatser, trummor och arbeten ligger i tabellen `kartpunkter` och ändras under Styrelserum, Karta. Trummor kan bara läsas av styrelsen. Vägremsan ritas av `public/remsa.js` från samma tabeller.

Skyltarna använder Tratex (© Vägverket 2001), hämtat från Transportstyrelsen. Där anges det som fritt för illustrationer och trycksaker. Övrig text har Overpass.
