'use strict';
const app = document.getElementById('app');
let D; // data/five2go.json

const LINGUA = 'it';
const DEMO = document.documentElement.dataset.demo; // copia dentro five2go.it: si apre solo questo borgo
const t = (v) => (typeof v === 'string' ? v : v?.[LINGUA] ?? v?.it ?? '');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const borgo = (id) => D.borghi.find((b) => b.id === id);
const nomeLuogo = (id) => (borgo(id) ?? D.destinazioni_esterne.find((e) => e.id === id))?.nome ?? id;
const esterno = (url, testo) => `<a class="btn alt" href="${esc(url)}" target="_blank" rel="noopener">${esc(testo)}</a>`;
const sentiero = (id) => D.borghi.flatMap((b) => b.sentieri).find((s) => s.id === id);

/* ── Trasporti: aspetto dei risultati di cercaTrasporti (trasporti.js) ── */
const giorni = (c) => (c.feriale && c.festivo ? '' : c.feriale ? 'solo feriali' : 'solo festivi');

function htmlCorse(r, corse) {
    if (r.mezzo === 'battello') return `<ul class="orari">${corse.map((c) => `<li><b>${c.parte}</b> → ${c.arriva}</li>`).join('')}</ul>`;
    if (r.destinazione) return corse.map((c) => `<p>${c.partenze.map(([f, o]) => `<b>${o}</b> ${esc(f)}`).join(' · ')} → <b>${c.arrivo[1]}</b> ${esc(c.arrivo[0])} <span class="soft">${giorni(c)}</span></p>`).join('');
    // Zona: corse raccolte per linea, ognuna si apre su tutte le fermate.
    const linee = Map.groupBy ? Map.groupBy(corse, (c) => c.nome_linea) : corse.reduce((m, c) => m.set(c.nome_linea, [...(m.get(c.nome_linea) ?? []), c]), new Map());
    return [...linee].map(([nome, cc]) => `<details><summary>${esc(nome)} <span class="soft">${cc.length} corse</span></summary>${cc.map((c) => {
        const [f, o] = c.fermate.find(([x]) => r.zona.fermate.includes(x));
        const fine = c.fermate.at(-1);
        return `<details><summary><b>${o}</b> ${esc(f)} ${esc(fine[0] === f && fine[1] === o ? `da ${c.fermate[0][0]}` : `→ ${fine[0]}`)} <span class="soft">${giorni(c)}</span></summary><ul class="fermate">${c.fermate.map(([n, h]) => `<li>${h} ${esc(n)}</li>`).join('')}</ul></details>`;
    }).join('')}</details>`).join('');
}

function htmlRisultato(r) {
    return `<p class="${r.stato === 'fermo' ? 'avviso' : 'soft'}">${esc(r.messaggio)}</p>${r.avviso ? `<p class="avviso">${esc(r.avviso)}</p>` : ''}${r.corse.length ? htmlCorse(r, r.corse) : ''}
        ${r.archivio.length ? `<div class="archivio">${r.archivio.map((g) => `<p class="soft">${r.stato === 'fermo' ? 'Archivio · ' : ''}${esc(g.titolo)}</p>${htmlCorse(r, g.corse)}`).join('')}</div>` : ''}`;
}

const bloccoTreno = (r) => `<section class="card"><h3>🚆 Treno</h3><p>${r.treno.durata ? `Durata: ${r.treno.durata}.` : 'Collegamento diretto lungo la linea dei borghi.'} Gli orari sono sul sito ufficiale.</p>${esterno(r.treno.link, 'Orari su Trenitalia')}</section>`;

function bloccoSentieri(ids) {
    if (!ids.length) return '';
    return `<section class="card"><h3>🥾 A piedi</h3>${ids.map(sentiero).map((s) => `<p>${esc(t(s.nome))}: ${s.km} km, circa ${s.minuti} min · ${esc(s.accesso)}</p>`).join('')}${avvisoSentieri()}</section>`;
}
const avvisoSentieri = () => `<p class="soft">Controlla sempre che il sentiero sia aperto: <a href="https://www.parconazionale5terre.it/rete-sentieristica.php" target="_blank" rel="noopener">stato ufficiale del Parco</a>.</p>`;

