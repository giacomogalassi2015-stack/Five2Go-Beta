'use strict';
/* Villaggio standard, uguale per tutti i borghi: cambiano solo il simbolo in piazza e i dati.
   Per attivare un altro borgo: disegnare il suo simbolo (tools/disegna_villaggio.py) e aggiungerlo ad ATTIVI. */

const ATTIVI = ['riomaggiore'];
/** Simbolo del borgo: apre l'elenco di tutte le attrazioni. */
const SIMBOLI = {
    riomaggiore: { nome: 'Il Castello', icona: '🏰', immagine: 'simbolo-castello' },
    manarola: { nome: 'Il Presepe', icona: '✨', immagine: 'simbolo-presepe' },
    corniglia: { nome: 'La Scalinata Lardarina', icona: '🪜', immagine: 'simbolo-lardarina' },
    vernazza: { nome: 'La Torre Doria', icona: '🗼', immagine: 'simbolo-torre' },
    monterosso: { nome: 'Il Gigante', icona: '🗿', immagine: 'simbolo-gigante' }
};
/** Ai due capi delle 5 Terre il cartello porta fuori. */
const OLTRE = { riomaggiore: 'portovenere', monterosso: 'levanto' };
/** Usato da app.js per sapere quali borghi hanno il villaggio. */
const VILLAGGI = Object.fromEntries(ATTIVI.map((id) => [id, SIMBOLI[id]]));

// Una lettera per cella di 16 pixel: '.' si cammina, '#' no.
const GRIGLIA = [
    '#############', '#############', '#############',                    // terrazze
    '#...#####...#', '..#.#####....', '....#####....',                    // strada alta: cartelli, bus, simbolo
    '###.......###', '###.#####.###', '###.#####.###', '###.#####.###',   // info point, mercato, farmacia
    '.............', '####.....####', '####.....####', '#####....####', '.............', // ristoranti con l'oste, stazione
    '#####...#####', '#...........#',                                     // binari con il passaggio, passeggiata
    '#####...#####', '#####...#####', '#####.....###', '#####.....###', '#############']; // molo e mare
const PARTENZA = [6, 12];
/** Limoni da raccogliere: ognuno svela una curiosità del borgo. */
const LIMONI = [[1, 4], [11, 4], [1, 14], [11, 16], [5, 20]];
/** Decorazioni: [file, larghezza, altezza, x e y dei piedi, classe]. */
const DECORI = [['oste', 12, 27, 76, 226, 'v-oste'], ['fioriera', 18, 16, 10, 270], ['fioriera', 18, 16, 198, 270],
    ['lampione', 12, 32, 72, 282], ['lampione', 12, 32, 136, 282]];

const ICONE = { attrazioni: '🏛️', spiagge: '🏖️', ristoranti: '🍽️', gelaterie: '🍦', farmacie: '💊', servizi: 'ℹ️', acqua_bagni: '🚰', sentieri: '🥾' };

const CELLA = 16;
const VELOCITA = 92;
/** Distanza in celle a cui un punto si attiva. */
const VICINO = 1.4;
const TASTI = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };

const piedi = ([x, y]) => [x * CELLA + CELLA / 2, y * CELLA + CELLA - 2];
const cella = (x, y) => [Math.floor(x / CELLA), Math.floor(y / CELLA)];
const libera = (x, y) => GRIGLIA[y]?.[x] === '.';
const iconaVoce = (k, x) => (x.tipo === 'bagno' ? '🚻' : ICONE[k]);

/** Scheda con un numero da chiamare. */
const numero = (x, classe = '') => `<article class="card v-numero ${classe}"><div><h3>${esc(t(x.nome))}</h3>${[x.indirizzo, x.orari, t(x.descrizione)].filter(Boolean).map((r) => `<p>${esc(r)}</p>`).join('')}</div>
    ${x.telefono ? `<a class="btn" href="tel:${esc(x.telefono)}" aria-label="Chiama ${esc(t(x.nome))}: ${esc(x.telefono)}">📞 ${esc(x.telefono)}</a>` : ''}</article>`;
const cerca = (b, regola) => b.servizi.filter((x) => regola.test(x.nome.it));
const EMERGENZA = /emergenza/i, MEDICO = /guardia medica/i, SPORTELLO = /info ?point/i;

function schedaInfo(b) {
    const urgenti = cerca(b, EMERGENZA);
    return `<h2 id="foglio-titolo">Info Point</h2><p class="soft">Prezzi 2026: verifica sul sito ufficiale prima di acquistare.</p>
        <nav class="v-salti" aria-label="Vai a"><button data-salta="trekking">🥾 Trekking Card</button><button data-salta="treno">🚆 Card Treno</button><button data-salta="amore">💕 Via dell'Amore</button></nav>
        ${D.carte.map((x) => `<div data-sezione="${x.id}">${schedaCarta(x, true)}</div>`).join('')}
        <section class="card v-amore" data-sezione="amore"><h2>💕 Via dell'Amore</h2>${prenotaAmore()}</section>
        <details class="card"><summary><b>📞 Numeri utili</b></summary>${[...urgenti, ...b.servizi.filter((x) => !urgenti.includes(x))].map((x) => numero(x, urgenti.includes(x) ? 'v-urgente' : '')).join('')}</details>`;
}

