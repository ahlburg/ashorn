// Kartan över Åshornsvägen. Leaflet laddas först när en karta visas.
{
  // Vägens sträckning från Utterviksvägen till Hållsnäs. Data: OpenStreetMaps bidragsgivare, ODbL.
  const VAG = [[58.89209,17.51997],[58.89201,17.51978],[58.89126,17.51814],[58.8906,17.51688],[58.8902,17.51607],[58.88978,17.51591],[58.88931,17.51605],[58.8879,17.51573],[58.8867,17.51544],[58.88579,17.5159],[58.8849,17.51659],[58.88477,17.51663],[58.88457,17.51661],[58.88451,17.51627],[58.88455,17.51583],[58.88464,17.51539],[58.88473,17.51491],[58.88478,17.51456],[58.88493,17.5139],[58.88539,17.51312],[58.88562,17.51266],[58.88593,17.51219],[58.8861,17.51176],[58.88661,17.50969],[58.88645,17.50861],[58.88633,17.50761],[58.88623,17.50732],[58.8861,17.50705],[58.88578,17.50659],[58.88548,17.50618],[58.88526,17.5057],[58.8852,17.50481],[58.88532,17.50248],[58.88532,17.50158],[58.88526,17.50072],[58.88513,17.49959],[58.88492,17.49843],[58.88479,17.49748],[58.88475,17.4966],[58.8847,17.49647],[58.88462,17.49636],[58.88457,17.49629],[58.88451,17.49624],[58.88442,17.49619],[58.88435,17.49617],[58.88411,17.49615],[58.88401,17.49613],[58.88388,17.49605],[58.88359,17.49583],[58.88341,17.4957],[58.88318,17.49557],[58.88297,17.4955],[58.88279,17.49546],[58.88269,17.49545],[58.8826,17.49546],[58.88242,17.49551],[58.88225,17.49567],[58.88205,17.49587],[58.88192,17.49596],[58.88182,17.496],[58.88172,17.496],[58.8815,17.49593],[58.88122,17.4958],[58.88109,17.49573],[58.88098,17.49566],[58.88085,17.49552],[58.88061,17.49523],[58.8805,17.49509],[58.88041,17.495],[58.88029,17.49491],[58.88018,17.49485],[58.87998,17.49475],[58.87965,17.49466],[58.8795,17.49461],[58.87939,17.49463],[58.87929,17.49464],[58.87902,17.49475],[58.87876,17.49486],[58.87853,17.49499],[58.87835,17.49511],[58.87828,17.4952],[58.87819,17.49533],[58.87801,17.49561],[58.87793,17.49569],[58.87784,17.49576],[58.87771,17.49582],[58.87758,17.49585],[58.87739,17.49585],[58.87719,17.49582],[58.87708,17.49583],[58.87698,17.49584],[58.8769,17.49586],[58.87681,17.4959],[58.87664,17.49602],[58.87634,17.49619],[58.8759,17.49643],[58.8757,17.49655],[58.8756,17.4966],[58.87549,17.49663],[58.87531,17.49674],[58.87489,17.497],[58.87483,17.49704],[58.87473,17.49714],[58.87462,17.49731],[58.87443,17.49762],[58.87429,17.49778],[58.87409,17.49801],[58.87392,17.49818],[58.87356,17.49855],[58.87328,17.49883],[58.87317,17.49894],[58.87306,17.49904],[58.87299,17.49909],[58.87268,17.49913],[58.87256,17.49914],[58.87246,17.49917],[58.8723,17.49924],[58.87201,17.49944],[58.8717,17.49964],[58.8714,17.49986],[58.87109,17.50013],[58.87082,17.50037],[58.87057,17.50065],[58.87047,17.50079],[58.87035,17.50103],[58.87017,17.50147],[58.8701,17.50161],[58.87003,17.50171],[58.86988,17.50192],[58.86976,17.50204],[58.86964,17.50215],[58.86947,17.50231],[58.86929,17.50247],[58.86913,17.5026],[58.86879,17.50287],[58.86854,17.50309],[58.86839,17.50323],[58.86827,17.50333],[58.86814,17.50341],[58.86803,17.50346],[58.86773,17.50358],[58.86746,17.5037],[58.8671,17.50387],[58.86704,17.50392],[58.86699,17.50399],[58.86678,17.5044],[58.86664,17.50463],[58.86654,17.50478],[58.86644,17.50491],[58.86632,17.50504],[58.86617,17.50518],[58.86596,17.50539],[58.86577,17.50564],[58.86536,17.50622],[58.8652,17.50645],[58.86506,17.50667],[58.86494,17.50688],[58.86483,17.50709],[58.86461,17.50746],[58.86457,17.50754],[58.86452,17.5076],[58.86445,17.50766],[58.86427,17.5078],[58.8641,17.50793],[58.86393,17.50804],[58.86386,17.5081],[58.86374,17.5082],[58.86356,17.5084],[58.8633,17.50866],[58.86281,17.50914],[58.86274,17.50921],[58.86268,17.50931],[58.86264,17.50948],[58.86261,17.50961],[58.86253,17.51015],[58.86244,17.51075],[58.86241,17.51092],[58.86238,17.51102],[58.86233,17.51109],[58.86227,17.51115],[58.8621,17.51123],[58.86195,17.51131],[58.86181,17.51142],[58.86173,17.5115],[58.86166,17.51159],[58.86148,17.5118],[58.86133,17.512],[58.86122,17.51213],[58.86106,17.5123],[58.86068,17.5127],[58.86049,17.51289],[58.86027,17.5131],[58.86,17.51334],[58.85979,17.51347],[58.8595,17.51368],[58.85937,17.5138],[58.85933,17.51385],[58.85929,17.51391],[58.85922,17.51404],[58.85911,17.51433],[58.85899,17.51466],[58.85883,17.51512],[58.85872,17.51543],[58.85864,17.51563],[58.85858,17.51574],[58.85851,17.51583],[58.85836,17.516],[58.85823,17.51611],[58.85813,17.5162],[58.85795,17.51641],[58.85786,17.51647],[58.85765,17.5166],[58.8574,17.5167],[58.85734,17.51674],[58.85724,17.51681],[58.85715,17.51691],[58.85709,17.51701],[58.85701,17.51719],[58.85694,17.51737],[58.85689,17.51752],[58.85686,17.51768],[58.85684,17.51785],[58.85676,17.51848],[58.85673,17.51873],[58.8567,17.51886],[58.85666,17.51911],[58.8566,17.51935],[58.85649,17.51976],[58.85642,17.52006],[58.85629,17.52074],[58.85618,17.52128],[58.85602,17.52205],[58.85594,17.52239],[58.85585,17.52265],[58.85579,17.52282],[58.85571,17.52299],[58.85555,17.52327],[58.85532,17.52369],[58.85523,17.52385],[58.85514,17.52403],[58.85511,17.52411],[58.85508,17.52421],[58.85504,17.52436],[58.85501,17.52456],[58.85497,17.52484],[58.85494,17.525],[58.8549,17.52515],[58.85486,17.52526],[58.8548,17.52537],[58.85472,17.52547],[58.85464,17.52554],[58.8545,17.52566],[58.85444,17.52572]];
  const TYPER = {
    mote: ['Mötesplats', 'Mötesplatser', '<rect x="1.5" y="1.5" width="27" height="27" rx="4" fill="#0b57a4" stroke="#fff" stroke-width="2"/><text x="15" y="22" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">M</text>'],
    arbete: ['Vägarbete', 'Vägarbeten', '<path d="M15 3 28 26H2z" fill="#ffcb05" stroke="#c4161c" stroke-width="3.5" stroke-linejoin="round"/><path d="M13.7 11h2.6l-.6 7h-1.4z" fill="#2b2d30"/><circle cx="15" cy="21" r="1.6" fill="#2b2d30"/>'],
    trumma: ['Trumma', 'Trummor', '<circle cx="15" cy="15" r="13" fill="#fff" stroke="#2b2d30" stroke-width="3"/><circle cx="15" cy="15" r="6" fill="#0b57a4"/>'],
    trad: ['Riskträd', 'Riskträd', '<circle cx="15" cy="15" r="13" fill="#fff" stroke="#c4161c" stroke-width="3.5"/><path d="m15 5.5 4.2 5.5h-2l3.4 4.5h-2.2l3 4.5H8.600l3-4.5H9.400l3.4-4.5h-2z" fill="#1f4a3a"/><path d="M13.7 20h2.600v4h-2.600z" fill="#7a4a24"/>'],
    skada: ['Potthål/vägskada', 'Potthål/vägskador', '<circle cx="15" cy="15" r="13" fill="#fff" stroke="#c4161c" stroke-width="3.5"/><path d="M11 5.500h8l3.500 19h-15z" fill="#5b6166"/><path d="M15 6.500v3M15 21.500v3" stroke="#fff" stroke-width="1.700"/><path d="M10.200 16.200c-.2-2.200 2-3.600 4.300-3.900 2.600-.3 5.300.9 5.400 3.200.1 2.500-2.200 3.900-4.800 3.900-2.500 0-4.700-1.200-4.900-3.200z" fill="#111"/>'],
    lagad: ['Lagad vägskada', 'Lagade vägskador', '<circle cx="15" cy="15" r="13" fill="#fff" stroke="#1f7a4a" stroke-width="3.5"/><path d="M11 5.500h8l3.500 19h-15z" fill="#8b9195"/><path d="m9.500 15.500 4 4 7.500-8.500" fill="none" stroke="#1f7a4a" stroke-width="3.800"/>'],
    annat: ['Övrigt', 'Övrigt', '<circle cx="15" cy="15" r="13" fill="#2b2d30" stroke="#fff" stroke-width="2"/><text x="15" y="21.5" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">i</text>'],
  };
  /* Trummans skick syns som färg i mitten av ringen */
  const SKICK = { bra: ['Bra', '#1f7a4a'], daligt: ['Dåligt', '#f0a800'], byt: ['Behöver bytas', '#c4161c'] };
  const bild = (typ, skick) => typ === 'trumma' && SKICK[skick] ? TYPER.trumma[2].replace('#0b57a4', SKICK[skick][1]) : TYPER[typ][2];
  /* Typer i tabellen risktrad, som bara styrelsen kan läsa */
  const INTERNA = ['trad', 'skada', 'lagad'];
  /* Allt som är dolt för besökare. Trummor ligger i kartpunkter men spärras av databasens regler */
  const STYRELSENS = ['trumma', ...INTERNA];
  const R = 6371008, rad = Math.PI / 180;
  const xy = ([la, lo]) => [lo * rad * Math.cos(58.873 * rad) * R, la * rad * R];
  const V = VAG.map(xy), LANGD = [0];
  for (let i = 1; i < V.length; i++) LANGD.push(LANGD[i - 1] + Math.hypot(V[i][0] - V[i - 1][0], V[i][1] - V[i - 1][1]));
  /* Närmaste punkt på vägen: meter från Tureholm, avstånd från vägen */
  const langsVagen = p => {
    const [x, y] = xy(p); let b = { avstand: Infinity };
    for (let i = 1; i < V.length; i++) {
      const [ax, ay] = V[i - 1], dx = V[i][0] - ax, dy = V[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      const avstand = Math.hypot(x - ax - t * dx, y - ay - t * dy);
      if (avstand < b.avstand) b = { avstand, meter: LANGD[i - 1] + t * (LANGD[i] - LANGD[i - 1]), i, punkt: [VAG[i - 1][0] + t * (VAG[i][0] - VAG[i - 1][0]), VAG[i - 1][1] + t * (VAG[i][1] - VAG[i - 1][1])] };
    }
    return b;
  };
  const stracka = (p, q) => { let a = langsVagen(p), b = langsVagen(q); if (a.meter > b.meter) [a, b] = [b, a]; return [a.punkt, ...VAG.slice(a.i, b.i), b.punkt]; };
  const avstand = (p, q) => { const a = xy(p), b = xy(q); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const lage = p => { const l = langsVagen(p); return l.avstand > 300 ? '' : `Cirka ${(l.meter / 1000).toFixed(1).replace('.', ',')} km från Tureholm`; };

  let laddar = null;
  const ladda = () => laddar ??= new Promise((ok, fel) => {
    const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/leaflet.css' }), s = Object.assign(document.createElement('script'), { src: 'vendor/leaflet.js', onload: () => ok(window.L), onerror: e => { laddar = null; fel(e); } });
    document.head.append(l, s);
  });
  const ikon = (typ, skick) => window.L.divIcon({ html: `<svg viewBox="0 0 30 30" aria-hidden="true">${bild(typ, skick)}</svg>`, className: 'nal', iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14] });
  /* Nyp på styrplattan zoomar kartan i stället för hela sidan. Webbläsarna skickar det som rullning med Ctrl,
     utom Safari på Mac som har egna händelser. Vanlig rullning lämnas i fred så att sidan går att bläddra förbi kartan.
     Själva zoomningen görs som i Leaflets eget nyp för pekskärm (version 1.9.4) */
  const nypzoom = (L, k) => {
    const ruta = k.getContainer();
    let start = null, mal, punkt, bild = 0, slut = 0;
    const mitt = z => k.unproject(k.project(punkt.plats, z).subtract(punkt.px.subtract(k.getSize().divideBy(2))), z);
    const borja = e => { if (start !== null) return; k._stop(); start = mal = k.getZoom(); const px = k.mouseEventToContainerPoint(e); punkt = { px, plats: k.containerPointToLatLng(px) }; k._moveStart(true, false); };
    const flytta = z => { mal = Math.max(k.getMinZoom(), Math.min(k.getMaxZoom(), z)); cancelAnimationFrame(bild); bild = requestAnimationFrame(() => { if (start !== null && ruta.isConnected) k._move(mitt(mal), mal, { pinch: true, round: false }); }); };
    /* Kartbilden är skarp bara på hela steg, så den landar på närmaste steg åt det håll man nöp */
    const klar = () => {
      clearTimeout(slut); if (start === null) return;
      cancelAnimationFrame(bild); const d = mal - start, z = Math.abs(d) < .15 ? Math.round(start) : d > 0 ? Math.ceil(mal - .15) : Math.floor(mal + .15); start = null;
      if (!ruta.isConnected) return;
      if (k.options.zoomAnimation) k._animateZoom(mitt(z), z, true, k.options.zoomSnap); else k._resetView(mitt(z), z);
    };
    ruta.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); borja(e);
      const d = e.deltaY * (e.deltaMode ? 20 : 1); flytta(mal - Math.max(-40, Math.min(40, d)) * .015);
      clearTimeout(slut); slut = setTimeout(klar, 180);
    }, { passive: false });
    if (!('ontouchstart' in window)) {
      let bas = 0;
      ruta.addEventListener('gesturestart', e => { e.preventDefault(); borja(e); bas = mal; });
      ruta.addEventListener('gesturechange', e => { e.preventDefault(); if (start !== null) flytta(bas + Math.log2(e.scale)); });
      ruta.addEventListener('gestureend', e => { e.preventDefault(); klar(); });
    }
  };
  const skapa = async ruta => {
    const L = await ladda(); if (!ruta.isConnected) return null;
    const k = L.map(ruta, { scrollWheelZoom: false, maxBounds: [[58.7, 17.2], [59.1, 17.8]], minZoom: 11 });
    k.zoomControl.setPosition('topright').remove(); L.control.zoom({ position: 'topright', zoomInTitle: 'Zooma in', zoomOutTitle: 'Zooma ut' }).addTo(k);
    k.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMaps bidragsgivare</a>' }).addTo(k);
    L.polyline(VAG, { color: '#2b2d30', weight: 9, interactive: false }).addTo(k); L.polyline(VAG, { color: '#ffcb05', weight: 5, interactive: false }).addTo(k);
    k.fitBounds(L.latLngBounds(VAG), { padding: [24, 24] }); nypzoom(L, k);
    return k;
  };
  window.KARTA = { TYPER, INTERNA, STYRELSENS, SKICK, bild, skapa, ikon, lage, stracka, avstand, langsVagen, LANGD: LANGD.at(-1) };
}