function tratta(da, a) {
    const r = D.trasporti_mappa[`${da}->${a}`];
    const bus = cercaTrasporti(da, a, 'bus');
    return `<section aria-live="polite"><h2>${esc(nomeLuogo(da))} → ${esc(nomeLuogo(a))}</h2>
        <a class="btn" href="#/borgo/${a}">Entra a ${esc(nomeLuogo(a))}</a><a class="btn alt" href="#/da/${a}/a/${da}">⇄ Inverti</a>
        ${bloccoTreno(r)}
        <section class="card"><h3>⛴️ Battello</h3>${htmlRisultato(cercaTrasporti(da, a, 'battello'))}${r.battello.disponibile ? `<a class="btn alt" href="#/cerca/battello/${da}/${a}">Cambia giorno</a>` : ''}</section>
        ${bus.stato === 'non_disponibile' ? '' : `<section class="card"><h3>🚌 Bus diretti</h3>${htmlRisultato(bus)}</section>`}
        ${bloccoSentieri(r.sentieri)}</section>`;
}

/* ── Vista 1: mappa generale ── */
function vistaMappa(da, a) {
    const link = (b) => (!da ? `#/da/${b.id}` : b.id === da ? `#/borgo/${b.id}` : `#/da/${da}/a/${b.id}`);
    app.innerHTML = `<h1>${da ? `Sei a ${esc(nomeLuogo(da))}` : 'Dove sei?'}</h1>
        <p class="soft">${da ? 'Tocca un altro borgo per vedere come arrivarci.' : 'Tocca il borgo in cui ti trovi.'}</p>
        <ol class="mappa">${D.borghi.map((b) => `<li class="${b.id === da ? 'da' : b.id === a ? 'a' : ''}"><a href="${link(b)}"${b.id === da ? ' aria-current="location"' : ''}><span>${b.ordine}</span>${esc(b.nome)}</a></li>`).join('')}</ol>
        ${da ? `<a class="btn alt" href="#/">Cambia partenza</a>${a ? '' : `<a class="btn" href="#/borgo/${da}">Entra a ${esc(nomeLuogo(da))}</a>`}` : ''}
        ${da && a ? tratta(da, a) : ''}
        ${da ? '' : `<h2>Entra in un borgo</h2>${D.borghi.map((b) => `<a class="btn alt" href="#/borgo/${b.id}">${esc(b.nome)}</a>`).join('')}`}
        <h2>Cerca battelli e bus</h2><p class="soft">Scegli tratta e giorno.</p><a class="btn" href="#/cerca/battello${da ? `/${da}${a ? `/${a}` : ''}` : ''}">⛴️ Battelli</a><a class="btn" href="#/cerca/bus">🚌 Bus</a>
        <h2>Fuori dalle 5 Terre</h2>${D.destinazioni_esterne.map(destinazione).join('')}
        <h2>Bus per paese</h2>${listaBus()}`;
}

function destinazione(e) {
    return `<details class="card"><summary><b>${esc(e.nome)}</b> <span class="soft">${e.mezzi.join(', ')}</span></summary>
        ${e.nota ? `<p>${esc(e.nota)}</p>` : ''}${bloccoSentieri(e.sentieri)}
        ${Object.keys(e.battelli).map((k) => k.split('->')).map(([da, a]) => `<details><summary>⛴️ ${esc(nomeLuogo(da))} → ${esc(nomeLuogo(a))}</summary>${htmlRisultato(cercaTrasporti(da, a, 'battello'))}</details>`).join('')}</details>`;
}