/** Regole e testi di five2go.it: due strade, per non comprare la Card due volte. */
const prenotaAmore = () => `<p>Servono la Cinque Terre Card (Trekking o Treno) e la prenotazione. Senso unico da Riomaggiore a Manarola.</p>
    <div class="v-strada"><h3>Non ho la Card</h3><p>Ingresso e Card si comprano insieme. Scegli la versione Trekking o Treno.</p><a class="btn" href="https://www.viadellamore.info/biglietti" target="_blank" rel="noopener">Prenota e acquista</a></div>
    <div class="v-strada"><h3>Ho già la Card</h3><p>Non ricomprarla. Se sul biglietto c'è un codice voucher, prenota online. Altrimenti chiedi il supplemento a un Info Point del Parco, tra La Spezia e Levanto.</p>${esterno('https://card.parconazionale5terre.it/it/usavaucher', 'Usa il voucher')}</div>`;

/** Sentiero Riomaggiore - Manarola lungo il mare. */
const VIA_AMORE = 'sentiero-P03';
/** Sentieri che vanno nella direzione di un cartello, oltre a quelli che ci arrivano. */
const STESSA_DIREZIONE = { portovenere: ['sentiero-P11'] };
const LIVELLI = { T: 'Turistico', E: 'Escursionisti', EE: 'Esperti' };
const durata = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ''}`);

function schedaSentiero(s, da) {
    const amore = s.id === VIA_AMORE;
    const accesso = amore ? (da === 'manarola' ? '<p class="avviso">Senso unico da Riomaggiore a Manarola: da qui non si entra.</p>' : prenotaAmore())
        : s.accesso === 'Gratuito' ? '<p>✅ Accesso gratuito, senza Card.</p>' : '<p>🎫 Serve la Cinque Terre Card (Trekking o Treno). Nessuna prenotazione.</p>';
    return `<section class="card"><h3>${amore ? "💕 Via dell'Amore" : `🥾 ${esc(t(s.nome))}`}</h3>
        <ul class="v-dati"><li><b>${String(s.km).replace('.', ',')} km</b>lunghezza</li><li><b>${durata(s.minuti)}</b>a piedi</li><li><b>${s.dislivello} m</b>dislivello</li><li><b>${esc(s.difficolta_cai)}</b>${LIVELLI[s.difficolta_cai] ?? 'difficoltà'}</li></ul>
        ${accesso}${s.gpx ? esterno(s.gpx, 'Traccia GPX') : ''}</section>`;
}

/** Cartello di uscita: solo i sentieri in quella direzione. */
function schedaCartello(da, meta) {
    const ids = [...(D.trasporti_mappa[`${da}->${meta.id}`] ?? meta).sentieri, ...(STESSA_DIREZIONE[meta.id] ?? [])];
    return `<h2 id="foglio-titolo">A piedi verso ${esc(meta.nome)}</h2><p class="avviso">Prima di partire controlla che il sentiero sia aperto: <a href="https://www.parconazionale5terre.it/rete-sentieristica.php" target="_blank" rel="noopener">stato ufficiale del Parco</a>.</p>
        ${ids.map(sentiero).map((s) => schedaSentiero(s, da)).join('') || '<p>Nessun sentiero nei dati per questa direzione.</p>'}`;
}

function schedaFarmacia(b) {
    const medico = cerca(b, MEDICO);
    return `<h2 id="foglio-titolo">Farmacia</h2>${b.farmacie.map((x) => numero(x, 'v-primo')).join('') || '<p>Nessuna farmacia nei dati.</p>'}
        ${medico.length ? `<h3 class="v-titoletto">🩺 Farmacia chiusa o serve un medico?</h3>${medico.map((x) => numero(x, 'v-medico')).join('')}` : ''}
        ${cerca(b, EMERGENZA).map((x) => numero(x, 'v-urgente')).join('')}`;
}

const schedaMercato = () => `<h2 id="foglio-titolo">Mercato</h2>
    <nav class="v-salti" aria-label="Vai a"><button data-salta="prodotti">🫒 Prodotti tipici</button><button data-salta="vini">🍷 Vini</button></nav>
    <h3 class="v-titoletto" data-sezione="prodotti">Prodotti tipici</h3><div>${D.prodotti.map(schedaProdotto).join('')}</div>
    <h3 class="v-titoletto" data-sezione="vini">Vini</h3><div>${D.vini.map(schedaVino).join('')}</div>`;

/**
 * Punti attivi del villaggio. `img`: [file, larghezza, altezza, x e y dei piedi in pixel, classe]; `posto`: cella da cui si apre;
 * `lato`: bordo a cui si allinea l'etichetta; `giu`: pixel di cui l'etichetta scende sull'oggetto; `frase`: cosa si legge avvicinandosi.
 */
function puntiVillaggio(b, elenco) {
    const s = SIMBOLI[b.id];
    const vicino = (passo) => D.borghi.find((x) => x.ordine === b.ordine + passo) ?? D.destinazioni_esterne.find((x) => x.id === OLTRE[b.id]);
    const prima = vicino(-1), dopo = vicino(1);
    const unito = (nome) => nome.replaceAll(' ', '\u00a0'); // il cartello va a capo solo dopo "Verso"
    const cartello = (id, meta, nome, x, posto, lato) => ({ id, nome, icona: '🧭', img: ['cartello', 24, 30, x, 62], posto, lato, giu: -1, cartello: true, frase: `I sentieri verso ${meta.nome}.`, html: () => schedaCartello(b.id, meta) });
    return [
        cartello('indietro', prima, `←\u00a0Verso ${unito(prima.nome)}`, 14, [0, 4], 'sinistra'),
        cartello('avanti', dopo, `Verso ${unito(dopo.nome)}\u00a0→`, 194, [12, 4], 'destra'),
        { id: 'simbolo', nome: 'Attrazioni', icona: s.icona, img: [s.immagine, 72, 68, 104, 88], posto: [6, 6], frase: `${s.nome} e gli altri luoghi da vedere.`, html: () => elenco(['attrazioni'], 'Attrazioni') },
        D.bus_lista.zone.some((z) => slug(z.zona) === b.id) && { id: 'bus', nome: 'Bus', icona: '🚌', img: ['fermata', 16, 34, 44, 84], posto: [3, 5], frase: 'Guarda le corse del giorno.', html: () => schedaBus(b.id) },
        { id: 'info', nome: 'Info Point', icona: 'ℹ️', img: ['info', 46, 62, 24, 156], posto: [3, 9], lato: 'sinistra', frase: 'Card, prenotazione Via dell\'Amore e numeri utili.', html: () => schedaInfo(b) },
        { id: 'mercato', nome: 'Mercato', icona: '🧺', img: ['mercato', 66, 48, 104, 156], posto: [6, 10], frase: 'Prodotti tipici e vini delle 5 Terre.', html: schedaMercato },
        { id: 'farmacia', nome: 'Farmacia', icona: '💊', img: ['farmacia', 46, 62, 184, 156], posto: [9, 9], lato: 'destra', frase: 'Farmacia e Guardia Medica, con i numeri da chiamare.', html: () => schedaFarmacia(b) },
        { id: 'ristoranti', nome: 'Ristoranti', icona: '🍽️', img: ['ristoranti', 60, 64, 33, 230], posto: [5, 13], giu: 8, frase: 'L\'oste: «Fame? Ti dico io dove mangiare!»', html: () => elenco(['ristoranti'], 'Ristoranti') },
        { id: 'stazione', nome: 'Stazione', icona: '🚆', img: ['stazione', 66, 65, 172, 230], posto: [10, 14], giu: 12, frase: 'Orari e biglietti dei treni.', html: () => schedaTreno(b.id) },
        b.spiagge.length && { id: 'spiaggia', nome: 'Spiaggia', icona: '🏖️', img: ['spiaggia', 66, 48, 33, 334], posto: [2, 16], lato: 'sinistra', giu: 5, frase: 'Un tuffo? Guarda com\'è la spiaggia.', html: () => (b.spiagge.length === 1 ? scheda(b.spiagge[0], 'foglio-titolo') : elenco(['spiagge'], 'Spiagge')) },
        { id: 'molo', nome: 'Molo battelli', icona: '⛴️', img: ['traghetto', 42, 94, 184, 380, 'v-onda'], posto: [9, 19], lato: 'destra', giu: 8, frase: 'Oggi si salpa? Controlla i battelli.', html: () => schedaBattello(b.id) }
    ].filter(Boolean);
}

/** Curiosità dietro ai limoni: tutte prese dai dati. */
function curiosita(b) {
    const prodotti = D.prodotti.map((p) => [t(p.nome), t(p.descrizione)]).sort(([a], [c]) => /limon/i.test(c) - /limon/i.test(a));
    return [prodotti[0], ...b.attrazioni.filter((x) => t(x.curiosita)).map((x) => [t(x.nome), t(x.curiosita)]), ...prodotti.slice(1)].slice(0, LIMONI.length);
}

/* ── Meteo di Chicco: stessa fonte gratuita di five2go.it, chiesta solo al tocco e tenuta 15 minuti ── */
const CIELO = [[0, '☀️ Sereno'], [3, '⛅ Nuvoloso'], [48, '🌫️ Nebbia'], [67, '🌧️ Pioggia'], [77, '❄️ Neve'], [99, '⛈️ Rovesci']];
let ultimoMeteo = null;
async function meteo() {
    try {
        if (!ultimoMeteo || Date.now() - ultimoMeteo.ora > 9e5) {
            const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=44.099&longitude=9.738&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto', { signal: AbortSignal.timeout(8000) });
            if (!r.ok) throw Error(r.status);
            ultimoMeteo = { ora: Date.now(), ...(await r.json()).current };
        }
        const { temperature_2m: gradi, relative_humidity_2m: umido, wind_speed_10m: vento, weather_code: codice } = ultimoMeteo;
        const consiglio = vento > 25 ? 'C\'è vento forte: prima di andare al molo controlla che i battelli partano.' : codice > 48 ? 'Meglio stare al coperto: passa dal mercato o dall\'oste.' : 'Bel momento per esplorare il borgo.';
        return `${CIELO.find(([max]) => codice <= max)[1]}, ${Math.round(gradi)}°C · 💧 ${Math.round(umido)}% · 💨 ${Math.round(vento)} km/h<br>${consiglio}`;
    } catch {
        return 'Non riesco a vedere il cielo adesso. Riprova tra poco.';
    }
}

/* ── Passaporto: timbri dei luoghi aperti e limoni raccolti, salvati solo su questo dispositivo ── */
const CHIAVE = 'five2go-passaporto';
function leggiPassaporto(id) {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(CHIAVE))?.[id] ?? {}; } catch { /* memoria non disponibile o rovinata: si riparte da zero */ }
    return { timbri: new Set(p.timbri), limoni: new Set(p.limoni) };
}
function salvaPassaporto(id, { timbri, limoni }) {
    try { localStorage.setItem(CHIAVE, JSON.stringify({ ...JSON.parse(localStorage.getItem(CHIAVE)), [id]: { timbri: [...timbri], limoni: [...limoni] } })); } catch { /* si gioca lo stesso, senza salvare */ }
}

/** Celle da attraversare, partenza esclusa; null se non ci si arriva. */
function percorso(da, a) {
    const chiave = (c) => c.join();
    const prima = new Map([[chiave(da), null]]);
    for (const coda = [da]; coda.length;) {
        const c = coda.shift();
        if (chiave(c) === chiave(a)) {
            const passi = [];
            for (let p = c; prima.get(chiave(p)); p = prima.get(chiave(p))) passi.unshift(p);
            return passi;
        }
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
            const n = [c[0] + dx, c[1] + dy];
            if (!libera(...n) || prima.has(chiave(n))) continue;
            prima.set(chiave(n), c);
            coda.push(n);
        }
    }
    return null;
}

function vistaVillaggio(b, filtro) {
    const piene = CATEGORIE.filter(([k]) => b[k].length);
    let ultimoElenco = null; // [categorie, titolo] a cui torna il pulsante "← Elenco"

    const elenco = (categorie = piene.map(([k]) => k), titolo = `Tutto a ${b.nome}`) => {
        const dormire = categorie.length > 1 && ALLOGGI.some((a) => a.borgo === b.id);
        ultimoElenco = [categorie, titolo];
        const mostrate = piene.filter(([k]) => categorie.includes(k));
        return `<h2 id="foglio-titolo">${esc(titolo)}</h2>
            ${mostrate.length > 3 ? `<nav class="v-salti" aria-label="Vai alla categoria">${mostrate.map(([k, n]) => `<button data-salta="${k}">${ICONE[k]} ${n}</button>`).join('')}${dormire ? '<button data-alloggi>🛏️ Alloggi</button>' : ''}</nav>` : ''}
            <div class="v-elenco">${mostrate.map(([k, n]) => `${mostrate.length > 1 ? `<h3 data-sezione="${k}">${n}</h3>` : ''}${k === 'sentieri' ? avvisoSentieri() : ''}
            ${b[k].map((x) => `<button data-id="${esc(x.id)}"><span aria-hidden="true">${iconaVoce(k, x)}</span><span><b>${esc(t(x.nome))}</b><small>${esc((x.km && `${String(x.km).replace('.', ',')} km, circa ${durata(x.minuti)}`) || t(x.descrizione) || t(x.categoria) || x.indirizzo || x.orari)}</small></span></button>`).join('')}
            ${['gelaterie', 'acqua_bagni'].includes(k) ? '<p class="soft">Dati © OpenStreetMap</p>' : ''}`).join('') || '<p>Nessuna voce nei dati.</p>'}</div>`;
    };
    const punti = puntiVillaggio(b, elenco);
    const fatti = curiosita(b);
    const diario = leggiPassaporto(b.id);
    const finito = () => punti.every((p) => diario.timbri.has(p.id)) && diario.limoni.size >= LIMONI.length;
    const oggetto = ([file, w, h, x, y, classe = ''], id = '') => `<i class="v-cosa ${classe}" data-o="${id}" style="--w:${w};--h:${h};--x:${x};--y:${y};z-index:${y};background-image:url(assets/${file}.png)"></i>`;

    app.innerHTML = `<div class="villaggio">
        <div class="v-barra"><a href="${DEMO ? '../' : `#/da/${b.id}`}" aria-label="${DEMO ? 'Esci dalla demo' : 'Torna alla mappa dei 5 borghi'}">‹</a><button class="v-chicco" aria-label="Chiedi il meteo a Chicco"><img src="assets/chicco.png" alt=""></button><div><small>Five2Go${DEMO ? ' · Demo' : ''}</small><h1>${esc(b.nome)}</h1></div>
            <button class="v-passaporto"><span aria-hidden="true">📖</span> <span class="v-conto"></span></button></div>
        <div class="v-gioco" tabindex="0" role="application" aria-label="Villaggio di ${esc(b.nome)}. Frecce per camminare, Invio per aprire il punto vicino.">
            <div class="v-mondo" style="background-image:url(assets/villaggio.png)">
                ${punti.map((p) => oggetto(p.img, p.id)).join('')}${DECORI.map((d) => oggetto(d, d[0] === 'oste' ? 'ristoranti' : '')).join('')}
                ${LIMONI.map((posto, n) => { const [x, y] = piedi(posto); return `<i class="v-cosa v-limone" data-l="${n}" style="--w:14;--h:14;--x:${x};--y:${y};z-index:${y};background-image:url(assets/limone.png)"></i>`; }).join('')}
                <i class="v-meta" hidden></i><i class="v-cosa v-eroe" style="--w:16;--h:26"></i>
                ${punti.map(({ id, nome, icona, img: [, w, h, x, y], lato = '', giu = 0, cartello }) => `<button class="v-punto${cartello ? ' v-cartello' : ''}" data-p="${id}" data-lato="${lato}" style="--w:${w};--h:${h};--x:${x};--y:${y};--giu:${giu}"><span>${cartello ? '' : `<i aria-hidden="true">${icona}</i> `}${esc(nome)}</span></button>`).join('')}
            </div>
            <p class="v-nota" role="status" hidden></p>
        </div>
        <div class="v-azioni"><p class="v-parla" aria-live="polite"></p><button class="btn v-lista">☰ Elenco</button><button class="btn v-apri" disabled></button></div>
        <dialog class="foglio" aria-labelledby="foglio-titolo"></dialog>
    </div>`;
    const el = (s) => app.querySelector(s);
    const [gioco, mondo, eroe, foglio, bottone, parla, nota, meta] = ['.v-gioco', '.v-mondo', '.v-eroe', '.foglio', '.v-apri', '.v-parla', '.v-nota', '.v-meta'].map(el);
    for (const p of punti) {
        p.el = el(`[data-p="${p.id}"]`);
        p.cose = [p.el, ...app.querySelectorAll(`[data-o="${p.id}"]`)];
    }

    /* ── Pannello: le stesse schede del resto dell'app ── */
    const mostraFoglio = (html, indietro = false) => {
        foglio.innerHTML = `<div class="f-corpo"><button class="f-chiudi" aria-label="Chiudi">✕</button>${indietro ? '<button class="btn alt f-indietro">← Elenco</button>' : ''}${html}</div>`;
        if (!foglio.open) foglio.showModal();
        foglio.scrollTop = 0;
        (foglio.querySelector('[autofocus]') ?? foglio.querySelector('.f-chiudi')).focus();
    };
    foglio.onclick = ({ target }) => {
        if (target.closest('[data-alloggi]')) return mostraFoglio(schedaAlloggi(b.id), true);
        const { id, salta, vai } = target.closest('[data-id], [data-salta], [data-vai]')?.dataset ?? {};
        // Tocco fuori dal pannello: il bersaglio è il dialog stesso, non il suo contenuto.
        if (target === foglio || target.closest('.f-chiudi')) foglio.close();
        else if (target.closest('.f-indietro')) mostraFoglio(elenco(...ultimoElenco));
        else if (target.closest('[data-azzera]')) { diario.timbri.clear(); diario.limoni.clear(); salvaPassaporto(b.id, diario); aggiornaPassaporto(); mostraFoglio(passaporto()); }
        else if (salta) foglio.querySelector(`[data-sezione="${salta}"]`).scrollIntoView();
        else if (vai) { foglio.close(); vaiAlPunto(punti.find((p) => p.id === vai)); }
        else if (id) mostraFoglio(scheda(piene.flatMap(([k]) => b[k]).find((x) => x.id === id), 'foglio-titolo'), true);
    };
    foglio.onchange = () => aggiornaViaggio(foglio, b.id);
    foglio.onclose = () => { foglio.innerHTML = ''; gioco.focus({ preventScroll: true }); if (nota.hidden) festeggia(); };

    /* ── Passaporto ── */
    const passaporto = () => {
        const dopo = D.borghi.find((x) => x.ordine === b.ordine + 1);
        return `<h2 id="foglio-titolo">${finito() ? `${esc(b.nome)} esplorata! 🎉` : `Passaporto di ${esc(b.nome)}`}</h2>
            <p>${finito() ? 'Hai tutti i timbri e tutti i limoni.' : 'Apri i luoghi del borgo per avere il timbro e raccogli i limoni: ognuno svela una curiosità.'}</p>
            ${finito() && dopo && !DEMO ? `<a class="btn" href="#/borgo/${dopo.id}">Prossima tappa: ${esc(dopo.nome)}</a>` : ''}
            <h3 class="v-titoletto">Timbri · ${diario.timbri.size} su ${punti.length}</h3>
            <div class="v-timbri">${punti.map((p) => `<button data-vai="${p.id}" class="${diario.timbri.has(p.id) ? 'preso' : ''}" aria-label="${esc(p.nome)}, ${diario.timbri.has(p.id) ? 'timbro preso' : 'da visitare'}: vai"><i aria-hidden="true">${p.icona}</i><span>${esc(p.nome.replace(/[←→]/g, '').trim())}</span></button>`).join('')}</div>
            <h3 class="v-titoletto">Limoni · ${diario.limoni.size} su ${LIMONI.length}</h3>
            <ul class="v-curiosi">${fatti.map(([titolo, testo], n) => (diario.limoni.has(n) ? `<li>🍋 <span><b>${esc(titolo)}</b> ${esc(testo)}</span></li>` : '<li class="soft">❔ <span>Limone ancora da trovare</span></li>')).join('')}</ul>
            ${diario.timbri.size + diario.limoni.size ? '<button class="btn alt" data-azzera>Ricomincia da capo</button>' : ''}`;
    };
    const aggiornaPassaporto = () => {
        el('.v-conto').textContent = `${diario.timbri.size + diario.limoni.size}/${punti.length + LIMONI.length}`;
        el('.v-passaporto').setAttribute('aria-label', `Passaporto: ${diario.timbri.size} timbri su ${punti.length}, ${diario.limoni.size} limoni su ${LIMONI.length}`);
        app.querySelectorAll('[data-l]').forEach((x) => { x.hidden = diario.limoni.has(Number(x.dataset.l)); });
    };
    let festa = false; // passaporto appena completato: si festeggia alla prima occasione
    const festeggia = () => { if (festa && !foglio.open) { festa = false; fermati(); mostraFoglio(passaporto()); } };
    const segna = (insieme, valore) => {
        insieme.add(valore);
        festa = finito();
        salvaPassaporto(b.id, diario);
        aggiornaPassaporto();
    };
    let spegni;
    const annuncia = (html, inAlto = false) => {
        nota.innerHTML = html;
        nota.classList.toggle('alto', inAlto);
        nota.hidden = false;
        clearTimeout(spegni);
        spegni = setTimeout(chiudiNota, 8000);
    };
    el('.v-chicco').onclick = async () => {
        annuncia('<b>Chicco</b> Guardo il cielo…', true);
        const frase = await meteo();
        if (gioco.isConnected && !foglio.open) annuncia(`<b>Chicco dice</b> ${frase}`, true);
    };
    const chiudiNota = () => { clearTimeout(spegni); nota.hidden = true; festeggia(); };
    const raccogli = () => LIMONI.forEach((posto, n) => {
        const [x, y] = piedi(posto);
        if (diario.limoni.has(n) || Math.hypot(x - io.x, y - io.y) > 12) return;
        segna(diario.limoni, n);
        annuncia(`<b>🍋 Lo sapevi? ${esc(fatti[n][0])}</b> ${esc(fatti[n][1])}`);
    });

    /* ── Personaggio ── */
    const [x0, y0] = piedi(PARTENZA);
    const io = { x: x0, y: y0, strada: [], verso: 0, specchio: false, passo: 0 };
    const premuti = new Set();
    let scelto = null; // punto toccato, anche se lontano
    let attivo; // punto che il pulsante apre adesso; null se non ce n'è, undefined prima del primo disegno
    let zoom = 1;

    const gira = (dx, dy) => {
        const lato = Math.abs(dx) > Math.abs(dy);
        io.verso = lato ? 3 : dy < 0 ? 6 : 0;
        io.specchio = lato && dx < 0;
    };
    const ok = (x, y) => [-4, 4].every((lato) => libera(...cella(x + lato, y)));
    /** Dal percorso a celle toglie i passaggi inutili, così si cammina dritto e non a scalini. */
    const raddrizza = (tappe) => {
        const vista = ([x, y], [u, w]) => {
            const n = Math.ceil(Math.hypot(u - x, w - y) / 2);
            return Array.from({ length: n + 1 }, (_, i) => i / (n || 1)).every((q) => ok(x + (u - x) * q, y + (w - y) * q));
        };
        const strada = [];
        for (let da = [io.x, io.y], i = 0; i < tappe.length; i++) {
            if (i + 1 < tappe.length && vista(da, tappe[i + 1])) continue;
            strada.push(da = tappe[i]);
        }
        return strada;
    };
    const vaiA = (cellaMeta) => {
        io.strada = raddrizza((percorso(cella(io.x, io.y), cellaMeta) ?? []).map(piedi));
        const [x, y] = piedi(cellaMeta);
        meta.style.cssText = `--x:${x};--y:${y}`;
    };
    const fermati = () => { premuti.clear(); io.strada = []; scelto = null; };
    const muovi = (sec) => {
        const somma = [...premuti].reduce(([x, y], k) => [x + TASTI[k][0], y + TASTI[k][1]], [0, 0]).map(Math.sign);
        let resta = VELOCITA * sec;
        if (somma[0] || somma[1]) {
            // Libero, un asse alla volta: così scivola lungo i muri.
            io.strada = [];
            scelto = null;
            const passo = resta / Math.hypot(...somma);
            if (ok(io.x + somma[0] * passo, io.y)) io.x += somma[0] * passo;
            if (ok(io.x, io.y + somma[1] * passo)) io.y += somma[1] * passo;
            gira(...somma);
            return true;
        }
        if (!io.strada.length) return false;
        while (resta > 0 && io.strada.length) {
            const [mx, my] = io.strada[0];
            const dx = mx - io.x, dy = my - io.y, d = Math.hypot(dx, dy);
            if (d > 0.01) gira(dx, dy);
            const q = d > resta ? resta / d : 1;
            io.x += dx * q; io.y += dy * q;
            if (q === 1) io.strada.shift();
            resta -= d;
        }
        return true;
    };

    const disegna = (cammina, sec) => {
        io.passo = cammina ? io.passo + sec : 0;
        const quadro = io.verso + (cammina ? 1 + Math.floor(io.passo / 0.16) % 2 : 0);
        eroe.style.cssText = `--w:16;--h:26;--x:${io.x.toFixed(2)};--y:${io.y.toFixed(2)};--q:${quadro};--lato:${io.specchio ? -1 : 1};z-index:${Math.round(io.y)}`;
        const centra = (p, vista, tutto) => Math.round(Math.max(Math.min(0, vista - tutto), Math.min(0, vista / 2 - p)));
        mondo.style.transform = `translate(${centra(io.x * zoom, gioco.clientWidth, mondo.offsetWidth)}px,${centra(io.y * zoom, gioco.clientHeight, mondo.offsetHeight)}px)`;

        const distanza = (p) => { const [x, y] = piedi(p.posto); return Math.hypot(x - io.x, y - io.y) / CELLA; };
        const vicino = punti.filter((p) => distanza(p) <= VICINO).sort((p, q) => distanza(p) - distanza(q))[0] ?? null;
        const nuovo = scelto ?? vicino;
        if (nuovo === attivo) return;
        attivo?.cose.forEach((c) => c.classList.remove('attivo'));
        attivo = nuovo;
        attivo?.cose.forEach((c) => c.classList.add('attivo'));
        bottone.disabled = !attivo;
        bottone.textContent = attivo ? `Apri: ${attivo.nome.replace(/[←→]/g, '').trim()}` : 'Avvicinati a un luogo';
        parla.innerHTML = attivo ? `<i aria-hidden="true">${attivo.icona}</i><span>${esc(attivo.frase)}</span>` : '<i><img src="assets/chicco.png" alt="Chicco:"></i><span>Tocca un luogo per andarci, cerca i limoni, o tocca me per il meteo!</span>';
    };

    const apriAttivo = () => {
        if (!attivo) return;
        const p = attivo;
        fermati();
        const nuovo = !diario.timbri.has(p.id);
        if (nuovo) segna(diario.timbri, p.id);
        mostraFoglio(`${nuovo ? `<p class="f-timbro">Nuovo timbro ${p.icona} ${diario.timbri.size}/${punti.length}</p>` : ''}${p.html()}`);
    };
    const vaiAlPunto = (p) => { scelto = p; vaiA(p.posto); };
    el('.v-passaporto').onclick = () => { fermati(); mostraFoglio(passaporto()); };
    bottone.onclick = apriAttivo;
    el('.v-lista').onclick = () => { fermati(); mostraFoglio(elenco()); };

    mondo.onclick = (e) => {
        chiudiNota();
        if (foglio.open) return;
        const p = punti.find((q) => q.el === e.target.closest('.v-punto'));
        if (p && p === attivo) return apriAttivo();
        if (p) return vaiAlPunto(p);
        scelto = null;
        // Terra: la cella toccata o, se non si cammina, la più vicina.
        const r = mondo.getBoundingClientRect();
        const [cx, cy] = [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom];
        let meglio = null, minima = Infinity;
        GRIGLIA.forEach((riga, y) => [...riga].forEach((c, x) => {
            const d = Math.hypot(x * CELLA + 8 - cx, y * CELLA + 8 - cy);
            if (c === '.' && d < minima) { minima = d; meglio = [x, y]; }
        }));
        vaiA(meglio);
    };

    /* ── Tastiera e ciclo: si fermano da soli quando si cambia pagina ── */
    const fine = new AbortController();
    const ascolta = (nome, f) => addEventListener(nome, f, { signal: fine.signal });
    ascolta('keydown', (e) => {
        if (foglio.open || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (TASTI[k]) {
            e.preventDefault();
            premuti.add(k);
            gioco.focus({ preventScroll: true });
        } else if (k === 'e' || (['enter', ' '].includes(k) && !document.activeElement.closest('button, a'))) {
            e.preventDefault();
            apriAttivo();
        }
    });
    ascolta('keyup', (e) => premuti.delete(e.key.toLowerCase()));
    ascolta('blur', () => premuti.clear());

    const misura = () => {
        zoom = Math.max(gioco.clientWidth / (GRIGLIA[0].length * CELLA), gioco.clientHeight / (GRIGLIA.length * CELLA));
        mondo.style.setProperty('--s', `${zoom}px`);
        disegna(false, 0);
    };
    mondo.style.width = `calc(var(--s) * ${GRIGLIA[0].length * CELLA})`;
    mondo.style.height = `calc(var(--s) * ${GRIGLIA.length * CELLA})`;
    new ResizeObserver(misura).observe(gioco);
    aggiornaPassaporto();
    misura();
    if (piene.some(([k]) => k === filtro)) mostraFoglio(elenco([filtro], piene.find(([k]) => k === filtro)[1]));
    let prima = performance.now();
    requestAnimationFrame(function ciclo(ora) {
        if (!gioco.isConnected) return fine.abort();
        const sec = Math.min(0.1, Math.max(0, (ora - prima) / 1000));
        prima = ora;
        if (!foglio.open) {
            disegna(muovi(sec), sec);
            meta.hidden = !io.strada.length;
            raccogli();
            // Luogo toccato e raggiunto: si apre da solo.
            if (scelto && !io.strada.length) apriAttivo();
        }
        requestAnimationFrame(ciclo);
    });
}

/* ── Schede dei trasporti: ogni mezzo ha la sua ── */

const sceltaMeta = (mete) => `<label>Dove vuoi andare?<select name="a">${mete.map((l) => `<option value="${l.id}">${esc(l.nome)}</option>`).join('')}</select></label>`;
const sceltaGiorno = () => `<label>Giorno <input type="date" value="${oggi()}"></label>`;
const altriLuoghi = (da) => [...D.borghi, ...D.destinazioni_esterne].filter((l) => l.id !== da);

const conLink = (testo) => esc(testo).replace(/https:\/\/[^\s<]*[^\s<.,]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.split('/')[2]}</a>`);
const infoMezzo = (mezzo) => `<details class="card"><summary><b>🎟️ Biglietti e avvisi</b></summary><p>${conLink(t(D.trasporti_info[mezzo].info))}</p><p>${conLink(t(D.trasporti_info[mezzo].biglietti))}</p></details>`;

