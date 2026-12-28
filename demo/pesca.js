'use strict';
/* Pesca: modulo a sé, si apre con Pesca.apri('riomaggiore'). Specie e probabilità stanno in data/pesci.json.
   La collezione (specie scoperte e record) è salvata solo su questo dispositivo. Ogni pesce preso finisce anche
   in squadra o nel deposito: vedi pesciStore.js. Qui non si combatte.
   Stati: pronto → carica → lancio → attesa → abbocca → cattura → salpo → preso, oppure fuga → pronto.
   Nella cattura si tiene premuto per recuperare, si inclina la canna dalla parte opposta al pesce e si lascia quando salta. */
const Pesca = (() => {
    const CHIAVE = 'five2go-pesca';
    const fra = (a, b) => a + Math.random() * (b - a);
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

    /** Difficoltà e aspetto. zona: ampiezza della tensione giusta; finestra: secondi per ferrare; stanca e recupero: quanto in fretta cede e si avvicina; fiato: strappi prima di un riposo. */
    const RARITA = {
        comune: { colore: '#5c6670', stelle: 1, zona: 0.42, finestra: 0.8, stanca: 0.11, recupero: 0.125, foga: 1.06, fiato: 2 },
        'non comune': { colore: '#2f7d4f', stelle: 2, zona: 0.38, finestra: 0.62, stanca: 0.088, recupero: 0.115, foga: 1.05, fiato: 3 },
        raro: { colore: '#2f6675', stelle: 3, zona: 0.35, finestra: 0.5, stanca: 0.068, recupero: 0.11, foga: 1.04, fiato: 3 },
        leggendario: { colore: '#b0573a', stelle: 4, zona: 0.32, finestra: 0.42, stanca: 0.052, recupero: 0.105, foga: 1.02, fiato: 4 }
    };
    const FINESTRA_MINIMA = 0.38; // sotto non ci arriva nessuno

    /* ── La sfida: regole pure, senza schermo. Il pesce ha un lato (x, da -1 a 1), una distanza (0 = a riva) e un vigore che cala ── */
    /** Cosa può fare un pesce. tira: quanto tende la lenza; lato: velocità di fianco; fuga: metri che si riprende; poi: la mossa che segue sempre. */
    const FASI = {
        nuota: { durata: [0.8, 1.5], tira: 0.3, lato: 0.45 },
        ondeggia: { durata: [1.8, 2.8], tira: 0.5, lato: 0.9, onda: 2.1 },
        trema: { durata: [0.8, 1.4], tira: 0.75, lato: 0.3, testate: true },
        scatto: { durata: [0.7, 1.2], tira: 1, lato: 1.7, fuga: 0.17, strappo: true, gira: true },
        affonda: { durata: [0.9, 1.5], tira: 1.12, lato: 0.6, fuga: 0.24, strappo: true },
        risale: { durata: [0.55, 0.75], tira: 0.45, lato: 0.5, poi: 'salto' },
        salto: { durata: [0.75, 0.9], tira: 0, lato: 0.7, strappo: true, aria: true },
        finta: { durata: [0.4, 0.75], tira: 0, lato: 0, poi: 'scatto' },
        riposo: { durata: [1.1, 1.8], tira: 0.05, lato: 0.12 }
    };
    /** Stili di lotta: peso di ogni mossa e come lo racconta la scheda. */
    const COMPORTAMENTI = {
        calmo: { mosse: { nuota: 5, ondeggia: 2, risale: 1 }, come: 'Nuota tranquillo, ma ogni tanto punta la superficie.' },
        guizzo: { mosse: { scatto: 4, nuota: 4, trema: 1 }, come: 'Guizzi brevi e nervosi, uno dopo l\'altro.' },
        onda: { mosse: { ondeggia: 4, nuota: 2, scatto: 1 }, come: 'Sale e scende a onde larghe.' },
        fondo: { mosse: { affonda: 3, nuota: 3, trema: 1 }, come: 'Cerca sempre di tornare sul fondo.' },
        scatti: { mosse: { scatto: 5, finta: 2, nuota: 2 }, come: 'Scatti improvvisi e qualche finta.' },
        incollato: { mosse: { affonda: 4, trema: 2, finta: 2, nuota: 1 }, come: 'Si incolla al fondo e poi schizza via.' },
        testate: { mosse: { trema: 4, scatto: 2, affonda: 2, nuota: 1 }, come: 'Dà testate secche che tendono la lenza.' },
        fuggitivo: { mosse: { risale: 3, affonda: 2, scatto: 1, nuota: 2 }, come: 'Fughe lunghe, prima su e poi giù.' },
        retromarcia: { mosse: { finta: 4, ondeggia: 3, nuota: 1 }, come: 'Si ferma, poi riparte dalla parte opposta.' },
        agguato: { mosse: { finta: 4, affonda: 2, nuota: 2 }, come: 'Resta immobile come una roccia, poi esplode.' },
        spirale: { mosse: { trema: 4, scatto: 2, finta: 2 }, come: 'Si attorciglia alla lenza e strappa di colpo.' },
        abisso: { mosse: { affonda: 4, trema: 3, finta: 3 }, come: 'Tira verso il fondo con tutto il suo peso.' },
        carica: { mosse: { scatto: 3, affonda: 2, trema: 2, finta: 2 }, come: 'Alterna cariche, testate e finte.' },
        siluro: { mosse: { risale: 2, affonda: 3, scatto: 1, ondeggia: 2, nuota: 1 }, come: 'Velocissimo: fughe da un capo all\'altro.' },
        tana: { mosse: { affonda: 5, finta: 2, scatto: 1, trema: 2 }, come: 'Vuole la sua tana: se arriva sul fondo non molla.' },
        marea: { mosse: { ondeggia: 4, risale: 2, affonda: 2, trema: 1 }, come: 'Lento e pesantissimo, come la marea.' }
    };

    /** Dove vive il pesce cambia la lotta: chi salta di più, chi scende di più. Scogli e sabbia si vedono in avanzaSfida; a parole sta in pesci.json, "tratti". */
    const TRATTI = { Acqua: { risale: 1.6, scatto: 1.2 }, Profondo: { affonda: 1.35 } };

    /** Nuovo duello. taglia 0-1: un esemplare grosso tira di più. luogo: { corrente, risacca, fondale } da pesci.json. aiuti: { zona, tensione, recupero } dall'attrezzatura (pesciStore.js). */
    const nuovaSfida = (p, taglia, luogo = {}, aiuti = {}) => ({
        p, luogo, aiuti, r: RARITA[p.rarita], stile: COMPORTAMENTI[p.comportamento] ?? COMPORTAMENTI.calmo,
        forza: (0.75 + p.stats_base.att / 300) * (0.86 + 0.36 * taglia) * RARITA[p.rarita].foga, agile: 0.8 + p.stats_base.vel / 320 - 0.15 * taglia,
        t: 0, seme: fra(0, 9), fase: 'nuota', resta: 1.3, strappi: 0, x: fra(-0.25, 0.25), dir: Math.random() < 0.5 ? -1 : 1, dist: p.tipo === 'Profondo' ? 0.84 : 0.8, vigore: 1, fermo: 0, avviso: null,
        canna: 0, contro: 0, tensione: 0.3, tira: 0, molle: 0, rotta: 0, zona: [0.3, 0.7], buona: true, ultima: false, esito: null
    });
    const cambiaFase = (d, scelta) => {
        const prima = d.fase;
        let nuova = scelta ?? FASI[prima].poi;
        if (!nuova && d.strappi >= d.r.fiato) { nuova = 'riposo'; d.strappi = 0; }
        if (!nuova) {
            // Dove il fondale è profondo si scappa più spesso verso il basso.
            const mosse = Object.entries(d.stile.mosse).filter(([m]) => m !== prima || m === 'nuota').map(([m, w]) => [m, w * (TRATTI[d.p.tipo]?.[m] ?? 1) * (m === 'affonda' ? d.luogo.fondale ?? 1 : 1)]);
            let x = Math.random() * mosse.reduce((a, [, w]) => a + w, 0);
            nuova = (mosse.find(([, w]) => (x -= w) < 0) ?? mosse[0])[0];
        }
        const f = FASI[nuova];
        if (f.tira > 0.6 || f.aria) d.strappi += 1;
        // Gli scatti cambiano spesso lato; vicino al bordo si torna sempre verso il centro.
        if (f.gira ? Math.random() < 0.65 : Math.random() < 0.3 && !f.aria) d.dir *= -1;
        if (Math.abs(d.x) > 0.7) d.dir = -Math.sign(d.x);
        Object.assign(d, { fase: nuova, durata: d.resta = fra(...f.durata), inizio: d.t });
    };
    /** Avanza di `s` secondi. `tenuto`: si recupera; `piega`: dove si vuole la canna, da -1 a 1. Alla fine esito = 'preso', 'slamato', 'spezzata' o 'fuggito'. */
    const avanzaSfida = (d, tenuto, s, piega = 0) => {
        if (d.esito) return d;
        d.t += s;
        d.resta -= s;
        if (d.resta <= 0) cambiaFase(d);
        const { r, luogo } = d;
        // Quando si vede a riva dà l'ultimo strappo.
        if (!d.ultima && d.dist < 0.2 && d.vigore > 0.2) { d.ultima = true; cambiaFase(d, 'affonda'); }
        const f = FASI[d.fase], k = d.t - (d.inizio ?? 0), fiato = 0.4 + 0.6 * d.vigore;
        d.canna += stringi(piega - d.canna, -5 * s, 5 * s);
        if (f.onda) d.dir = Math.sin(k * f.onda * d.agile + d.seme) < 0 ? -1 : 1;
        d.tira = f.tira * d.forza * fiato * (f.testate ? 0.8 + 0.35 * Math.sin(k * 17) : 1);

        // Di lato: va dove vuole lui, la canna lo riporta, la corrente lo trascina a folate.
        d.folata = (luogo.corrente ?? 0) * Math.sin(d.t * 0.9 + d.seme) * 1.6;
        d.x += (d.dir * f.lato * d.agile * 0.55 * fiato + d.canna * (tenuto ? 0.34 : 0.14) + d.folata * 0.3) * s;
        if (Math.abs(d.x) > 1) { d.x = Math.sign(d.x); d.dir = -d.dir; }
        d.contro = stringi(-d.canna * d.dir * 1.25, -1, 1); // 1: canna dalla parte opposta

        // Scoglio: ai lati la lenza si sfrega. Sabbia: se resta senza tiro si insabbia, e per smuoverlo bisogna insistere.
        const sfrega = d.p.tipo === 'Scoglio' && Math.abs(d.x) > 0.84 && !f.aria;
        if (d.p.tipo === 'Sabbia') d.fermo = stringi(d.fermo + (tenuto || f.aria ? -1.5 * s : s), 0, 1);
        const sepolto = d.fermo > (d.avviso === 'sabbia' ? 0 : 0.5);
        d.avviso = sfrega ? 'scogli' : sepolto ? 'sabbia' : null;

        // Lenza: insegue il tiro del pesce. Contrastarlo la scarica, assecondarlo la carica.
        const onda = (luogo.risacca ?? 0) * 0.35 * Math.sin(d.t * 2.1 + d.seme);
        const verso = f.aria ? (tenuto ? 1.3 : 0.32) : tenuto ? 0.38 + d.tira * (0.78 - 0.42 * d.contro) + onda : 0.03 + d.tira * (0.52 - 0.16 * d.contro) + onda * 0.5;
        const meta = verso + (sfrega ? 0.12 : 0) + (sepolto && tenuto ? 0.08 : 0);
        d.tensione = stringi(d.tensione + (meta - d.tensione) * (1 - Math.exp(-s * (meta > d.tensione ? 2 * (d.aiuti.tensione ?? 1) : 2.6))), 0, 1.02);
        const mezza = r.zona * (d.aiuti.zona ?? 1) / 2;
        d.zona = [0.5 - mezza, 0.5 + mezza];
        d.buona = d.tensione > d.zona[0] && d.tensione < d.zona[1];

        d.vigore = stringi(d.vigore - s * r.stanca * (d.buona ? 0.4 + 1.3 * Math.max(0, d.contro) : 0.1) * (d.fase === 'riposo' ? 0.6 : 1));
        const cede = stringi(1.2 - d.tira * 0.7 - d.vigore * 0.7, 0.04, 1.2) * (d.fase === 'riposo' ? 1.35 : 1);
        if (tenuto && !f.aria) d.dist -= s * r.recupero * (d.aiuti.recupero ?? 1) * cede * (sepolto ? 0.4 : 1);
        d.dist += s * (f.fuga ?? 0) * d.forza * fiato * (tenuto ? 0.6 : 1.1) * (1 - 0.45 * Math.max(0, d.contro)) + (tenuto ? 0 : s * d.tira * 0.035);

        d.molle = d.tensione < 0.14 ? d.molle + s : Math.max(0, d.molle - s * 2);
        d.rotta = d.tensione > 0.97 ? d.rotta + s : 0;
        if (d.rotta > 0.2) d.esito = 'spezzata';
        else if (d.molle > 1.3) d.esito = 'slamato';
        else if (d.dist > 1.25) d.esito = 'fuggito';
        else if (d.dist <= 0) d.esito = 'preso';
        return d;
    };

    const NOMI = { riomaggiore: 'Riomaggiore', manarola: 'Manarola', corniglia: 'Corniglia', vernazza: 'Vernazza', monterosso: 'Monterosso' };
    const SABBIA = ['vernazza', 'monterosso'];
    const SCURO = '#2b1f33';

    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const peso = (kg) => (kg < 1 ? `${Math.max(1, Math.round(kg * 1000))} g` : `${kg.toFixed(kg < 100 ? 1 : 0).replace('.', ',')} kg`);

    const ARCO = 'M16 100 A84 84 0 0 1 184 100'; // la tensione, intorno al mulinello

    let dati = null, partita = null;
    const carica = async () => (dati = await PesciStore.carica());

    /* ── Collezione: { id: { n, record, primo, borghi } } ── */
    const collezione = () => {
        try {
            const c = JSON.parse(localStorage.getItem(CHIAVE))?.pesci;
            return c && typeof c === 'object' ? c : {};
        } catch { return {}; }
    };
    const registra = (p, kg, borgo) => {
        const tutti = collezione(), prima = tutti[p.id];
        const record = Math.max(kg, Number(prima?.record) || 0);
        tutti[p.id] = { n: (Number(prima?.n) || 0) + 1, record, primo: prima?.primo ?? new Date().toISOString().slice(0, 10), borghi: [...new Set([...(Array.isArray(prima?.borghi) ? prima.borghi : []), borgo])] };
        try { localStorage.setItem(CHIAVE, JSON.stringify({ versione: 1, pesci: tutti })); } catch { /* si pesca lo stesso, senza salvare */ }
        return { nuovo: !prima, primato: Boolean(prima) && kg > (Number(prima.record) || 0) };
    };

    /** Le specie che si trovano in mare: le evoluzioni si ottengono solo in lotta. */
    const pescabili = () => dati.pesci.filter((p) => !p.evoluta && !p.leggenda);

    /** Probabilità di ogni specie in un borgo; `potenza` del lancio 0-1: lontano c'è acqua profonda, vicino il fondale. Certe specie ci sono solo di giorno o solo di notte.
        `tempo` (cielo.js): il clima avvicina certi tipi, e ogni specie ha cielo, mare e stagione preferiti. */
    const probabilita = (borgo, potenza = 0.5, rari = 1, ora = Momento.notte ? 'notte' : 'giorno', tempo = Cielo.adesso(), canna = 'galleggiante') => {
        const adatti = dati.canne[canna].tipi; // ogni canna arriva meglio a certi pesci
        const { tipi } = Cielo.effetti(tempo, dati.clima);
        const posto = dati.borghi[borgo]?.habitat ?? {};
        const distanza = { Profondo: 0.4 + 1.4 * potenza, Acqua: 0.7 + 0.6 * potenza, Scoglio: 1.3 - 0.6 * potenza, Sabbia: 1.3 - 0.6 * potenza };
        const pesi = dati.pesci.map((p) => (p.momento && p.momento !== ora ? 0 : p.rate) * (posto[p.tipo] ?? 1) * (distanza[p.tipo] ?? 1) * tipi[p.tipo] * (adatti[p.tipo] ?? 1) * dati.clima.preferenza ** Cielo.gradito(p, tempo) * (p.borghiBonus.includes(borgo) ? dati.moltiplicatoreBonus : 1)
            * (RARITA[p.rarita].stelle > 2 ? rari * (potenza > 0.9 ? 1.6 : 1) : 1));
        const somma = pesi.reduce((a, b) => a + b, 0);
        return dati.pesci.map((p, i) => [p, pesi[i] / somma]);
    };
    /** Ultime specie prese, dalla più fresca: per un po' abboccano meno, così le catture cambiano. */
    const recenti = [];
    const segnaPreso = (p) => { recenti.unshift(p.id); recenti.length = Math.min(recenti.length, dati.varieta.ripetute.length); };
    /** Estrae un pesce. `vicini`: specie già in acqua accanto (le ombre dello spinning), da non ripetere. */
    const pesca = (borgo, potenza, rari, tempo, canna, vicini = []) => {
        const { ripetute, nuova } = dati.varieta, presi = collezione();
        const lista = probabilita(borgo, potenza, rari, undefined, tempo, canna).map(([p, q]) => [p, vicini.includes(p.id) ? 0 : q * (ripetute[recenti.indexOf(p.id)] ?? 1) * (presi[p.id] ? 1 : nuova)]);
        let x = Math.random() * lista.reduce((n, [, q]) => n + q, 0);
        return (lista.find(([, q]) => (x -= q) < 0) ?? lista[0])[0];
    };

    /* ── Disegno dei pesci: 40x26 pixel, muso a sinistra, bordo scuro automatico ── */
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    /** Colore della regione, ma chiaro o scuro quanto l'originale, mescolato al colore di partenza. */
    const tinta = (colore, regione, quanto) => {
        const da = rgb(colore), r = rgb(regione), luce = ([x, y, z]) => 0.3 * x + 0.59 * y + 0.11 * z;
        const l = stringi(luce(da), 60, 215), k = luce(r), verso = r.map((v) => (l < k ? v * l / k : v + (255 - v) * (l - k) / (255 - k)));
        return `#${da.map((v, i) => Math.round(v + (verso[i] - v) * quanto).toString(16).padStart(2, '0')).join('')}`;
    };
    const pronti = new Map();
    /** `sagoma`: true oppure un colore, per la sola ombra. `regione`: il borgo di cattura, che dà i colori alla variante. */
    function sprite(p, sagoma = false, regione = '') {
        const nome = [p.id, sagoma, regione].join();
        if (pronti.has(nome)) return pronti.get(nome);
        const L = 40, H = 26, g = Array.from({ length: H }, () => Array(L).fill(null));
        const { forma, segni, colori } = p.disegno, r = dati?.regioni[regione]?.colore;
        const [dorso, pancia, dettaglio] = r ? [tinta(colori[0], r, p.evoluta || p.leggenda ? 0.28 : 0.72), tinta(colori[1], r, p.evoluta || p.leggenda ? 0.1 : 0.2), tinta(colori[2], r, p.evoluta || p.leggenda ? 0.1 : 0.45)] : colori;
        const punto = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (g[y]?.[x] !== undefined) g[y][x] = c; };
        const disco = (cx, cy, rx, ry, c) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / (rx + 0.4)) ** 2 + (y / (ry + 0.4)) ** 2 <= 1) punto(cx + x, cy + y, c); };
        const occhio = (x, y) => { punto(x, y, '#fff'); punto(x + 1, y, SCURO); punto(x, y - 1, '#fff'); punto(x + 1, y - 1, '#fff'); };
        const corpo = (x0, x1, alto, cy = 13) => {
            for (let x = x0; x <= x1; x++) {
                const q = (x - x0) / (x1 - x0), m = alto * Math.sin(Math.PI * q ** 0.62) ** 0.75 + (q > 0.85 ? 1 : 0);
                for (let y = -Math.round(m); y <= Math.round(m); y++) punto(x, cy + y, y < m * 0.15 ? dorso : pancia);
            }
            const t = Math.round(alto * 0.8); // coda a forbice
            for (let k = 0; k <= 5; k++) for (let y = -Math.round(1 + k * t / 5); y <= Math.round(1 + k * t / 5); y++) if (Math.abs(y) >= k - 2) punto(x1 + k, cy + y, dorso);
        };
        const segna = (x0, x1, cy, alto) => {
            const sopra = (x, y, c) => { if (g[y]?.[x]) g[y][x] = c; };
            for (let x = x0; x <= x1; x++) for (let y = cy - alto; y <= cy + alto; y++) {
                if (segni === 'riga' && y === cy) sopra(x, y, dettaglio);
                if (segni === 'righe' && (y - cy + 20) % 3 === 0) sopra(x, y, dettaglio);
                if (segni === 'fasce' && x % 5 === 0 && y < cy + alto * 0.6) sopra(x, y, dettaglio);
                if (['macchie', 'spine'].includes(segni) && (x * 7 + y * 5) % 17 < 2) sopra(x, y, dettaglio);
            }
        };
        if (forma === 'slanciato') {
            for (let k = 0; k < 6; k++) for (let y = 0; y < 3 - k / 2; y++) { punto(16 + k, 8 - y, dorso); punto(19 + k, 17 + y, dorso); }
            corpo(3, 32, 4); segna(9, 31, 13, 4); occhio(6, 12);
        } else if (forma === 'alto') {
            for (let x = 11; x < 26; x++) punto(x, 13 - Math.round(8.5 * Math.sin(Math.PI * ((x - 4) / 26) ** 0.62) ** 0.75), dorso);
            corpo(4, 30, 7); segna(12, 29, 13, 7); occhio(8, 11);
            for (let k = 0; k < 4; k++) { punto(15 + k, 15, dorso); punto(15 + k, 16, k < 3 ? dorso : pancia); }
            if (segni === 'fronte') for (let y = 7; y < 11; y++) { punto(9, y, dettaglio); punto(10, y - 1, dettaglio); }
            if (segni === 'coda') for (let y = 10; y < 17; y++) if (g[y][28]) punto(28, y, dettaglio);
        } else if (forma === 'grosso') {
            for (let x = 10; x < 28; x++) for (let y = 0; y < (x % 3 ? 2 : 4); y++) punto(x, 5 + Math.abs(x - 17) / 5 - y + 1, segni === 'spine' ? dettaglio : dorso);
            corpo(2, 31, 8); segna(9, 30, 13, 8); occhio(8, 10);
            for (let x = 3; x < 8; x++) punto(x, 15, SCURO); // boccone
            disco(17, 17, 3, 2, dettaglio);
        } else if (forma === 'piatto') {
            disco(18, 13, 14, 7, dettaglio); disco(18, 13, 13, 5, dorso); segna(6, 31, 13, 5); disco(34, 13, 2, 3, dorso); occhio(7, 11); occhio(10, 14);
        } else if (forma === 'serpe') {
            for (let x = 3; x < 38; x++) { const cy = 13 + 5 * Math.sin((x - 3) / 5.2), r = x < 30 ? 3 : 2; for (let y = -r; y <= r; y++) punto(x, cy + y, y > r - 2 ? pancia : dorso); }
            segna(8, 36, 13, 10); occhio(5, 12);
        } else { // luna
            for (let y = 0; y < 8; y++) for (let x = 0; x < 5 - y / 3; x++) { punto(24 + x + y * 0.3, 7 - y, dorso); punto(24 + x + y * 0.3, 18 + y, dorso); }
            disco(18, 13, 12, 9, pancia); for (let y = 4; y < 13; y++) for (let x = 5; x < 32; x++) if (g[y][x] === pancia) g[y][x] = dorso;
            segna(12, 29, 9, 5); occhio(10, 11);
        }
        // Ornamenti delle evoluzioni: si appoggiano al corpo già disegnato, qualunque forma abbia.
        const [ox, oy] = { slanciato: [6, 12], alto: [8, 11], grosso: [8, 10], piatto: [7, 11], serpe: [5, 12], luna: [10, 11] }[forma];
        const cima = (x) => g.findIndex((riga) => riga[x]), fondo = (x) => H - 1 - [...g].reverse().findIndex((riga) => riga[x]);
        const ORNAMENTI = {
            corona() { const x = ox + 2, y = Math.max(4, Math.min(cima(x), cima(x + 6)) + 1); for (let i = 0; i < 7; i++) { punto(x + i, y, '#d99a1e'); punto(x + i, y - 1, '#ffd24a'); if (i % 3 === 0) { punto(x + i, y - 2, '#ffd24a'); punto(x + i, y - 3, '#fff1a8'); } } punto(x + 3, y - 1, '#d8463c'); },
            lanterna() { const y = Math.max(2, cima(ox + 2) - 3); for (let i = 0; i < 4; i++) punto(ox + 2 - i, y + (i ? 0 : 1), SCURO); disco(Math.max(1, ox - 4), y + 2, 1, 1, '#ffe15a'); punto(Math.max(1, ox - 4), y + 2, '#fffbe0'); },
            lampo() { for (const [x, y] of [[4, -3], [3, -2], [2, -1], [1, 0], [2, 0], [3, 0], [4, 0], [3, 1], [2, 2], [1, 3]]) for (const k of [0, 9]) if (g[13 + y]?.[ox + 5 + x + k]) { punto(ox + 5 + x + k, 13 + y, '#ffe15a'); if (g[13 + y][ox + 6 + x + k]) punto(ox + 6 + x + k, 13 + y, '#ffe15a'); } },
            fiamme() { for (let x = ox + 4; x < 30; x += 1) { const y = cima(x), alto = [1, 3, 5, 2][(x - ox) % 4]; for (let k = 1; k <= alto && y - k >= 0; k++) punto(x, y - k, k > 3 ? '#ffe15a' : k > 1 ? '#ff9a2e' : '#e2502a'); } },
            perle() { for (let x = ox + 5; x < 32; x += 5) { const y = Math.round((cima(x) + fondo(x)) / 2); punto(x, y, '#fdfff0'); punto(x + 1, y, dettaglio); punto(x, y + 1, dettaglio); } },
            benda() { for (let x = ox - 1; x < ox + 10; x++) { const y = cima(x); for (let k = -1; k < 2; k++) punto(x, y + k, (x + k) % 4 ? '#c8402c' : '#fff1d6'); } for (const [x, y] of [[10, 0], [11, -1], [12, -2], [11, 1], [12, 1]]) punto(ox + x, cima(ox + 9) + y, '#c8402c'); disco(ox, oy, 1, 1, SCURO); punto(ox + 1, oy - 1, SCURO); for (let i = 1; i < 9; i++) if (g[oy - 1 - Math.round(i / 2)]?.[ox + i]) punto(ox + i, oy - 1 - Math.round(i / 2), SCURO); for (let i = 1; i < 6; i++) if (g[oy + Math.round(i / 2)]?.[ox + i]) punto(ox + i, oy + Math.round(i / 2), SCURO); },
            barile() { for (let x = ox + 7; x < ox + 20; x++) { const m = 6 - (x < ox + 9 || x > ox + 17 ? 1 : 0); for (let y = 13 - m; y <= 13 + m; y++) punto(x, y, (x - ox - 7) % 4 === 3 ? '#5b6670' : y % 4 === 1 ? '#7a4a24' : '#b07a42'); } },
            barba() { for (let x = 3; x < 11; x++) { const y = fondo(x), lungo = [2, 4, 5, 6, 6, 5, 3, 2][x - 3]; for (let k = -2; k < lungo; k++) punto(x, Math.min(H - 1, y + k), k % 3 ? '#f4f0e6' : '#d8d2c4'); } },
            raggi() { for (let x = ox + 1; x < 30; x++) { const y = cima(x), k = (x - ox) % 4; for (let n = 1; n <= [4, 2, 1, 2][k] && y - n >= 0; n++) punto(x, y - n, n > 2 ? '#fff6c0' : '#ffe15a'); } disco(ox + 11, 13, 2, 2, '#ffe15a'); punto(ox + 11, 13, '#fffbe0'); },
            lucine() { for (const [x, y] of [[13, 12], [18, 14], [23, 12], [28, 14]]) { disco(x, y, 1, 1, dettaglio); punto(x, y, '#fbffe0'); } for (const [x, y] of [[8, 4], [15, 6], [23, 3], [30, 7], [12, 21], [21, 20], [29, 21]]) punto(x, y, dettaglio); },
            gradini() { for (let x = 12; x < 30; x++) { const y = 17 - 2 * Math.floor((x - 12) / 3); for (let k = y; k < 21; k++) if (g[k]?.[x]) punto(x, k, k === y ? '#fff4cc' : (x - 12) % 3 === 0 && k < y + 2 ? '#8a7a52' : '#cdb77e'); } disco(11, 6, 1, 1, '#fff4cc'); },
            schiuma() { for (let x = 6; x < 38; x++) { const y = cima(x); if (y > 0) punto(x, y - 1, '#ffffff'); if (y > 1 && x % 3 === 0) punto(x, y - 2, '#d8f7ff'); if (y > 3 && x % 7 === 0) punto(x + 1, y - 4, '#ffffff'); } },
            conchiglie() { for (const [x, y, k] of [[14, 11, '#ff9a8a'], [20, 14, '#fffaf0'], [25, 11, '#8fd0d8']]) { disco(x, y, 1, 1, k); punto(x, y + 1, '#8a5f3a'); } for (const [x, y] of [[17, 9], [22, 9], [17, 16], [27, 14], [12, 14]]) punto(x, y, '#fff6d8'); },
            crateri() { for (const [x, y, r] of [[18, 9, 2], [24, 14, 1], [15, 16, 1], [22, 18, 1]]) disco(x, y, r, r, dettaglio); }
        };
        for (const o of p.disegno.ornamenti ?? []) ORNAMENTI[o]?.();
        /** Luce sul dorso, ombra sotto la pancia e un accenno di squame. */
        const volume = (x, y, col) => {
            if (col === SCURO || col === '#fff') return col;
            const verso = (altro, k) => `rgb(${rgb(col).map((v, i) => Math.round(v + (altro[i] - v) * k)).join()})`;
            if (!g[y - 1]?.[x]) return verso([255, 246, 214], 0.42);
            if (!g[y + 1]?.[x]) return verso([58, 34, 84], 0.36);
            if (!g[y + 2]?.[x]) return verso([58, 34, 84], 0.17);
            if (!g[y - 2]?.[x]) return verso([255, 246, 214], 0.2);
            return col === dorso && y % 2 && (x + (y % 4)) % 4 === 0 ? verso([58, 34, 84], 0.16) : col;
        };
        const tela = document.createElement('canvas');
        tela.width = L + 2; tela.height = H + 2;
        const c = tela.getContext('2d');
        for (let y = -1; y <= H; y++) for (let x = -1; x <= L; x++) {
            const qui = g[y]?.[x], bordo = !qui && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b]?.[x + a]);
            if (!qui && !bordo) continue;
            c.fillStyle = sagoma ? (sagoma === true ? '#3a4652' : sagoma) : qui ? volume(x, y, qui) : SCURO;
            c.fillRect(x + 1, y + 1, 1, 1);
        }
        pronti.set(nome, tela);
        return tela;
    }
    const riempiFigure = (dove) => dove.querySelectorAll('canvas[data-pesce]').forEach((t) => {
        const s = sprite(dati.pesci.find((p) => p.id === t.dataset.pesce), 'sagoma' in t.dataset, t.dataset.regione);
        t.width = s.width; t.height = s.height;
        t.getContext('2d').drawImage(s, 0, 0);
    });
    const figura = (p, sagoma, regione = '') => `<canvas data-pesce="${e(p.id)}" data-regione="${e(regione)}"${sagoma ? ' data-sagoma' : ''} aria-hidden="true"></canvas>`;
    /** Distintivo del borgo di origine. */
    const badge = (borgo) => { const r = dati.regioni[borgo]; return r ? `<span class="r-borgo" style="--rc:${r.colore};--rt:${r.testo}"><i aria-hidden="true">${r.icona}</i> ${e(r.nome)}</span>` : ''; };
    const per = (n) => `×${String(n).replace('.', ',')}`;
    const forteDebole = (borgo) => { const r = dati.regioni[borgo], x = dati.efficacia; return r ? `<ul class="r-contro"><li><b>▲ Forte contro</b>${badge(r.forteContro)}<small>danni ${per(x.regioneForte)}</small></li><li><b>▼ Debole contro</b>${badge(r.deboleContro)}<small>danni ${per(x.regioneDebole)}</small></li></ul>` : ''; };
    /** La tabella completa: chi batte chi. */
    const ciclo = () => `<details class="r-tendina"><summary>Chi vince fra i borghi</summary><table class="r-ciclo"><tr><th>Pesci di</th><th>▲ ${per(dati.efficacia.regioneForte)}</th><th>▼ ${per(dati.efficacia.regioneDebole)}</th></tr>${Object.entries(dati.regioni).map(([b, r]) => `<tr><td>${badge(b)}</td><td>${e(dati.regioni[r.forteContro].nome)}</td><td>${e(dati.regioni[r.deboleContro].nome)}</td></tr>`).join('')}</table></details>`;
    /** Cosa piace a una specie: cielo, mare e stagione. Con `tempo` solo quello che c'è adesso. */
    const gusti = (p, tempo) => (p.ama ?? []).filter((x) => !tempo || [tempo.cielo, tempo.mare, tempo.stagione].includes(x)).map((x) => { const c = dati.clima, v = c.cielo[x] ?? c.mare[x] ?? c.stagioni[x]; return `${v.icona} ${e(v.nome.toLowerCase())}`; }).join(' · ');
    const stelle = (p) => `<span class="p-rarita" style="--r:${RARITA[p.rarita].colore}">${'★'.repeat(RARITA[p.rarita].stelle)} ${e(p.rarita)}</span>`;

    /* ── Suoni: sintetizzati al momento, nessun file. Si spengono dal pulsante nella finestra delle sfide e la scelta resta salvata ── */
    const MUTO = 'five2go-pesca-muto';
    const suoni = (() => {
        let ctx = null, muto = false;
        try { muto = localStorage.getItem(MUTO) === '1'; } catch { /* memoria non disponibile */ }
        const nota = (hz, durata, { a = hz, forma = 'square', volume = 0.05, tra = 0 } = {}) => {
            if (muto || !ctx) return;
            const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + tra;
            o.type = forma;
            o.frequency.setValueAtTime(hz, t);
            o.frequency.exponentialRampToValueAtTime(a, t + durata);
            g.gain.setValueAtTime(volume, t);
            g.gain.exponentialRampToValueAtTime(0.0005, t + durata);
            o.connect(g).connect(ctx.destination);
            o.start(t); o.stop(t + durata);
        };
        const spruzzo = (durata = 0.25, volume = 0.07) => {
            if (muto || !ctx) return;
            const n = Math.floor(ctx.sampleRate * durata), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0);
            for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
            const f = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createBiquadFilter();
            f.buffer = b; p.type = 'lowpass'; p.frequency.value = 1800; g.gain.value = volume;
            f.connect(p).connect(g).connect(ctx.destination);
            f.start();
        };
        /** Carta che si muove: soffio filtrato, morbido all'inizio e alla fine. `grani` lo rende crespo, come una bustina che si apre. */
        const fruscio = (durata, { da, a, volume, grani = 0 }) => {
            if (muto || !ctx) return;
            const n = Math.floor(ctx.sampleRate * durata), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0), t = ctx.currentTime;
            let grano = 1;
            for (let i = 0; i < n; i++) {
                if (grani && i % Math.floor(ctx.sampleRate / grani) === 0) grano = 0.25 + Math.random() * 0.75;
                x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.sqrt(i / n)) * grano;
            }
            const f = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createBiquadFilter();
            f.buffer = b; g.gain.value = volume; p.type = 'bandpass'; p.Q.value = 0.8;
            p.frequency.setValueAtTime(da, t); p.frequency.exponentialRampToValueAtTime(a, t + durata);
            f.connect(p).connect(g).connect(ctx.destination);
            f.start();
        };
        /** Nota tonda e piano, senza scatto all'inizio. */
        const campanella = (hz, durata, volume, tra = 0) => {
            if (muto || !ctx) return;
            const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + tra;
            o.frequency.value = hz;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(volume, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t + durata);
            o.connect(g).connect(ctx.destination);
            o.start(t); o.stop(t + durata);
        };
        return {
            nota, campanella, spruzzo, // per chi si compone i suoni da sé (slot.js)
            bustina() { fruscio(0.42, { da: 1400, a: 3200, volume: 0.09, grani: 70 }); },
            carta() { fruscio(0.13, { da: 900, a: 2200, volume: 0.08 }); },
            brilla() { [784, 988, 1175].forEach((hz, i) => campanella(hz, 0.5, 0.024, 0.12 + i * 0.09)); },
            monete() { campanella(1319, 0.12, 0.028); campanella(1760, 0.28, 0.028, 0.07); },
            /** I browser fanno partire l'audio solo dopo un tocco. */
            sveglia() { try { ctx ??= new (window.AudioContext ?? window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch { /* niente audio */ } },
            dormi() { ctx?.suspend?.().catch(() => {}); },
            get muto() { return muto; },
            cambia() { muto = !muto; try { localStorage.setItem(MUTO, muto ? '1' : '0'); } catch { /* vale solo per ora */ } },
            tuffo() { spruzzo(0.35, 0.09); },
            abbocca() { nota(660, 0.09); nota(990, 0.14, { tra: 0.09 }); },
            strappo(forza) { spruzzo(0.22, 0.04 + 0.04 * Math.min(1.5, forza)); nota(150, 0.16, { a: 80, forma: 'sawtooth', volume: 0.04 }); },
            mulinello() { nota(1500, 0.02, { volume: 0.012 }); },
            /** Sale di una nota a ogni anello della catena. */
            catena(n) { nota(440 * 2 ** (n * 2 / 12), 0.12, { forma: 'triangle', volume: 0.09 }); },
            allarme() { nota(880, 0.07, { volume: 0.045 }); },
            spezzata() { nota(1200, 0.2, { a: 90, forma: 'sawtooth', volume: 0.08 }); },
            perso() { nota(300, 0.3, { a: 120, forma: 'triangle', volume: 0.08 }); },
            preso() { [523, 659, 784, 1047].forEach((hz, i) => nota(hz, 0.16, { tra: i * 0.1, forma: 'triangle', volume: 0.09 })); }
        };
    })();
    /* ── Radiolina: tre brani uno dopo l'altro. La scelta resta salvata; a radio spenta non si scarica nulla ──
       I brani sono già registrati bassi: su iPhone il volume non si può cambiare dal codice. */
    const RADIO = 'five2go-pesca-radio';
    const radio = (() => {
        const BRANI = ['assets/radio-1.mp3', 'assets/radio-2.mp3', 'assets/radio-3.mp3'];
        let brano = Math.floor(Math.random() * BRANI.length), voce = null, accesa = true, aperta = false, guasti = 0;
        try { accesa = localStorage.getItem(RADIO) !== '0'; } catch { /* memoria non disponibile */ }
        const prossimo = () => { brano = (brano + 1) % BRANI.length; voce.src = BRANI[brano]; suona(); };
        const suona = () => {
            if (!accesa || !aperta || document.hidden) return;
            if (!voce) {
                voce = new Audio(BRANI[brano]);
                voce.addEventListener('ended', prossimo);
                voce.addEventListener('playing', () => { guasti = 0; });
                voce.addEventListener('error', () => { if (++guasti < BRANI.length) prossimo(); });
            } else if (voce.error) { guasti = 0; voce.src = BRANI[brano]; }
            if (voce.paused) voce.play().catch(() => { /* il browser aspetta un tocco: riprova sveglia() */ });
        };
        document.addEventListener('visibilitychange', () => { if (document.hidden) voce?.pause(); else suona(); });
        return {
            get accesa() { return accesa; },
            get suona() { return Boolean(voce && !voce.paused && !voce.error); },
            apri() { aperta = true; suona(); },
            sveglia() { if (guasti < BRANI.length) suona(); },
            chiudi() { aperta = false; voce?.pause(); },
            cambia() { accesa = !accesa; try { localStorage.setItem(RADIO, accesa ? '1' : '0'); } catch { /* vale solo per ora */ } if (accesa) suona(); else voce?.pause(); }
        };
    })();
    /** Un bestione è un pesce che pesa davvero, non uno grande solo per la sua specie. */
    const bestione = (kg) => kg >= 1;
    const vibra = (ms) => { try { navigator.vibrate?.(ms); } catch { /* non supportata */ } };

    /* ── Finestra ── */
    async function apri(borgo, { dove = document.body, chiusa = () => {} } = {}) {
        if (partita) return;
        const el = document.createElement('dialog');
        el.className = 'pesca';
        el.setAttribute('aria-label', `Pesca a ${NOMI[borgo] ?? borgo}`);
        el.innerHTML = '<p class="p-attendi">Preparo la canna…</p>';
        dove.append(el);
        const io = partita = { stato: 'pronto', borgo, potenza: 0, pesce: null, sfida: null, tenuto: false, lanci: 0 };
        const fine = new AbortController();
        const chiudi = () => { if (fine.signal.aborted) return; fine.abort(); partita = null; suoni.dormi(); radio.chiudi(); vibra(0); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        el.showModal();
        radio.apri(); // subito, finché vale il tocco che ha aperto la pesca
        try { await carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">Oggi il mare non risponde. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (!el.open) return; // chiusa mentre caricava

        el.innerHTML = `<div class="p-testa"><div role="tablist"><button role="tab" id="p-t1" data-tab="mare" aria-controls="p-mare" aria-selected="true">🎣 Pesca</button><button role="tab" id="p-t2" data-tab="albo" aria-controls="p-albo" aria-selected="false">📖 Collezione <b class="p-conto"></b></button></div><button class="p-chiudi" aria-label="Chiudi la pesca">✕</button></div>
            <div class="p-mare" id="p-mare" role="tabpanel" aria-labelledby="p-t1"><canvas class="p-tela" aria-hidden="true"></canvas><p class="p-msg" role="status"></p><p class="p-luogo"></p><div class="p-aiuti" role="group" aria-label="Aiutini per il prossimo lancio"></div><button class="p-radio" aria-label="Radiolina"></button>
                <div class="p-cartellino" aria-hidden="true" hidden><b></b><i></i></div>
                <div class="p-comando" aria-hidden="true"><svg viewBox="0 0 200 108"><path class="fondo" d="${ARCO}"/><path class="giusto" pathLength="100" d="${ARCO}"/><path class="valore" pathLength="100" d="${ARCO}"/><circle class="ago" r="9"/></svg><i class="p-freccia sx">◀</i><i class="p-freccia dx">▶</i></div>
                <button class="btn p-azione"></button><button class="p-tascabile" data-cassetta aria-expanded="false" hidden></button><div class="p-velo" hidden></div><div class="p-preso" hidden></div></div>
            <div class="p-albo" id="p-albo" role="tabpanel" aria-labelledby="p-t2" hidden></div>`;
        const q = (s) => el.querySelector(s);
        const [mare, tela, msg, azione, carta, albo] = ['.p-mare', '.p-tela', '.p-msg', '.p-azione', '.p-preso', '.p-albo'].map(q);
        const c = tela.getContext('2d');
        let buio = Momento.buio(); // si aggiorna a ogni lancio
        const [eroe, fondo, terra] = ['personaggio', `pesca-${borgo}`, SABBIA.includes(borgo) ? 'riva-sabbia' : 'riva-scogli'].map((nome) => Object.assign(new Image(), { src: `assets/${nome}.png?v=e1046791` }));
        const pronta = (img) => img.complete && img.naturalWidth;

        // Il borgo decide il carattere del mare, la giornata ci mette del suo.
        const mio = dati.borghi[borgo];
        let tempo, clima, luogo, schivi; // schivi: sotto 1 la ferrata è più stretta
        const guardaCielo = () => {
            tempo = Cielo.adesso();
            clima = Cielo.effetti(tempo, dati.clima);
            luogo = { corrente: Math.min(1.35, mio.corrente + clima.corrente), risacca: Math.min(0.32, mio.risacca + clima.risacca), fondale: mio.fondale };
            schivi = mio.schivi * clima.schivi;
        };
        guardaCielo();
        // Quello vero arriva dopo un attimo: cambia solo se non c'è già una lenza in acqua.
        // E mai con la cassetta aperta o un dito giù: ridisegnando i pulsanti il tocco andrebbe perso.
        const cieloVero = () => { if (fine.signal.aborted) return; if (!vassoio.hidden || io.tenuto) setTimeout(cieloVero, 500); else if (io.stato === 'pronto') passa('pronto'); };
        Cielo.misure().then(cieloVero).catch(() => { /* senza rete vale quello inventato */ });
        const tastoRadio = q('.p-radio'), cassetta = q('[data-cassetta]'), vassoio = q('.p-velo');
        for (const n of ['pointerdown', 'touchstart']) vassoio.addEventListener(n, (ev) => ev.stopPropagation(), { passive: true }); // sceglie, non lancia
        const mostraRadio = () => { tastoRadio.setAttribute('aria-pressed', String(radio.accesa)); tastoRadio.title = radio.accesa ? 'Spegni la radio' : 'Accendi la radio'; };
        mostraRadio();
        /** Pulsanti sopra il mare: toccarli non è un lancio. */
        const suPulsante = (chi) => Boolean(chi.closest('.p-radio, .p-aiuti, [data-cassetta], .p-velo'));
        const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const onde = []; // cerchi sull'acqua: x, y, età
        const gocce = []; // schizzi: x, y, velocità e vita

        // Frasi: "grande|piccola". Quella grande dice cosa fare o cosa succede, in poche parole. Poi la parola sul tasto e la nota sotto.
        const TESTI = {
            pronto: [`Lancia la lenza|${mio.consiglio}`, 'Lancia', 'tieni premuto'],
            carica: ['Più è pieno, più va lontano', 'Lascia'],
            lancio: ['Vola…', ''],
            attesa: ['Aspetta…|Tocca solo quando vedi il !', 'Aspetta'],
            abbocca: ['Ha abboccato!', 'Tira!'],
            cattura: ['Tieni premuto|Scivola col dito dalla parte opposta al pesce', ''],
            salpo: ['Eccolo!', ''],
            fuga: ['', 'Riprova', 'tieni premuto']
        };
        /** Le altre canne (tecniche.js) hanno parole loro. */
        const TESTI_CANNE = {
            spinning: { pronto: ['Scegli un\'ombra|Tieni premuto e mira col dito', 'Lancia', 'tieni premuto'], carica: ['Lascia sopra un\'ombra', 'Lascia'], attesa: ['Muovi l\'esca|Tocca quando il cerchio si chiude', 'Tocca'], cattura: ['Tocca veloce!', ''] },
            surf: { pronto: ['Due tocchi per lanciare|Prima la forza, poi la mira', 'Comincia'], carica: ['Tocca per la forza', 'Forza'], attesa: ['Aspetta…|Tocca quando suona la campanella', 'Aspetta'], abbocca: ['La campanella!', 'Tira!'], cattura: ['Tieni premuto!|L\'onda lo spinge a riva', ''], fuga: ['', 'Riprova'] },
            bolentino: { pronto: ['Cala il piombo|Fino al banco di pesci', 'Cala', 'tieni premuto'], carica: ['Lascia nel banco', 'Lascia'], attesa: ['Sei nel banco|Tocca solo quando vedi il !', 'Aspetta'], cattura: ['Tocca nel verde!', ''] }
        };
        const ROTTA = { spinning: 'Lenza spezzata!|Quando scatta non si tocca.', surf: 'Lenza spezzata!|Quando l\'acqua torna al largo, lascia.', bolentino: 'Lenza spezzata!|Troppi colpi fuori tempo.' };
        let canna = PesciStore.leggi().canna, T = Tecniche[canna]; // T manca col galleggiante, che si gioca qui
        /** Ombre fra cui scegliere con lo spinning: sono pesci veri, già decisi. */
        const nuoveOmbre = () => { const vicini = []; io.l = T.carica([0, 1, 2].map((i) => { const p = pesca(borgo, 0.25 + i * 0.33, clima.rari * (accesi.has('lustrino') ? AIUTI.lustrino.rari : 1), tempo, canna, vicini), gradito = Cielo.gradito(p, tempo); vicini.push(p.id); return { p, gradito, taglia: stazza(gradito) }; })); const l = Leggende.tenta(borgo, tempo, 1); if (l) Object.assign(io.l.ombre[2], { p: l, gradito: 0 }); };
        const stazza = (gradito) => stringi(Math.random() ** 2 + mio.stazza * Math.random() + gradito * 0.06 + (T ? 0.05 : 0)); // con il suo tempo escono i più grossi
        /** Scrive la frase in alto. Senza "|" si divide da sola alla prima pausa, se è lunga. */
        const dici = (testo) => {
            if (io.detto === testo) return;
            io.detto = testo;
            const taglio = testo.length > 26 && testo.match(/^([^!.:…]{3,34}[!.:…])\s+(.+)$/), [grande, piccola] = testo.includes('|') ? testo.split('|') : taglio ? [taglio[1].replace(/[.:]$/, ''), taglio[2][0].toUpperCase() + taglio[2].slice(1)] : [testo];
            msg.hidden = false;
            msg.innerHTML = !testo ? '' : `<b${grande.length > 24 ? ' class="lunga"' : ''}>${e(grande)}</b>${piccola ? ` <span>${e(piccola)}</span>` : ''}`;
            mare.style.setProperty('--frase', `${msg.offsetHeight}px`); // meteo e canne stanno sotto, anche se la frase va a capo
        };
        /** I consigli servono solo fino alla prima cattura con quella canna: ognuna si usa a modo suo. */
        const PRATICA = 'five2go-pesca-pratica';
        const pratica = () => { try { return JSON.parse(localStorage.getItem(PRATICA)) ?? []; } catch { return []; } };
        const esperto = () => pratica().includes(canna) || (canna === 'galleggiante' && Object.keys(collezione()).length > 0);
        const impara = () => { if (!pratica().includes(canna)) try { localStorage.setItem(PRATICA, JSON.stringify([...pratica(), canna])); } catch { /* li rivedrà */ } };
        const passa = (stato, testo) => {
            Object.assign(io, { stato, t: 0 });
            buio = Momento.buio();
            if (['pronto', 'fuga'].includes(stato)) guardaCielo();
            mare.toggleAttribute('data-canna', Boolean(T));
            if (T) mare.dataset.canna = canna;
            if (canna === 'spinning' && ['pronto', 'fuga'].includes(stato)) nuoveOmbre();
            if (stato === 'pronto') TESTI.pronto[0] = `Lancia la lenza|${io.lanci % 2 ? mio.consiglio : dati.clima.cielo[tempo.cielo].consiglio}`;
            const parole = T && !(stato === 'pronto' && io.lanci > 2) ? TESTI_CANNE[canna][stato] : null, [frase, comando, nota] = parole ?? TESTI[stato] ?? ['', ''];
            // A chi ha già pescato restano solo le parole che servono: niente frase prima del lancio, niente spiegazioni sotto.
            dici(testo ?? (!esperto() || stato === 'cattura' ? frase : stato === 'pronto' ? '' : frase.split('|')[0]));
            msg.hidden = stato === 'preso';
            msg.setAttribute('aria-live', stato === 'cattura' ? 'off' : 'polite'); // in lotta cambia di continuo
            delete mare.dataset.allarme;
            q('.p-luogo').innerHTML = `${Momento.crepuscolo ? '🌅' : Momento.icona}${tempo.cielo === 'sereno' ? '' : dati.clima.cielo[tempo.cielo].icona} <b>${e(dati.clima.cielo[tempo.cielo].nome)}</b> · ${e(dati.clima.mare[tempo.mare].nome)} · ${e(mio.nome)}`;
            if (['pronto', 'fuga'].includes(stato) && Leggende.adesso(borgo, tempo) && !collezione()[Leggende.adesso(borgo, tempo).id]) q('.p-luogo').innerHTML += '<br><b class="p-leggenda">✨ Qualcosa si muove al largo…</b>';
            const fermi = ['pronto', 'fuga'].includes(stato);
            q('.p-aiuti').hidden = !fermi;
            if (fermi) mostraAiuti(); else cassetta.hidden = vassoio.hidden = true;
            azione.innerHTML = stato === 'cattura' ? '<i class="p-rocchetto"></i>' : `<b>${comando}</b>${nota ? `<small>${nota}</small>` : ''}`;
            azione.setAttribute('aria-label', stato === 'cattura' ? T ? 'Mulinello: segui le indicazioni' : 'Mulinello: tieni premuto per recuperare, frecce destra e sinistra per inclinare la canna' : [comando, nota].filter(Boolean).join(', '));
            azione.hidden = ['preso', 'salpo'].includes(stato);
            q('.p-luogo').hidden = !['pronto', 'fuga'].includes(stato);
            mare.dataset.stato = stato;
        };
        /* ── Aiutini comprati al mercato: si accendono prima del lancio e valgono per quel lancio ── */
        const AIUTI = dati.mercato.aiuti, accesi = new Set();
        let inUso = {}; // effetti di attrezzatura e aiutini nel lancio in corso
        /** Avviso quando un attrezzo ha finito la sua vita. */
        const consumati = () => (io.finiti?.length ? `${io.finiti.join(', ')}: ${io.finiti.length > 1 ? 'consumati' : 'da cambiare'}! Il ricambio è al Mercato.` : '');
        const mostraAiuti = () => {
            const { borsa, attrezzi, canne } = PesciStore.leggi();
            for (const id of accesi) if (!borsa[id]) accesi.delete(id);
            const finiscono = Object.entries(dati.mercato.attrezzi).filter(([id]) => attrezzi[id].livello && attrezzi[id].resta <= 2);
            const esche = Object.keys(AIUTI).filter((id) => borsa[id]);
            cassetta.hidden = canne.length < 2 && !esche.length;
            cassetta.innerHTML = `<canvas data-attrezzo="${canna}"></canvas><b>${e(dati.canne[canna].nome)}</b>${accesi.size ? `<em>${[...accesi].map((id) => AIUTI[id].icona).join('')}</em>` : ''}`;
            cassetta.setAttribute('aria-label', `Apri la cassetta. Canna: ${dati.canne[canna].nome}${accesi.size ? `, con ${[...accesi].map((id) => AIUTI[id].nome).join(' e ')}` : ''}`);
            const alto = vassoio.firstElementChild?.scrollTop ?? 0;
            vassoio.classList.remove('sale'); // sale solo quando si apre, non a ogni scelta
            vassoio.innerHTML = `<div class="p-vassoio"><h3>La cassetta</h3>${canne.length > 1 ? `<div class="p-canne" role="group" aria-label="Canna">${canne.map((id) => `<button data-canna="${id}" aria-pressed="${id === canna}"><canvas data-attrezzo="${id}"></canvas><span><b>${e(dati.canne[id].nome)}</b><small>${e(dati.canne[id].testo)}</small></span></button>`).join('')}</div>` : ''}
                ${esche.length ? `<h4>Esche per il prossimo lancio</h4><div class="p-esche">${esche.map((id) => `<button data-aiuto="${id}" aria-pressed="${accesi.has(id)}"><i aria-hidden="true">${AIUTI[id].icona}</i><span><b>${e(AIUTI[id].nome)} ×${borsa[id]}</b><small>${e(AIUTI[id].testo)}</small></span></button>`).join('')}</div>` : ''}<button class="btn" data-pronta>Pronto!</button></div>`;
            vassoio.firstElementChild.scrollTop = alto;
            for (const x of [cassetta, vassoio]) x.querySelectorAll('[data-attrezzo]').forEach(disegnaAttrezzo);
            q('.p-aiuti').innerHTML = ''
                + (finiscono.length ? `<p class="p-finisce">🔧 Da cambiare presto: ${finiscono.map(([, x]) => e(x.nome.toLowerCase())).join(', ')}</p>` : '');
        };
        /** Le quattro canne, disegnate in piccolo: il fusto e quello che ci si attacca. */
        const disegnaAttrezzo = (t) => {
            t.width = 40; t.height = 40;
            const k = t.getContext('2d'), id = t.dataset.attrezzo, r = (x, y, w, h, col) => { k.fillStyle = col; k.fillRect(x, y, w, h); };
            const [legno, luce, lungo] = { galleggiante: ['#a8642c', '#d99a52', 26], spinning: ['#2f6675', '#6fb3c4', 24], surf: ['#c4552d', '#f0a070', 31], bolentino: ['#4c5a8a', '#8f9fd0', 19] }[id];
            for (const [d, col] of [[1, '#2b1f33'], [0, legno]]) for (let i = 0; i < lungo; i++) r(5 + i - d, 35 - i - d, (i < 9 ? 3 : 2) + d * 2, (i < 9 ? 3 : 2) + d * 2, i < 7 && !d ? '#5d3a24' : col);
            for (let i = 9; i < lungo; i += 2) r(5 + i, 35 - i, 1, 1, luce);
            r(13, 30, 8, 8, '#2b1f33'); r(14, 31, 6, 6, '#c9d3da'); r(16, 33, 2, 2, '#2b1f33'); // mulinello
            const x = 5 + lungo, y = 36 - lungo; // la punta, da cui scende il filo
            const giu = id === 'bolentino' ? 30 : 24;
            for (let i = y; i < giu; i++) r(x, i, 1, 1, '#ffffff');
            if (id === 'galleggiante') { r(x - 3, 20, 7, 10, '#2b1f33'); r(x - 2, 21, 5, 4, '#e2453a'); r(x - 2, 25, 5, 4, '#ffffff'); r(x, 17, 1, 4, '#e2453a'); }
            else if (id === 'spinning') { r(x - 2, 23, 6, 13, '#2b1f33'); r(x - 1, 24, 4, 11, '#ffd24a'); r(x - 1, 24, 2, 5, '#fff3b0'); r(x + 1, 30, 1, 2, '#c4552d'); r(x + 2, 35, 3, 1, '#2b1f33'); }
            else if (id === 'surf') { for (let i = 0; i < 5; i++) { r(x - i - 2, 23 + i * 2, i * 2 + 5, 3, '#2b1f33'); } for (let i = 0; i < 4; i++) r(x - i - 1, 25 + i * 2, i * 2 + 3, 2, i ? '#8a98a0' : '#c9d3da'); }
            else { for (const j of [21, 26]) { r(x, j, 5, 1, '#fff'); r(x + 4, j, 1, 3, '#e9c46a'); } r(x - 3, 30, 7, 8, '#2b1f33'); r(x - 2, 31, 5, 6, '#6b7680'); r(x - 2, 31, 2, 3, '#c9d3da'); }
        };
        const apriCassetta = (si) => { vassoio.hidden = !si; vassoio.classList.toggle('sale', si); cassetta.setAttribute('aria-expanded', String(si)); (si ? vassoio.querySelector('[aria-pressed=true], button') : azione).focus({ preventScroll: true }); };
        const cambiaCanna = (id) => {
            if (!['pronto', 'fuga'].includes(io.stato)) return;
            canna = PesciStore.impugna(id);
            T = Tecniche[canna];
            io.lanci = 0;
            passa('pronto', esperto() ? '' : `${dati.canne[canna].nome}|${dati.canne[canna].testo}`);
            vassoio.querySelector(`[data-canna=${canna}]`).focus({ preventScroll: true });
        };
        const usaAiuto = (id) => {
            if (!['pronto', 'fuga'].includes(io.stato)) return;
            const acceso = !accesi.delete(id);
            if (acceso) accesi.add(id);
            if (id === 'lustrino' && canna === 'spinning') nuoveOmbre();
            dici(`${AIUTI[id].nome}|${acceso ? AIUTI[id].testo : 'Resta nello zaino.'}`);
            mostraAiuti();
            vassoio.querySelector(`[data-aiuto=${id}]`).focus({ preventScroll: true });
        };
        const conta = () => { q('.p-conto').textContent = `${pescabili().filter((p) => collezione()[p.id]).length}/${pescabili().length}`; };

        /* ── Comandi: dito, mouse, Spazio o Invio ── */
        const premi = () => {
            if (io.tenuto) return;
            io.tenuto = true;
            suoni.sveglia();
            radio.sveglia();
            io.colpo = true; // un tocco nuovo: lo legge il prossimo passo di gioco
            if (io.stato === 'pronto' || (io.stato === 'fuga' && io.t > 0.5)) {
                io.potenza = io.piega = 0;
                if (T && canna !== 'spinning') io.l = T.carica();
                io.colpo = false;
                passa('carica');
            }
            else if (io.stato === 'carica' && T?.premi) { suoni.abbocca(); lanciato(T.premi(io.l)); if (io.stato === 'carica') { dici('Ora la mira|Tocca quando è al centro'); azione.innerHTML = '<b>Mira</b>'; }; }
            else if (io.stato === 'attesa' && canna === 'spinning') { /* il tocco muove l'esca: vedi avanza */ }
            else if (io.stato === 'attesa') { passa('fuga', io.t < io.finta ? 'Troppo presto!|Il pesce si è spaventato' : 'Era solo un assaggio|Aspetta di vedere il !'); suoni.perso(); }
            else if (io.stato === 'abbocca') aggancia();
        };
        const aggancia = () => {
            io.sfida = (T ? T.nuova : nuovaSfida)(io.pesce, io.taglia, luogo, inUso);
            io.finiti = PesciStore.usaAttrezzi(); // questo pesce lo reggono ancora
            io.piega = io.giro = 0;
            io.tic = io.sos = 0;
            io.colpo = false;
            suoni.strappo(io.sfida.forza);
            passa('cattura');
        };
        const lascia = () => {
            if (!io.tenuto) return;
            io.tenuto = false;
            if (io.stato !== 'carica') return;
            if (!T) lancia(io.potenza > 0.9);
            else if (T.lascia) lanciato(T.lascia(io.l));
        };
        /** Com'è andato il lancio con le altre canne: null = non è ancora finito. */
        const lanciato = (r) => {
            if (!r) return;
            if (r.manca) { suoni.perso(); passa('fuga', r.manca); return; }
            io.scelto = r.ombra ?? null;
            io.potenza = r.ombra ? r.ombra.d : r.perfetto ? Math.max(0.92, r.potenza) : Math.min(0.9, r.potenza);
            lancia(r.perfetto);
        };
        const lancia = (perfetto) => {
            inUso = Object.assign(PesciStore.effettiAttrezzi(), ...PesciStore.consuma([...accesi]).map((id) => AIUTI[id]));
            io.lanci += 1;
            io.perfetto = perfetto;
            if (perfetto) Obiettivi.segna('lancio');
            passa('lancio', perfetto ? (canna === 'spinning' ? 'Lancio perfetto!|Sei proprio sopra di lui' : 'Lancio perfetto!|I pesci rari sono più vicini') : undefined);
        };
        const ascolta = (chi, nome, f) => chi.addEventListener(nome, f, { signal: fine.signal });
        ascolta(mare, 'pointerdown', (ev) => {
            if (ev.button || io.stato === 'preso' || suPulsante(ev.target)) return;
            ev.preventDefault();
            // Si lancia solo dal tasto; con la lenza in acqua vale tutto lo schermo, così il dito può scivolare
            if (['pronto', 'fuga'].includes(io.stato) && !ev.target.closest('.p-azione')) return;
            azione.focus({ preventScroll: true });
            io.dito = { id: ev.pointerId, x: ev.clientX, da: io.stato === 'cattura' ? io.piega : 0 };
            premi();
        });
        // Il dito che scivola inclina la canna: conta quanto si sposta, non dove si trova.
        ascolta(window, 'pointermove', (ev) => {
            if ((io.stato === 'cattura' || (io.stato === 'carica' && canna === 'spinning')) && io.tenuto && io.dito?.id === ev.pointerId) io.piega = stringi(io.dito.da + (ev.clientX - io.dito.x) / (T ? 90 : 52), -1, 1);
        });
        // Su iPhone una pressione lunga seleziona il testo più vicino (la ✕): si ferma qui, prima che cominci.
        mare.addEventListener('touchstart', (ev) => { if (io.stato !== 'preso' && !suPulsante(ev.target)) ev.preventDefault(); }, { passive: false, signal: fine.signal });
        ascolta(el, 'selectstart', (ev) => ev.preventDefault());
        for (const n of ['pointerup', 'pointercancel', 'blur']) ascolta(window, n, lascia);
        ascolta(window, 'pointerup', () => { suoni.sveglia(); radio.sveglia(); }); // col dito il browser dà il permesso all'audio solo quando si alza
        ascolta(el, 'contextmenu', (ev) => ev.preventDefault());
        const tasto = (ev) => [' ', 'Enter'].includes(ev.key);
        const frecce = { ArrowLeft: -1, ArrowRight: 1 };
        ascolta(el, 'cancel', (ev) => { if (!vassoio.hidden) { ev.preventDefault(); apriCassetta(false); } }); // Esc chiude prima la cassetta
        ascolta(el, 'keydown', (ev) => {
            if (io.stato === 'cattura' && frecce[ev.key]) { ev.preventDefault(); io.piega = frecce[ev.key]; }
            if (io.stato === 'carica' && canna === 'spinning' && frecce[ev.key]) { ev.preventDefault(); io.piega = stringi(io.piega + frecce[ev.key] * 0.12, -1, 1); }
            // Se il tasto è rimasto giù dalla cattura non deve premere i pulsanti della scheda.
            if (tasto(ev) && (io.tenuto || ev.target === azione)) { ev.preventDefault(); if (!ev.repeat && io.stato !== 'preso') premi(); }
        });
        ascolta(window, 'keyup', (ev) => {
            if (io.stato === 'cattura' && io.piega === frecce[ev.key]) io.piega = 0;
            if (tasto(ev) && io.tenuto) { ev.preventDefault(); lascia(); } });

        /* ── Schede ── */
        const mostra = (quale) => {
            lascia();
            const inMare = quale === 'mare';
            if (!inMare && io.stato === 'salpo') passa('pronto');
            if (!inMare && ['carica', 'lancio', 'attesa', 'abbocca', 'cattura'].includes(io.stato)) passa('pronto');
            mare.hidden = !inMare;
            albo.hidden = inMare;
            el.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === quale)));
            if (!inMare) griglia();
        };
        const griglia = () => {
            const presi = collezione(), caselle = (lista) => `<div class="p-griglia">${lista.map((p) => `<button data-id="${e(p.id)}" class="${presi[p.id] ? 'preso' : ''}"><small>N. ${String(dati.pesci.indexOf(p) + 1).padStart(2, '0')}</small>${figura(p, !presi[p.id])}<b>${presi[p.id] ? e(p.nome) : '???'}</b></button>`).join('')}</div>`;
            albo.innerHTML = `<p>Pesca in tutti e cinque i borghi: ogni mare ha i suoi pesci, e di notte ne escono altri.</p>${caselle(pescabili())}<h3>🗣️ Leggende</h3><p>Una per borgo: trova chi te la racconta.</p>${caselle(dati.pesci.filter((p) => p.leggenda))}<h3>✨ Evoluzioni</h3><p>Non si pescano: crescono vincendo le sfide.</p>${caselle(dati.pesci.filter((p) => p.evoluta))}`;
            riempiFigure(albo);
            albo.scrollTop = 0;
        };
        const LIVELLI = [['ps', 'PS'], ['att', 'Attacco'], ['dif', 'Difesa'], ['vel', 'Velocità']];
        const scheda = (p) => {
            const mio = collezione()[p.id];
            const posti = p.borghiBonus.map((b) => NOMI[b]).join(', ');
            albo.innerHTML = `<button class="btn alt p-torna">← Collezione</button><article class="p-scheda">${figura(p, !mio)}<h2>${mio ? e(p.nome) : '???'}</h2><p>${stelle(p)} <span class="p-tipo">${e(p.tipo)}</span></p>
                ${mio ? `<p>${e(p.nota)}</p><dl><div><dt>${p.evoluta ? 'Evoluti' : 'Catturati'}</dt><dd>${Number(mio.n) || 0}</dd></div><div><dt>Record</dt><dd>${peso(Number(mio.record) || 0)}</dd></div></dl>
                    <ul class="p-stats">${LIVELLI.map(([k, n]) => `<li><span>${n}</span><i style="--v:${stringi(p.stats_base[k] / 130) * 100}%"></i><b>${p.stats_base[k]}</b></li>`).join('')}</ul>
                    ${p.evoluta || p.leggenda ? '' : `<p>🥊 ${e((COMPORTAMENTI[p.comportamento] ?? COMPORTAMENTI.calmo).come)} ${e(dati.tratti[p.tipo])}</p><p class="p-ama">💛 Ama: ${gusti(p)}</p>`}
                    <h3>Mosse</h3><p class="p-mosse">${p.mosse.map((m) => `<span>${e(m.nome)}</span>`).join('')}</p>` : '<p>Non l\'hai ancora scoperto.</p>'}
                ${p.leggenda ? '' : `<h3>Varianti</h3><div class="r-varianti">${Object.keys(dati.regioni).map((b) => { const presa = mio?.borghi?.includes(b); return `<div>${figura(p, !presa, presa ? b : '')}${badge(b)}</div>`; }).join('')}</div>`}
                <p>${p.leggenda ? `🗣️ Leggenda di <b>${NOMI[p.leggenda]}</b><br>${e(Leggende.indizio(p))}` : p.evoluta ? `✨ Evoluzione di <b>${e(PesciStore.specie(p.evoluta).nome)}</b>` : `📍 Più facile a: <b>${p.borghiBonus.length === 5 ? 'tutti i borghi' : e(posti)}</b><br>${{ notte: '🌙 Solo di notte', giorno: '☀️ Solo di giorno' }[p.momento] ?? '🌗 Giorno e notte'}`}</p></article>`;
            riempiFigure(albo);
            albo.scrollTop = 0;
            q('.p-torna').focus({ preventScroll: true });
        };
        const cattura = () => {
            const p = io.pesce, kg = p.pesoMin + (p.pesoMax - p.pesoMin) * io.taglia;
            suoni.preso();
            vibra([60, 40, 120]);
            impara();
            segnaPreso(p);
            const { nuovo, primato } = registra(p, kg, borgo);
            const livello = PesciStore.livelloCattura(p, io.taglia);
            const messo = PesciStore.aggiungi(PesciStore.crea({ specieId: p.id, livello, peso: Math.round(kg * 1000) / 1000, borgoCattura: borgo }));
            const vinta = Leggende.catturata(p); // la sua carta
            messo.primo = messo.dove === 'squadra' && PesciStore.leggi().squadra.length === 1;
            passa('salpo', nuovo ? 'Una specie nuova!' : 'Preso!');
            q('.p-cartellino').hidden = true;
            conta();
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['pesca', p.nome] }));
            Obiettivi.segna('pesca', { specie: p.id, tipo: p.tipo, stelle: RARITA[p.rarita].stelle, taglia: io.taglia, kg, borgo, gradito: io.gradito });
            carta.innerHTML = `<div class="p-scheda">${vinta ? '<b class="p-nuovo">🃏 Leggenda! La sua carta è nell\'album</b>' : nuovo ? '<b class="p-nuovo">Nuova specie!</b>' : primato ? '<b class="p-nuovo">Nuovo record!</b>' : ''}${figura(p, false, borgo)}<h2>${e(p.nome)}</h2><p class="p-peso">${peso(kg)}</p>${bestione(kg) ? '<p class="p-stazza">Che bestione!</p>' : io.taglia > 0.75 ? '<p class="p-stazza">Grosso per la sua specie</p>' : ''}<p class="p-segni">${stelle(p)}<span class="p-tipo">${e(p.tipo)}</span>${badge(borgo)}</p>${io.gradito ? `<p class="p-ama">💛 È il suo momento: ${gusti(p, tempo)}</p>` : ''}<p>${e(p.nota)}</p><p class="p-dove">${messo.ok ? `Liv. ${livello} · ${messo.dove === 'squadra' ? '🎒 è in squadra!' : '📦 è nel deposito'}` : `Torna in mare. ${e(messo.motivo)}`}</p>${messo.primo ? '<p><b>Il tuo primo pesce!</b> Ora puoi sfidare gli allenatori: li trovi nelle Attrazioni.</p>' : ''}${consumati() ? `<p class="p-dove">🔧 ${e(consumati())}</p>` : ''}<button class="btn p-ancora">🎣 Pesca ancora</button><button class="btn alt p-vedi">Vedi la scheda</button></div>`;
            riempiFigure(carta);
        };
        const mostraPreso = () => {
            passa('preso');
            carta.hidden = false;
            carta.setAttribute('role', 'status');
            setTimeout(() => { if (!carta.hidden) q('.p-ancora')?.focus({ preventScroll: true }); }, 350);
        };
        const riparti = () => { carta.hidden = true; carta.innerHTML = ''; passa('pronto'); azione.focus({ preventScroll: true }); };
        el.onclick = ({ target }) => {
            const tab = target.closest('[data-tab]')?.dataset.tab, id = target.closest('[data-id]')?.dataset.id;
            if (target.closest('.p-chiudi')) chiudi();
            else if (target === tastoRadio) { radio.cambia(); mostraRadio(); azione.focus({ preventScroll: true }); }
            else if (target.closest('[data-cassetta]')) apriCassetta(true);
            else if (target === vassoio || target.closest('[data-pronta]')) apriCassetta(false);
            else if (target.closest('[data-canna]:not(.p-mare)')) cambiaCanna(target.closest('[data-canna]').dataset.canna);
            else if (target.closest('[data-aiuto]')) usaAiuto(target.closest('[data-aiuto]').dataset.aiuto);
            else if (tab) mostra(tab);
            else if (id) scheda(dati.pesci.find((p) => p.id === id));
            else if (target.closest('.p-torna')) griglia();
            else if (target.closest('.p-ancora')) riparti();
            else if (target.closest('.p-vedi')) { const p = io.pesce; riparti(); mostra('albo'); scheda(p); }
        };

        /* ── Un passo di gioco ── */
        const avanza = (s) => {
            io.t += s;
            if (canna === 'spinning' && ['pronto', 'fuga'].includes(io.stato)) { T.muovi(io.l, s, 0); io.l.t = io.l.d = 0; }
            else if (io.stato === 'carica' && T) { const r = T.muovi(io.l, s, io.piega); io.potenza = io.l.d ?? io.l.forza ?? io.l.v ?? io.l.prof; lanciato(r); }
            else if (io.stato === 'carica') io.potenza = 1 - Math.abs(1 - (io.t * 0.85) % 2);
            else if (io.stato === 'lancio' && io.t > (canna === 'bolentino' ? 0.15 : 0.7)) {
                io.pesce = io.scelto?.p ?? Leggende.tenta(borgo, tempo, io.potenza) ?? pesca(borgo, io.potenza, clima.rari * (inUso.rari ?? 1), tempo, canna);
                io.gradito = Cielo.gradito(io.pesce, tempo);
                io.taglia = io.scelto?.taglia ?? stazza(io.gradito);
                if (canna === 'spinning') { io.m = T.esca(io.scelto, inUso, io.perfetto); io.colpo = false; suoni.tuffo(); schizza(8); return passa('attesa'); }
                io.aspetta = (fra(1.6, 4.6) - io.potenza * 0.6) * (schivi < 0.9 ? 1.3 : 1) * (inUso.attesa ?? 1) * clima.attesa;
                io.finta = !inUso.attesa && Math.random() < (schivi < 0.9 ? 0.8 : 0.35) ? io.aspetta * fra(0.35, 0.75) : Infinity; // assaggio senza segnale
                suoni.tuffo();
                schizza(8);
                passa('attesa', io.potenza > 0.9 ? 'Lancio perfetto!|Ora aspetta di vedere il !' : undefined);
            } else if (io.stato === 'attesa' && canna === 'spinning') {
                const prima = io.m.colpi, r = T.seduci(io.m, io.colpo, s);
                io.colpo = false;
                if (io.m.colpi !== prima) { if (io.m.ultimo > 0) { suoni.abbocca(); vibra(20); schizza(4); } else suoni.mulinello(); dici(io.m.ultimo > 0 ? 'Bene!|Ti segue…' : 'Fuori tempo|Aspetta che il cerchio si chiuda'); }
                quadrante(io.m.interesse, 0.92, 1, io.m.interesse < 0.25 ? 'rosso' : io.m.interesse > 0.7 ? 'verde' : 'giallo');
                if (r === 'morde') { vibra(80); schizza(12); aggancia(); } else if (r === 'via') { suoni.perso(); passa('fuga', 'Se n\'è andato|Muovi l\'esca a tempo'); }
            } else if (io.stato === 'attesa' && io.t > io.aspetta) { vibra(80); suoni.abbocca(); schizza(10); passa('abbocca'); }
            else if (io.stato === 'abbocca' && io.t > Math.max(FINESTRA_MINIMA, RARITA[io.pesce.rarita].finestra * schivi) * (inUso.finestra ?? 1)) { suoni.perso(); passa('fuga', 'Troppo tardi!|Ha mangiato l\'esca ed è scappato'); }
            else if (io.stato === 'cattura') lotta(s);
            else if (io.stato === 'salpo' && io.t > (fermo ? 0.2 : 1.05)) mostraPreso();
        };
        const schizza = (n) => { for (let i = 0; i < n && gocce.length < 60; i++) gocce.push([io.gx ?? 98, io.gy ?? 150, fra(-32, 32), fra(-64, -20), fra(0.35, 0.75)]); };
        const LATI = { '-1': 'sinistra', 1: 'destra' };
        const FRASI = { // in lotta la frase grande è sempre cosa fare
            scatto: (d) => `Canna a ${LATI[-d.dir]}!|Scappa a ${LATI[d.dir]}`, affonda: () => 'Canna contro!|Fugge verso il largo', risale: () => 'Preparati…|Sta per saltare', salto: () => 'Lascia!|Sta saltando',
            trema: () => 'Non forzare!|Dà testate', finta: () => 'Occhio…|Si è fermato', riposo: () => 'Recupera adesso!|È stanco', ondeggia: () => 'Seguilo al contrario|Va di qua e di là', nuota: () => 'Resta nel verde|Tieni premuto per recuperare'
        };
        const [ago, giusto, valore, comando, tag] = ['.ago', '.giusto', '.valore', '.p-comando', '.p-cartellino'].map(q);
        /** Arco intorno al mulinello: `v` da 0 a 1, `da` e `a` i limiti del tratto verde. */
        const quadrante = (v, da, a, stato) => {
            const g = Math.PI * (1 - stringi(v));
            ago.setAttribute('cx', 100 + 84 * Math.cos(g)); ago.setAttribute('cy', 100 - 84 * Math.sin(g));
            giusto.style.strokeDasharray = `0 ${da * 100} ${(a - da) * 100} 200`;
            valore.style.strokeDasharray = `${stringi(v) * 100} 200`;
            comando.dataset.tono = stato;
        };
        const lotta = (s) => {
            const d = io.sfida, prima = d.fase, erano = d.tensione > 0.86, lato = d.dir;
            if (canna === 'surf') io.flusso = (io.flusso ?? 0) + s * (d.onda === 'riva' ? 0.55 : -0.7);
            if (T) { T.avanza(d, { giu: io.tenuto, colpo: io.colpo }, s); if (io.colpo) suoni.mulinello(); io.colpo = false; } else avanzaSfida(d, io.tenuto, s, io.piega);
            const limite = d.tensione > 0.86, molle = d.molle > 0.4, f = FASI[d.fase];
            if (d.fase !== prima && f.strappo) { suoni.strappo(d.forza); vibra(Math.round(25 + 30 * d.forza)); schizza(Math.round(7 + 6 * d.forza)); io.scossa = 1; if (f.aria) onde.push([io.gx, io.gy, 0]); }
            if (prima === 'salto' && d.fase !== prima) { suoni.tuffo(); schizza(16); onde.push([io.gx, io.gy, 0]); }
            const frase = limite ? 'Lascia!|La lenza si spezza' : molle ? 'Tieni premuto!|La lenza è molle' : d.avviso === 'scogli' ? `Riportalo a ${LATI[d.x > 0 ? -1 : 1]}!|Sfrega sugli scogli` : d.avviso === 'sabbia' ? 'Tieni premuto!|Si è insabbiato' : FRASI[d.fase](d);
            if (T) {
                const dice = limite ? `${canna === 'surf' ? 'Lascia!' : 'Fermo!'}|La lenza si spezza` : molle ? `${canna === 'surf' ? 'Tieni premuto!' : 'Tocca!'}|La lenza è molle` : T.frase(d);
                dici(dice);
            } else if (d.fase !== prima || limite !== erano || molle !== io.molle || d.avviso !== io.avviso || (d.dir !== lato && f.gira) || limite || molle) dici(frase);
            if (d.avviso === 'scogli' && io.avviso !== 'scogli') { vibra(40); schizza(6); }
            io.molle = molle;
            io.avviso = d.avviso;
            mare.toggleAttribute('data-allarme', limite);
            // Mulinello: gira avanti quando si recupera, all'indietro quando il pesce si porta via la lenza.
            const corre = (f.fuga ?? 0) > 0 && d.contro < 0.6;
            io.giro += s * (corre ? -900 : io.tenuto ? 620 : 0);
            azione.style.setProperty('--giro', `${Math.round(io.giro)}deg`);
            if ((io.tenuto || corre) && (io.tic -= s) < 0) { io.tic = corre ? 0.05 : 0.1; suoni.mulinello(); }
            if (limite && (io.sos -= s) < 0) { io.sos = 0.28; suoni.allarme(); vibra(35); }
            if (d.tira > 0.6 && Math.random() < s * 12) schizza(2);
            const ago2 = canna === 'bolentino' && d.fase !== 'affonda' ? d.ago : d.tensione, dentro = ago2 > d.zona[0] && ago2 < d.zona[1]; // col bolentino la lancetta va e viene
            if (canna === 'bolentino') quadrante(ago2, ...d.zona, limite ? 'rosso' : dentro ? 'verde' : 'giallo');
            else quadrante(d.tensione, ...d.zona, limite ? 'rosso' : d.buona ? 'verde' : d.tensione < d.zona[0] ? 'molle' : 'giallo');
            for (const x of [comando, azione]) x.style.setProperty('--canna', T ? 0 : d.canna.toFixed(2));
            comando.dataset.verso = !T && d.tira > 0.3 && d.contro < 0.45 ? (d.dir > 0 ? 'sx' : 'dx') : '';
            if (d.esito === 'preso') cattura();
            else if (d.esito) {
                tag.hidden = true;
                if (d.esito === 'spezzata') { suoni.spezzata(); vibra([90, 40, 90]); } else suoni.perso();
                const come = { spezzata: ROTTA[canna] ?? 'Lenza spezzata!|Canna dalla parte opposta, e lascia quando tira.', slamato: 'Si è slamato!|La lenza era troppo molle.', fuggito: 'È scappato!|Si è portato via tutta la lenza.' }[d.esito];
                passa('fuga', [bestione(io.pesce.pesoMin + (io.pesce.pesoMax - io.pesce.pesoMin) * io.taglia) ? `${come} Ed era enorme…` : come, consumati()].filter(Boolean).join(' '));
            }
        };

        /* ── Disegno: 180 unità di larghezza, due pixel l'una ── */
        const L = 180;
        let H = 320;
        const riquadro = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
        const linea = (x0, y0, x1, y1, col) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) riquadro(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1, 1, col); };
        const MARE = ['#2470a2', '#2a84b4', '#3399c2', '#3fb0cd', '#58c8d2', '#7fdcd6'];
        const disegna = (ora) => {
            if (canna === 'bolentino' && ['carica', 'lancio', 'attesa', 'abbocca', 'cattura'].includes(io.stato)) return sottacqua(ora / 1000);
            const orizzonte = Math.round(H * 0.3), riva = H - 62, o = ora / 1000, mosso = { calmo: 1, mosso: 1.9, agitato: 2.8 }[tempo.mare];
            riquadro(0, 0, L, orizzonte, '#6fbfe2');
            if (pronta(fondo)) c.drawImage(fondo, 0, orizzonte - 110, L, 110);
            // Acqua: blu al largo, turchese verso riva, con le onde che scorrono
            const alta = riva + 8 - orizzonte;
            MARE.forEach((col, i) => {
                const y = orizzonte + alta * (i / MARE.length) ** 1.25;
                if (!i) return riquadro(0, y, L, alta, col);
                for (let x = 0; x < L; x += 4) riquadro(x, y + Math.sin(x / 13 + o * 0.7 + i * 2) * (0.6 + i * 0.35) * mosso, 4, riva + 8 - y, col);
            });
            riquadro(0, orizzonte, L, 1, '#d9f3f2');
            for (let i = 0; i < 46; i++) {
                const q2 = (i / 46) ** 1.3, largo = 3 + q2 * 9, x = ((i * 67) % (L + 20)) - 10 + Math.sin(o * 0.8 + i) * 4, y = orizzonte + 4 + q2 * (alta - 20);
                if (Math.sin(o * 0.9 + i * 1.7) < -0.55) continue; // luccicano a turno
                riquadro(x, y, largo, 1, i % 3 ? '#ffffff55' : '#ffffffaa');
                if (i % 2) riquadro(x + largo * 0.7, y - 1, largo * 0.5, 1, '#ffffff55');
            }
            // Riva, con la schiuma che va e viene
            for (let x = 0; x < L; x += 3) riquadro(x, riva - 3 + Math.sin(o * 1.4 + x / 19) * 2 + Math.sin(x / 7) * 1.2, 3, 12, '#eefcfa');
            riquadro(0, riva + 7, L, H - riva, SABBIA.includes(borgo) ? '#f0d9a2' : '#8f8278');
            if (pronta(terra)) c.drawImage(terra, 0, riva - 1, L, 100);

            if (mosso > 1) for (let i = 0; i < 14; i++) { // creste di schiuma
                const q2 = ((i * 0.37 + o * 0.05) % 1) ** 1.2, x = ((i * 53 + 20) % (L + 30)) - 15 + Math.sin(o + i) * 5;
                c.globalAlpha = Math.sin(Math.PI * q2) * 0.75; riquadro(x, orizzonte + 8 + q2 * (alta - 26), (5 + q2 * 12) * mosso / 2, 2, '#ffffff'); c.globalAlpha = 1;
            }
            const VELI = { nuvoloso: '#5b6b7a40', pioggia: '#3d4d6066', temporale: '#2a304a8c', neve: '#c9d6e244' };
            if (VELI[tempo.cielo]) riquadro(0, 0, L, H, VELI[tempo.cielo]);
            if (tempo.cielo === 'nebbia') { const g = c.createLinearGradient(0, 0, 0, riva); g.addColorStop(0, '#e6edf0cc'); g.addColorStop(0.55, '#e6edf099'); g.addColorStop(1, '#e6edf000'); c.fillStyle = g; c.fillRect(0, 0, L, riva); }
            if (buio) notturno(orizzonte, riva, o);
            for (const w of onde) { const r = 3 + w[2] * 26; c.globalAlpha = stringi(1 - w[2]); anello(w[0], w[1], r, r * 0.36, '#ffffff'); if (r > 9) anello(w[0], w[1], r - 6, (r - 6) * 0.36, '#d9f7f4'); c.globalAlpha = 1; }

            const d = io.stato === 'cattura' ? io.sfida : null;
            const forza = d ? stringi((d.tensione - 0.2) / 0.8) : 0, trema = d && !fermo && d.tensione > 0.8 ? Math.sin(o * 70) * 1.2 : 0;
            const piede = [54, riva + 6];
            // Dove finisce la lenza: galleggiante in attesa, bocca del pesce in lotta.
            const largo = riva - orizzonte, laggiu = (dist) => riva - 14 - (largo - 34) * stringi(dist / 1.25) ** 0.85;
            const inMare = (x, d) => [98 + x * 74, laggiu(0.15 + d * 0.75)]; // dove cade un lancio
            const meta = inMare(canna === 'spinning' ? io.scelto?.x ?? 0 : 0, io.potenza);
            let alto = 0, pesce = null;
            if (d) {
                const vicino = 1 - stringi(d.dist / 1.25), k = 0.55 + 0.65 * vicino, x = 98 + d.x * (34 + 34 * vicino) + trema * 0.6, y = laggiu(d.dist);
                if (d.fase === 'salto') alto = Math.sin(Math.PI * stringi(1 - d.resta / d.durata)) * (20 + 20 * k);
                // Il pesce guarda dove va: si gira con dolcezza e s'inclina quando scappa o viene a riva.
                const vx = x - (io.px ?? x), vy = y - (io.py ?? y);
                io.px = x; io.py = y;
                io.volto = stringi((io.volto ?? d.dir) + stringi(d.dir - (io.volto ?? d.dir), -0.12, 0.12), -1, 1);
                io.china = (io.china ?? 0) * 0.9 + 0.1 * stringi(vy * 1.6 + (FASI[d.fase].fuga ? -0.35 : 0), -0.7, 0.7);
                const q = 1 - (d.resta / d.durata), china = d.fase === 'salto' ? -0.9 + q * 1.8 : io.china;
                pesce = { x, y: y - alto, k: k * (0.82 + 0.55 * io.taglia), verso: io.volto, china, fuori: d.fase === 'salto' ? 1 : stringi(0.62 - d.dist) * 0.9, guizzo: d.fase === 'finta' || d.fase === 'riposo' ? 0.5 : 1 + d.tira, vx };
            }
            const punta = d ? [56 + d.canna * 46 + (pesce.x - 90) * 0.1 * forza + trema, riva - 62 + Math.abs(d.canna) * 16 + forza * 14]
                : [80 + (io.stato === 'carica' ? io.potenza * -34 : 0), riva - 58 + (io.stato === 'carica' ? io.potenza * 14 : 0)];

            if (canna === 'spinning' && ['pronto', 'fuga', 'carica'].includes(io.stato)) for (const u of io.l.ombre) {
                const [x, y] = inMare(u.x, u.d);
                nuota({ chi: u.p, x, y, k: 0.5 + 0.55 * u.taglia, verso: Math.sign(u.v), china: 0, fuori: 0, guizzo: 0.6 }, o + u.d * 9);
            }
            if (d && canna === 'surf') { // le onde vanno a riva, poi tornano al largo
                const verso = d.onda === 'riva' ? 1 : -1;
                for (let i = 0; i < 4; i++) {
                    const v = (((io.flusso ?? 0) + i / 4) % 1 + 1) % 1, y = orizzonte + 10 + v * (alta - 26);
                    c.globalAlpha = Math.sin(Math.PI * v) * 0.8;
                    for (let x = 0; x < L; x += 6) riquadro(x, y + Math.sin(x / 15 + i * 2) * 3, 6, 2 + v * 2, '#ffffff');
                    for (let k = 0; k < 5; k++) for (let w = 0; w < 5; w++) riquadro(20 + k * 35 - 4 + w, y - verso * (12 - w), 9 - w * 2, 1, '#ffe08a');
                    c.globalAlpha = 1;
                }
            }
            if (io.stato === 'carica' && T) {
                const l = io.l, sopra = canna === 'spinning' && T.lascia(l).via, col = sopra ? '#8dff9a' : '#ffffff', [x, y] = inMare(l.x ?? 0, io.potenza);
                anello(x, y, 11, 4.5, col); riquadro(x - 5, y, 11, 1, col); riquadro(x, y - 3, 1, 7, col);
                if (canna === 'spinning') quadrante(l.d, 0, 0, sopra ? 'verde' : 'giallo');
                else if (l.forza === null) quadrante(l.v, 0.88, 1, l.v > 0.88 ? 'verde' : 'giallo');
                else quadrante(l.v, 0.39, 0.61, Math.abs(l.v - 0.5) < 0.11 ? 'verde' : 'giallo');
            } else if (io.stato === 'carica') { // dove cadrà l'esca
                const y = laggiu(0.15 + io.potenza * 0.75), pieno = io.potenza > 0.9;
                anello(98, y, 11 + Math.sin(o * 9), 4, pieno ? '#ffe08a' : '#ffffff'); anello(98, y, 6, 2, pieno ? '#ffe08a' : '#ffffff');
                quadrante(io.potenza, 0.9, 1, pieno ? 'verde' : 'giallo');
            }
            if (['lancio', 'attesa', 'abbocca'].includes(io.stato)) {
                const v = io.stato === 'lancio' ? stringi(io.t / 0.7) : 1;
                let gx = punta[0] + (meta[0] - punta[0]) * v, gy = punta[1] + (meta[1] - punta[1]) * v - Math.sin(Math.PI * v) * 46;
                if (io.stato === 'attesa') gy += Math.sin(o * 3) + (io.t > io.finta && io.t < io.finta + 0.3 ? 4 : 0);
                if (io.stato === 'abbocca') gy += 5 + Math.sin(o * 30) * 1.5;
                if (canna === 'spinning' && io.stato === 'attesa') { // l'esca torna a riva a scatti, l'ombra le va dietro
                    const m = io.m, r = stringi(m.t / 12);
                    gx += (98 - gx) * r + Math.sin(m.giro * 6.28) * 5; gy += (riva - 34 - gy) * r;
                    const lontano = 12 + (1 - stringi(m.interesse)) * 42;
                    nuota({ x: gx + Math.sin(o * 1.3) * 6, y: gy - lontano * 0.55, k: 0.55 + 0.45 * io.taglia, verso: Math.sin(o * 1.3) > 0 ? 1 : -1, china: 0.5, fuori: 0, guizzo: 1 + m.interesse }, o);
                    const vicino = Math.abs(1 - m.giro) < m.margine;
                    anello(gx, gy, 8, 5, '#ffffff');
                    anello(gx, gy, 8 + Math.abs(1 - m.giro) * 34, 5 + Math.abs(1 - m.giro) * 21, vicino ? '#8dff9a' : '#ffe08a');
                }
                io.gx = gx; io.gy = gy;
                if (v === 1 && !(canna === 'spinning' && io.stato === 'attesa')) {
                    if (io.stato === 'attesa') { // il pesce gira attorno all'esca, sempre più vicino
                        const manca = stringi(1 - io.t / io.aspetta), a = o * 1.5 + io.taglia * 6, x = gx + Math.cos(a) * (10 + manca * 46), y = gy + 9 + Math.sin(a) * (4 + manca * 12);
                        nuota({ x, y, k: 0.55 + 0.35 * io.taglia, verso: Math.sin(a) > 0 ? -1 : 1, china: 0, fuori: 0, guizzo: 0.7 }, o);
                    }
                    const p = (o * (io.stato === 'attesa' ? 0.6 : 2.2)) % 1;
                    c.globalAlpha = 1 - p; anello(gx, gy + 4, 4 + p * 13, 1.5 + p * 4, '#ffffff'); c.globalAlpha = 1;
                }
                corda(punta, [gx, gy - 4], io.stato === 'attesa' ? 9 : 2, '#ffffffcc');
                riquadro(gx - 3, gy - 4, 7, 8, SCURO); riquadro(gx - 2, gy - 3, 5, 3, '#e05a47'); riquadro(gx - 2, gy, 5, 3, '#fff'); riquadro(gx, gy - 7, 1, 3, SCURO);
                if (io.stato === 'abbocca') richiamo(gx, gy, o);
            }
            if (!T && d?.p.tipo === 'Scoglio') for (const l of [-1, 1]) { // gli scogli da cui tenerlo lontano
                const x = 98 + l * 74, y = laggiu(d.dist) + 4;
                const massi = l < 0 ? [[-13, -3, 13, 9], [-7, -9, 9, 14], [1, -5, 8, 10], [6, 0, 6, 6]] : [[-12, 0, 7, 6], [-8, -6, 9, 11], [0, -10, 8, 15], [6, -4, 8, 9]];
                for (const [dx, dy, w, h] of massi) { riquadro(x + dx - 1, y + dy - 1, w + 2, h + 2, SCURO); }
                for (const [dx, dy, w, h] of massi) { riquadro(x + dx, y + dy, w, h, '#6d625c'); riquadro(x + dx, y + dy, w - 2, 2, '#a0928a'); riquadro(x + dx + w - 2, y + dy + 2, 2, h - 2, '#554b47'); }
                riquadro(x - 13, y + 5 + Math.sin(o * 2), 26, 2, '#ffffffcc');
            }
            if (pesce) {
                if (d.avviso === 'sabbia') for (let i = 0; i < 9; i++) riquadro(pesce.x - 14 + (i * 13) % 28, pesce.y + 3 + Math.sin(o * 5 + i * 2) * 3, 4, 3, i % 2 ? '#e3c98f' : '#c7a869');
                if (alto) { c.globalAlpha = 0.25; anello(pesce.x, pesce.y + alto, 10 * pesce.k, 3, '#0d3d5c'); c.globalAlpha = 1; }
                else if (d.tira > 0.4) for (let i = 1; i < 9; i++) { // scia
                    c.globalAlpha = 0.6 - i * 0.065;
                    for (const l of [-1, 1]) riquadro(pesce.x - pesce.verso * (i * 4 + 4) * pesce.k, pesce.y + l * i * 1.3 * pesce.k + Math.sin(o * 9 + i) * 0.7, 4, 1, '#ffffff');
                    c.globalAlpha = 1;
                }
                nuota(pesce, o);
                const bocca = [pesce.x + pesce.verso * 17 * pesce.k * Math.cos(pesce.china), pesce.y + 17 * pesce.k * Math.sin(pesce.china)];
                io.gx = bocca[0]; io.gy = bocca[1];
                corda(punta, bocca, (1 - forza) * 16, d.tensione > 0.86 ? '#ff5a3c' : d.tensione > d.zona[1] ? '#ffd24a' : '#ffffff');
                if (!alto) { const p = (o * 2.4) % 1; c.globalAlpha = 0.8 * (1 - p); anello(bocca[0], bocca[1], 2 + p * 9, 1 + p * 3, '#ffffff'); c.globalAlpha = 1; }
                if (d.fase === 'riposo') for (let i = 0; i < 3; i++) { const p = (o * 0.8 + i / 3) % 1; c.globalAlpha = 1 - p; anello(pesce.x + 6 + i * 3, pesce.y - 8 - p * 14, 1.5 + i * 0.5, 1.5 + i * 0.5, '#ffffff'); c.globalAlpha = 1; }
                cartellino(pesce, d.dist, d.vigore);
            } else if (io.stato !== 'salpo') { io.px = io.py = io.volto = undefined; tag.hidden = true; }
            for (const g of gocce) riquadro(g[0], g[1], 2, 2, '#ffffff');

            disegnaRadio(4, riva + 25, o);
            // Pescatore: si piega dalla parte della canna e punta i piedi quando il pesce tira
            const passo = d && d.tira > 0.7 ? (Math.floor(o * 5) % 2 ? 224 : 256) : 192;
            const lui = 26 + (d ? d.canna * 2.5 : 0);
            if (pronta(eroe)) c.drawImage(eroe, passo, 0, 32, 52, lui, riva - 26 + forza * 1.5, 32, 52);
            // Canna: sottile in punta, si flette verso il pesce
            const mani = [piede[0] + (lui - 26), piede[1]], gomito = [mani[0] + (punta[0] - mani[0]) * 0.35, mani[1] + (punta[1] - mani[1]) * (0.62 + forza * 0.3)];
            const tratti = [];
            for (let i = 0; i <= 26; i++) { const v = i / 26, w = 1 - v; tratti.push([w * w * mani[0] + 2 * w * v * gomito[0] + v * v * punta[0], w * w * mani[1] + 2 * w * v * gomito[1] + v * v * punta[1], v]); }
            for (const [bordo, col] of [[1, SCURO], [0, '#c98a4b']]) for (let i = 1; i < tratti.length; i++) {
                const [a, b, v] = tratti[i], [a0, b0] = tratti[i - 1];
                c.strokeStyle = col === SCURO ? SCURO : v < 0.22 ? '#5b3a2c' : v > 0.9 ? '#fff1d6' : col;
                c.lineWidth = 2.6 - v * 1.8 + bordo; c.lineCap = 'round'; c.beginPath(); c.moveTo(a0, b0); c.lineTo(a, b); c.stroke();
            }
            for (const i of [9, 15, 20, 25]) riquadro(tratti[i][0] - 0.5, tratti[i][1] - 0.5, 1.5, 1.5, '#ffffff');
            anello(mani[0] + 2, mani[1] - 3, 3, 3, SCURO); riquadro(mani[0] + 1, mani[1] - 4, 3, 3, '#dfe6ea');

            if (tempo.cielo === 'neve') for (let i = 0; i < 40; i++) riquadro((i * 47 + Math.sin(o + i) * 6) % L, (i * 61 + (fermo ? 0 : o * 22)) % H, 2, 2, '#ffffffcc');
            if (['pioggia', 'temporale'].includes(tempo.cielo)) for (let i = 0; i < 46; i++) { const y = (i * 71 + (fermo ? 0 : o * 330)) % (H + 10), x = (i * 59 - y * 0.12 + L * 2) % L; linea(x, y, x - 1, y + 7, '#d9ecff77'); }
            // Lampi radi e morbidi, spenti per chi non vuole animazioni.
            if (tempo.cielo === 'temporale' && !fermo && o % 9 < 0.35) riquadro(0, 0, L, orizzonte, `rgba(255,255,240,${(0.45 * (1 - (o % 9) / 0.35)).toFixed(2)})`);

            // Il pesce esce dall'acqua e arriva in mano
            if (io.stato === 'salpo') {
                const v = stringi(io.t / 0.75), da = [io.gx, io.gy], a = [92, riva - 40], x = da[0] + (a[0] - da[0]) * v, y = da[1] + (a[1] - da[1]) * v - Math.sin(Math.PI * v) * 50;
                c.globalAlpha = 0.5 * v; for (let i = 0; i < 12; i++) { const g = i * Math.PI / 6 + o * 0.5; linea(x + Math.cos(g) * 24, y + Math.sin(g) * 24, x + Math.cos(g) * (30 + 8 * v), y + Math.sin(g) * (30 + 8 * v), '#ffe08a'); } c.globalAlpha = 1;
                corda(punta, [x - 10, y], 0, '#ffffff');
                nuota({ x, y, k: (0.9 + 0.5 * v) * (0.75 + 0.35 * io.taglia), verso: -1, china: (1 - v) * 6.28, fuori: 1, guizzo: 1.6 }, o);
            }
        };
        /** Radiolina rossa; x e y sono l'angolo in basso a sinistra. Il pulsante invisibile le sta sempre sopra. */
        const disegnaRadio = (x, y, o) => {
            const va = radio.suona, su = va && !fermo ? Math.abs(Math.sin(o * 6.3)) * 1.2 : 0, z = mare.clientWidth / L;
            const posto = `translate(${Math.round((x + 10) * z)}px, ${Math.round((y - 8) * z)}px) translate(-50%, -50%)`;
            if (io.postoRadio !== posto) tastoRadio.style.transform = io.postoRadio = posto;
            riquadro(x + 1, y - 1, 18, 2, '#2b1f3355');
            y -= 13 + su;
            linea(x + 15, y, x + 19, y - 9, SCURO); riquadro(x + 18, y - 10, 2, 2, va ? '#ffe08a' : '#dfe6ea'); // antenna
            riquadro(x + 4, y - 3, 10, 1, SCURO); riquadro(x + 4, y - 3, 1, 3, SCURO); riquadro(x + 13, y - 3, 1, 3, SCURO); // manico
            riquadro(x, y, 20, 13, SCURO); riquadro(x + 1, y + 1, 18, 11, '#d8463c'); riquadro(x + 1, y + 1, 18, 1, '#f0776a'); riquadro(x + 1, y + 11, 18, 1, '#9c2f2b');
            riquadro(x + 2, y + 3, 8, 7, SCURO); for (let i = 0; i < 3; i++) riquadro(x + 3, y + 4 + i * 2, 6, 1, va ? '#dfe6ea' : '#8d9ca6'); // altoparlante
            riquadro(x + 11, y + 3, 7, 3, SCURO); riquadro(x + 12, y + 4, 5, 1, va ? '#ffe08a' : '#5c6670'); if (va) riquadro(x + 12 + Math.floor(o * 2) % 5, y + 4, 1, 1, '#d8463c'); // sintonia
            riquadro(x + 12, y + 8, 2, 2, '#fff1d6'); riquadro(x + 15, y + 8, 2, 2, va ? '#8dff9a' : '#5c6670'); // manopola e spia
            if (va) for (let i = 0; i < 2; i++) { // note che salgono
                const v = fermo ? 0.35 + i * 0.3 : (o * 0.45 + i / 2) % 1, nx = Math.round(x + 4 + i * 8 + (fermo ? 0 : Math.sin(o * 2 + i * 3) * 2)), ny = Math.round(y - 6 - v * 20);
                c.globalAlpha = Math.sin(Math.PI * v);
                riquadro(nx - 1, ny + 4, 5, 4, SCURO); riquadro(nx + 2, ny - 1, 5, 4, SCURO); riquadro(nx + 2, ny - 1, 3, 8, SCURO);
                riquadro(nx, ny + 5, 3, 2, '#ffe08a'); riquadro(nx + 3, ny, 1, 6, '#ffe08a'); riquadro(nx + 3, ny, 3, 2, '#ffe08a');
                c.globalAlpha = 1;
            }
        };
        /** Il segnale ! sopra l'esca. */
        const richiamo = (gx, gy, o) => { const y = gy - 38 + Math.sin(o * 18) * 2, w = 1 - io.t; anello(gx, gy + 3, 8 + w * 16, 3 + w * 6, '#ffe08a'); riquadro(gx - 7, y - 3, 15, 27, SCURO); riquadro(gx - 6, y - 2, 13, 25, '#ffcf3a'); riquadro(gx - 1, y + 2, 4, 11, '#b0432f'); riquadro(gx - 1, y + 16, 4, 4, '#b0432f'); };
        /** Cartellino che segue il pesce: metri e una barra (vigore, o salute della lenza col bolentino). */
        const cartellino = (pesce, dist, v) => {
            const z = mare.clientWidth / L, largoTag = 84, metri = `${Math.max(1, Math.round(dist * (canna === 'bolentino' ? 48 : 24)))} m`;
            tag.hidden = false;
            tag.style.transform = `translate(${Math.round(stringi(pesce.x * z - largoTag / 2, 6, mare.clientWidth - largoTag - 6))}px, ${Math.round(Math.max(112, (pesce.y - 15 * pesce.k - 8) * z - 26))}px)`;
            if (tag.firstChild.textContent !== metri) tag.firstChild.textContent = metri;
            tag.lastChild.style.setProperty('--v', `${Math.round(stringi(v) * 100)}%`);
        };
        /* ── Bolentino: il mare visto di taglio, con il gozzo sopra e il banco sotto ── */
        const sottacqua = (o) => {
            const sup = 88, letto = H - 92, y = (prof) => sup + 10 + (letto - sup - 18) * stringi(prof), d = io.stato === 'cattura' ? io.sfida : null, l = io.l;
            riquadro(0, 0, L, sup, '#6fbfe2');
            if (pronta(fondo)) c.drawImage(fondo, 0, sup - 108, L, 110);
            ['#4fb6cf', '#3a9dc0', '#2d84ad', '#236c97', '#1b567f', '#154468'].forEach((col, i) => { for (let x = 0; x < L; x += 4) { const a = sup + (letto - sup) * i / 6 + Math.sin(x / 16 + o * 0.6 + i) * (i ? 2 : 1.5); riquadro(x, a, 4, H - a, col); } });
            for (let i = 0; i < 4; i++) { c.globalAlpha = 0.09; c.fillStyle = '#ffffff'; c.beginPath(); const x = 18 + i * 46 + Math.sin(o * 0.4 + i) * 6; c.moveTo(x, sup); c.lineTo(x + 12, sup); c.lineTo(x + 34, letto); c.lineTo(x + 8, letto); c.fill(); c.globalAlpha = 1; }
            for (let i = 0; i < 16; i++) { const v = (i * 0.137 + o * 0.05) % 1; riquadro((i * 41) % L + Math.sin(o + i) * 3, letto - v * (letto - sup - 6), 1 + i % 2, 1 + i % 2, '#ffffff55'); }
            // Fondale: sabbia scura, massi e posidonia che ondeggia
            for (let x = 0; x < L; x += 3) riquadro(x, letto + Math.sin(x / 21) * 3 + Math.sin(x / 7) * 1.5, 3, H, '#3b4a55');
            for (const [x, w, h] of [[6, 26, 14], [54, 16, 8], [128, 30, 17], [160, 18, 9]]) { riquadro(x - 1, letto - h, w + 2, h + 6, SCURO); riquadro(x, letto - h + 1, w, h + 5, '#5a5560'); riquadro(x + 1, letto - h + 1, w - 5, 2, '#7d7684'); }
            for (let i = 0; i < 12; i++) { const x = 34 + (i * 29) % 90; for (let k = 0; k < 9; k++) riquadro(x + Math.sin(o * 1.2 + i + k * 0.4) * k * 0.35, letto + 2 - k * 2, 2, 2, i % 2 ? '#2f7a5a' : '#3f9268'); }
            const VELI = { nuvoloso: '#5b6b7a33', pioggia: '#3d4d6055', temporale: '#2a304a77', neve: '#c9d6e233', nebbia: '#e6edf055' };
            if (VELI[tempo.cielo]) riquadro(0, 0, L, H, VELI[tempo.cielo]);
            if (buio) riquadro(0, 0, L, H, Momento.velo(buio, 0.5));
            if (['pioggia', 'temporale'].includes(tempo.cielo)) for (let i = 0; i < 26; i++) { const a = (i * 71 + (fermo ? 0 : o * 330)) % sup, x = (i * 59) % L; linea(x, a, x - 1, Math.min(sup, a + 6), '#d9ecff77'); }
            for (let x = 0; x < L; x += 3) riquadro(x, sup - 1 + Math.sin(o * 1.6 + x / 12) * 1.4, 3, 2, '#eefcfa');

            // Gozzo e pescatore
            const dondola = Math.sin(o * 1.5) * 1.3, sforzo = d ? stringi(d.tira / 1.3) : 0, punta = [104, sup - 30 + dondola + sforzo * 11 - (d?.avviso === 'su' ? 9 : 0)];
            if (pronta(eroe)) c.drawImage(eroe, 96, 0, 32, 46, 44, sup - 47 + dondola, 32, 46);
            disegnaRadio(26, sup - 7 + dondola, o);
            // Il gozzo di profilo: bordo chiaro, fianco rosso, prua più alta
            const scafo = [[24, 62, 2, '#fff1d6'], [25, 60, 4, '#d8463c'], [27, 56, 4, '#b8352e'], [30, 49, 3, '#8f2a28']];
            let a0 = sup - 8 + dondola;
            riquadro(82, a0 - 4, 6, 5, SCURO); riquadro(83, a0 - 3, 4, 4, '#d8463c');
            for (const [x, w, h, col] of scafo) { riquadro(x - 1, a0, w + 2, h, SCURO); riquadro(x, a0, w, h, col); a0 += h; }
            riquadro(30, a0, 49, 1, SCURO);
            for (const [largo, col] of [[2.6, SCURO], [1.4, '#c98a4b']]) { c.strokeStyle = col; c.lineWidth = largo; c.lineCap = 'round'; c.beginPath(); c.moveTo(68, sup - 18 + dondola); c.quadraticCurveTo(84, sup - 40 + dondola, ...punta); c.stroke(); }

            if (d) {
                const prof = d.dist / 1.25, pesce = { x: punta[0] + d.x * 44, y: y(prof), k: 0.8 + 0.6 * io.taglia, verso: d.dir, china: d.fase === 'affonda' ? -0.7 : 0.25, fuori: stringi(0.75 - prof), guizzo: 0.8 + d.tira };
                corda(punta, [pesce.x + pesce.verso * 14 * pesce.k, pesce.y], 0, d.tensione > 0.8 ? '#ff5a3c' : d.tensione > 0.5 ? '#ffd24a' : '#ffffff');
                nuota(pesce, o);
                io.gx = pesce.x; io.gy = pesce.y;
                cartellino(pesce, d.dist, 1 - d.tensione);
            } else {
                tag.hidden = true;
                const giu = y(l.prof), dentro = Math.abs(l.prof - l.banco) < l.alto;
                // Il banco: puntini d'argento fra due segni gialli
                for (const s of [-1, 1]) for (let x = 60; x < 152; x += 8) riquadro(x, y(l.banco + s * l.alto), 4, 1, dentro ? '#8dff9a' : '#ffe08acc');
                for (let i = 0; i < 16; i++) { const a = o * 0.8 + i * 1.9, x = 104 + Math.cos(a) * (14 + (i * 7) % 28), a2 = y(l.banco) + Math.sin(a * 1.3) * (y(l.banco + l.alto) - y(l.banco)) * 0.7, v = Math.sin(a) > 0 ? 1 : -1; riquadro(x, a2, 5, 2, '#d6ecf2cc'); riquadro(x + v * 4, a2 - 1, 2, 4, '#d6ecf2cc'); }
                corda(punta, [104, giu], 0, '#ffffffcc');
                riquadro(101, giu, 7, 8, SCURO); riquadro(102, giu + 1, 5, 6, dentro ? '#8dff9a' : '#aeb9c2');
                if (io.stato === 'carica') quadrante(l.prof, l.banco - l.alto, l.banco + l.alto, dentro ? 'verde' : l.prof > l.banco ? 'rosso' : 'giallo');
                if (io.stato === 'attesa') { const a = o * 1.5, m = stringi(1 - io.t / io.aspetta); nuota({ x: 104 + Math.cos(a) * (14 + m * 46), y: giu + 10 + Math.sin(a) * (4 + m * 14), k: 0.6 + 0.4 * io.taglia, verso: Math.sin(a) > 0 ? -1 : 1, china: 0, fuori: 0, guizzo: 0.7 }, o); }
                io.gx = 104; io.gy = giu;
                if (io.stato === 'abbocca') richiamo(104, giu, o);
            }
            for (const g of gocce) riquadro(g[0], g[1], 2, 2, '#ffffff');
        };
        /** Tramonto e notte: velo sulla scena, luna con la sua scia, stelle e la lampara del pescatore. */
        const notturno = (orizzonte, riva, o) => {
            riquadro(0, 0, L, H, Momento.velo(buio, 0.66));
            const luce = stringi((buio - 0.5) * 2);
            if (!luce) return;
            c.globalAlpha = luce;
            const x = 146, y = Math.max(46, orizzonte - 74), sereno = ['sereno', 'nuvoloso'].includes(tempo.cielo); // con la pioggia niente luna né stelle
            if (sereno) { c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
            for (let i = 0; i < 22 && sereno; i++) if (Math.sin(o * 1.3 + i * 2.1) > -0.7) riquadro((i * 53) % L, 4 + (i * 29) % Math.max(20, orizzonte - 62), 1, 1, '#fffbe6');
            for (let i = 0; i < 12 && sereno; i++) riquadro(x - 5 + Math.sin(o * 1.6 + i * 1.9) * 4, orizzonte + 4 + i * i * 0.9, 10 - i * 0.4, 1, '#ffeeb0aa');
            const g = c.createRadialGradient(44, riva + 4, 4, 44, riva + 4, 52);
            g.addColorStop(0, '#ffc861aa'); g.addColorStop(1, '#ffc86100');
            c.fillStyle = g; c.fillRect(0, riva - 52, 104, 118);
            c.globalAlpha = 1;
        };
        /** Ellisse vuota, per cerchi e bersagli. */
        const anello = (x, y, rx, ry, col) => { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 7); c.stroke(); };
        /** Lenza: `molle` è di quanto fa la pancia. */
        const corda = (a, b, molle, col) => { c.strokeStyle = col; c.lineWidth = 0.9; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + molle, ...b); c.stroke(); };
        /** Pesce che nuota: la sagoma si vede sempre, i colori solo quando è vicino o fuori dall'acqua. Il corpo ondeggia dalla testa alla coda. */
        const vasca = Object.assign(document.createElement('canvas'), { width: 46, height: 44 }), v2 = vasca.getContext('2d');
        const nuota = (p, o) => {
            const chi = p.chi ?? io.pesce, strati = [[sprite(chi, buio > 0.6 ? '#a9cde2' : true), /* di notte luccica sotto la luna */ p.fuori < 1 ? 0.62 : 0], [sprite(chi, false, borgo), p.fuori]];
            c.save();
            c.translate(p.x, p.y);
            c.scale(p.verso < 0 ? 1 : -1, 1); // il disegno guarda a sinistra
            c.rotate(p.verso < 0 ? -p.china : p.china);
            c.scale(p.k * Math.max(0.35, Math.abs(p.verso)), p.k);
            for (const [img, vede] of strati) {
                if (vede <= 0.02) continue;
                v2.clearRect(0, 0, 46, 44);
                for (let x = 0; x < img.width; x++) {
                    const v = x / img.width;
                    v2.drawImage(img, x, 0, 1, img.height, x + 2, 8 + Math.round(Math.sin(o * 9 - v * 4.2) * v * v * 5 * Math.min(1.5, p.guizzo)), 1, img.height);
                }
                c.globalAlpha = Math.min(1, vede);
                c.drawImage(vasca, -23, -22);
            }
            c.restore();
            c.globalAlpha = 1;
        };
        const misura = () => {
            if (!mare.clientWidth) return;
            H = Math.max(200, Math.round(L * mare.clientHeight / mare.clientWidth));
            tela.width = L * 2; tela.height = H * 2;
            c.scale(2, 2);
            c.imageSmoothingEnabled = false; // si azzera a ogni cambio di misura
        };
        const occhio = new ResizeObserver(misura);
        occhio.observe(mare);
        fine.signal.addEventListener('abort', () => occhio.disconnect());
        misura();
        conta();
        passa('pronto');
        azione.focus({ preventScroll: true });
        let prima = performance.now();
        requestAnimationFrame(function ciclo(ora) {
            if (fine.signal.aborted) return;
            if (!el.isConnected) return chiudi(); // cambiata pagina
            const s = stringi((ora - prima) / 1000, 0, 0.05);
            prima = ora;
            if (!mare.hidden) {
                if (io.stato !== 'preso') avanza(s);
                for (const g of gocce) { g[0] += g[2] * s; g[1] += g[3] * s; g[3] += 120 * s; g[4] -= s; }
                gocce.splice(0, gocce.length, ...gocce.filter((g) => g[4] > 0));
                for (const w of onde) w[2] += s * 1.3;
                onde.splice(0, onde.length, ...onde.filter((w) => w[2] < 1));
                disegna(ora);
            }
            requestAnimationFrame(ciclo);
        });
    }

    return { apri, carica, probabilita, collezione, registra, gusti, NOMI, sprite, nuovaSfida, avanzaSfida, RARITA, COMPORTAMENTI, figura, riempiFigure, stelle, peso, badge, forteDebole, ciclo, per, suoni, radio, bestione, vibra, get partita() { return partita; } };
})();