function listaBus() {
    return `${D.bus_lista.zone.map((z) => `<details class="card"><summary><b>${esc(z.zona)}</b></summary>${notaZona(z)}${htmlRisultato(cercaTrasporti(slug(z.zona), null, 'bus'))}<a class="btn alt" href="#/cerca/bus/${slug(z.zona)}">Cambia giorno</a></details>`).join('')}
        <details class="card"><summary><b>Informazioni sui bus</b></summary><p>${esc(t(D.trasporti_info.bus.info))}</p><p>${esc(t(D.trasporti_info.bus.biglietti))}</p></details>
        <details class="card"><summary><b>Informazioni sui battelli</b></summary><p>${esc(t(D.trasporti_info.battello.info))}</p><p>${esc(t(D.trasporti_info.battello.biglietti))}</p></details>`;
}
const notaZona = (z) => (z.orario_unico ? '<p>Un solo orario vale per più fermate della zona.</p>' : '');

/* ── Ricerca: #/cerca/battello/partenza/destinazione/data  #/cerca/bus/zona/data ── */
function vistaCerca(mezzo, ...parti) {
    const isBus = mezzo === 'bus';
    const luoghi = [...D.borghi, ...D.destinazioni_esterne].map((l) => [l.id, l.nome]);
    const zone = D.bus_lista.zone.map((z) => [slug(z.zona), z.zona]);
    const valido = (lista, id, riserva) => (lista.some(([x]) => x === id) ? id : riserva);
    const da = valido(isBus ? zone : luoghi, parti[0], 'riomaggiore');
    const a = isBus ? null : valido(luoghi, parti[1], da === 'manarola' ? 'riomaggiore' : 'manarola');
    const data = isData(parti[isBus ? 1 : 2]) ? parti[isBus ? 1 : 2] : oggi();
    const menu = (nome, etichetta, voci, scelto) => `<label>${etichetta}<select name="${nome}">${voci.map(([id, n]) => `<option value="${id}"${id === scelto ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
    app.innerHTML = `<h1>Cerca battelli e bus</h1>
        <div class="filtri"><a class="btn${isBus ? ' alt' : ''}" href="#/cerca/battello"${isBus ? '' : ' aria-current="true"'}>⛴️ Battello</a><a class="btn${isBus ? '' : ' alt'}" href="#/cerca/bus"${isBus ? ' aria-current="true"' : ''}>🚌 Bus per zona</a></div>
        <form class="card cerca">${isBus ? menu('da', 'Zona', zone, da) : menu('da', 'Partenza', luoghi, da) + menu('a', 'Destinazione', luoghi, a)}<label>Giorno<input type="date" name="data" value="${data}" required></label></form>
        <section class="card" data-esito aria-live="polite"></section>`;
    const form = app.querySelector('form');
    const cerca = () => {
        const f = Object.fromEntries(new FormData(form));
        if (!isData(f.data)) return;
        const r = cercaTrasporti(f.da, isBus ? null : f.a, mezzo, f.data);
        app.querySelector('[data-esito]').innerHTML = `<h2>${isBus ? esc(r.zona.zona) : `${esc(nomeLuogo(f.da))} → ${esc(nomeLuogo(f.a))}`}</h2>${isBus ? notaZona(r.zona) : ''}${htmlRisultato(r)}`;
        history.replaceState(null, '', `#/cerca/${[mezzo, f.da, f.a, f.data].filter(Boolean).join('/')}`);
    };
    form.onchange = cerca;
    form.onsubmit = (e) => { e.preventDefault(); cerca(); };
    cerca();
}

/* ── Vista 2: borgo ── */
const CATEGORIE = [['attrazioni', 'Attrazioni'], ['spiagge', 'Spiagge'], ['ristoranti', 'Ristoranti'], ['gelaterie', 'Gelaterie'], ['farmacie', 'Farmacie'], ['servizi', 'Servizi'], ['acqua_bagni', 'Acqua e bagni'], ['sentieri', 'Sentieri']];

function scheda(x, idTitolo = '') {
    const righe = [t(x.categoria), t(x.tempo_visita), t(x.difficolta) && `Difficoltà di accesso: ${t(x.difficolta)}`, x.km && `${x.km} km`, x.minuti && `circa ${x.minuti} min`, x.difficolta_cai && `CAI ${x.difficolta_cai}`,
        x.dislivello && `dislivello ${x.dislivello} m`, x.accesso, x.indirizzo, x.orari, x.a_pagamento && 'A pagamento', x.fuori_borgo && 'Fuori dal borgo'].filter(Boolean);
    return `<article class="card"><h3${idTitolo && ` id="${idTitolo}"`}>${esc(t(x.nome))}</h3>${righe.length ? `<p class="soft">${righe.map(esc).join(' · ')}</p>` : ''}
        ${t(x.descrizione) ? `<p>${esc(t(x.descrizione))}</p>` : ''}${t(x.curiosita) ? `<p class="soft">${esc(t(x.curiosita))}</p>` : ''}
        ${x.telefono ? `<a class="btn" href="tel:${esc(x.telefono)}">Chiama ${esc(x.telefono)}</a>` : ''}${x.lat ? esterno(`https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lon}`, 'Apri in Maps') : ''}${x.gpx ? esterno(x.gpx, 'Traccia GPX') : ''}</article>`;
}