function schedaTreno(da) {
    const { treno } = Object.values(D.trasporti_mappa)[0];
    return `<h2 id="foglio-titolo">Stazione di ${esc(nomeLuogo(da))}</h2>
        <section class="card"><h3>🚆 Treno</h3><p>I treni collegano tutti e cinque i borghi, La Spezia e Levanto. Orari e biglietti sono sul sito ufficiale.</p>${esterno(treno.link, 'Orari su Trenitalia')}</section>
        <section class="card"><h3>🎫 Card Treno</h3><p>Viaggi illimitati tra La Spezia, le Cinque Terre e Levanto. Prezzi e acquisto sono all'Info Point.</p><button class="btn alt" data-vai="info">Vai all'Info Point</button></section>`;
}

function schedaBattello(da) {
    const mete = altriLuoghi(da).filter((l) => cercaTrasporti(da, l.id, 'battello').stato !== 'non_disponibile');
    return `<h2 id="foglio-titolo">Molo di ${esc(nomeLuogo(da))}</h2>${mete.length ? `${sceltaMeta(mete)}${sceltaGiorno()}
        <section class="card"><h3>⛴️ Battello</h3><div data-battello aria-live="polite">${htmlRisultato(cercaTrasporti(da, mete[0].id, 'battello'))}</div></section>${infoMezzo('battello')}` : '<p>Nei dati non ci sono battelli da questo borgo.</p>'}`;
}

function schedaBus(da) {
    return `<h2 id="foglio-titolo">Bus a ${esc(nomeLuogo(da))}</h2>${sceltaGiorno()}<section class="card"><h3>🚌 Bus</h3><div data-bus aria-live="polite">${htmlRisultato(cercaTrasporti(da, null, 'bus'))}</div></section>${infoMezzo('bus')}`;
}

/** Dopo un cambio di meta o di giorno: aggiorna solo i mezzi presenti nella scheda. */
function aggiornaViaggio(foglio, da) {
    const a = foglio.querySelector('[name=a]')?.value ?? null;
    const giorno = foglio.querySelector('[type=date]')?.value;
    const [battello, bus] = ['battello', 'bus'].map((m) => foglio.querySelector(`[data-${m}]`));
    if (!isData(giorno)) return;
    if (battello) battello.innerHTML = htmlRisultato(cercaTrasporti(da, a, 'battello', giorno));
    if (bus) bus.innerHTML = htmlRisultato(cercaTrasporti(da, a, 'bus', giorno));
}
