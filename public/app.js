{
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const KATEGORIER = ['Information', 'Viktbegränsning', 'Vägarbete', 'Årsmöte', 'Regler och ansvar', 'Historia'];
  const ZOOMTIPS = '<p class="zoomtips">Zooma genom att nypa på styrplattan, eller håll ned Ctrl och rulla med musen.</p>';
  const DOK_START = 5; /* så många dokument visas på startsidan */
  const DOKTYPER = ['Årsmöte', 'Stadgar', 'Blanketter', 'Ekonomi', 'Karta och väg', 'Övrigt'];
  const GRUPPER = ['Styrelse', 'Valberedning', 'Revisorer'];
  const FILTYPER = { pdf: 'application/pdf', doc: 'application/msword', xls: 'application/vnd.ms-excel',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  const main = $('#innehall');
  let api, osparat = false, varnad = false;

  const BEGRANSNINGAR = {
    vikt: ['Viktbegränsning 8 ton', 'Fordon över 8 tons bruttovikt behöver dispens.'],
    arbete: ['Vägarbete pågår', 'Kör försiktigt och följ skyltningen.'],
    framkomlighet: ['Begränsad framkomlighet', 'Räkna med att det tar längre tid.'],
    avstangd: ['Vägen är avstängd', 'Det går inte att köra igenom.'],
  };
  const FELTYPER = ['Potthål eller skada i vägen', 'Träd eller grenar', 'Snö eller is', 'Skylt', 'Vatten, dike eller trumma', 'Annat'];
  /* Felanmälningar som kan läggas in på kartan, och som vad */
  const KARTTYP = { 'Potthål eller skada i vägen': 'skada', 'Vatten, dike eller trumma': 'skada', Annat: 'skada', 'Träd eller grenar': 'trad' };
  const STATUS = { ny: 'Ny', pagar: 'Pågår', klar: 'Klar', beviljad: 'Beviljad', avslagen: 'Avslagen' };
  const OPPNA = ['ny', 'pagar'];
  /* Vägmärken */
  const MARKE = {
    vikt: '<circle cx="50" cy="50" r="48" fill="#c4161c"/><circle cx="50" cy="50" r="36" fill="#ffcb05"/><text x="50" y="62" text-anchor="middle" font-size="34" font-weight="800" fill="#2b2d30">8 t</text>',
    avstangd: '<circle cx="50" cy="50" r="48" fill="#c4161c"/><circle cx="50" cy="50" r="36" fill="#ffcb05"/>',
    varning: '<path d="M50 6 97 90H3z" fill="#c4161c" stroke="#c4161c" stroke-width="6" stroke-linejoin="round"/><path d="M50 27 80 80H20z" fill="#ffcb05"/><path d="M47 42h6l-1.5 21h-3z" fill="#2b2d30"/><circle cx="50" cy="71" r="4" fill="#2b2d30"/>',
    fri: '<rect x="4" y="4" width="92" height="92" rx="12" fill="#0b57a4"/><path d="m26 52 17 17 32-37" fill="none" stroke="#fff" stroke-width="11"/>',
  };
  const marke = k => `<svg class="marke" viewBox="0 0 100 100" aria-hidden="true">${MARKE[k] || MARKE.varning}</svg>`;

  /* Adresser: /nyheter/titel skarpt, #nyheter-titel i förhandsvisningen */
  const lank = vag => window.LIVE ? vag : '#' + (vag.slice(1).replace('/', '-') || 'start');
  const nuvarande = () => {
    if (window.LIVE) {
      /* Delen hette tidigare Redigera */
      if (/^\/redigera(?=[-/]|$)/.test(location.pathname)) history.replaceState(null, '', location.pathname.replace('/redigera', '/styrelserum'));
      const v = decodeURI(location.pathname).replace(/\/+$/, '') || '/';
      const gammal = v.match(/^\/\d{4}\/\d\d\/\d\d\/(.+)$/);
      if (gammal) return '/nyheter/' + gammal[1];
      return { '/blog': '/nyheter', '/nedladdningar': '/dokument', '/wp-login.php': '/logga-in' }[v] || v;
    }
    const h = location.hash.slice(1).replace(/^redigera(?=-|$)/, 'styrelserum');
    if (!h || h === 'start') return '/';
    if (sidor['/' + h]) return '/' + h;
    const m = h.match(/^(nyheter|styrelserum|karta)-(.+)$/);
    return m ? `/${m[1]}/${m[2]}` : '/' + h;
  };
  const ga = vag => { if (window.LIVE) { history.pushState(null, '', vag); visa(); } else if (location.hash === lank(vag)) visa(); else location.hash = lank(vag); };

  const fil = u => window.LIVE ? u : u.replace(/^\/img\//, 'img/');
  const dag = d => new Date(d + 'T12:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' });
  const idag = () => new Date().toLocaleDateString('sv-SE');
  const storlek = b => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : b ? Math.max(1, Math.round(b / 1024)) + ' kB' : '';
  const tel = t => 'tel:' + t.replace(/[^\d+]/g, '');
  const slugga = t => t.toLowerCase().replace(/[åä]/g, 'a').replace(/ö/g, 'o').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90) || 'inlagg';
  const besked = t => { const b = $('#besked'); b.textContent = t; clearTimeout(besked.t); besked.t = setTimeout(() => { b.textContent = ''; }, 5000); };
  const felText = e => {
    const m = String(e?.message || e);
    if (/Invalid login/i.test(m)) return 'Fel e-postadress eller lösenord.';
    if (/row-level|Behörighet|single JSON|permission/i.test(m)) return 'Ditt konto får inte ändra här. Logga in med din adress @ashorn.se.';
    if (/fetch|network/i.test(m)) return 'Ingen kontakt med servern. Kontrollera uppkopplingen och försök igen.';
    if (/exceeded|too large/i.test(m)) return 'Filen är för stor.';
    return 'Det gick inte att spara. ' + m;
  };

  const TAGGAR = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'img', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div'];
  DOMPurify.addHook('afterSanitizeAttributes', n => {
    if (n.nodeName === 'A' && /^https?:/.test(n.getAttribute('href') || '')) { n.target = '_blank'; n.rel = 'noopener'; }
    if (n.nodeName === 'IMG') {
      const s = n.getAttribute('src') || '';
      const egen = window.CONFIG?.supabaseUrl && s.startsWith(window.CONFIG.supabaseUrl + '/storage/');
      if (!/^\/?img\/|^data:image\/(jpeg|png|webp);/.test(s) && !egen) n.remove();
      else { n.setAttribute('src', fil(s)); n.setAttribute('loading', 'lazy'); }
    }
  });
  const ren = html => DOMPurify.sanitize(html, { ALLOWED_TAGS: TAGGAR, ALLOWED_ATTR: ['href', 'src', 'alt', 'target', 'rel'] });
  const somText = html => { const d = new DOMParser().parseFromString(html.replace(/<(br|\/p|\/li|\/h\d)[^>]*>/g, ' $&'), 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
  /* Lägger lös text i egna stycken så att avstånden blir jämna */
  const stycka = html => {
    const d = new DOMParser().parseFromString(html, 'text/html').body, BLOCK = /^(P|H2|H3|UL|OL|BLOCKQUOTE|TABLE|DIV)$/;
    let p = null;
    [...d.childNodes].forEach(n => { if (BLOCK.test(n.nodeName)) { p = null; return; } if (!p) { p = document.createElement('p'); n.before(p); } p.append(n); });
    d.querySelectorAll('p').forEach(x => { if (!x.textContent.trim() && !x.querySelector('img')) x.remove(); });
    return d.innerHTML;
  };
  const utdrag = (html, n = 190) => { const t = somText(html); return t.length > n ? t.slice(0, t.lastIndexOf(' ', n)) + ' …' : t; };

  const skylt = k => `<span class="skylt ${{ 'Viktbegränsning': 'varning', 'Vägarbete': 'varning', 'Regler och ansvar': 'regler', Historia: 'historia' }[k] || ''}">${esc(k)}</span>`;
  const nyhetsrad = p => `<li><time datetime="${esc(p.datum)}">${dag(p.datum)}</time><div><h3><a href="${lank('/nyheter/' + p.slug)}" data-lank>${esc(p.titel)}</a></h3><p>${esc(utdrag(p.innehall))}</p></div><div>${p.publicerad ? skylt(p.kategori) : '<span class="skylt utkast">Utkast</span>'}</div></li>`;
  const filrad = d => `<li><a href="${esc(api.filadress('dokument', d.sokvag))}" target="_blank" rel="noopener"><i>${esc(d.filnamn.split('.').pop().toUpperCase())}</i><b>${esc(d.titel)}</b><span>${dag(d.datum)}${d.storlek ? ', ' + storlek(d.storlek) : ''}</span></a></li>`;
  const kontakt = p => `<div class="kontakt">${p.telefon ? `<a href="${tel(p.telefon)}">${window.ikon('telefon')}<span>${esc(p.telefon)}</span></a>` : ''}${p.epost ? `<a href="mailto:${esc(p.epost)}">${window.ikon('epost')}<span>${esc(p.epost)}</span></a>` : ''}</div>`;
  const initialer = n => n.split(/\s+/).map(d => d[0]).join('').slice(0, 2);
  const bild = p => p.bild ? `<img src="${esc(fil(p.bild))}" alt="${esc(p.namn)}" loading="lazy">` : `<span aria-hidden="true">${esc(initialer(p.namn))}</span>`;
  const styrelsen = folk => `<ul class="folk">${folk.filter(p => p.grupp === 'Styrelse').map(p => `<li class="personram"><div class="bild">${bild(p)}</div><div><h3>${esc(p.namn)}</h3><p class="roll">${esc(p.roll)}</p>${kontakt(p)}</div></li>`).join('')}</ul>`;
  const ovriga = folk => `<div class="ovriga">${GRUPPER.slice(1).map(g => `<div><h2>${g}</h2>${folk.filter(p => p.grupp === g).map(p => `<div class="personram"><strong>${esc(p.namn)}</strong>${kontakt(p)}</div>`).join('')}</div>`).join('')}
    <div><h2>Snöröjning på egen tomt</h2><div class="personram vit"><strong>Dandemar Mark &amp; Schakt AB</strong>${kontakt({ telefon: '070-619 43 08' })}</div><p>Ring dem om du vill beställa snöröjning hemma hos dig. Gäller det vår gemensamma väg kontaktar du vägchefen eller styrelsen.</p></div></div>`;

  const skog = () => {
    let s = 11; const slump = () => (s = s * 16807 % 2147483647) / 2147483647;
    const rad = (n, bas, min, max, farg) => Array.from({ length: n }, (_, i) => {
      const x = (i + slump() * .8) * 1600 / n, h = min + slump() * (max - min), b = h * .23, y = bas + slump() * 8;
      return `<path fill="${farg}" d="M${x} ${y - h}l${b * .5} ${h * .36}h${-b * .2}l${b * .45} ${h * .3}h${-b * .22}l${b * .47} ${h * .34}h${-b * 2}l${b * .47} ${-h * .34}h${-b * .22}l${b * .45} ${-h * .3}h${-b * .2}z"/>`;
    }).join('');
    return `<svg class="skog" viewBox="0 0 1600 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#a9c5d0" d="M0 112h1600v98H0z"/><path fill="#8fb0b4" d="M0 116c180-34 330-22 520-6s300-26 520-20 330 22 560 0v60H0z"/>${rad(44, 172, 44, 92, '#5f8a80')}${rad(30, 194, 50, 130, '#1f4a3a')}<path fill="#fff" d="M0 188c260-16 480 6 800-2s560-8 800 2v22H0z"/></svg>`;
  };

  const skrivknapp = () => api.anvandare() ? `<a class="knapp gul" href="${lank('/nytt-inlagg')}" data-lank>Skriv nyhet</a>` : '';

  const kartikon = (t, skick) => `<svg class="kartikon" viewBox="0 0 30 30" aria-hidden="true">${window.KARTA.bild(t, skick)}</svg>`;
  /* Riskträd och vägskador ligger i en egen tabell som bara styrelsen kan läsa */
  const intern = t => window.KARTA.INTERNA.includes(t);
  const markt = t => window.KARTA.STYRELSENS.includes(t) ? ', visas bara för styrelsen' : '';
  const risktraden = async () => {
    if (!api.anvandare()) return [];
    const alla = await api.lista('risktrad'), lagade = alla.filter(p => p.lagad_datum);
    return alla.map(p => p.typ !== 'skada' ? p : { ...p, typ: p.lagad_datum ? 'lagad' : 'skada', tidigare: lagade.filter(l => l.id !== p.id && (!p.lagad_datum || l.lagad_datum < p.lagad_datum) && window.KARTA.avstand([p.lat, p.lon], [l.lat, l.lon]) < 30).length });
  };
  const skadetext = p => [p.skapad && 'Inlagd ' + dag(new Date(p.skapad).toLocaleDateString('sv-SE')), p.lagad_datum && 'Lagad ' + dag(p.lagad_datum), p.tidigare && `Lagad ${p.tidigare} ${p.tidigare === 1 ? 'gång' : 'gånger'} tidigare inom 30 meter`].filter(Boolean);
  const punkttext = p => p.typ === 'trumma' ? trumtext(p) : p.typ === 'trad' ? tradtext(p) : p.typ === 'skada' || p.typ === 'lagad' ? skadetext(p) : [];
  let franArende = null, andraPlats = null, remsAr = 5;
  const tradtext = p => [p.agare && 'Fastighetsägare: ' + p.agare, p.informerad ? 'Informerad' + (p.informerad_datum ? ' ' + dag(p.informerad_datum) : '') : 'Fastighetsägaren är inte informerad'].filter(Boolean);
  const tradbilder = async (p, ruta) => {
    if (!p.bilder?.length) return;
    try { ruta.innerHTML = (await api.hemligaBilder('risktrad', p.bilder)).map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Bild ${i + 1}"></a>`).join(''); } catch (e) { console.error(e); ruta.textContent = 'Bilderna kunde inte laddas.'; }
  };
  /* Kryssrutor per typ. Valet ligger kvar när man sparar eller byter karta */
  const dolda = new Set(['lagad']);
  const kartfilter = alla => { const T = window.KARTA.TYPER; return `<div class="kartval" role="group" aria-label="Visa på kartan">${Object.keys(T).filter(t => alla.some(p => p.typ === t)).map(t => `<label class="kryss"><input type="checkbox" value="${t}"${dolda.has(t) ? '' : ' checked'}>${kartikon(t)}${T[t][1]} (${alla.filter(p => p.typ === t).length})${markt(t)}</label>`).join('')}</div>`; };
  const trumtext = p => [p.skick && 'Skick: ' + window.KARTA.SKICK[p.skick][0].toLowerCase(), p.ny_datum && 'Ny ' + dag(p.ny_datum)].filter(Boolean);
  const skickforklaring = alla => alla.some(p => p.skick) ? `<p class="forklaring">Trummornas skick: ${Object.entries(window.KARTA.SKICK).map(([s, [n]]) => `<span>${kartikon('trumma', s)}${n}</span>`).join('')}</p>` : '';
  const aktuell = p => p.typ !== 'arbete' || !p.slutdatum || p.slutdatum >= idag();
  const pagar = p => p.typ === 'arbete' && aktuell(p) && !(p.startdatum > idag());
  const planerat = p => p.typ === 'arbete' && p.startdatum > idag();
  const period = p => p.startdatum && p.slutdatum ? `${dag(p.startdatum)} till ${dag(p.slutdatum)}` : p.startdatum ? `Från ${dag(p.startdatum)}` : p.slutdatum ? `Till ${dag(p.slutdatum)}` : 'Tills vidare';
  /* En plats blir en nål, och vid sträckor även en linje längs vägen */
  const ritaPunkt = (p, klick, flytta) => {
    const L = window.L, T = window.KARTA.TYPER[p.typ], ut = [], namn = p.namn || T[0];
    if (p.till_lat) ut.push(L.polyline(window.KARTA.stracka([p.lat, p.lon], [p.till_lat, p.till_lon]), { color: '#c4161c', weight: 9, interactive: false }));
    const n = L.marker([p.lat, p.lon], { icon: window.KARTA.ikon(p.typ, p.skick), title: namn, alt: namn, draggable: !!flytta, zIndexOffset: flytta ? 1000 : p.typ === 'arbete' ? 500 : 0 }); ut.push(n);
    if (klick) n.on('click', klick);
    else if (flytta) { n.on('dragend', () => flytta('start', n.getLatLng()));
      if (p.till_lat) { const s = L.marker([p.till_lat, p.till_lon], { icon: window.KARTA.ikon(p.typ), title: 'Slut på sträckan', alt: 'Slut på sträckan', draggable: true, zIndexOffset: 1000 }); s.on('dragend', () => flytta('slut', s.getLatLng())); ut.push(s); } }
    else { n.bindPopup(`<strong>${esc(namn)}</strong>${p.namn || planerat(p) ? `<br>${planerat(p) ? 'Planerat vägarbete' : T[0]}` : ''}${p.typ === 'arbete' ? `<br>${esc(period(p))}` : ''}${punkttext(p).map(t => '<br>' + esc(t)).join('')}<br>${window.KARTA.lage([p.lat, p.lon])}${p.beskrivning ? `<br>${esc(p.beskrivning).replace(/\n/g, '<br>')}` : ''}${p.nyhet ? `<br><a href="${lank('/nyheter/' + p.nyhet.slug)}" data-lank>Läs nyheten</a>` : ''}${intern(p.typ) ? '<div class="arendebilder popupbilder"></div>' : ''}`);
      if (intern(p.typ)) n.on('popupopen', async e => { await tradbilder(p, $('.popupbilder', e.popup.getElement())); if (p.bilder?.length && e.popup.isOpen()) { e.popup._updateLayout(); e.popup._updatePosition(); e.popup._adjustPan(); } }); }
    return ut;
  };
  const medKarta = async (sel, gor) => {
    const ruta = $(sel);
    try { const k = await window.KARTA.skapa(ruta); if (k) gor(k); } catch (e) { console.error(e); ruta.innerHTML = '<p class="tomt">Kartan kunde inte laddas. Ladda om sidan och försök igen.</p>'; }
  };
  const hamtaPosition = (info, klar) => {
    info.textContent = 'Hämtar positionen.';
    if (!navigator.geolocation) { info.textContent = 'Din enhet kan inte visa positionen.'; return; }
    const kartan = 'Markera platsen på kartan i stället.';
    const fick = p => {
      if (!info.isConnected) return;
      const m = Math.round(p.coords.accuracy);
      /* Datorer utan GPS gissar ofta på någon kilometer när. En sådan plats är värre än ingen. */
      if (m > 500) { info.textContent = `Positionen är för osäker, cirka ${m < 1000 ? m + ' meter' : (m / 1000).toFixed(1).replace('.', ',') + ' km'} fel. Det är vanligt på datorer utan GPS. ${kartan}`; return; }
      info.textContent = `Positionen är hämtad, med cirka ${m} meters noggrannhet.`; klar({ lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6) });
    };
    const fel = f => { console.warn('Position:', f.code, f.message); if (info.isConnected) info.textContent = (f.code === 1 ? 'Webbläsaren får inte använda din position. Kontrollera platstjänster både för sidan och i datorns eller telefonens inställningar. ' : 'Enheten kunde inte ta reda på var den är. Det är vanligt på datorer utan GPS. ') + kartan; };
    /* Först GPS, sedan en grövre position om den inte finns */
    navigator.geolocation.getCurrentPosition(fick, f => f.code === 1 ? fel(f) : navigator.geolocation.getCurrentPosition(fick, fel, { timeout: 15000, maximumAge: 60000 }), { enableHighAccuracy: true, timeout: 12000 });
  };
  /* Länkar från vägstatusen: vald nyhet, annars pågående arbeten på kartan (deras nyhet om den finns) */
  const statuslankar = (v, nyheter, punkter) => {
    const vald = v.nyhet_id && nyheter.find(n => n.id === v.nyhet_id && n.publicerad);
    if (vald) return [['/nyheter/' + vald.slug, vald.titel]];
    if (!v.begransningar.includes('arbete')) return [];
    return punkter.filter(pagar).slice(0, 3).map(a => { const n = nyheter.find(x => x.arbete_id === a.id && x.publicerad); return n ? ['/nyheter/' + n.slug, n.titel] : ['/karta/' + a.id, (a.namn || 'Vägarbetet') + ' på kartan']; });
  };
  /* Vägstatusen är en lista med begränsningar som har start och slut. Besökare får bara det som gäller av databasen */
  const galler = b => new Date(b.fran) <= Date.now() && !(b.till && new Date(b.till) <= Date.now());
  const kommer = b => b.visa_innan && new Date(b.fran) > Date.now();
  const klockslag = d => { const t = new Date(d); return t.toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', ...(t.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }) + ' kl. ' + t.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }).replace(':', '.'); };
  const statusskylt = (v, lista, nyheter, punkter) => {
    if (!lista || !(v?.uppdaterad || lista.length)) return '';
    const nu = api.demo || api.anvandare() ? lista.filter(galler) : lista.filter(b => !kommer(b)), slut = {};
    const snart = lista.filter(kommer).sort((a, b) => new Date(a.fran) - new Date(b.fran));
    nu.forEach(b => b.begransningar.forEach(k => { slut[k] = k in slut && !(slut[k] && b.till) ? null : k in slut && slut[k] > b.till ? slut[k] : b.till || null; }));
    const typer = Object.keys(BEGRANSNINGAR).filter(k => k in slut);
    /* Text och länk står vid den begränsning de hör till. Nederst hamnar bara det som gäller allt på skylten */
    const vid = {}, lagg = (k, b) => { const t = vid[k] ??= { texter: new Set(), lankar: new Map() }; if (b.text) t.texter.add(b.text); (b.lankar || []).forEach(([l, n]) => t.lankar.set(l, n)); };
    nu.forEach(b => {
      const lankar = statuslankar(b, nyheter, punkter), nyhet = lankar.some(([l]) => nyheter.some(n => n.id === b.nyhet_id && l === '/nyheter/' + n.slug)), allt = !b.begransningar.length || (typer.length > 1 && typer.every(k => b.begransningar.includes(k)));
      (allt ? ['alla'] : b.begransningar).forEach(k => lagg(k, { text: b.text, lankar: nyhet && lankar }));
      if (!nyhet) lagg('arbete', { lankar });
    });
    const lasmer = l => [...l].map(([a, t]) => `<p>Läs mer: <a href="${lank(a)}" data-lank>${esc(t)}</a></p>`).join('');
    const extra = k => vid[k] ? [...vid[k].texter].map(t => `<p>${esc(t)}</p>`).join('') + lasmer(vid[k].lankar) : '';
    const tid = new Date(Math.max(...[v?.uppdaterad, ...nu.map(b => b.fran)].filter(Boolean).map(d => +new Date(d)))).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
    const rader = typer.length ? typer.map(k => `<div class="lage">${marke(k)}<div><strong>${BEGRANSNINGAR[k][0]}</strong><p>${BEGRANSNINGAR[k][1]}${slut[k] ? ` Gäller till ${klockslag(slut[k])}.` : ''}</p>${extra(k)}</div></div>`).join('') : `<div class="lage">${marke('fri')}<div><strong>Inga begränsningar</strong><p>Vägen är öppen som vanligt.</p></div></div>`;
    const kommande = b => `<p>Från ${klockslag(b.fran)}${b.till ? ' till ' + klockslag(b.till) : ''}: ${esc([b.begransningar.map(k => k === 'arbete' ? 'Vägarbete' : BEGRANSNINGAR[k][0]).map((t, i) => i ? t.toLowerCase() : t).join(', '), b.text].filter(Boolean).join('. '))}</p>${lasmer(statuslankar({ ...b, begransningar: [] }, nyheter, punkter))}`;
    return `<section class="vagstatus" aria-label="Läget på vägen">${rader}${extra('alla')}${snart.length ? `<div class="snart"><strong>På gång</strong>${snart.map(kommande).join('')}</div>` : ''}<p class="hjalp">Uppdaterat ${tid}</p></section>`;
  };
  /* Står sidan öppen när en begränsning börjar eller slutar ritas den om */
  let vantaStatus = null;
  const omritning = (lista, vag) => {
    clearTimeout(vantaStatus);
    const nasta = Math.min(...(lista || []).flatMap(b => [b.fran, b.till]).filter(Boolean).map(d => new Date(d) - Date.now()).filter(ms => ms > 0));
    if (nasta < 2e9) vantaStatus = setTimeout(() => { if (nuvarande() === vag && !osparat) visa(true); }, nasta + 1500);
  };
  const vagchef = async () => (await api.lista('personer')).find(p => /vägchef/i.test(p.roll) && p.telefon);
  const ringrad = v => v ? `<p class="akut"><strong>Är det akut?</strong> Ring vägchefen ${esc(v.namn)}: <a href="${tel(v.telefon)}">${esc(v.telefon)}</a>. Vid fara för liv, ring 112.</p>` : '';
  const kontaktfalt = krav => `<div class="par"><label>Namn<input id="fnamn" autocomplete="name" maxlength="120"${krav}></label><label>Telefon<input id="ftel" type="tel" autocomplete="tel" maxlength="40"${krav}></label></div><label>E-post<input id="fepost" type="email" autocomplete="email" maxlength="160"${krav}></label><label class="falla" aria-hidden="true">Webbplats<input id="fwebb" tabindex="-1" autocomplete="off"></label>`;
  const kontaktdata = () => ({ namn: $('#fnamn').value.trim(), telefon: $('#ftel').value.trim(), epost: $('#fepost').value.trim(), webbplats: $('#fwebb').value });
  const integritet = '<p class="hjalp">Uppgifterna sparas för att hantera ärendet och syns bara för styrelsen.</p>';
  /* Cloudflare Turnstile laddas bara på formulärsidorna */
  const robotkoll = '<div id="robot"></div>';
  let robot = null, robotskript = null;
  const startaRobotkoll = async () => {
    const nyckel = window.CONFIG?.turnstileKey, ruta = $('#robot'); robot = null;
    if (!nyckel || !window.LIVE) return;
    try {
      robotskript ??= new Promise((ok, fel) => { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = ok; s.onerror = fel; document.head.append(s); });
      await robotskript;
      if (ruta.isConnected) robot = window.turnstile.render(ruta, { sitekey: nyckel, language: 'sv', theme: 'light', size: 'flexible', 'response-field': false });
    } catch (e) { console.error(e); robotskript = null; ruta.innerHTML = '<p class="fel">Kontrollen mot robotar kunde inte laddas. Stäng av eventuell annonsblockerare och ladda om sidan.</p>'; }
  };
  const skickaArende = async (data, bilder, rubrik, text) => {
    const kod = robot && window.turnstile.getResponse(robot);
    if (window.LIVE && window.CONFIG?.turnstileKey && !kod) return 'Vänta tills kontrollen ovanför knappen är klar och försök igen.';
    let nr; try { nr = await api.skicka({ ...data, ...(kod && { turnstile: kod }) }, bilder); } catch (e) { console.error(e); if (robot) window.turnstile.reset(robot); return e.visa || 'Det gick inte att skicka. Kontrollera uppkopplingen och försök igen.'; }
    osparat = false;
    main.innerHTML = `<div class="bredd"><div class="sidhuvud"><h1>${rubrik}</h1><p>Ditt ärende har nummer <strong>${esc(nr)}</strong>. ${text}</p><p><a class="knapp" href="${lank('/')}" data-lank>Till startsidan</a></p></div></div>`;
    scrollTo(0, 0); main.focus({ preventScroll: true }); return '';
  };
  let tnr = 0;
  const transportrad = () => { const n = ++tnr; return `<fieldset class="transport" data-transport><legend>Transport</legend><div class="par">
    <label>Datum och klockslag<input type="datetime-local" data-f="tid" required></label><label>Transportbolag<input data-f="bolag" maxlength="120" required></label>
    <label>Registreringsnummer<input data-f="regnr" maxlength="40"></label><label>Fordonstyp<input data-f="fordon" maxlength="80" list="fordon${n}" required><datalist id="fordon${n}"><option>Lastbil</option><option>Dragbil med släp</option><option>Betongbil</option><option>Kranbil</option><option>Grävmaskin</option></datalist></label>
    <label>Bruttovikt i ton<input data-f="vikt" type="number" inputmode="decimal" min="0.1" max="100" step="0.1" required></label><label>Antal axlar<input data-f="axlar" type="number" inputmode="numeric" min="1" max="20" required></label></div>
    <label>Beskrivning av last<input data-f="last" maxlength="300" required></label><button type="button" class="knapp liten" data-taborttransport>Ta bort transporten</button></fieldset>`; };

  const BRA = [
    ['872', 'Bygga nytt eller köra tungt', 'Regler, slitageersättning och hur du söker dispens när vägen har viktbegränsning.'],
    ['ashornsvagens-drift', 'Häckar, utfarter och parkering', 'Växtlighet ska bort minst 2 meter från vägkanten. Mötesplatser är inte till för parkering.'],
    ['angaende-trad-i-vagens-narhet', 'Träd som fallit eller riskerar att falla', 'Vem som röjer, vem som betalar och vem du ringer.'],
    ['vad-ar-vagomrade-och-vem-ansvarar', 'Vad som räknas som vägområde', 'Skisser över röjning, fri höjd och sikt i korsningar.'],
  ];

  const sidor = {
    '/': async () => {
      const [ny, dok, folk, [lage], punkter, granser] = await Promise.all([api.lista('inlagg'), api.lista('dokument'), api.lista('personer'), api.lista('vagstatus').catch(() => []), api.lista('kartpunkter').catch(() => []), api.lista('vagbegransningar').catch(e => { console.error(e); return null; })]);
      const ute = ny.filter(p => p.publicerad), forst = ute.find(p => p.fast) || ute[0];
      const bra = BRA.filter(b => ute.some(p => p.slug === b[0]));
      return ['', `<section class="scen">${skog()}<div class="bredd">
        <div class="tavla"><div class="platta"><div class="ram"><b>Åshornsvägen</b><dl><div><dt>Viksnäs</dt><dd>5,2 km</dd></div><div><dt>Hållsnäs</dt><dd>6,4 km</dd></div></dl></div></div>${statusskylt(lage, granser, ny, punkter)}</div>
        <div class="valkommen"><h1>Välkommen till Åshorns Samfällighet</h1><p>Vi sköter den enskilda vägen från Tureholm till Hållsnäs. Föreningen bildades 1942 och hade 153 medlemmar i december 2026.</p><div class="vagvisare"><a href="${lank('/anmal-fel')}" data-lank>Anmäl fel på vägen<i>${window.ikon('/anmal-fel')}</i></a><a href="${lank('/dispens')}" data-lank>Ansök om dispens</a><a href="${lank('/karta')}" data-lank>Karta över vägen</a>${bra.length ? `<a href="${lank('/')}" data-avsnitt="viktigt" class="lang">Viktig information för boende</a>` : ''}</div></div>
      </div></section>
      ${forst ? `<div class="vagen"><div class="bredd"><a href="${lank('/nyheter/' + forst.slug)}" data-lank><span class="splash"><svg viewBox="0 0 120 120" aria-hidden="true"><polygon points="60.0,1.0 69.4,12.9 82.6,5.5 86.7,20.1 101.7,18.3 99.9,33.3 114.5,37.4 107.1,50.6 119.0,60.0 107.1,69.4 114.5,82.6 99.9,86.7 101.7,101.7 86.7,99.9 82.6,114.5 69.4,107.1 60.0,119.0 50.6,107.1 37.4,114.5 33.3,99.9 18.3,101.7 20.1,86.7 5.5,82.6 12.9,69.4 1.0,60.0 12.9,50.6 5.5,37.4 20.1,33.3 18.3,18.3 33.3,20.1 37.4,5.5 50.6,12.9"/></svg><b>Senaste nytt!</b></span><span class="rad">${skylt(forst.kategori)}<strong>${esc(forst.titel)}</strong><time datetime="${esc(forst.datum)}">${dag(forst.datum)}</time></span></a></div></div>` : ''}
      <section class="del"><div class="bredd"><div class="skyltrad"><h2 class="infoskylt gul"><span>Fler nyheter</span></h2><div class="knappar">${skrivknapp()}<a href="${lank('/nyheter')}" data-lank>Alla nyheter</a></div></div><ul class="nyheter">${ute.filter(p => p !== forst).slice(0, 5).map(nyhetsrad).join('')}</ul></div></section>
      ${bra.length ? `<div class="bredd"><h2 class="infoskylt" id="viktigt" tabindex="-1"><span>Viktig information för boende</span></h2></div><section class="del bla"><div class="bredd"><div class="bra">${bra.map(b => `<a href="${lank('/nyheter/' + b[0])}" data-lank><h3>${b[1]}</h3><p>${b[2]}</p></a>`).join('')}</div></div></section>` : ''}
      ${dok.length ? `<section class="del"><div class="bredd"><div class="skyltrad"><h2 class="infoskylt svart"><span>Dokument</span></h2><a href="${lank('/dokument')}" data-lank>Alla dokument</a></div><ul class="filer">${dok.slice(0, DOK_START).map(filrad).join('')}</ul>${dok.length > DOK_START ? `<p class="sefler"><a href="${lank('/dokument')}" data-lank>Se fler dokument…</a></p>` : ''}</div></section>` : ''}
      <section class="del gra"><div class="bredd"><div class="skyltrad"><h2 class="infoskylt gul"><span>Styrelsen</span></h2><a href="${lank('/fortroendevalda')}" data-lank>Alla förtroendevalda</a></div>${styrelsen(folk)}</div></section>`, () => omritning(granser, '/')];
    },
    '/nyheter': async () => {
      const alla = await api.lista('inlagg');
      const rita = () => {
        const s = $('#sok').value.trim().toLowerCase(), k = $('#kat').value;
        const urval = alla.filter(p => (!k || p.kategori === k) && (!s || (p.titel + ' ' + somText(p.innehall)).toLowerCase().includes(s)));
        const ar = [...new Set(urval.map(p => p.datum.slice(0, 4)))];
        $('#arkiv').innerHTML = ar.map(a => `<h2>${esc(a)}</h2><ul class="nyheter">${urval.filter(p => p.datum.startsWith(a)).map(nyhetsrad).join('')}</ul>`).join('') || '<p class="tomt">Inga inlägg matchar. Prova ett annat ord eller välj alla ämnen.</p>';
      };
      return ['Nyheter', `<div class="bredd"><div class="sidhuvud rubrik"><h1>Nyheter</h1>${skrivknapp()}</div><div class="filter"><label>Sök<input id="sok" type="search"></label><label>Ämne<select id="kat"><option value="">Alla ämnen</option>${KATEGORIER.map(k => `<option>${k}</option>`).join('')}</select></label></div><div class="arkiv" id="arkiv" style="padding-bottom:72px"></div></div>`,
        () => { rita(); $('#sok').oninput = rita; $('#kat').onchange = rita; }];
    },
    '/dokument': async () => {
      const alla = await api.lista('dokument');
      return ['Dokument', `<div class="bredd" style="padding-bottom:88px"><div class="sidhuvud"><h1>Dokument</h1><p>Protokoll, stadgar och blanketter att läsa eller ladda ner.</p>${api.anvandare() ? `<p><a class="knapp gul" href="${lank('/nytt-dokument')}" data-lank>Ladda upp dokument</a></p>` : ''}</div><div class="arkiv">${DOKTYPER.filter(k => alla.some(d => d.kategori === k)).map(k => `<h2>${k}</h2><ul class="filer">${alla.filter(d => d.kategori === k).map(filrad).join('')}</ul>`).join('') || '<p class="tomt">Här finns inga dokument än. Mejla <a href="mailto:info@ashorn.se">info@ashorn.se</a> om du söker något särskilt.</p>'}</div></div>`];
    },
    '/fortroendevalda': async () => {
      const folk = await api.lista('personer');
      return ['Förtroendevalda', `<div class="bredd" style="padding-bottom:88px"><div class="sidhuvud"><h1>Förtroendevalda</h1><p>Kontaktuppgifter till styrelse, valberedning och revisorer. Allmänna frågor går till <a href="mailto:info@ashorn.se">info@ashorn.se</a>.</p></div>${styrelsen(folk)}${ovriga(folk)}</div>`];
    },
    '/karta': async fokus => {
      const nyheter = (await api.lista('inlagg')).filter(p => p.publicerad && p.arbete_id);
      const alla = [...(await api.lista('kartpunkter')).filter(aktuell).map(p => ({ ...p, nyhet: nyheter.find(n => n.arbete_id === p.id) })), ...await risktraden()], T = window.KARTA.TYPER, typer = Object.keys(T).filter(t => alla.some(p => p.typ === t)), arbeten = alla.filter(p => p.typ === 'arbete');
      return ['Karta', `<div class="bredd" style="padding-bottom:88px"><div class="sidhuvud rubrik"><h1>Karta över vägen</h1>${api.anvandare() ? `<a class="knapp gul" href="${lank('/styrelserum-karta')}" data-lank>Ändra kartan</a>` : ''}</div>
        ${kartfilter(alla)}
        <div class="karta" id="karta"></div>${ZOOMTIPS}${skickforklaring(alla)}${arbeten.length ? `<div class="arkiv"><h2>Vägarbeten</h2><ul class="nyheter">${arbeten.map(p => `<li><time>${esc(period(p))}</time><div><h3><a href="${lank('/karta/' + p.id)}" data-lank>${esc(p.namn || 'Vägarbete')}</a></h3><p>${esc([window.KARTA.lage([p.lat, p.lon]), p.beskrivning].filter(Boolean).join('. '))}</p>${p.nyhet ? `<p><a href="${lank('/nyheter/' + p.nyhet.slug)}" data-lank>Läs nyheten</a></p>` : ''}</div><div>${skylt('Vägarbete')}</div></li>`).join('')}</ul></div>` : ''}</div>`,
        () => medKarta('#karta', k => {
          const lager = {}; let malet = null;
          typer.forEach(t => { lager[t] = window.L.layerGroup(alla.filter(p => p.typ === t).flatMap(p => { const r = ritaPunkt(p); if (p.id === fokus) malet = [p, r.at(-1)]; return r; })); if (fokus && malet?.[0].typ === t) { dolda.delete(t); $(`.kartval [value=${t}]`).checked = true; } if (!dolda.has(t)) lager[t].addTo(k); });
          const zooma = ([p, nal]) => { const L = window.L; if (p.till_lat) k.fitBounds(L.latLngBounds(window.KARTA.stracka([p.lat, p.lon], [p.till_lat, p.till_lon])), { padding: [60, 60], maxZoom: 16, animate: false }); else k.setView([p.lat, p.lon], 16, { animate: false }); nal.openPopup(); };
          if (malet) { zooma(malet); setTimeout(() => $('#karta')?.scrollIntoView({ block: 'center' }), 0); } else if (fokus) besked('Platsen finns inte längre på kartan.');
          main.querySelectorAll('.kartval input').forEach(i => { i.onchange = () => { if (i.checked) { dolda.delete(i.value); lager[i.value].addTo(k); } else { dolda.add(i.value); lager[i.value].remove(); } }; });
        })];
    },
    '/styrelserum-karta': () => admin('Karta', async () => {
      const alla = [...await api.lista('kartpunkter'), ...await risktraden()], T = window.KARTA.TYPER;
      return [`<p style="max-width:70ch;margin-bottom:16px">Klicka på kartan för att lägga till en plats, eller på en befintlig för att ändra den. Står du vid vägen kan du använda telefonens position.</p><div class="knappar" style="margin-bottom:12px"><button class="knapp gul" id="harjag">Lägg till där jag står</button><span class="hjalp" id="posinfo" role="status"></span></div>${kartfilter(alla)}<div class="karta" id="karta"></div>${ZOOMTIPS}${skickforklaring(alla)}<div id="kform"></div>
        <ul class="rader">${alla.map(p => `<li data-typ="${p.typ}"${dolda.has(p.typ) ? ' hidden' : ''}><div class="kartrad">${kartikon(p.typ, p.skick)}<div><strong>${esc(p.namn || T[p.typ][0])}</strong><small>${esc([window.KARTA.lage([p.lat, p.lon]), p.typ === 'arbete' ? period(p) + (aktuell(p) ? '' : ', avslutat och dolt för besökare') : '', ...punkttext(p)].filter(Boolean).join(', '))}</small></div></div><div class="knappar"><button class="knapp liten" data-andra="${esc(p.id)}">Ändra</button>${bortknapp(p.id)}</div></li>`).join('') || '<li>Inga platser än.</li>'}</ul>`, () => {
        bortknappar(async id => { const p = alla.find(x => x.id === id), inre = intern(p.typ); await api.taBort(inre ? 'risktrad' : 'kartpunkter', id); if (inre && p.bilder.length) await api.taBortFil('risktrad', p.bilder).catch(e => console.error(e)); besked('Platsen är borttagen från kartan.'); });
        let lager = null, k = null, valjer = null, utkast = null, senast = 'mote';
        const rita = () => { if (!k) return; lager?.remove(); lager = window.L.layerGroup().addTo(k);
          alla.filter(p => p.id !== utkast?.id && !dolda.has(p.typ)).forEach(p => ritaPunkt(p, () => oppna(p)).forEach(x => x.addTo(lager)));
          if (utkast) ritaPunkt(utkast, null, (f, ll) => { if (f === 'slut') Object.assign(utkast, { till_lat: ll.lat, till_lon: ll.lng }); else Object.assign(utkast, { lat: ll.lat, lon: ll.lng }); osparat = true; rita(); }).forEach(x => x.addTo(lager)); };
        const oppna = vald => {
          const p = { ...vald, typ: vald.typ === 'lagad' ? 'skada' : vald.typ };
          if (osparat && !varnad) { varnad = true; besked('Du har ändringar som inte är sparade. Klicka igen för att lämna dem.'); return; }
          osparat = !p.id; varnad = false; valjer = null; utkast = { ...p }; rita();
          $('#kform').innerHTML = `<form class="panel" id="kpform" style="margin-top:24px"><h2>${p.id ? 'Ändra plats' : 'Ny plats'}</h2><p class="hjalp">Dra i markeringen på kartan för att flytta den.</p>
            <div class="par"><label>Typ<select id="ktyp">${Object.entries(T).filter(([t]) => t !== 'lagad').map(([t, [n]]) => `<option value="${t}"${t === p.typ ? ' selected' : ''}${p.id && intern(t) !== intern(p.typ) ? ' disabled' : ''}>${n}${markt(t)}</option>`).join('')}</select></label><label>Namn, frivilligt<input id="knamn" maxlength="120" value="${esc(p.namn)}"></label></div>
            <label>Beskrivning, frivilligt<textarea id="kbeskr" rows="3" maxlength="1000">${esc(p.beskrivning)}</textarea></label>
            <div class="par" id="ktrumma"><label>Skick<select id="kskick"><option value="">Inte angivet</option>${Object.entries(window.KARTA.SKICK).map(([s, [n]]) => `<option value="${s}"${s === p.skick ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>Ny, datum för bytet<input id="kny" type="date" max="${idag()}" value="${esc(p.ny_datum || '')}"></label></div>
            <div id="ktrad"><label>Fastighetsägare<input id="kagare" maxlength="200" value="${esc(p.agare || '')}"></label>
              <label class="kryss" style="margin-top:14px"><input type="checkbox" id="kinfo"${p.informerad ? ' checked' : ''}>Fastighetsägare informerad</label><label id="kinfodatum" style="max-width:260px;margin-top:8px">Informerad den<input id="kinfod" type="date" max="${idag()}" value="${esc(p.informerad_datum || '')}"></label>
            </div>
            <div id="kskada"><label class="kryss"><input type="checkbox" id="klagad"${p.lagad_datum ? ' checked' : ''}>Lagad</label><label id="klagaddatum" style="max-width:260px;margin-top:8px">Lagad den<input id="klagadd" type="date" max="${idag()}" value="${esc(p.lagad_datum || '')}"></label></div>
            <div id="kinterna">${p.filer?.length ? `<p class="hjalp" style="margin-bottom:12px">${p.filer.length} ${p.filer.length === 1 ? 'bild' : 'bilder'} följer med från ärendet när du sparar.</p>` : ''}<div class="arendebilder" id="ktbilder" style="margin:0"></div><label style="margin-top:14px">Lägg till bilder<input id="kbilder" type="file" accept="image/*" multiple></label></div>
            <div id="karbete"><div class="par"><label>Börjar<input id="kstart" type="date" value="${esc(p.startdatum || '')}"></label><label>Slutar<input id="kslut" type="date" value="${esc(p.slutdatum || '')}"></label></div><p class="hjalp" style="margin:8px 0 12px">Arbetet döljs för besökare dagen efter slutdatumet.</p><button type="button" class="knapp liten" id="kstracka"></button></div>
            <p class="fel" role="alert"></p><div class="knappar"><button class="knapp gul">Spara</button><button type="button" class="knapp" id="kavbryt">Avbryt</button></div></form>`;
          const vis = () => { $('#karbete').hidden = $('#ktyp').value !== 'arbete'; $('#ktrumma').hidden = $('#ktyp').value !== 'trumma'; $('#ktrad').hidden = $('#ktyp').value !== 'trad'; $('#kinterna').hidden = !intern($('#ktyp').value); $('#kskada').hidden = $('#ktyp').value !== 'skada'; $('#klagaddatum').hidden = !$('#klagad').checked; $('#kinfodatum').hidden = !$('#kinfo').checked; $('#kstracka').textContent = utkast.till_lat ? 'Ta bort slutpunkten' : valjer ? 'Klicka på kartan där arbetet slutar' : 'Markera en sträcka'; };
          $('#ktyp').onchange = () => { utkast.typ = senast = $('#ktyp').value; if (utkast.typ !== 'arbete') utkast.till_lat = utkast.till_lon = null; vis(); rita(); };
          const kvarBilder = [...(p.bilder || [])];
          const visaBilder = async () => { const r = $('#ktbilder'); if (!kvarBilder.length) { r.innerHTML = ''; return; }
            try { const u = await api.hemligaBilder('risktrad', kvarBilder); if (!r.isConnected) return; r.innerHTML = u.map((x, i) => `<div><img src="${esc(x)}" alt="Bild ${i + 1}"><button type="button" class="knapp liten fara" data-bild="${i}">Ta bort bilden</button></div>`).join('');
              r.querySelectorAll('[data-bild]').forEach(b => { b.onclick = () => { kvarBilder.splice(+b.dataset.bild, 1); osparat = true; visaBilder(); }; }); } catch (e) { console.error(e); r.textContent = 'Bilderna kunde inte laddas.'; } };
          visaBilder();
          $('#klagad').onchange = () => { $('#klagadd').value = $('#klagad').checked ? $('#klagadd').value || idag() : ''; vis(); };
          $('#kinfo').onchange = () => { $('#kinfod').value = $('#kinfo').checked ? $('#kinfod').value || idag() : ''; vis(); };
          $('#kskick').onchange = () => { utkast.skick = $('#kskick').value || null; rita(); };
          $('#kny').onchange = () => { const d = $('#kny').value; if (d && d !== p.ny_datum && Date.now() - new Date(d) < 365 * 864e5) { $('#kskick').value = utkast.skick = 'bra'; rita(); } };
          $('#kstracka').onclick = () => { if (utkast.till_lat) { utkast.till_lat = utkast.till_lon = null; osparat = true; rita(); } else { valjer = () => { valjer = null; vis(); }; $('#karta').scrollIntoView({ block: 'center' }); } vis(); };
          $('#kavbryt').onclick = () => { osparat = false; utkast = null; valjer = null; $('#kform').innerHTML = ''; rita(); };
          vis();
          formular('#kpform', async () => {
            const plats = { ...(p.id && { id: p.id }), namn: $('#knamn').value.trim(), beskrivning: $('#kbeskr').value.trim(), lat: utkast.lat, lon: utkast.lon };
            if (intern($('#ktyp').value)) {
              const typ = $('#ktyp').value, trad = typ === 'trad', info = trad && $('#kinfo').checked;
              const lagad = typ === 'skada' && $('#klagad').checked ? $('#klagadd').value || idag() : null, filer = [...(p.filer || []), ...$('#kbilder').files]; if (filer.length + kvarBilder.length > 10) return 'Högst 10 bilder per plats.';
              let krympta; try { krympta = await Promise.all(filer.map(f => krymp(f))); } catch { return 'En bild går inte att läsa. Spara den som JPG och försök igen.'; }
              const nya = [];
              try {
                for (const f of krympta) nya.push((await api.laddaUpp('risktrad', f, 'jpg')).sokvag);
                await api.spara('risktrad', { ...plats, typ, agare: trad ? $('#kagare').value.trim() : '', informerad: info, informerad_datum: info && $('#kinfod').value || null, lagad_datum: lagad, arende_id: p.arende_id || null, bilder: [...kvarBilder, ...nya] });
              } catch (e) { if (nya.length) await api.taBortFil('risktrad', nya).catch(() => {}); throw e; }
              const bort = (p.bilder || []).filter(b => !kvarBilder.includes(b)); if (bort.length) await api.taBortFil('risktrad', bort).catch(e => console.error(e));
              osparat = false; if (!lagad) dolda.delete(typ); besked(trad ? 'Riskträdet är sparat.' : lagad && dolda.has('lagad') ? 'Vägskadan är lagad. Kryssa i Lagade vägskador för att visa den.' : 'Vägskadan är sparad.'); await visa(true); $('#karta')?.scrollIntoView({ block: 'center' }); return;
            }
            const a = $('#ktyp').value === 'arbete', start = a && $('#kstart').value || null, slut = a && $('#kslut').value || null;
            if (start && slut && slut < start) return 'Slutdatumet ligger före startdatumet.';
            await api.spara('kartpunkter', { ...plats, typ: $('#ktyp').value, till_lat: utkast.till_lat ?? null, till_lon: utkast.till_lon ?? null, startdatum: start, slutdatum: slut, skick: $('#ktyp').value === 'trumma' && $('#kskick').value || null, ny_datum: $('#ktyp').value === 'trumma' && $('#kny').value || null });
            osparat = false; dolda.delete($('#ktyp').value); besked('Platsen är sparad på kartan.'); await visa(true); $('#karta')?.scrollIntoView({ block: 'center' });
          });
        };
        const filtrera = () => { main.querySelectorAll('.kartval input').forEach(i => { i.checked = !dolda.has(i.value); }); main.querySelectorAll('.rader [data-typ]').forEach(l => { l.hidden = dolda.has(l.dataset.typ); }); rita(); };
        main.querySelectorAll('.kartval input').forEach(i => { i.onchange = () => { if (i.checked) dolda.delete(i.value); else dolda.add(i.value); filtrera(); }; });
        let vantar = null, medKartan = null;
        const ny = (lat, lon) => { const f = vantar; vantar = null; $('#posinfo').textContent = ''; oppna({ typ: senast, namn: '', beskrivning: '', ...f, lat, lon }); };
        medKarta('#karta', karta => { k = karta; rita(); medKartan?.();
          if (franArende) { const f = franArende; franArende = null; if (f.lat) { oppna(f); k.setView([f.lat, f.lon], 16, { animate: false }); } else { vantar = f; $('#posinfo').textContent = 'Anmälan saknar position. Klicka på kartan där platsen är.'; } $('#karta').scrollIntoView({ block: 'center' }); } k.on('click', e => { if (valjer) { Object.assign(utkast, { till_lat: e.latlng.lat, till_lon: e.latlng.lng }); osparat = true; valjer(); rita(); } else ny(e.latlng.lat, e.latlng.lng); }); });
        $('#harjag').onclick = () => hamtaPosition($('#posinfo'), p => { ny(p.lat, p.lon); k?.setView([p.lat, p.lon], 17); });
        main.querySelectorAll('[data-andra]').forEach(b => { b.onclick = () => { const p = alla.find(x => x.id === b.dataset.andra); oppna(p); if (utkast?.id === p.id) { k?.setView([p.lat, p.lon], 16); $('#karta').scrollIntoView({ block: 'start' }); } }; });
        const id = andraPlats; andraPlats = null; if (id && !franArende) { const p = alla.find(x => x.id === id); if (p) { oppna(p); medKartan = () => k.setView([p.lat, p.lon], 16, { animate: false }); setTimeout(() => $('#karta')?.scrollIntoView({ block: 'start' }), 0); } }
      }];
    }),
    '/styrelserum-vagremsan': () => admin('Vägremsan', async () => {
      const K = window.KARTA, R = window.REMSA, T = K.TYPER, langd = K.LANGD;
      const rakna = p => { const l = K.langsVagen([p.lat, p.lon]); return { ...p, meter: l.meter, langt: l.avstand > 300 }; };
      const alla = [...(await api.lista('kartpunkter')).filter(aktuell), ...await risktraden()].map(rakna), nara = alla.filter(p => !p.langt), bort = alla.length - nara.length;
      const arbeten = nara.filter(p => p.typ === 'arbete').map(p => { const s = p.till_lat ? K.langsVagen([p.till_lat, p.till_lon]).meter : p.meter; return { ...p, meter: Math.min(p.meter, s), slut: Math.max(p.meter, s), planerat: planerat(p) }; });
      const over = nara.filter(p => p.typ === 'skada' || p.typ === 'trad'), under = nara.filter(p => ['trumma', 'mote', 'annat'].includes(p.typ)), lagade = nara.filter(p => p.typ === 'lagad');
      const rad = p => `<strong>${esc(p.namn || T[p.typ][0])}</strong>, km ${R.km(p.meter)}${[p.namn && T[p.typ][0], p.typ === 'arbete' && period(p), ...punkttext(p)].filter(Boolean).map(x => '. ' + esc(x)).join('')}.`;
      const gora = [...over.filter(p => p.typ !== 'trad' || !p.informerad), ...under.filter(p => p.skick === 'daligt' || p.skick === 'byt'), ...arbeten].sort((a, b) => a.meter - b.meter);
      const lankar = p => `<div class="knappar"><a class="knapp liten" href="${lank('/karta/' + p.id)}" data-lank>Visa på kartan</a><button class="knapp liten" data-remsandra="${esc(p.id)}">Ändra</button></div>`;
      return [`<div class="remsval"><p>Hela vägen som ett rakt band. Klicka på en symbol eller en färgad ruta för att se vad som finns där.</p><label>Räkna lagningar<select id="remsar"><option value="5"${remsAr ? ' selected' : ''}>Senaste 5 åren</option><option value="0"${remsAr ? '' : ' selected'}>Alla år</option></select></label><button class="knapp" id="skrivut">Skriv ut</button></div>
        <h1 class="bara-utskrift" style="font-size:1.5rem;margin:0 0 14px">Åshornsvägen, ${dag(idag())}</h1>
        <div class="remsa" id="remsa"></div>
        <p class="forklaring nyckel"><span id="remstext"></span>${['Ingen', '1', '2', '3 eller fler'].map((t, i) => `<span><i style="background:${R.FARG[i]}"></i>${t}</span>`).join('')}</p>${under.some(p => p.skick) ? skickforklaring(under) : ''}
        <div class="remsinfo" id="remsinfo" aria-live="polite"></div>${bort ? `<p class="hjalp" style="margin-top:14px">${bort === 1 ? 'En plats ligger' : bort + ' platser ligger'} mer än 300 meter från vägen och visas bara på kartan.</p>` : ''}
        ${gora.length ? `<div class="bara-utskrift"><h2>Att åtgärda och pågående arbeten</h2><ul>${gora.map(p => `<li>${rad(p)}</li>`).join('')}</ul></div>` : ''}`, () => {
        main.firstElementChild.classList.add('har-remsa');
        let falt = [];
        const visaVal = val => {
          main.querySelectorAll('.remsa .val').forEach(g => g.setAttribute('aria-pressed', g.dataset.val === val));
          const f = val?.startsWith('ruta-') && falt[+val.slice(5)], p = !f && nara.find(x => x.id === val), info = $('#remsinfo');
          if (f) info.innerHTML = `<h2>Km ${R.km(f.fran)} till ${R.km(f.till)}</h2><p>Lagat ${f.lagade.length} ${f.lagade.length === 1 ? 'gång' : 'gånger'}${remsAr ? ' de senaste 5 åren' : ''}.</p><ul>${[...f.lagade].sort((a, b) => b.lagad_datum.localeCompare(a.lagad_datum)).map(l => `<li><a href="${lank('/karta/' + l.id)}" data-lank>${dag(l.lagad_datum)}${l.namn ? ', ' + esc(l.namn) : ''}</a></li>`).join('')}</ul>`;
          else if (p) info.innerHTML = `<h2>${esc(p.namn || T[p.typ][0])}</h2><p>${[p.namn && T[p.typ][0], p.typ === 'arbete' && period(p), ...punkttext(p), K.lage([p.lat, p.lon])].filter(Boolean).map(esc).join('<br>')}</p>${p.beskrivning ? `<p>${esc(p.beskrivning).replace(/\n/g, '<br>')}</p>` : ''}${lankar(p)}`;
          else info.innerHTML = lagade.length ? '<p>Klicka på en symbol eller en färgad ruta.</p>' : '<p>Rutorna får färg när ni markerar vägskador som lagade på kartan. Ni kan även lägga in äldre lagningar, med datumet då de gjordes.</p>';
          const a = $('[data-remsandra]', info); if (a) a.onclick = () => { andraPlats = p.id; ga('/styrelserum-karta'); };
        };
        const rita = () => {
          const grans = new Date(); grans.setFullYear(grans.getFullYear() - remsAr); const fran = remsAr ? grans.toLocaleDateString('sv-SE') : '';
          falt = R.rutor(lagade.filter(p => p.lagad_datum >= fran), langd);
          const d = { over, under, arbeten, falt, langd, esc }; $('#remsa').innerHTML = R.rita(d) + R.rita(d, true);
          $('#remstext').textContent = `Lagningar per 200 meter${remsAr ? ', senaste 5 åren' : ', alla år'}:`;
          const varst = falt.reduce((a, f, i) => f.lagade.length > (a < 0 ? 1 : falt[a].lagade.length) ? i : a, -1); visaVal(varst < 0 ? null : 'ruta-' + varst);
        };
        rita();
        $('#remsar').onchange = () => { remsAr = +$('#remsar').value; rita(); };
        const valj = e => { const g = e.target.closest('.val'); if (g) visaVal(g.dataset.val); };
        $('#remsa').onclick = valj; $('#remsa').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); valj(e); } };
        $('#skrivut').onclick = () => { const s = document.createElement('style'); s.textContent = '@page{size:A4 landscape;margin:12mm}'; document.head.append(s); addEventListener('afterprint', () => s.remove(), { once: true }); print(); };
      }];
    }),
    '/anmal-fel': async () => {
      const v = await vagchef();
      return ['Anmäl fel', `<div class="bredd"><div class="sidhuvud"><h1>Anmäl fel på vägen</h1><p>Potthål, träd, snö, skyltar eller vatten. Anmälan går till styrelsen.</p>${ringrad(v)}</div><form class="panel" id="felform" style="padding-bottom:88px">
        <label>Vad gäller det?<select id="feltyp" required><option value="">Välj</option>${val(FELTYPER)}</select></label>
        <div><label>Var på vägen?<input id="fplats" maxlength="300" placeholder="Till exempel vid infarten till Eriksdal"></label><div class="knappar" style="margin-top:10px"><button type="button" class="knapp liten" id="hamta">Använd min position</button><button type="button" class="knapp liten" id="valjkarta">Välj på kartan</button><button type="button" class="knapp liten" id="taborpos" hidden>Ta bort position</button></div><p class="hjalp" id="posinfo" role="status" style="margin-top:8px"></p><div class="karta liten-karta" id="felkarta" hidden></div></div>
        <label>Beskriv felet<textarea id="fbeskr" rows="5" maxlength="3000" required></textarea></label>
        <div><label>Bilder, högst 3<input id="fbild" type="file" accept="image/*" multiple></label></div>
        <h2>Kontaktuppgifter</h2><p class="hjalp">Frivilligt, men bra om vi behöver fråga något.</p>${kontaktfalt('')}${integritet}
        ${robotkoll}<p class="fel" role="alert"></p><div><button class="knapp gul">Skicka anmälan</button></div></form></div>`, () => {
        let position = null; startaRobotkoll();
        let k = null, nal = null;
        const satt = p => { position = p; osparat = true; $('#taborpos').hidden = !p;
          if (k) { nal?.remove(); nal = null; if (p) { nal = window.L.marker([p.lat, p.lon], { icon: window.KARTA.ikon('arbete'), draggable: true, title: 'Platsen för felet', alt: 'Platsen för felet' }).addTo(k); nal.on('dragend', () => { const l = nal.getLatLng(); satt({ lat: +l.lat.toFixed(6), lon: +l.lng.toFixed(6) }); }); } } };
        const visaPlats = p => { satt(p); $('#posinfo').textContent = ['Platsen är markerad.', window.KARTA.lage([p.lat, p.lon])].filter(Boolean).join(' '); };
        $('#hamta').onclick = () => hamtaPosition($('#posinfo'), p => { satt(p); k?.setView([p.lat, p.lon], 16); });
        $('#taborpos').onclick = () => { satt(null); $('#posinfo').textContent = ''; };
        $('#valjkarta').onclick = () => { const r = $('#felkarta'); r.hidden = !r.hidden; $('#valjkarta').textContent = r.hidden ? 'Välj på kartan' : 'Dölj kartan'; if (r.hidden) return; $('#posinfo').textContent ||= 'Klicka på kartan där felet finns.';
          if (!r.dataset.klar) { r.dataset.klar = 1; medKarta('#felkarta', x => { k = x; if (position) satt(position); k.on('click', e => visaPlats({ lat: +e.latlng.lat.toFixed(6), lon: +e.latlng.lng.toFixed(6) })); }); } };
        formular('#felform', async () => {
          if (!$('#fplats').value.trim() && !position) return 'Beskriv platsen eller markera den på kartan.';
          const filer = [...$('#fbild').files]; if (filer.length > 3) return 'Välj högst 3 bilder.';
          let bilder; try { bilder = await Promise.all(filer.map(f => krymp(f))); } catch { return 'En bild går inte att läsa. Spara den som JPG och försök igen.'; }
          return skickaArende({ typ: 'fel', feltyp: $('#feltyp').value, plats: $('#fplats').value.trim(), ...(position && { position }), beskrivning: $('#fbeskr').value.trim(), ...kontaktdata() }, bilder, 'Tack för din anmälan', 'Styrelsen tar hand om det.');
        });
      }];
    },
    '/dispens': async () => ['Ansök om dispens', `<div class="bredd"><div class="sidhuvud"><h1>Ansök om dispens</h1><p>Under tjällossningen får fordon över 8 tons bruttovikt inte köra på vägen. Måste en tung transport fram ändå ansöker du här. Styrelsen svarar innan transporten får köra.</p><p><a href="${lank('/nyheter/872')}" data-lank>Läs reglerna för tunga transporter</a></p></div><form class="panel" id="dispform" style="padding-bottom:88px">
      <label>Fastighetsbeteckning<input id="dfast" maxlength="120" placeholder="Till exempel Tureholm 3:2" required></label>
      <h2>Transporter</h2><div id="transporter">${transportrad()}</div><div><button type="button" class="knapp liten" id="fler">Lägg till en transport</button></div>
      <label>Varför kan transporten inte vänta?<textarea id="dang" rows="4" maxlength="3000" required></textarea></label><p class="hjalp">Skriv också om den kan köras tidigt på morgonen eller på kvällen, när vägen kan ha frusit igen.</p>
      <h2>Sökande</h2>${kontaktfalt(' required')}
      <label class="kryss"><input type="checkbox" id="dkost" required>Jag står för kostnaden för skador på vägen som transporterna orsakar och rapporterar dem direkt.</label>
      <label class="kryss"><input type="checkbox" id="dbeh" required>Jag äger fastigheten eller har fullmakt från ägaren.</label>
      <p class="hjalp">Vägen besiktigas före och efter dispenstiden.</p>${integritet}${robotkoll}<p class="fel" role="alert"></p><div><button class="knapp gul">Skicka ansökan</button></div></form></div>`, () => {
      const lista = $('#transporter'); startaRobotkoll();
      const rakna = () => { const alla = lista.querySelectorAll('[data-transport]'); alla.forEach((f, i) => { $('legend', f).textContent = 'Transport ' + (i + 1); $('[data-taborttransport]', f).hidden = alla.length === 1; }); $('#fler').hidden = alla.length >= 10; };
      $('#fler').onclick = () => { lista.insertAdjacentHTML('beforeend', transportrad()); rakna(); $('input', lista.lastElementChild).focus(); };
      lista.onclick = e => { const b = e.target.closest('[data-taborttransport]'); if (b) { b.closest('fieldset').remove(); rakna(); } };
      rakna();
      formular('#dispform', async () => skickaArende({ typ: 'dispens', fastighet: $('#dfast').value.trim(), angelagenhet: $('#dang').value.trim(), kostnad: $('#dkost').checked, behorig: $('#dbeh').checked,
        transporter: [...lista.querySelectorAll('[data-transport]')].map(f => Object.fromEntries([...f.querySelectorAll('[data-f]')].map(i => [i.dataset.f, i.value.trim()]))), ...kontaktdata() }, [], 'Ansökan är skickad', 'Transporten får inte köra förrän styrelsen har godkänt den.'));
    }],
    '/vagstatus': () => admin('Vägstatus', async () => {
      const [alla, inl] = await Promise.all([api.lista('vagbegransningar'), api.lista('inlagg')]);
      const slutat = b => b.till && new Date(b.till) <= Date.now(), nu = alla.filter(galler), sedan = alla.filter(b => !slutat(b) && !galler(b)).sort((a, b) => new Date(a.fran) - new Date(b.fran)), forbi = alla.filter(slutat).sort((a, b) => new Date(b.till) - new Date(a.till));
      const andrad = async () => api.spara('vagstatus', { id: (await api.lista('vagstatus'))[0].id, uppdaterad: new Date().toISOString() });
      const namn = b => b.begransningar.map(k => BEGRANSNINGAR[k][0]).join(', ') || b.text;
      const tider = b => slutat(b) ? `Gällde från ${klockslag(b.fran)} till ${klockslag(b.till)}` : galler(b) ? `Aktiverades ${klockslag(b.fran)}. ${b.till ? 'Avaktiveras ' + klockslag(b.till) : 'Gäller tills vidare'}` : `Aktiveras ${klockslag(b.fran)}. ${b.till ? 'Avaktiveras ' + klockslag(b.till) : 'Gäller sedan tills vidare'}${b.visa_innan ? '. Visas redan på skylten' : ''}`;
      const rad = b => `<li><div class="kartrad statusrad"><span>${(b.begransningar.length ? b.begransningar : ['fri']).map(marke).join('')}</span><div><strong>${esc(namn(b))}</strong><small>${tider(b)}${b.text && b.begransningar.length ? '<br>' + esc(b.text) : ''}</small></div></div><div class="knappar">${galler(b) ? `<button class="knapp liten" data-avsluta="${esc(b.id)}">Avaktivera nu</button>` : ''}<button class="knapp liten" data-andra="${esc(b.id)}">Ändra</button>${bortknapp(b.id)}</div></li>`;
      const grupp = (rubrik, l, tomt) => `<h2 style="margin-top:32px">${rubrik}</h2>${l.length ? `<ul class="rader" style="margin-top:4px">${l.map(rad).join('')}</ul>` : `<p>${tomt}</p>`}`;
      return [`<p style="max-width:70ch;margin-bottom:16px">Skylten på startsidan visar det som gäller just nu. Du kan lägga in begränsningar i förväg, så aktiveras och avaktiveras de av sig själva.</p><button class="knapp gul" id="nystatus">Lägg till begränsning</button><div id="sform"></div>
        ${grupp('Gäller nu', nu, 'Ingenting. Skylten visar "Inga begränsningar".')}${grupp('Planerat', sedan, 'Inget planerat.')}${forbi.length ? `<details style="margin-top:32px"><summary><strong>Tidigare (${forbi.length})</strong></summary><ul class="rader" style="margin-top:4px">${forbi.map(rad).join('')}</ul></details>` : ''}`, () => {
        omritning(alla, '/vagstatus');
        const lokal = d => { if (!d) return ''; const t = new Date(d); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
        const oppna = b => {
          if (osparat && !varnad) { varnad = true; besked('Du har ändringar som inte är sparade. Klicka igen för att lämna dem.'); return; }
          osparat = varnad = false;
          const val20 = inl.filter((n, i) => n.publicerad && (i < 20 || n.id === b.nyhet_id));
          $('#sform').innerHTML = `<form class="panel" id="vform" style="margin-top:24px"><h2>${b.id ? 'Ändra begränsning' : 'Ny begränsning'}</h2>
            <div>${Object.entries(BEGRANSNINGAR).map(([k, [n]]) => `<label class="kryss val">${marke(k)}<input type="checkbox" name="b" value="${k}"${b.begransningar.includes(k) ? ' checked' : ''}>${n}</label>`).join('')}</div>
            <div class="par"><label>Aktiveras<input id="vfran" type="datetime-local" max="2099-12-31T23:59" value="${lokal(b.fran)}"></label><label>Avaktiveras<input id="vtill" type="datetime-local" max="2099-12-31T23:59" value="${lokal(b.till)}"></label></div>
            <label class="kryss" id="vinnanrad"><input type="checkbox" id="vinnan"${b.visa_innan ? ' checked' : ''}>Visa på skylten redan innan, under "På gång"</label>
            <p class="hjalp">Lämna "Aktiveras" tomt om det ska gälla direkt, och "Avaktiveras" tomt om det gäller tills vidare. Sluttiden visas på skylten.</p>
            <label>Mer information, frivilligt<input id="vtext" maxlength="300" value="${esc(b.text)}" placeholder="Till exempel Ring vägchefen vid tunga transporter"></label>
            <div><label>Länka till en nyhet, frivilligt<select id="vnyhet"><option value="">Ingen vald</option>${val20.map(n => `<option value="${esc(n.id)}"${n.id === b.nyhet_id ? ' selected' : ''}>${esc(n.titel)} (${dag(n.datum)})</option>`).join('')}</select></label><p class="hjalp" style="margin-top:8px">Väljer du ingen länkar skylten till de vägarbeten som pågår enligt kartan, om "Vägarbete pågår" är ikryssat.</p></div>
            <p class="fel" role="alert"></p><div class="knappar"><button class="knapp gul">Spara</button><button type="button" class="knapp" id="vavbryt">Avbryt</button></div></form>`;
          const innan = () => { $('#vinnanrad').hidden = !($('#vfran').value && new Date($('#vfran').value) > Date.now()); }; $('#vfran').oninput = innan; innan();
          $('#vavbryt').onclick = () => { osparat = false; $('#sform').innerHTML = ''; };
          $('#sform').scrollIntoView({ block: 'start' });
          formular('#vform', async () => {
            const val = [...main.querySelectorAll('[name=b]:checked')].map(i => i.value), text = $('#vtext').value.trim(), f = $('#vfran'), t = $('#vtill');
            if (!val.length && !text) return 'Kryssa i minst en begränsning, eller skriv något under Mer information.';
            if (f.validity.badInput || t.validity.badInput) return 'Fyll i både datum och klockslag.';
            /* Oförändrad tid sparas som den var, med sekunder */
            const tid = (falt, forut) => !falt.value ? null : forut && falt.value === lokal(forut) ? forut : new Date(falt.value).toISOString();
            const fran = tid(f, b.fran) || new Date().toISOString(), till = tid(t, b.till);
            if (till && new Date(till) <= new Date(fran)) return 'Tiden för "Avaktiveras" måste vara efter "Aktiveras".';
            if (till && new Date(till) <= Date.now() && till !== b.till) return 'Tiden för "Avaktiveras" har redan passerat.';
            const ny = await api.spara('vagbegransningar', { ...(b.id && { id: b.id }), begransningar: val, text, nyhet_id: $('#vnyhet').value || null, fran, till, visa_innan: $('#vinnan').checked && new Date(fran) > Date.now() });
            await andrad(); osparat = false; besked(galler(ny) ? 'Sparat. Det syns på startsidan nu.' : slutat(ny) ? 'Sparat.' : `Sparat. Det aktiveras ${klockslag(fran)}${ny.visa_innan ? ' och visas redan nu under På gång' : ''}.`); visa();
          });
        };
        $('#nystatus').onclick = () => oppna({ begransningar: [], text: '', nyhet_id: null, fran: null, till: null });
        main.querySelectorAll('[data-andra]').forEach(k => { k.onclick = () => oppna(alla.find(x => x.id === k.dataset.andra)); });
        main.querySelectorAll('[data-avsluta]').forEach(k => { k.onclick = async () => { k.disabled = true; try { await api.spara('vagbegransningar', { id: k.dataset.avsluta, till: new Date().toISOString() }); await andrad(); besked('Begränsningen är avaktiverad.'); visa(true); } catch (e) { k.disabled = false; besked(felText(e)); } }; });
        bortknappar(async id => { await api.taBort('vagbegransningar', id); await andrad(); besked('Begränsningen är borttagen.'); });
      }];
    }),
    '/arenden': () => admin('Ärenden', async () => {
      const [alla, paKarta] = await Promise.all([api.lista('arenden'), api.lista('risktrad')]);
      const datum = d => new Date(d).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' });
      const rubrik = a => a.typ === 'fel' ? a.uppgifter.feltyp : 'Dispens för ' + a.uppgifter.fastighet;
      const rad = (n, v) => v ? `<dt>${n}</dt><dd>${v}</dd>` : '';
      const flera = v => esc(v).replace(/\n/g, '<br>');
      const karta = p => p ? `<a href="https://www.openstreetmap.org/?mlat=${+p.lat}&amp;mlon=${+p.lon}#map=17/${+p.lat}/${+p.lon}" target="_blank" rel="noopener">Visa på karta</a>` : '';
      const kort = a => { const u = a.uppgifter; return `<details class="arende" data-id="${esc(a.id)}"><summary><span class="skylt ${{ ny: 'varning', pagar: '', }[a.status] ?? 'regler'}">${STATUS[a.status]}</span><strong>${a.nummer}. ${esc(rubrik(a))}</strong><small>${datum(a.skapad)}</small></summary><div class="innehall">
        <dl>${a.typ === 'fel' ? rad('Plats', esc(u.plats)) + rad('Position', u.position ? `${window.KARTA.lage([u.position.lat, u.position.lon])} ${karta(u.position)}` : '') + rad('Beskrivning', flera(u.beskrivning)) : rad('Fastighet', esc(u.fastighet)) + rad('Varför nu', flera(u.angelagenhet)) + u.transporter.map((t, i) => rad('Transport ' + (i + 1), `${esc(datum(t.tid))}<br>${esc(t.bolag)}, ${esc(t.regnr || 'regnr saknas')}<br>${esc(t.fordon)}, ${esc(t.vikt)} ton, ${esc(t.axlar)} axlar<br>Last: ${esc(t.last)}`)).join('')}
        ${rad('Från', [esc(a.namn), a.telefon && `<a href="${tel(a.telefon)}">${esc(a.telefon)}</a>`, a.epost && `<a href="mailto:${esc(encodeURIComponent(a.epost).replace('%40', '@'))}?subject=${encodeURIComponent(`Ärende ${a.nummer}: ${rubrik(a)}`)}">${esc(a.epost)}</a>`].filter(Boolean).join('<br>') || 'Anonym')}</dl>
        <div class="arendebilder"></div><form class="panel"><label>Status<select data-status>${(a.typ === 'fel' ? ['ny', 'pagar', 'klar'] : ['ny', 'pagar', 'beviljad', 'avslagen', 'klar']).map(s => `<option value="${s}"${s === a.status ? ' selected' : ''}>${STATUS[s]}</option>`).join('')}</select></label><label>Anteckning för styrelsen<textarea data-ant rows="3">${esc(a.anteckning)}</textarea></label><div class="knappar"><button class="knapp gul">Spara</button>${a.typ === 'fel' && KARTTYP[u.feltyp] ? paKarta.some(p => p.arende_id === a.id) ? `<a class="knapp liten" href="${lank('/karta/' + paKarta.find(p => p.arende_id === a.id).id)}" data-lank>Visa på kartan</a>` : '<button type="button" class="knapp liten" data-tillkarta>Lägg till på kartan</button>' : ''}${bortknapp(a.id)}</div></form></div></details>`; };
      return [`<label class="smal" style="margin-bottom:20px">Visa<select id="avisa"><option value="oppna">Öppna ärenden</option><option value="fel">Alla felanmälningar</option><option value="dispens">Alla dispenser</option><option value="alla">Alla ärenden</option></select></label><div id="alista"></div><p class="hjalp" style="margin-top:20px">Ärenden innehåller personuppgifter. Ta bort dem när de inte behövs längre.</p>`, () => {
        const rita = () => { const f = $('#avisa').value, urval = alla.filter(a => f === 'alla' || (f === 'oppna' ? OPPNA.includes(a.status) : a.typ === f));
          $('#alista').innerHTML = urval.map(kort).join('') || '<p class="tomt">Inga ärenden här just nu.</p>';
          main.querySelectorAll('.arende').forEach(d => { const a = alla.find(x => x.id === d.dataset.id);
            d.ontoggle = async () => { const b = $('.arendebilder', d); if (!d.open || b.dataset.klar || !a.bilder.length) return; b.dataset.klar = 1;
              try { b.innerHTML = (await api.hemligaBilder('arenden', a.bilder)).map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Bild ${i + 1} till ärende ${a.nummer}"></a>`).join(''); } catch (e) { console.error(e); b.textContent = 'Bilderna kunde inte laddas.'; } };
            const till = $('[data-tillkarta]', d); if (till) till.onclick = async () => {
              till.disabled = true; const u = a.uppgifter, q = u.position, inom = q && q.lat > 58.7 && q.lat < 59.1 && q.lon > 17.2 && q.lon < 17.8; let filer = [];
              try { filer = await Promise.all((await api.hemligaBilder('arenden', a.bilder)).map(async (x, i) => { const s = await fetch(x); if (!s.ok) throw new Error('bild ' + s.status); return new File([await s.blob()], `bild${i}.jpg`, { type: 'image/jpeg' }); })); }
              catch (e) { console.error(e); besked('Bilderna kunde inte hämtas och följer inte med.'); }
              franArende = { typ: KARTTYP[u.feltyp], namn: (u.plats || '').slice(0, 120), beskrivning: u.beskrivning.slice(0, 1000), arende_id: a.id, filer, ...(inom && { lat: q.lat, lon: q.lon }) }; ga('/styrelserum-karta');
            };
            $('form', d).onsubmit = async e => { e.preventDefault(); try { const status = $('[data-status]', d).value, anteckning = $('[data-ant]', d).value.trim(); await api.spara('arenden', { id: a.id, status, anteckning }); Object.assign(a, { status, anteckning }); besked(`Ärende ${a.nummer} är sparat.`); rita(); raknaNya(); } catch (x) { console.error(x); besked(felText(x)); } }; });
          bortknappar(async id => { const a = alla.find(x => x.id === id); await api.taBort('arenden', id); if (a.bilder.length) await api.taBortFil('arenden', a.bilder).catch(e => console.error(e)); besked('Ärendet är borttaget.'); }); };
        $('#avisa').onchange = rita; rita();
      }];
    }),
    '/logga-in': async () => {
      if (api.anvandare()) { ga('/styrelserum'); return null; }
      return ['Logga in', `<div class="bredd"><div class="sidhuvud"><h1>Logga in</h1><p>${api.demo ? 'I förhandsvisningen behövs inget lösenord. Tryck på knappen för att prova som styrelsen.' : 'För styrelsen. Logga in för att skriva inlägg och ladda upp dokument.'}</p></div><form class="panel smal" id="inlogg" style="padding-bottom:88px">${api.demo ? '' : '<label>E-postadress<input id="epost" type="email" autocomplete="username" required></label><label>Lösenord<input id="losen" type="password" autocomplete="current-password" required></label>'}<p class="fel" role="alert"></p><div><button class="knapp gul">${api.demo ? 'Prova som styrelsen' : 'Logga in'}</button></div></form></div>`,
        () => formular('#inlogg', async () => { await api.loggaIn($('#epost')?.value.trim(), $('#losen')?.value); ga('/styrelserum'); })];
    },
    '/styrelserum': () => admin('Nyheter', async () => {
      const alla = await api.lista('inlagg');
      return [`<a class="knapp gul" href="${lank('/nytt-inlagg')}" data-lank>Skriv nyhet</a><ul class="rader">${alla.map(p => `<li><div><strong>${esc(p.titel)}</strong><small>${dag(p.datum)}, ${esc(p.kategori)}${p.publicerad ? '' : ', utkast'}${p.fast ? ', visas överst' : ''}</small></div><div class="knappar"><a class="knapp liten" href="${lank('/styrelserum/' + p.slug)}" data-lank>Ändra</a>${bortknapp(p.id)}</div></li>`).join('')}</ul>`,
        () => bortknappar(async id => {
          const bilder = p => [...p.innehall.matchAll(/\/public\/bilder\/([\w/.-]+)/g)].map(m => m[1]);
          const kvar = new Set(alla.filter(p => p.id !== id).flatMap(bilder)), bort = bilder(alla.find(p => p.id === id)).filter(b => !kvar.has(b));
          await api.taBort('inlagg', id);
          for (const b of bort) await api.taBortFil('bilder', b).catch(e => console.error(e));
          besked('Nyheten är borttagen.'); })];
    }),
    '/styrelserum-dokument': () => admin('Dokument', async () => {
      const alla = await api.lista('dokument');
      const pil = (d, steg, av) => `<button type="button" class="knapp liten pil" data-flytta="${esc(d.id)}" data-steg="${steg}" aria-label="Flytta ${steg < 0 ? 'upp' : 'ner'} ${esc(d.titel)}" title="Flytta ${steg < 0 ? 'upp' : 'ner'}"${av ? ' disabled' : ''}>${window.ikon(steg < 0 ? 'upp' : 'ner')}</button>`;
      const rader = () => alla.map((d, i) => `${i === DOK_START ? '<li class="grans">Härunder: visas bara på sidan Dokument</li>' : ''}<li><div><strong>${esc(d.titel)}</strong><small>${dag(d.datum)}, ${esc(d.kategori)}, ${esc(d.filnamn)}</small></div><div class="knappar">${pil(d, -1, !i)}${pil(d, 1, i === alla.length - 1)}${bortknapp(d.id)}</div></li>`).join('') || '<li>Inga dokument än.</li>';
      return [`<a class="knapp gul" href="${lank('/nytt-dokument')}" data-lank>Ladda upp dokument</a>${alla.length > 1 ? '<p class="hjalp" style="margin-top:16px;max-width:70ch">De fem översta visas på startsidan, i den här ordningen. Flytta med pilarna, det sparas direkt. Sidan Dokument är fortfarande uppdelad efter typ.</p>' : ''}<ul class="rader" id="doklista">${rader()}</ul>`, () => {
        const ul = $('#doklista');
        /* Flyttningarna sparas i tur och ordning, så att snabba klick inte krockar */
        let ko = Promise.resolve(), fel = false;
        const koppla = () => {
          bortknappar(async id => { await ko; const d = alla.find(x => x.id === id); await api.taBort('dokument', id); await api.taBortFil('dokument', d.sokvag); besked('Dokumentet är borttaget.'); });
          ul.querySelectorAll('[data-flytta]').forEach(b => { b.onclick = () => {
            const { flytta: id, steg } = b.dataset, i = alla.findIndex(d => d.id === id), till = i + +steg;
            if (till < 0 || till >= alla.length) return;
            alla.splice(till, 0, ...alla.splice(i, 1));
            const andrade = alla.map((d, n) => [d, (n + 1) * 10]).filter(([d, o]) => d.ordning !== o).map(([d, o]) => { d.ordning = o; return { id: d.id, ordning: o }; });
            ul.innerHTML = rader(); koppla();
            const knappar = [...ul.querySelectorAll('[data-flytta]')].filter(k => k.dataset.flytta === id);
            (knappar.find(k => k.dataset.steg === steg && !k.disabled) || knappar.find(k => !k.disabled))?.focus();
            ko = ko.then(async () => { if (fel) return; for (const r of andrade) await api.spara('dokument', r); besked('Ordningen är sparad.'); })
              .catch(e => { if (fel) return; fel = true; besked('Ordningen sparades inte. ' + felText(e)); if (nuvarande() === '/styrelserum-dokument') visa(true); });
          }; });
        };
        koppla();
      }];
    }),
    '/styrelserum-fortroendevalda': () => admin('Förtroendevalda', async () => {
      const alla = await api.lista('personer');
      return [`<button class="knapp gul" id="nyperson">Lägg till person</button><div id="personform"></div><ul class="rader">${alla.map(p => `<li><div><strong>${esc(p.namn)}</strong><small>${esc(p.roll)}</small></div><div class="knappar"><button class="knapp liten" data-andra="${esc(p.id)}">Ändra</button>${bortknapp(p.id)}</div></li>`).join('')}</ul>`, () => {
        $('#nyperson').onclick = () => personform({ grupp: 'Styrelse', ordning: Math.max(0, ...alla.map(p => p.ordning)) + 10 });
        main.querySelectorAll('[data-andra]').forEach(b => { b.onclick = () => personform(alla.find(p => p.id === b.dataset.andra)); });
        bortknappar(async id => { await api.taBort('personer', id); besked('Personen är borttagen.'); });
      }];
    }),
    '/konto': () => admin('Konto', async () => [`<p style="margin-bottom:20px">Inloggad som ${esc(api.anvandare().epost)}.</p><form class="panel smal" id="byt"><label>Nytt lösenord<input id="nytt" type="password" autocomplete="new-password" minlength="10" required></label><p class="hjalp">Minst 10 tecken.</p><p class="fel" role="alert"></p><div class="knappar"><button class="knapp gul">Byt lösenord</button><button type="button" class="knapp" id="ut">Logga ut</button></div></form>`, () => {
      formular('#byt', async () => { await api.bytLosenord($('#nytt').value); $('#byt').reset(); osparat = false; besked('Lösenordet är bytt.'); });
      $('#ut').onclick = loggaUt;
    }]),
    '/nytt-inlagg': () => admin('Nyheter', () => inlaggsform({ titel: '', kategori: 'Information', innehall: '', datum: idag(), publicerad: true, fast: false })),
    '/nytt-dokument': () => admin('Dokument', async () => [`<h2 style="margin-bottom:20px">Ladda upp dokument</h2><form class="panel" id="dokform">
      <label>Fil<input id="dokfil" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" required></label><p class="hjalp">PDF, Word, Excel eller bild, högst 25 MB. Dokumentet blir synligt för alla som besöker sidan.</p>
      <label>Titel<input id="doktitel" maxlength="200" required></label>
      <div class="par"><label>Typ<select id="doktyp">${val(DOKTYPER, 'Årsmöte')}</select></label><label>Datum<input id="dokdatum" type="date" value="${idag()}" required></label></div>
      <p class="fel" role="alert"></p><div class="knappar"><button class="knapp gul">Ladda upp</button><a class="knapp" href="${lank('/styrelserum-dokument')}" data-lank>Avbryt</a></div></form>`, () => {
      $('#dokfil').onchange = e => { const f = e.target.files[0]; if (f && !$('#doktitel').value) $('#doktitel').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '); };
      formular('#dokform', async () => {
        const f = $('#dokfil').files[0], a = f.name.split('.').pop().toLowerCase();
        if (!FILTYPER[a]) return 'Filtypen går inte att ladda upp. Spara om den som PDF och försök igen.';
        if (f.size > 26214400) return 'Filen är större än 25 MB. Spara en mindre version och försök igen.';
        const { sokvag } = await api.laddaUpp('dokument', new File([f], 'fil.' + a, { type: FILTYPER[a] }), a);
        try {
          await api.spara('dokument', { titel: $('#doktitel').value.trim(), kategori: $('#doktyp').value, datum: $('#dokdatum').value, sokvag, filnamn: f.name, storlek: f.size, ordning: Math.min(10, ...(await api.lista('dokument')).map(d => d.ordning)) - 10 });
        } catch (e) { await api.taBortFil('dokument', sokvag).catch(() => {}); throw e; }
        osparat = false; besked('Dokumentet är uppladdat.'); ga('/dokument');
      });
    }]),
  };

  const val = (lista, nu) => lista.map(k => `<option${k === nu ? ' selected' : ''}>${k}</option>`).join('');
  const bortknapp = id => `<button type="button" class="knapp liten fara" data-bort="${esc(id)}">Ta bort</button>`;
  const bortknappar = gor => main.querySelectorAll('[data-bort]').forEach(b => { b.onclick = async () => {
    if (!b.classList.contains('saker')) { b.classList.add('saker'); b.textContent = 'Ja, ta bort'; setTimeout(() => { b.classList.remove('saker'); b.textContent = 'Ta bort'; }, 4000); return; }
    b.disabled = true;
    try { await gor(b.dataset.bort); visa(true); } catch (e) { b.disabled = false; besked(felText(e)); }
  }; });
  const formular = (sel, gor) => {
    const f = $(sel), fel = $('.fel', f);
    f.addEventListener('input', () => { osparat = true; varnad = false; });
    f.onsubmit = async e => {
      e.preventDefault();
      const knappar = f.querySelectorAll('button'); knappar.forEach(k => { k.disabled = true; }); fel.textContent = '';
      if (sel === '#inlogg') osparat = false;
      try { const m = await gor(e.submitter); if (m) fel.textContent = m; } catch (x) { console.error(x); fel.textContent = felText(x); }
      knappar.forEach(k => { k.disabled = false; });
    };
  };

  /* Krymper bilder i webbläsaren så att mobilfoton inte blir tunga */
  const krymp = async (f, max = 1600) => {
    const b = await createImageBitmap(f), k = Math.min(1, max / Math.max(b.width, b.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * k), height: Math.round(b.height * k) });
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    return new File([await new Promise(r => c.toBlob(r, 'image/jpeg', .86))], 'bild.jpg', { type: 'image/jpeg' });
  };

  const personform = p => {
    osparat = false;
    $('#personform').innerHTML = `<form class="panel" id="pform" style="margin-top:28px"><h2>${p.id ? 'Ändra ' + esc(p.namn) : 'Ny person'}</h2>
      <div class="par"><label>Namn<input id="pnamn" value="${esc(p.namn)}" maxlength="120" required></label><label>Uppdrag<input id="proll" value="${esc(p.roll)}" placeholder="Till exempel Ledamot"></label>
      <label>Telefon<input id="ptel" type="tel" value="${esc(p.telefon)}"></label><label>E-post<input id="pepost" type="email" value="${esc(p.epost)}"></label>
      <label>Grupp<select id="pgrupp">${val(GRUPPER, p.grupp)}</select></label><label>Plats i listan<input id="pordning" type="number" value="${esc(p.ordning)}" required></label></div>
      <label>${p.bild ? 'Byt bild' : 'Bild'}<input id="pbild" type="file" accept="image/*"></label>
      <p class="fel" role="alert"></p><div class="knappar"><button class="knapp gul">Spara</button><button type="button" class="knapp" id="pavbryt">Avbryt</button></div></form>`;
    $('#pavbryt').onclick = () => { osparat = false; $('#personform').innerHTML = ''; };
    formular('#pform', async () => {
      const f = $('#pbild').files[0];
      const url = f ? (await api.laddaUpp('bilder', await krymp(f, 800), 'jpg')).url : p.bild || '';
      await api.spara('personer', { ...(p.id && { id: p.id }), namn: $('#pnamn').value.trim(), roll: $('#proll').value.trim(), telefon: $('#ptel').value.trim(), epost: $('#pepost').value.trim(), grupp: $('#pgrupp').value, ordning: +$('#pordning').value, bild: url });
      osparat = false; besked('Uppgifterna är sparade.'); visa(true);
    });
    $('#pnamn').focus(); $('#personform').scrollIntoView({ block: 'start' });
  };

  const inlaggsform = async p => { const arbeten = (await api.lista('kartpunkter')).filter(a => a.typ === 'arbete' && (aktuell(a) || a.id === p.arbete_id)); return [`<h2 style="margin-bottom:20px">${p.id ? 'Ändra nyhet' : 'Skriv nyhet'}</h2><form class="panel" id="inform">
    <label>Rubrik<input id="titel" value="${esc(p.titel)}" maxlength="200" required></label>
    <div class="par"><label>Ämne<select id="kategori">${val(KATEGORIER, p.kategori)}</select></label><label>Datum<input id="datum" type="date" value="${esc(p.datum)}" required></label></div>
    <div><label id="textetikett">Text</label><div class="verktyg" role="group" aria-label="Formatera texten">
      ${[['bold', '<b>Fet</b>'], ['italic', '<i>Kursiv</i>'], ['h2', 'Rubrik'], ['insertUnorderedList', 'Punktlista'], ['insertOrderedList', 'Numrerad lista'], ['lank', 'Länk'], ['bild', 'Bild'], ['undo', 'Ångra'], ['redo', 'Gör om'], ['rensa', 'Ta bort formatering']].map(([k, n]) => `<button type="button" data-kom="${k}">${n}</button>`).join('')}
      <div class="lankrad" id="lankrad" hidden><input id="lankadress" aria-label="Länkadress" placeholder="https://"><button type="button" class="knapp liten" id="lankok">Lägg in länk</button></div>
      <div class="lankrad" id="bildrad" hidden><input id="bildtext" aria-label="Beskriv bilden" placeholder="Beskriv bilden för den som inte ser den"><button type="button" class="knapp liten" id="bildok">Välj bild</button></div>
      <input type="file" id="bildfil" accept="image/*" hidden></div>
      <div class="redigera text" id="text" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="textetikett">${ren(p.innehall)}</div></div>
    <div><label>Vägarbete på kartan, frivilligt<select id="arbete"><option value="">Inget</option>${arbeten.map(a => `<option value="${esc(a.id)}"${a.id === p.arbete_id ? ' selected' : ''}>${esc([a.namn || 'Vägarbete', period(a), window.KARTA.lage([a.lat, a.lon])].filter(Boolean).join(', '))}</option>`).join('')}</select></label>
      <p class="hjalp" style="margin-top:8px">Nyheten får en karta som visar var arbetet är. Finns det inte i listan? <a href="${lank('/styrelserum-karta')}" target="_blank">Lägg in det på kartan</a> och tryck sedan på <button type="button" class="textknapp" id="hamtaarb">uppdatera listan</button>.</p></div>
    <label class="kryss"><input type="checkbox" id="fast"${p.fast ? ' checked' : ''}>Visa överst på startsidan</label>
    <p class="fel" role="alert"></p><div class="knappar"><button class="knapp gul" value="publicera">${p.id && p.publicerad ? 'Spara ändringar' : 'Publicera'}</button><button class="knapp" value="utkast">${p.id && p.publicerad ? 'Avpublicera' : 'Spara utkast'}</button><a class="knapp" href="${lank('/styrelserum')}" data-lank>Avbryt</a></div></form>`, () => {
    const t = $('#text'); let omrade = null;
    $('#hamtaarb').onclick = async () => { const s = $('#arbete'), nu = s.value; try { const nya = (await api.lista('kartpunkter')).filter(a => a.typ === 'arbete' && aktuell(a) && ![...s.options].some(o => o.value === a.id));
      nya.forEach(a => s.add(new Option([a.namn || 'Vägarbete', period(a), window.KARTA.lage([a.lat, a.lon])].filter(Boolean).join(', '), a.id))); s.value = nya.length ? nya.at(-1).id : nu; besked(nya.length ? 'Listan är uppdaterad.' : 'Det finns inga nya vägarbeten.'); } catch (e) { console.error(e); besked(felText(e)); } };
    $('#arbete').onchange = () => { if ($('#arbete').value && $('#kategori').value === 'Information') $('#kategori').value = 'Vägarbete'; };
    const minns = () => { const s = getSelection(); if (s.rangeCount && t.contains(s.anchorNode)) omrade = s.getRangeAt(0).cloneRange(); };
    const tillbaka = () => { t.focus(); const s = getSelection(); if (omrade) { s.removeAllRanges(); s.addRange(omrade); } else { s.selectAllChildren(t); s.collapseToEnd(); } };
    const visaLage = () => { if (!t.isConnected) return document.removeEventListener('selectionchange', visaLage);
      const inne = t.contains(getSelection().anchorNode);
      main.querySelectorAll('[data-kom=bold],[data-kom=italic],[data-kom=h2],[data-kom^=insert]').forEach(b => { const k = b.dataset.kom;
        b.setAttribute('aria-pressed', String(inne && (k === 'h2' ? document.queryCommandValue('formatBlock') === 'h2' : document.queryCommandState(k)))); }); };
    document.addEventListener('selectionchange', visaLage);
    const kor = (k, v) => { document.execCommand(k, false, v); osparat = true; minns(); };
    document.execCommand('defaultParagraphSeparator', false, 'p');
    t.addEventListener('keyup', minns); t.addEventListener('mouseup', minns); t.addEventListener('blur', minns);
    t.addEventListener('paste', e => { e.preventDefault(); const h = e.clipboardData.getData('text/html'), x = e.clipboardData.getData('text/plain');
      kor('insertHTML', h ? DOMPurify.sanitize(h, { ALLOWED_TAGS: TAGGAR.filter(g => g !== 'img' && g !== 'div'), ALLOWED_ATTR: ['href'] }) : esc(x).split(/\n{2,}/).map(s => x.includes('\n\n') ? `<p>${s.replace(/\n/g, '<br>')}</p>` : s.replace(/\n/g, '<br>')).join('')); });
    main.querySelectorAll('[data-kom]').forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => {
      const k = b.dataset.kom;
      if (k === 'bild') { minns(); const r = $('#bildrad'); $('#lankrad').hidden = true; r.hidden = !r.hidden; if (!r.hidden) $('#bildtext').focus(); }
      else if (k === 'lank') { minns(); const r = $('#lankrad'); $('#bildrad').hidden = true; r.hidden = !r.hidden; if (!r.hidden) $('#lankadress').focus(); }
      else { tillbaka(); if (k === 'h2') kor('formatBlock', document.queryCommandValue('formatBlock') === 'h2' ? 'p' : 'h2'); else if (k === 'rensa') { kor('removeFormat'); kor('unlink'); if (document.queryCommandValue('formatBlock') === 'h2') kor('formatBlock', 'p'); } else kor(k); visaLage(); }
    }; });
    const laggLank = () => {
      let u = $('#lankadress').value.trim(); if (!u) return;
      if (/^[^\s@/]+@[^\s@/]+$/.test(u)) u = 'mailto:' + u; else if (!/^(https?:|mailto:|tel:|\/)/.test(u)) u = 'https://' + u;
      tillbaka(); if (getSelection().isCollapsed) kor('insertHTML', `<a href="${esc(u)}">${esc(u.replace(/^mailto:/, ''))}</a>`); else kor('createLink', u);
      $('#lankadress').value = ''; $('#lankrad').hidden = true;
    };
    $('#lankok').onclick = laggLank; $('#lankadress').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); laggLank(); } };
    $('#bildok').onclick = () => $('#bildfil').click(); $('#bildtext').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#bildfil').click(); } };
    $('#bildfil').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; besked('Laddar upp bilden.');
      try { const { url } = await api.laddaUpp('bilder', await krymp(f), 'jpg'); tillbaka(); kor('insertHTML', `<p><img src="${esc(url)}" alt="${esc($('#bildtext').value.trim())}"></p><p><br></p>`); $('#bildtext').value = ''; $('#bildrad').hidden = true; besked('Bilden är inlagd.'); }
      catch (x) { console.error(x); besked(x.name === 'InvalidStateError' ? 'Bilden går inte att läsa. Spara den som JPG och försök igen.' : felText(x)); } };
    formular('#inform', async knapp => {
      const innehall = stycka(ren(t.innerHTML)).replaceAll('src="img/', 'src="/img/');
      if (!somText(innehall) && !/<img/.test(innehall)) return 'Skriv en text innan du sparar.';
      let slug = p.slug;
      if (!slug) { const tagna = new Set((await api.lista('inlagg')).map(x => x.slug)), bas = slugga($('#titel').value); slug = bas; for (let i = 2; tagna.has(slug); i++) slug = bas + '-' + i; }
      const publicerad = knapp?.value !== 'utkast';
      await api.spara('inlagg', { ...(p.id && { id: p.id }), slug, titel: $('#titel').value.trim(), kategori: $('#kategori').value, datum: $('#datum').value, innehall, publicerad, fast: $('#fast').checked, arbete_id: $('#arbete').value || null });
      osparat = false; besked(publicerad ? 'Nyheten är publicerad.' : 'Utkastet är sparat. Bara inloggade ser det.'); ga(publicerad ? '/nyheter/' + slug : '/styrelserum');
    });
  }]; };

  const admin = async (flik, bygg) => {
    if (!api.anvandare()) { ga('/logga-in'); return null; }
    const [html, efter] = await bygg();
    const flikar = [['Nyheter', '/styrelserum', '/nyheter'], ['Ärenden', '/arenden', 'arenden'], ['Vägstatus', '/vagstatus', 'vagstatus'], ['Karta', '/styrelserum-karta', 'plats'], ['Vägremsan', '/styrelserum-vagremsan', 'vag'], ['Dokument', '/styrelserum-dokument', '/dokument'], ['Förtroendevalda', '/styrelserum-fortroendevalda', '/fortroendevalda'], ['Konto', '/konto', 'konto']];
    return ['Styrelserum', `<div class="bredd" style="padding-bottom:88px"><div class="sidhuvud"><h1>Styrelserum</h1></div><nav class="flikar" aria-label="Styrelserum">${flikar.map(([n, v, i]) => `<a href="${lank(v)}" data-lank${n === flik ? ' aria-current="page"' : ''}>${window.ikon(i)}${n}</a>`).join('')}</nav>${html}</div>`, efter];
  };
  const saknas = () => ['Sidan finns inte', `<div class="bredd"><div class="sidhuvud"><h1>Sidan finns inte</h1><p>Den kan ha flyttats eller tagits bort. <a href="${lank('/nyheter')}" data-lank>Sök bland nyheterna</a> eller <a href="${lank('/')}" data-lank>gå till startsidan</a>.</p></div></div>`];
  const artikel = async slug => {
    const p = (await api.lista('inlagg')).find(x => x.slug === slug);
    if (!p) return saknas();
    const arb = p.arbete_id && (await api.lista('kartpunkter').catch(() => [])).find(a => a.id === p.arbete_id);
    return [p.titel, `<article class="bredd artikel"><a href="${lank('/nyheter')}" data-lank>Alla nyheter</a><div class="meta">${skylt(p.kategori)}${p.publicerad ? '' : '<span class="skylt utkast">Utkast</span>'}<time datetime="${esc(p.datum)}">${dag(p.datum)}</time>${api.anvandare() ? `<a href="${lank('/styrelserum/' + p.slug)}" data-lank>Ändra nyheten</a>` : ''}</div><h1>${esc(p.titel)}</h1><div class="text">${stycka(ren(p.innehall))}</div>${arb ? `<section class="arbetskarta"><h2>${esc(arb.namn || 'Här är vägarbetet')}</h2><p>${esc([period(arb) + (aktuell(arb) ? '' : ', avslutat'), window.KARTA.lage([arb.lat, arb.lon])].filter(Boolean).join('. '))}</p><div class="karta liten-karta" id="arbetskarta"></div>${aktuell(arb) ? `<p><a href="${lank('/karta/' + arb.id)}" data-lank>Visa på stora kartan</a></p>` : ''}</section>` : ''}</article>`,
      arb && (() => medKarta('#arbetskarta', k => { const L = window.L, linje = arb.till_lat ? window.KARTA.stracka([arb.lat, arb.lon], [arb.till_lat, arb.till_lon]) : [[arb.lat, arb.lon]]; ritaPunkt(arb).forEach(x => x.addTo(k)); k.fitBounds(L.latLngBounds(linje), { padding: [60, 60], maxZoom: 15, animate: false }); }))];
  };

  /* Antal nya ärenden visas vid Styrelserum och Ärenden */
  const raknaNya = async () => {
    if (!api.anvandare()) return;
    try { const n = (await api.lista('arenden')).filter(a => a.status === 'ny').length;
      document.querySelectorAll(`#meny a[href="${lank('/styrelserum')}"], .flikar a[href="${lank('/arenden')}"]`).forEach(a => { $('.antal', a)?.remove(); if (n) ($('i', a) || a).insertAdjacentHTML('beforeend', ` <span class="antal" title="${n} nya ärenden">${n}</span>`); });
    } catch (e) { console.error(e); }
  };
  /* Medlemmarnas fakturor och uppgifter finns hos Vägfas */
  const MINA_SIDOR = 'https://app.vagfas.se/';
  const ramen = vag => {
    const punkter = [['Nyheter', '/nyheter'], ['Dokument', '/dokument'], ['Karta', '/karta'], ['Förtroendevalda', '/fortroendevalda'], ['Anmäl fel', '/anmal-fel'], ['Mina sidor (Vägfas)', MINA_SIDOR], api.anvandare() ? ['Styrelserum', '/styrelserum'] : ['Logga in (styrelse)', '/logga-in']];
    const har = v => vag === v || vag.startsWith(v + '/') || (v === '/styrelserum' && /^\/(styrelserum|nytt|konto|arenden|vagstatus)/.test(vag));
    const ut = v => v === MINA_SIDOR, till = v => ut(v) ? `href="${v}" target="_blank" rel="noopener" title="Öppnas hos Vägfas i en ny flik"` : `href="${lank(v)}" data-lank`;
    $('#meny').innerHTML = punkter.map(([n, v]) => `<a ${till(v)}${har(v) ? ' aria-current="page"' : ''}${v === '/anmal-fel' ? ' class="varna"' : ''}><i>${window.ikon(ut(v) ? 'konto' : v)}</i><span>${n.replace(/ (\(.+\))/, ' <span class="delrad">$1</span>')}</span></a>`).join('') + (api.anvandare() ? `<button type="button" class="tyst" data-loggaut><i>${window.ikon('ut')}</i>Logga ut</button>` : '');
    $('.namn').href = lank('/');
    $('#fot').innerHTML = `<div><h2>Åshorns Samfällighetsförening</h2><p>Förvaltar Åshornsvägen, Trosa Tureholm ga:24.</p></div><div><h2>Kontakt</h2><p><a href="mailto:info@ashorn.se">info@ashorn.se</a></p></div><ul>${punkter.map(([n, v]) => `<li><a ${till(v)}>${n}</a></li>`).join('')}</ul>`;
    raknaNya();
  };
  const loggaUt = async () => {
    if (osparat && !varnad) { varnad = true; besked('Du har ändringar som inte är sparade. Klicka igen för att logga ut.'); return; }
    osparat = false;
    try { await api.loggaUt(); besked('Du är utloggad.'); ga('/'); } catch (e) { console.error(e); besked('Det gick inte att logga ut. Försök igen.'); }
  };
  let omgang = 0;
  const visa = async (stanna = false) => {
    const min = ++omgang, vag = nuvarande(); osparat = varnad = false;
    let ut;
    try {
      const m = vag.match(/^\/(nyheter|styrelserum|karta)\/(.+)$/);
      if (m && m[1] === 'nyheter') ut = await artikel(m[2]);
      else if (m && m[1] === 'karta') ut = await sidor['/karta'](m[2]);
      else if (m) { ut = await admin('Nyheter', async () => { const p = (await api.lista('inlagg')).find(x => x.slug === m[2]); return p ? inlaggsform(p) : ['<p class="tomt">Inlägget finns inte längre.</p>']; }); }
      else ut = sidor[vag] ? await sidor[vag]() : saknas();
    } catch (e) { console.error(e); ut = ['Fel', '<div class="bredd"><div class="sidhuvud"><h1>Sidan kunde inte laddas</h1><p>Kontrollera uppkopplingen och ladda om sidan.</p></div></div>']; }
    if (!ut || min !== omgang) return;
    const [titel, html, efter] = ut;
    document.title = titel ? titel + ' | Åshorns Samfällighetsförening' : 'Åshorns Samfällighetsförening';
    main.innerHTML = html; ramen(vag); efter?.();
    if (stanna !== true) { scrollTo(0, 0); if (visa.klar) main.focus({ preventScroll: true }); }
    visa.klar = true;
  };

  /* Hopp inom sidan. Vanliga #-länkar går inte att använda, de tolkas som sidor i förhandsvisningen */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-avsnitt]'), mal = a && document.getElementById(a.dataset.avsnitt);
    if (!mal || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); mal.focus({ preventScroll: true });
    mal.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-hoppa]')) { e.preventDefault(); main.focus(); return; }
    if (e.target.closest('[data-loggaut]')) { loggaUt(); return; }
    const a = e.target.closest('a[data-lank]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    if (osparat && !varnad) { e.preventDefault(); varnad = true; besked('Du har ändringar som inte är sparade. Klicka igen för att lämna sidan.'); return; }
    if (window.LIVE) { e.preventDefault(); ga(a.getAttribute('href')); }
  });
  addEventListener('beforeunload', e => { if (osparat) e.preventDefault(); });
  addEventListener(window.LIVE ? 'popstate' : 'hashchange', () => visa());
  (async () => {
    try { api = await window.oppnaData(); } catch (e) { console.error(e); main.innerHTML = '<div class="bredd sidhuvud"><h1>Sidan kunde inte laddas</h1><p>Kontrollera uppkopplingen och ladda om sidan.</p></div>'; return; }
    if (api.demo) { const d = $('#demo'); d.hidden = false; d.textContent = 'Förhandsvisning av nya ashorn.se. Det du ändrar här försvinner när sidan laddas om.'; }
    visa();
  })();
}