function vistaBorgo(b, filtro) {
    const piene = CATEGORIE.filter(([k]) => b[k].length);
    const scelta = piene.some(([k]) => k === filtro) ? filtro : null;
    app.innerHTML = `<h1>${esc(b.nome)}</h1><a class="btn" href="#/da/${b.id}">Battello / Spostati</a><a class="btn alt" href="#/">Mappa</a>
        <div class="filtri" role="group" aria-label="Filtra per categoria"><button data-f="" aria-pressed="${!scelta}">Tutto</button>${piene.map(([k, n]) => `<button data-f="${k}" aria-pressed="${k === scelta}">${n} ${b[k].length}</button>`).join('')}</div>
        ${piene.map(([k, n]) => `<section data-c="${k}"${scelta && scelta !== k ? ' hidden' : ''}><h2>${n}</h2>${k === 'sentieri' ? avvisoSentieri() : ''}${b[k].map(scheda).join('')}${['gelaterie', 'acqua_bagni'].includes(k) ? '<p class="soft">Dati © OpenStreetMap</p>' : ''}</section>`).join('')}`;
    app.querySelector('.filtri').onclick = ({ target }) => {
        const f = target.closest('button')?.dataset.f;
        if (f === undefined) return;
        app.querySelectorAll('[data-f]').forEach((el) => el.setAttribute('aria-pressed', el.dataset.f === f));
        app.querySelectorAll('[data-c]').forEach((el) => { el.hidden = Boolean(f) && el.dataset.c !== f; });
        history.replaceState(null, '', `#/borgo/${b.id}${f && `/${f}`}`);
    };
}

/* ── Sapori e carte ── */
const schedaProdotto = (p) => `<article class="card"><h3>${esc(t(p.nome))}</h3><p>${esc(t(p.descrizione))}</p><p class="soft">Ideale per: ${esc(t(p.ideale_per))}</p></article>`;
const schedaVino = (v) => `<article class="card"><h3>${esc(t(v.nome))}</h3><p class="soft">${[v.produttore, t(v.tipo), v.gradi].map(esc).join(' · ')}</p><p>${esc(t(v.descrizione))}</p><p class="soft">Uve: ${esc(t(v.uve))}<br>Abbinamenti: ${esc(t(v.abbinamenti))}</p></article>`;

function vistaSapori() {
    app.innerHTML = `<h1>Sapori</h1><h2>Prodotti tipici</h2>${D.prodotti.map(schedaProdotto).join('')}<h2>Vini</h2>${D.vini.map(schedaVino).join('')}`;
}

