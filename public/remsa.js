// Vägremsan: hela vägen uträtad, från Tureholm till Hållsnäs. Ritas liggande och stående av samma kod.
{
  const RUTA = 200, FARG = ['#fff', '#ffe48a', '#f29a3a', '#c4161c'], STEG = 32;
  const niva = n => Math.min(n, FARG.length - 1);
  const km = m => (m / 1000).toFixed(1).replace('.', ',');
  /* Platser som ligger för nära varandra hamnar i en rad längre ut */
  const rader = (lista, plats) => {
    const sista = [];
    return [...lista].sort((a, b) => a.meter - b.meter).map(p => { const a = plats(p.meter); let r = sista.findIndex(x => a - x >= STEG); if (r < 0) r = sista.length; sista[r] = a; return { ...p, a, r }; });
  };
  const rutor = (lagade, langd) => Array.from({ length: Math.ceil(langd / RUTA) }, (_, i) => ({ fran: i * RUTA, till: Math.min(langd, (i + 1) * RUTA), lagade: lagade.filter(p => Math.min(Math.floor(p.meter / RUTA), Math.ceil(langd / RUTA) - 1) === i) }));
  /* over: ska åtgärdas, under: fasta platser, arbeten: med meter och slut, falt: rutor */
  const rita = ({ over, under, arbeten, falt, langd, esc }, staende) => {
    const K = window.KARTA, kant = staende ? 48 : 24, vag = staende ? 1000 : 1032, plats = m => kant + m / langd * vag;
    const O = rader(over, plats), U = rader(under, plats), antal = l => Math.max(1, ...l.map(p => p.r + 1));
    const topp = (staende ? 6 : 30) + antal(O) * STEG + 12, botten = topp + 40, skala = botten + 12 + antal(U) * STEG + 8, falty = skala + (staende ? 44 : 34), slut = falty + 26;
    const dx = staende ? Math.max(0, (340 - slut) / 2) : 0, xy = (a, b) => staende ? [b + dx, a] : [a, b];
    const rekt = (a, b, la, lb, attr) => { const [x, y] = xy(a, b), [w, h] = staende ? [lb, la] : [la, lb]; return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" ${attr}/>`; };
    const linje = (a, b, c, d, attr) => { const [x, y] = xy(a, b), [u, v] = xy(c, d); return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}" ${attr}/>`; };
    const text = (x, y, t, ank = 'middle', fet) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${ank}"${fet ? ' font-weight="800"' : ''}>${t}</text>`;
    const knapp = (id, namn, inre) => `<g class="val" role="button" tabindex="0" data-val="${esc(id)}" aria-label="${esc(namn)}">${inre}</g>`;
    const symbol = (a, b, p) => { const [x, y] = xy(a, b); return `<circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17"/><svg x="${(x - 14).toFixed(1)}" y="${(y - 14).toFixed(1)}" width="28" height="28" viewBox="0 0 30 30">${K.bild(p.typ, p.skick)}</svg>`; };
    const namn = p => `${p.namn || K.TYPER[p.typ][0]}, ${km(p.meter)} km från Tureholm`;
    const yO = p => topp - 12 - STEG / 2 - p.r * STEG + 2, yU = p => botten + 12 + STEG / 2 + p.r * STEG - 2;
    const mitt = topp + 20, [vx, vy] = xy(kant, mitt), [hx, hy] = xy(kant + vag, mitt);
    let ut = staende ? text(vx, vy - 24, 'Tureholm', 'middle', 1) + text(hx, hy + 34, 'Hållsnäs', 'middle', 1) : text(kant - 12, 18, 'Tureholm', 'start', 1) + text(kant + vag + 12, 18, 'Hållsnäs', 'end', 1);
    ut += rekt(kant - 12, topp, vag + 24, 40, 'rx="4" fill="#2b2d30"') + linje(kant, mitt, kant + vag, mitt, 'stroke="#ffcb05" stroke-width="3" stroke-dasharray="16 12"');
    O.forEach(p => { ut += linje(p.a, topp, p.a, yO(p), 'stroke="#2b2d30" stroke-width="1.5"'); });
    U.forEach(p => { ut += linje(p.a, botten, p.a, yU(p), 'stroke="#2b2d30" stroke-width="1.5"'); });
    arbeten.forEach(p => { const a = plats(p.meter), l = Math.max(30, plats(p.slut) - a), s = Math.min(a, kant + vag + 12 - l); ut += knapp(p.id, namn(p), rekt(s, topp, l, 40, p.planerat ? 'fill="#fff" stroke="#c4161c" stroke-width="3"' : 'fill="#c4161c"') + symbol(s + l / 2, mitt, p)); });
    for (let k = 0; k * 1000 <= langd; k++) { const a = plats(k * 1000), [x, y] = xy(a, skala + 12); ut += linje(a, skala, a, skala + 7, 'stroke="#2b2d30" stroke-width="1.5"') + (staende ? text(x, y + 5, k, 'start') : text(x, y + 11, k + (k ? '' : ' km'))); }
    falt.forEach((f, i) => { const a = plats(f.fran), l = plats(f.till) - a, n = f.lagade.length, r = rekt(a, falty, l, 22, `fill="${FARG[niva(n)]}" stroke="#7d8589"`); ut += n ? knapp('ruta-' + i, `Kilometer ${km(f.fran)} till ${km(f.till)}, lagat ${n} ${n === 1 ? 'gång' : 'gånger'}`, r + rekt(a + 1, falty + 1, l - 2, 20, 'class="ring"')) : r; });
    O.forEach(p => { ut += knapp(p.id, namn(p), symbol(p.a, yO(p), p)); }); U.forEach(p => { ut += knapp(p.id, namn(p), symbol(p.a, yU(p), p)); });
    const [b, h] = staende ? [340, kant * 2 + vag] : [kant * 2 + vag, slut];
    return `<svg class="${staende ? 'staende' : 'liggande'}" viewBox="0 0 ${Math.ceil(Math.max(b, staende ? slut + 4 : 0))} ${Math.ceil(h)}" role="group" aria-label="Vägen från Tureholm till Hållsnäs">${ut}</svg>`;
  };
  window.REMSA = { rita, rutor, km, FARG, niva };
}
