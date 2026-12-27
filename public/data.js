// Datalagret: samma funktioner mot Supabase (skarpt) och mot minnet (demo).
{
  const laddaSkript = src => new Promise((ok, fel) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => fel(new Error('Kunde inte ladda ' + src));
    document.head.append(s);
  });
  const sortera = (t, rader) => [...rader].sort((a, b) =>
    t === 'personer' ? a.ordning - b.ordning : t === 'vagstatus' || t === 'vagbegransningar' || t === 'kartpunkter' || t === 'risktrad' ? 0 : t === 'arenden' ? b.nummer - a.nummer : (t === 'dokument' && a.ordning - b.ordning) || b.datum.localeCompare(a.datum) || (b.skapad || '').localeCompare(a.skapad || ''));

  const skarpt = async ({ supabaseUrl, supabaseKey }) => {
    await laddaSkript('vendor/supabase.js');
    const sb = supabase.createClient(supabaseUrl, supabaseKey);
    const ok = ({ data, error }) => { if (error) throw error; return data; };
    let inloggad = (await sb.auth.getSession()).data.session?.user ?? null;
    sb.auth.onAuthStateChange((_h, s) => { inloggad = s?.user ?? null; });
    return {
      demo: false,
      anvandare: () => inloggad && { epost: inloggad.email },
      loggaIn: async (email, password) => { inloggad = ok(await sb.auth.signInWithPassword({ email, password })).user; },
      loggaUt: async () => { await sb.auth.signOut(); inloggad = null; },
      bytLosenord: async password => { ok(await sb.auth.updateUser({ password })); },
      lista: async t => sortera(t, ok(await sb.from(t).select('*'))),
      spara: async (t, rad) => {
        const { id, ...falt } = rad;
        return ok(id ? await sb.from(t).update(falt).eq('id', id).select().single()
                     : await sb.from(t).insert(falt).select().single());
      },
      taBort: async (t, id) => {
        const bort = ok(await sb.from(t).delete().eq('id', id).select('id'));
        if (!bort.length) throw new Error('Behörighet saknas');
      },
      laddaUpp: async (hink, fil, andelse) => {
        const sokvag = `${new Date().getFullYear()}/${crypto.randomUUID()}.${andelse}`;
        ok(await sb.storage.from(hink).upload(sokvag, fil, { contentType: fil.type, cacheControl: '31536000' }));
        return { sokvag, url: sb.storage.from(hink).getPublicUrl(sokvag).data.publicUrl };
      },
      taBortFil: async (hink, sokvag) => { ok(await sb.storage.from(hink).remove([sokvag].flat())); },
      hemligaBilder: async (hink, sokvagar) => sokvagar.length ? ok(await sb.storage.from(hink).createSignedUrls(sokvagar, 3600)).map(x => x.signedUrl).filter(Boolean) : [],
      skicka: async (data, bilder) => {
        const f = new FormData(); f.append('data', JSON.stringify(data)); bilder.forEach(b => f.append('bild', b));
        const r = await fetch(supabaseUrl + '/functions/v1/skicka-arende', { method: 'POST', headers: { apikey: supabaseKey }, body: f });
        const s = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(s.fel || 'fel'), { visa: s.fel });
        return s.nummer;
      },
      filadress: (hink, sokvag) => sb.storage.from(hink).getPublicUrl(sokvag).data.publicUrl,
    };
  };

  const demo = async () => {
    await laddaSkript('demo.js');
    const id = () => 'd' + Math.random().toString(36).slice(2);
    const db = { dokument: [
      { titel: 'Kallelse till årsstämma 2022 med bilagor', kategori: 'Årsmöte', datum: '2022-06-19', filnamn: 'Kallelse.pdf', storlek: 0, sokvag: 'https://www.ashorn.se/wp-content/uploads/2022/06/Kallese-till-Arsstamma-2022-med-bilagor.pdf' },
      { titel: 'Årsstämma 2 juli 2022 (rättad)', kategori: 'Årsmöte', datum: '2022-06-19', filnamn: 'Arsstamma.pdf', storlek: 0, sokvag: 'https://www.ashorn.se/wp-content/uploads/2022/06/Arsstamma-220702-Rattad.pdf' },
      { titel: 'Intresseanmälan till 80-årsfesten', kategori: 'Övrigt', datum: '2022-05-09', filnamn: 'Intresseanmalan.pdf', storlek: 0, sokvag: 'https://www.ashorn.se/wp-content/uploads/2022/05/Intresseanmalan-till-Ashorn-Samfallighets-80-arsfest-2.pdf' },
    ], arenden: [{ nummer: 1, typ: 'fel', namn: 'Exempel Exempelsson', telefon: '', epost: '', status: 'ny', anteckning: '', skapad: '2026-12-26T08:00:00Z', bilder: [], uppgifter: { feltyp: 'Potthål eller skada i vägen', plats: 'Strax efter Alby', beskrivning: 'Djupt hål i höger spår.', position: { lat: 58.8716, lon: 17.4998 } } }], kartpunkter: [
      { typ: 'mote', namn: 'Exempel: mötesplats', beskrivning: '', lat: 58.8785, lon: 17.4962 }, { typ: 'mote', namn: 'Exempel: mötesplats', beskrivning: '', lat: 58.8677, lon: 17.5036 },
      { typ: 'trumma', namn: 'Exempel: trumma', beskrivning: '', lat: 58.8729, lon: 17.4991, skick: 'byt', ny_datum: '1994-07-01' }, { typ: 'trumma', namn: 'Exempel: ny trumma', beskrivning: '', lat: 58.8573, lon: 17.5165, skick: 'bra', ny_datum: '2026-05-20' },
      { typ: 'arbete', namn: 'Exempel: dikning', beskrivning: 'Kör försiktigt förbi maskinerna.', lat: 58.8636, lon: 17.5071, till_lat: 58.8604, till_lon: 17.5106, startdatum: '2026-12-20', slutdatum: '2027-01-31' },
    ], risktrad: [{ typ: 'skada', namn: 'Exempel: lagat hål', beskrivning: '', lat: 58.88155, lon: 17.49598, agare: '', informerad: false, informerad_datum: null, bilder: [], lagad_datum: '2025-04-22', skapad: '2025-04-22T10:00:00Z' }, { typ: 'skada', namn: 'Exempel: lagat hål', beskrivning: '', lat: 58.8815, lon: 17.49595, agare: '', informerad: false, informerad_datum: null, bilder: [], lagad_datum: '2024-05-06', skapad: '2024-05-06T10:00:00Z' }, { typ: 'skada', namn: 'Exempel: lagat hål', beskrivning: '', lat: 58.8716, lon: 17.4998, agare: '', informerad: false, informerad_datum: null, bilder: [], lagad_datum: '2025-10-02', skapad: '2025-10-02T10:00:00Z' }, { typ: 'skada', namn: 'Exempel: gammal lagning', beskrivning: '', lat: 58.8573, lon: 17.5165, agare: '', informerad: false, informerad_datum: null, bilder: [], lagad_datum: '2016-08-15', skapad: '2016-08-15T10:00:00Z' }, { typ: 'skada', namn: 'Exempel: potthål', beskrivning: 'Cirka 40 cm brett.', lat: 58.8816, lon: 17.496, agare: '', informerad: false, informerad_datum: null, bilder: [] }, { typ: 'skada', namn: 'Exempel: lagat hål', beskrivning: '', lat: 58.88162, lon: 17.49605, agare: '', informerad: false, informerad_datum: null, bilder: [], lagad_datum: '2026-04-28', skapad: '2026-03-30T10:00:00Z' }, { typ: 'trad', namn: 'Exempel: lutande gran', beskrivning: 'Lutar mot vägen.', lat: 58.8752, lon: 17.4968, agare: 'Exempel Exempelsson', informerad: false, informerad_datum: null, bilder: [] }], vagstatus: [{ uppdaterad: '2026-12-26T09:00:00Z' }], vagbegransningar: [{ begransningar: ['vikt'], text: '', nyhet_id: null, fran: '2026-12-26T09:00:00Z', till: null }, { begransningar: ['framkomlighet'], text: 'Exempel: slyröjning längs vägen.', nyhet_id: null, fran: '2027-03-01T06:00:00Z', till: '2027-03-05T15:00:00Z', visa_innan: true }], ...structuredClone(window.DEMO) };
    for (const t in db) db[t].forEach(r => { r.id = id(); }); db.dokument.forEach((d, i) => { d.ordning = (i + 1) * 10; });
    let inne = false;
    const somData = fil => new Promise((ok, fel) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = fel; l.readAsDataURL(fil); });
    return {
      demo: true,
      anvandare: () => inne ? { epost: 'henrik@ashorn.se' } : null,
      loggaIn: async () => { inne = true; },
      loggaUt: async () => { inne = false; },
      bytLosenord: async () => {},
      lista: async t => sortera(t, db[t]).filter(r => inne || r.publicerad !== false && r.typ !== 'trumma').map(r => ({ ...r })),
      spara: async (t, rad) => {
        if (rad.id) { const r = db[t].find(x => x.id === rad.id); return { ...Object.assign(r, rad) }; }
        const r = { ...rad, id: id(), skapad: new Date().toISOString() }; db[t].push(r); return { ...r };
      },
      taBort: async (t, i) => { db[t] = db[t].filter(r => r.id !== i); },
      laddaUpp: async (_h, fil) => { const url = await somData(fil); return { sokvag: url, url }; },
      taBortFil: async () => {},
      hemligaBilder: async (_h, s) => s,
      skicka: async (data, bilder) => {
        const { typ, namn, telefon, epost, ...uppgifter } = data;
        const r = { id: id(), nummer: db.arenden.length + 1, typ, namn, telefon, epost, uppgifter, status: 'ny', anteckning: '', skapad: new Date().toISOString(), bilder: await Promise.all(bilder.map(somData)) };
        db.arenden.push(r); return r.nummer;
      },
      filadress: (_h, sokvag) => sokvag,
    };
  };
  window.oppnaData = () => window.CONFIG?.supabaseUrl ? skarpt(window.CONFIG) : demo();
}