const elencoPuntato = (voci) => `<ul>${voci.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>`;
/** Una Cinque Terre Card; `sintesi` mostra subito il prezzo di un adulto per un giorno. */
function schedaCarta({ link, testi }, sintesi = false) {
    const c = testi[LINGUA] ?? testi.it;
    const primo = c.prices[0];
    const col = [['standard', c.col_standard], ['peak', c.col_peak], ['low', c.col_low], ['med', c.col_med], ['high', c.col_high]].filter(([, n]) => n);
    return `<section class="card"><h2 style="margin-top:4px">${esc(c.title)}</h2><p class="soft">${esc(c.subtitle)}</p>${sintesi ? `<p class="v-prezzo"><b>${esc(c.prices_title)} · ${esc(primo.label)}</b> ${col.map(([k, n]) => `<span>${esc(primo[k])} <small>${esc(n)}</small></span>`).join('')}</p>` : ''}
        ${c.winter_title ? `<h3>${esc(c.winter_title)}</h3><p>${c.winter_prices.split('<br>').map(esc).join('<br>')}</p>` : ''}
        <details><summary>${esc(c.prices_title)}</summary><p class="soft">${esc(c.prices_subtitle)}</p><table><tr><th></th>${col.map(([, n]) => `<th>${esc(n)}</th>`).join('')}</tr>${c.prices.map((p) => `<tr><td>${esc(p.label)}</td>${col.map(([k]) => `<td>${esc(p[k])}</td>`).join('')}</tr>`).join('')}</table><p class="soft">${esc(c.more_prices)}</p></details>
        ${c.peak_periods ? `<details><summary>${esc(c.peak_dates_title)}</summary>${elencoPuntato(c.peak_periods)}</details>` : ''}
        ${c.cal_a ? `<details><summary>${esc(c.calendar_title)}</summary><p>${esc(c.calendar_desc)}</p>${elencoPuntato([`${c.col_low}: ${c.cal_a}`, `${c.col_med}: ${c.cal_b}`, `${c.col_high}: ${c.cal_c}`])}</details>` : ''}
        <details><summary>${esc(c.included_title)}</summary>${elencoPuntato(c.included)}</details>
        <details><summary>${esc(c.where_title)}</summary>${elencoPuntato(c.where)}</details>${esterno(LINGUA === 'it' ? link.replace('/en/', '/it/') : link, sintesi ? 'Acquista sul sito ufficiale' : 'Sito ufficiale')}</section>`;
}

function vistaCarte() {
    app.innerHTML = `<h1>Carte</h1><p class="soft">Prezzi 2026: verifica sul sito ufficiale prima di acquistare.</p>${D.carte.map((x) => schedaCarta(x)).join('')}`;
}

/* ── Indirizzi: #/  #/da/x  #/da/x/a/y  #/borgo/x/categoria  #/cerca/...  #/sapori  #/carte ── */
function naviga() {
    const [vista, x, k, y, z] = location.hash.replace(/^#\/?/, '').split('/');
    if (DEMO && (vista !== 'borgo' || x !== DEMO)) return location.replace(`#/borgo/${DEMO}`);
    const isVillaggio = vista === 'borgo' && x in VILLAGGI;
    document.body.classList.toggle('in-villaggio', isVillaggio);
    if (isVillaggio) vistaVillaggio(borgo(x), k);
    else if (vista === 'borgo' && borgo(x)) vistaBorgo(borgo(x), k);
    else if (vista === 'cerca') vistaCerca(x === 'bus' ? 'bus' : 'battello', k, y, z);
    else if (vista === 'sapori') vistaSapori();
    else if (vista === 'carte') vistaCarte();
    else if (vista === 'da' && borgo(x)) vistaMappa(x, k === 'a' && y !== x && borgo(y) ? y : null);
    else vistaMappa();
    scrollTo(0, 0);
}

fetch('data/five2go.json').then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((d) => {
    D = d;
    addEventListener('hashchange', () => { naviga(); app.focus({ preventScroll: true }); });
    naviga();
    aggiornaDati().catch(console.warn); // dal database, senza far aspettare chi gioca
}).catch((e) => {
    console.error(e);
    app.innerHTML = '<p class="card warn">Dati non caricati. Apri la pagina da un server locale, non con doppio clic sul file.</p>';
});
