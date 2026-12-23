'use strict';
/* Pesca: modulo a sé, si apre con Pesca.apri('riomaggiore'). Specie e probabilità stanno in data/pesci.json.
   La collezione (specie scoperte e record) è salvata solo su questo dispositivo. Ogni pesce preso finisce anche
   in squadra o nel deposito: vedi pesciStore.js. Qui non si combatte.
   Stati: pronto → carica → lancio → attesa → abbocca → cattura → preso, oppure fuga → pronto.
   Nella cattura contano due cose: tenere il cursore sul pesce e non tendere troppo la lenza. */
const Pesca = (() => {
    const CHIAVE = 'five2go-pesca';
    const fra = (a, b) => a + Math.random() * (b - a);
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

    /** Difficoltà e aspetto. zona: altezza del cursore; finestra: secondi per ferrare; sale/scende: presa al secondo; ritmo: velocità; fiato: strappi prima di un riposo. */
    const RARITA = {
        comune: { colore: '#5c6670', stelle: 1, zona: 0.29, finestra: 0.8, sale: 0.19, scende: 0.15, ritmo: 0.95, fiato: 3 },
        'non comune': { colore: '#2f7d4f', stelle: 2, zona: 0.27, finestra: 0.62, sale: 0.16, scende: 0.145, ritmo: 0.96, fiato: 3 },
        raro: { colore: '#2f6675', stelle: 3, zona: 0.265, finestra: 0.5, sale: 0.145, scende: 0.13, ritmo: 0.96, fiato: 3 },
        leggendario: { colore: '#b0573a', stelle: 4, zona: 0.26, finestra: 0.42, sale: 0.125, scende: 0.12, ritmo: 0.96, fiato: 4 }
    };
    const FINESTRA_MINIMA = 0.38; // sotto non ci arriva nessuno

    /* ── La sfida: regole pure, senza schermo. Posizioni da 0 (fondo) a 1 (superficie) ── */
    const vicino = (p, d) => stringi(p + fra(-d, d), 0.05, 0.95);
    const lontano = (p) => { const su = p < 0.35 || (p < 0.65 && Math.random() < 0.5); return stringi(p + (su ? 1 : -1) * fra(0.28, 0.55), 0.04, 0.96); };
    /** Cosa può fare un pesce. tira: quanto tende la lenza; poi: la mossa che segue sempre. */
    const FASI = {
        nuota: { durata: [0.7, 1.4], velocita: 0.35, tira: 0.1, meta: (p) => vicino(p, 0.35) },
        ondeggia: { durata: [1.6, 2.6], velocita: 0.5, tira: 0.3, onda: [0.25, 1.9] },
        trema: { durata: [0.8, 1.5], velocita: 1, tira: 0.6, onda: [0.11, 9] },
        scatto: { durata: [0.24, 0.42], velocita: 1.5, tira: 1, strappo: true, meta: lontano },
        affonda: { durata: [0.8, 1.4], velocita: 0.95, tira: 1.35, strappo: true, meta: () => fra(0.02, 0.2) },
        risale: { durata: [0.7, 1.2], velocita: 0.55, tira: 0.55, strappo: true, meta: () => fra(0.75, 0.92) },
        finta: { durata: [0.35, 0.7], velocita: 0, tira: 0, meta: (p) => p, poi: 'scatto' },
        riposo: { durata: [1, 1.7], velocita: 0.08, tira: 0, meta: (p) => vicino(p, 0.1) }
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

    /** Nuovo duello. taglia 0-1: un esemplare grosso tira di più. luogo: { corrente, risacca, fondale } da pesci.json. aiuti: { zona, tensione } dagli aiutini del mercato. */
    const nuovaSfida = (p, taglia, luogo = {}, aiuti = {}) => ({
        p, luogo, aiuti, r: RARITA[p.rarita], stile: COMPORTAMENTI[p.comportamento] ?? COMPORTAMENTI.calmo,
        forza: (0.75 + p.stats_base.att / 300) * (0.82 + 0.45 * taglia), agile: RARITA[p.rarita].ritmo * (0.88 + p.stats_base.vel / 500) * (1.05 - 0.12 * taglia),
        t: 0, seme: fra(0, 9), fase: 'nuota', resta: 1.2, meta: 0.35, centro: 0.35, strappi: 0, pos: 0.25,
        zona: 0.1, alta: RARITA[p.rarita].zona, spinta: 0, dentro: true, fuoriDa: 0, presa: 0.36, tensione: 0.1, tira: 0, esito: null
    });
    const cambiaFase = (d) => {
        const prima = d.fase;
        let nuova = FASI[prima].poi;
        if (!nuova && d.strappi >= d.r.fiato) { nuova = 'riposo'; d.strappi = 0; }
        if (!nuova) {
            // Dove il fondale è profondo si scappa più spesso verso il basso.
            const mosse = Object.entries(d.stile.mosse).filter(([m]) => m !== prima || m === 'nuota').map(([m, w]) => [m, m === 'affonda' ? w * (d.luogo.fondale ?? 1) : w]);
            let x = Math.random() * mosse.reduce((a, [, w]) => a + w, 0);
            nuova = (mosse.find(([, w]) => (x -= w) < 0) ?? mosse[0])[0];
        }
        const f = FASI[nuova];
        if (f.tira > 0.5) d.strappi += 1;
        Object.assign(d, { fase: nuova, resta: fra(...f.durata), centro: stringi(d.pos, 0.3, 0.7), inizio: d.t, meta: f.meta?.(d.pos) ?? d.pos });
    };
    /** Avanza di `s` secondi; `tenuto`: si sta recuperando. Alla fine esito = 'preso', 'slamato' o 'spezzata'. */
    const avanzaSfida = (d, tenuto, s) => {
        if (d.esito) return d;
        d.t += s;
        d.resta -= s;
        if (d.resta <= 0) cambiaFase(d);
        const f = FASI[d.fase], { r, luogo } = d;
        const k = d.t - (d.inizio ?? 0);
        const meta = f.onda ? stringi(d.centro + f.onda[0] * Math.sin(k * f.onda[1] * d.agile + (f.onda[1] > 5 ? Math.sin(k * 5 + d.seme) * 1.5 : 0)), 0.03, 0.97) : d.meta;
        const passo = f.velocita * d.agile * s;
        d.pos += stringi(meta - d.pos, -passo, passo);
        d.tira = f.tira * d.forza;

        // Cursore: sale se recuperi, scende se lasci; la corrente lo sposta a folate.
        const folata = 1.7 * (luogo.corrente ?? 0) * Math.sin(d.t * 1.1 + d.seme) * Math.max(0, Math.sin(d.t * 0.47 + d.seme * 2));
        d.alta = r.zona * (d.aiuti.zona ?? 1) * (1 - (luogo.risacca ?? 0) * (0.5 + 0.5 * Math.sin(d.t * 1.7 + d.seme)));
        d.spinta += ((tenuto ? 2.2 : -2) + folata - d.spinta * 1.5) * s;
        d.zona += d.spinta * s;
        if (d.zona < 0 || d.zona > 1 - d.alta) { d.zona = stringi(d.zona, 0, 1 - d.alta); d.spinta *= -0.2; }
        d.dentro = d.pos >= d.zona - 0.01 && d.pos <= d.zona + d.alta + 0.01;
        d.fuoriDa = d.dentro ? Math.max(0, d.fuoriDa - s * 3) : d.fuoriDa + s;

        // Lenza: recuperare mentre tira la tende; lasciare o un pesce che riposa la allentano.
        const tende = s * ((tenuto ? 0.14 + d.tira * 0.62 : -0.58 + d.tira * 0.4) + (d.dentro ? 0 : 0.08 + 0.2 * Math.min(1.5, d.fuoriDa)) - (d.fase === 'riposo' ? 0.2 : 0));
        d.tensione = stringi(d.tensione + (tende > 0 ? tende * (d.aiuti.tensione ?? 1) : tende));
        const limite = d.tensione > 0.75;
        d.presa += s * (d.dentro ? r.sale * (d.fase === 'riposo' ? 1.6 : limite ? 0.4 : 1) : -r.scende * (1 + Math.min(2, d.fuoriDa) * 1.3) * (limite ? 1.5 : 1));
        if (d.tensione >= 1) d.esito = 'spezzata';
        else if (d.presa >= 1) d.esito = 'preso';
        else if (d.presa <= 0) d.esito = 'slamato';
        return d;
    };

    const NOMI = { riomaggiore: 'Riomaggiore', manarola: 'Manarola', corniglia: 'Corniglia', vernazza: 'Vernazza', monterosso: 'Monterosso' };
    const SABBIA = ['vernazza', 'monterosso'];
    const SCURO = '#2b1f33';

    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const peso = (kg) => (kg < 1 ? `${Math.max(1, Math.round(kg * 1000))} g` : `${kg.toFixed(kg < 100 ? 1 : 0).replace('.', ',')} kg`);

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

    /** Probabilità di ogni specie in un borgo; `potenza` del lancio 0-1: lontano c'è acqua profonda, vicino il fondale. */
    const probabilita = (borgo, potenza = 0.5, rari = 1) => {
        const posto = dati.borghi[borgo]?.habitat ?? {};
        const distanza = { Profondo: 0.4 + 1.4 * potenza, Acqua: 0.7 + 0.6 * potenza, Scoglio: 1.3 - 0.6 * potenza, Sabbia: 1.3 - 0.6 * potenza };
        const pesi = dati.pesci.map((p) => p.rate * (posto[p.tipo] ?? 1) * (distanza[p.tipo] ?? 1) * (p.borghiBonus.includes(borgo) ? dati.moltiplicatoreBonus : 1)
            * (RARITA[p.rarita].stelle > 2 ? rari * (potenza > 0.9 ? 1.6 : 1) : 1));
        const somma = pesi.reduce((a, b) => a + b, 0);
        return dati.pesci.map((p, i) => [p, pesi[i] / somma]);
    };
    const pesca = (borgo, potenza, rari) => {
        let x = Math.random();
        const lista = probabilita(borgo, potenza, rari);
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
    /** `regione`: il borgo di cattura, che dà i colori alla variante. */
    function sprite(p, sagoma = false, regione = '') {
        const nome = [p.id, sagoma, regione].join();
        if (pronti.has(nome)) return pronti.get(nome);
        const L = 40, H = 26, g = Array.from({ length: H }, () => Array(L).fill(null));
        const { forma, segni, colori } = p.disegno, r = dati?.regioni[regione]?.colore;
        const [dorso, pancia, dettaglio] = r ? [tinta(colori[0], r, 0.72), tinta(colori[1], r, 0.2), tinta(colori[2], r, 0.45)] : colori;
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
        const tela = document.createElement('canvas');
        tela.width = L + 2; tela.height = H + 2;
        const c = tela.getContext('2d');
        for (let y = -1; y <= H; y++) for (let x = -1; x <= L; x++) {
            const qui = g[y]?.[x], bordo = !qui && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b]?.[x + a]);
            if (!qui && !bordo) continue;
            c.fillStyle = sagoma ? '#3a4652' : qui ?? SCURO;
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
    const stelle = (p) => `<span class="p-rarita" style="--r:${RARITA[p.rarita].colore}">${'★'.repeat(RARITA[p.rarita].stelle)} ${e(p.rarita)}</span>`;

    /* ── Suoni: sintetizzati al momento, nessun file. Il pulsante li spegne e la scelta resta salvata ── */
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
        return {
            /** I browser fanno partire l'audio solo dopo un tocco. */
            sveglia() { try { ctx ??= new (window.AudioContext ?? window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { /* niente audio */ } },
            dormi() { ctx?.suspend?.().catch(() => {}); },
            get muto() { return muto; },
            cambia() { muto = !muto; try { localStorage.setItem(MUTO, muto ? '1' : '0'); } catch { /* vale solo per ora */ } },
            tuffo() { spruzzo(0.35, 0.09); },
            abbocca() { nota(660, 0.09); nota(990, 0.14, { tra: 0.09 }); },
            strappo(forza) { spruzzo(0.22, 0.04 + 0.04 * Math.min(1.5, forza)); nota(150, 0.16, { a: 80, forma: 'sawtooth', volume: 0.04 }); },
            mulinello() { nota(1500, 0.02, { volume: 0.012 }); },
            allarme() { nota(880, 0.07, { volume: 0.045 }); },
            spezzata() { nota(1200, 0.2, { a: 90, forma: 'sawtooth', volume: 0.08 }); },
            perso() { nota(300, 0.3, { a: 120, forma: 'triangle', volume: 0.08 }); },
            preso() { [523, 659, 784, 1047].forEach((hz, i) => nota(hz, 0.16, { tra: i * 0.1, forma: 'triangle', volume: 0.09 })); }
        };
    })();
    const vibra = (ms) => { try { navigator.vibrate?.(ms); } catch { /* non supportata */ } };

    /* ── Finestra ── */
    async function apri(borgo, { dove = document.body, chiusa = () => {} } = {}) {
        if (partita) return;
        const el = document.createElement('dialog');
        el.className = 'pesca';
        el.setAttribute('aria-label', `Pesca a ${NOMI[borgo] ?? borgo}`);
        el.innerHTML = '<p class="p-attendi">Preparo la canna…</p>';
        dove.append(el);
        const io = partita = { stato: 'pronto', borgo, potenza: 0, pesce: null, sfida: null, tenuto: false };
        const fine = new AbortController();
        const chiudi = () => { if (fine.signal.aborted) return; fine.abort(); partita = null; suoni.dormi(); vibra(0); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        el.showModal();
        try { await carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">Oggi il mare non risponde. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (!el.open) return; // chiusa mentre caricava

        el.innerHTML = `<div class="p-testa"><div role="tablist"><button role="tab" id="p-t1" data-tab="mare" aria-controls="p-mare" aria-selected="true">🎣 Pesca</button><button role="tab" id="p-t2" data-tab="albo" aria-controls="p-albo" aria-selected="false">📖 Collezione <b class="p-conto"></b></button></div><button class="p-chiudi" aria-label="Chiudi la pesca">✕</button></div>
            <div class="p-mare" id="p-mare" role="tabpanel" aria-labelledby="p-t1"><canvas class="p-tela" aria-hidden="true"></canvas><p class="p-msg" role="status"></p><p class="p-luogo"></p><div class="p-aiuti" role="group" aria-label="Aiutini per il prossimo lancio"></div><button class="p-suono"></button><button class="btn p-azione"></button><div class="p-preso" hidden></div></div>
            <div class="p-albo" id="p-albo" role="tabpanel" aria-labelledby="p-t2" hidden></div>`;
        const q = (s) => el.querySelector(s);
        const [mare, tela, msg, azione, carta, albo] = ['.p-mare', '.p-tela', '.p-msg', '.p-azione', '.p-preso', '.p-albo'].map(q);
        const c = tela.getContext('2d');
        const eroe = new Image();
        eroe.src = 'assets/personaggio.png';

        // Il borgo decide il carattere del mare, la giornata ci mette del suo.
        const mio = dati.borghi[borgo], tempo = dati.condizioni[Math.floor(Math.random() * dati.condizioni.length)];
        const luogo = { corrente: mio.corrente + tempo.corrente, risacca: mio.risacca, fondale: mio.fondale };
        const schivi = mio.schivi * tempo.schivi; // sotto 1 la ferrata è più stretta
        const audio = q('.p-suono');
        const mostraAudio = () => { audio.textContent = suoni.muto ? '🔇' : '🔊'; audio.setAttribute('aria-label', suoni.muto ? 'Attiva i suoni' : 'Togli i suoni'); };
        mostraAudio();
        const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const gocce = []; // schizzi: x, y, velocità e vita

        const TESTI = {
            pronto: [mio.consiglio, 'Tieni premuto'],
            carica: ['Più è pieno, più lanci lontano!', 'Rilascia!'],
            lancio: ['Vola…', '…'],
            attesa: ['Aspetta il segnale ! e non toccare prima.', 'Aspetta…'],
            abbocca: ['Ha abboccato! Tocca adesso!', 'Ferra!'],
            cattura: ['Dosa i tocchi: verde sul pesce, lenza non troppo tesa!', 'Recupera'],
            fuga: ['', 'Riprova']
        };
        const passa = (stato, testo) => {
            Object.assign(io, { stato, t: 0 });
            const [frase, comando] = TESTI[stato] ?? ['', ''];
            msg.textContent = testo ?? frase;
            msg.hidden = stato === 'preso';
            msg.setAttribute('aria-live', stato === 'cattura' ? 'off' : 'polite'); // in lotta cambia di continuo
            delete mare.dataset.allarme;
            q('.p-luogo').innerHTML = stato === 'cattura' ? '<b>Barre:</b> pesce · presa · lenza' : `<b>${e(mio.nome)}</b> · ${e(tempo.nome)}`;
            q('.p-aiuti').hidden = !['pronto', 'fuga'].includes(stato);
            if (!q('.p-aiuti').hidden) mostraAiuti();
            azione.textContent = comando;
            azione.hidden = stato === 'preso';
            mare.dataset.stato = stato;
        };
        /* ── Aiutini comprati al mercato: si accendono prima del lancio e valgono per quel lancio ── */
        const AIUTI = dati.mercato.aiuti, accesi = new Set();
        let inUso = {}; // effetti del lancio in corso
        const mostraAiuti = () => {
            const { borsa } = PesciStore.leggi();
            for (const id of accesi) if (!borsa[id]) accesi.delete(id);
            q('.p-aiuti').innerHTML = Object.entries(AIUTI).filter(([id]) => borsa[id]).map(([id, x]) => `<button data-aiuto="${id}" aria-pressed="${accesi.has(id)}" aria-label="${e(x.nome)}, ne hai ${borsa[id]}. ${e(x.testo)}"><i aria-hidden="true">${x.icona}</i><b>${borsa[id]}</b></button>`).join('');
        };
        const usaAiuto = (id) => {
            if (!['pronto', 'fuga'].includes(io.stato)) return;
            const acceso = !accesi.delete(id);
            if (acceso) accesi.add(id);
            msg.textContent = `${AIUTI[id].nome}: ${acceso ? AIUTI[id].testo : 'resta nello zaino.'}`;
            mostraAiuti();
            azione.focus({ preventScroll: true });
        };
        const conta = () => { q('.p-conto').textContent = `${dati.pesci.filter((p) => collezione()[p.id]).length}/${dati.pesci.length}`; };

        /* ── Comandi: dito, mouse, Spazio o Invio ── */
        const premi = () => {
            if (io.tenuto) return;
            io.tenuto = true;
            suoni.sveglia();
            if (io.stato === 'pronto' || (io.stato === 'fuga' && io.t > 0.5)) { io.potenza = 0; passa('carica'); }
            else if (io.stato === 'attesa') { passa('fuga', io.t < io.finta ? 'Troppo presto! Il pesce si è spaventato.' : 'Era solo un assaggio! Aspetta il segnale !'); suoni.perso(); }
            else if (io.stato === 'abbocca') {
                io.sfida = nuovaSfida(io.pesce, io.taglia, luogo, inUso);
                io.tic = io.sos = 0;
                suoni.strappo(io.sfida.forza);
                passa('cattura');
            }
        };
        const lascia = () => {
            if (!io.tenuto) return;
            io.tenuto = false;
            if (io.stato !== 'carica') return;
            inUso = Object.assign({}, ...PesciStore.consuma([...accesi]).map((id) => AIUTI[id]));
            passa('lancio', io.potenza > 0.9 ? 'Lancio perfetto! I pesci rari sono più vicini.' : undefined);
        };
        const ascolta = (chi, nome, f) => chi.addEventListener(nome, f, { signal: fine.signal });
        ascolta(mare, 'pointerdown', (ev) => {
            if (ev.button || io.stato === 'preso' || ev.target === audio || ev.target.closest('.p-aiuti')) return;
            ev.preventDefault();
            azione.focus({ preventScroll: true });
            premi();
        });
        for (const n of ['pointerup', 'pointercancel', 'blur']) ascolta(window, n, lascia);
        ascolta(mare, 'contextmenu', (ev) => ev.preventDefault());
        const tasto = (ev) => [' ', 'Enter'].includes(ev.key);
        ascolta(el, 'keydown', (ev) => {
            // Se il tasto è rimasto giù dalla cattura non deve premere i pulsanti della scheda.
            if (tasto(ev) && (io.tenuto || ev.target === azione)) { ev.preventDefault(); if (!ev.repeat && io.stato !== 'preso') premi(); }
        });
        ascolta(window, 'keyup', (ev) => { if (tasto(ev) && io.tenuto) { ev.preventDefault(); lascia(); } });

        /* ── Schede ── */
        const mostra = (quale) => {
            lascia();
            const inMare = quale === 'mare';
            if (!inMare && ['carica', 'lancio', 'attesa', 'abbocca', 'cattura'].includes(io.stato)) passa('pronto');
            mare.hidden = !inMare;
            albo.hidden = inMare;
            el.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === quale)));
            if (!inMare) griglia();
        };
        const griglia = () => {
            const presi = collezione();
            albo.innerHTML = `<p>Pesca in tutti e cinque i borghi: ogni mare ha i suoi pesci.</p><div class="p-griglia">${dati.pesci.map((p, i) => `<button data-id="${e(p.id)}" class="${presi[p.id] ? 'preso' : ''}"><small>N. ${String(i + 1).padStart(2, '0')}</small>${figura(p, !presi[p.id])}<b>${presi[p.id] ? e(p.nome) : '???'}</b></button>`).join('')}</div>`;
            riempiFigure(albo);
            albo.scrollTop = 0;
        };
        const LIVELLI = [['ps', 'PS'], ['att', 'Attacco'], ['dif', 'Difesa'], ['vel', 'Velocità']];
        const scheda = (p) => {
            const mio = collezione()[p.id];
            const posti = p.borghiBonus.map((b) => NOMI[b]).join(', ');
            albo.innerHTML = `<button class="btn alt p-torna">← Collezione</button><article class="p-scheda">${figura(p, !mio)}<h2>${mio ? e(p.nome) : '???'}</h2><p>${stelle(p)} <span class="p-tipo">${e(p.tipo)}</span></p>
                ${mio ? `<p>${e(p.nota)}</p><dl><div><dt>Catturati</dt><dd>${Number(mio.n) || 0}</dd></div><div><dt>Record</dt><dd>${peso(Number(mio.record) || 0)}</dd></div></dl>
                    <ul class="p-stats">${LIVELLI.map(([k, n]) => `<li><span>${n}</span><i style="--v:${stringi(p.stats_base[k] / 130) * 100}%"></i><b>${p.stats_base[k]}</b></li>`).join('')}</ul>
                    <p>🥊 ${e((COMPORTAMENTI[p.comportamento] ?? COMPORTAMENTI.calmo).come)}</p>
                    <h3>Mosse</h3><p class="p-mosse">${p.mosse.map((m) => `<span>${e(m.nome)}</span>`).join('')}</p>` : '<p>Non l\'hai ancora scoperto.</p>'}
                <h3>Varianti</h3><div class="r-varianti">${Object.keys(dati.regioni).map((b) => { const presa = mio?.borghi?.includes(b); return `<div>${figura(p, !presa, presa ? b : '')}${badge(b)}</div>`; }).join('')}</div>
                <p>📍 Più facile a: <b>${p.borghiBonus.length === 5 ? 'tutti i borghi' : e(posti)}</b></p></article>`;
            riempiFigure(albo);
            albo.scrollTop = 0;
            q('.p-torna').focus({ preventScroll: true });
        };
        const cattura = () => {
            const p = io.pesce, kg = p.pesoMin + (p.pesoMax - p.pesoMin) * io.taglia;
            suoni.preso();
            vibra([60, 40, 120]);
            const { nuovo, primato } = registra(p, kg, borgo);
            const livello = PesciStore.livelloCattura(p, io.taglia);
            const messo = PesciStore.aggiungi(PesciStore.crea({ specieId: p.id, livello, peso: Math.round(kg * 1000) / 1000, borgoCattura: borgo }));
            messo.primo = messo.dove === 'squadra' && PesciStore.leggi().squadra.length === 1;
            passa('preso');
            conta();
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['pesca', p.nome] }));
            carta.innerHTML = `<div class="p-scheda">${nuovo ? '<b class="p-nuovo">Nuova specie!</b>' : primato ? '<b class="p-nuovo">Nuovo record!</b>' : ''}${figura(p, false, borgo)}<h2>${e(p.nome)}</h2><p>${badge(borgo)}</p><p>${stelle(p)} <span class="p-tipo">${e(p.tipo)}</span></p><p class="p-peso">${peso(kg)}${io.taglia > 0.6 ? ' <small>Che bestione!</small>' : ''}</p><p>${e(p.nota)}</p><p class="p-dove">${messo.ok ? `Liv. ${livello} · ${messo.dove === 'squadra' ? '🎒 è in squadra!' : '📦 è nel deposito'}` : `Torna in mare. ${e(messo.motivo)}`}</p>${messo.primo ? '<p><b>Il tuo primo pesce!</b> Ora puoi sfidare gli allenatori: li trovi nelle Attrazioni.</p>' : ''}<button class="btn p-ancora">🎣 Pesca ancora</button><button class="btn alt p-vedi">Vedi la scheda</button></div>`;
            riempiFigure(carta);
            carta.hidden = false;
            carta.setAttribute('role', 'status');
            setTimeout(() => { if (!carta.hidden) q('.p-ancora')?.focus({ preventScroll: true }); }, 350);
        };
        const riparti = () => { carta.hidden = true; carta.innerHTML = ''; passa('pronto'); azione.focus({ preventScroll: true }); };
        el.onclick = ({ target }) => {
            const tab = target.closest('[data-tab]')?.dataset.tab, id = target.closest('[data-id]')?.dataset.id;
            if (target.closest('.p-chiudi')) chiudi();
            else if (target === audio) { suoni.cambia(); suoni.sveglia(); mostraAudio(); azione.focus({ preventScroll: true }); }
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
            if (io.stato === 'carica') io.potenza = 1 - Math.abs(1 - (io.t * 0.85) % 2);
            else if (io.stato === 'lancio' && io.t > 0.7) {
                io.pesce = pesca(borgo, io.potenza, tempo.rari * (inUso.rari ?? 1));
                io.taglia = stringi(Math.random() ** 2 + mio.stazza * Math.random());
                io.aspetta = (fra(1.6, 4.6) - io.potenza * 0.6) * (schivi < 0.9 ? 1.3 : 1) * (inUso.attesa ?? 1);
                io.finta = !inUso.attesa && Math.random() < (schivi < 0.9 ? 0.8 : 0.35) ? io.aspetta * fra(0.35, 0.75) : Infinity; // assaggio senza segnale
                suoni.tuffo();
                schizza(8);
                passa('attesa', io.potenza > 0.9 ? 'Lancio perfetto! Aspetta il segnale !' : undefined);
            } else if (io.stato === 'attesa' && io.t > io.aspetta) { vibra(80); suoni.abbocca(); schizza(10); passa('abbocca'); }
            else if (io.stato === 'abbocca' && io.t > Math.max(FINESTRA_MINIMA, RARITA[io.pesce.rarita].finestra * schivi) * (inUso.finestra ?? 1)) { suoni.perso(); passa('fuga', 'Troppo tardi: ha mangiato l\'esca ed è scappato.'); }
            else if (io.stato === 'cattura') lotta(s);
        };
        const schizza = (n) => { for (let i = 0; i < n && gocce.length < 60; i++) gocce.push([io.gx ?? 98, io.gy ?? 150, fra(-26, 26), fra(-52, -18), fra(0.35, 0.7)]); };
        const FRASI = { scatto: 'Scatta! Non tirare troppo!', affonda: 'Fuga verso il fondo!', risale: 'Punta la superficie!', trema: 'Dà testate: tocchi brevi!', finta: 'Si è fermato…', riposo: 'È stanco: recupera adesso!', ondeggia: 'Segui l\'onda…', nuota: 'Resta sul pesce.' };
        const lotta = (s) => {
            const d = io.sfida, prima = d.fase, erano = d.tensione > 0.75;
            avanzaSfida(d, io.tenuto, s);
            const limite = d.tensione > 0.75;
            if (d.fase !== prima && FASI[d.fase].strappo) { suoni.strappo(d.forza); vibra(Math.round(25 + 30 * d.forza)); schizza(Math.round(6 + 5 * d.forza)); }
            if (d.fase !== prima || limite !== erano) msg.textContent = limite ? 'Lenza al limite: lascia!' : FRASI[d.fase];
            if (limite !== erano) mare.toggleAttribute('data-allarme', limite);
            if (io.tenuto && (io.tic -= s) < 0) { io.tic = 0.09; suoni.mulinello(); }
            if (limite && (io.sos -= s) < 0) { io.sos = 0.28; suoni.allarme(); vibra(35); }
            if (d.tira > 0.5 && Math.random() < s * 9) schizza(2);
            if (d.esito === 'preso') cattura();
            else if (d.esito === 'spezzata') { suoni.spezzata(); vibra([90, 40, 90]); passa('fuga', 'Crac! La lenza si è spezzata: lascia quando tira.'); }
            else if (d.esito === 'slamato') { suoni.perso(); passa('fuga', d.presa <= 0 && io.taglia > 0.6 ? 'Si è slamato… ed era enorme!' : 'Si è slamato! Era quasi tuo.'); }
        };

        /* ── Disegno: 180 pixel di larghezza, ingranditi ── */
        const L = 180;
        let H = 320;
        const riquadro = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
        const linea = (x0, y0, x1, y1, col) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) riquadro(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1, 1, col); };
        const CASE = ['#e08a72', '#f0cf7a', '#ef9a55', '#f3e6d6', '#d98a68', '#f4e08e'];
        const disegna = (ora) => {
            const orizzonte = Math.round(H * 0.3), riva = H - 62, o = ora / 1000;
            for (let i = 0; i < 6; i++) riquadro(0, orizzonte * i / 6, L, orizzonte / 6 + 1, ['#7fc4e0', '#90cde4', '#a3d6e6', '#b8dfe6', '#cfe7e2', '#e6eed9'][i]);
            // Promontorio con il borgo
            for (let x = 0; x < 92; x++) riquadro(x, orizzonte - 30 * Math.cos(x / 60) ** 0.8 - (x % 7 < 3 ? 1 : 0), 1, 34, x % 5 ? '#5f9a45' : '#558c3e');
            for (let i = 0; i < 11; i++) { const x = 6 + i * 6, y = orizzonte - 12 + (i * 5) % 7; riquadro(x, y - 6, 6, 14, SCURO); riquadro(x + 1, y - 5, 4, 13, CASE[(i + borgo.length) % 6]); riquadro(x + 2, y - 3, 1, 2, '#3f7a5c'); riquadro(x + 1, y - 6, 4, 1, '#c2694a'); }
            riquadro(0, orizzonte, L, riva - orizzonte, '#3f9fd0');
            riquadro(0, orizzonte + 3, 84, 2, '#8b8379');
            for (let y = orizzonte; y < riva; y += 9) {
                const q2 = (y - orizzonte) / (riva - orizzonte);
                riquadro(0, y, L, 9, `rgb(${Math.round(38 + 42 * q2)},${Math.round(120 + 64 * q2)},${Math.round(186 + 40 * q2)})`);
                for (let x = (y * 13) % 31; x < L; x += 31) riquadro(x + Math.sin(o + y) * 3, y + 4, 5 + (y % 4), 1, '#bfe6f2');
            }
            // Riva: sabbia o scogli
            if (SABBIA.includes(borgo)) { riquadro(0, riva - 3 + Math.sin(o * 1.4) * 2, L, 6, '#eaf8ff'); riquadro(0, riva + 2, L, H - riva, '#f0d79a'); for (let i = 0; i < 40; i++) riquadro((i * 47) % L, riva + 5 + (i * 13) % 56, 2, 1, i % 2 ? '#dcbd78' : '#fbe9bd'); }
            else { riquadro(0, riva - 2 + Math.sin(o * 1.4) * 2, L, 5, '#eaf8ff'); for (let i = 0; i < 9; i++) { const x = i * 22 - 8, y = riva + (i * 7) % 6; riquadro(x, y, 25, H - y, SCURO); riquadro(x + 1, y + 1, 23, H - y, '#8b8379'); riquadro(x + 3, y + 2, 14, 3, '#b5ac9f'); riquadro(x + 9, y + 14, 12, 2, '#6c655c'); riquadro(x + 4, y + 32, 14, 3, '#a49c90'); } }

            // Lenza e galleggiante. In lotta la canna si piega con la tensione e trema quando il pesce tira.
            const d = io.stato === 'cattura' ? io.sfida : null;
            const scossa = d && !fermo ? Math.min(3, d.tira * 1.6 + (d.tensione > 0.75 ? 1.2 : 0)) : 0;
            const sx = Math.sin(o * 61) * scossa, sy = Math.cos(o * 47) * scossa;
            const tiro = d ? d.tensione * 14 + sx : io.stato === 'carica' ? io.potenza * -14 : 0;
            const punta = [80 + tiro, riva - 52 + (d ? d.tensione * 20 + sy : 0)];
            const meta = [98, riva - 22 - (riva - orizzonte - 54) * io.potenza];
            const fuori = ['lancio', 'attesa', 'abbocca', 'cattura'].includes(io.stato);
            if (fuori) {
                const v = io.stato === 'lancio' ? stringi(io.t / 0.7) : 1;
                let gx = punta[0] + (meta[0] - punta[0]) * v, gy = punta[1] + (meta[1] - punta[1]) * v - Math.sin(Math.PI * v) * 46;
                if (io.stato === 'attesa') gy += Math.sin(o * 3) + (io.t > io.finta && io.t < io.finta + 0.3 ? 4 : 0);
                if (io.stato === 'abbocca') gy += 4 + Math.sin(o * 30) * 1.5;
                if (d) { gx += (d.pos - 0.5) * 26 + sx * 1.5; gy -= (d.pos - 0.5) * 16 - sy; }
                io.gx = gx; io.gy = gy;
                linea(...punta, gx, gy - 3, !d || d.tensione < 0.5 ? '#ffffffcc' : d.tensione < 0.75 ? '#ffe08a' : '#ff6b4a');
                if (v === 1) {
                    if (io.stato === 'attesa') { // l'ombra che si avvicina
                        // più è lunga, più il pesce è grosso
                        const lungo = 8 + Math.round(io.taglia * 14), x = gx + stringi(1 - io.t / io.aspetta) * 44 + Math.sin(o * 2) * 3;
                        c.globalAlpha = 0.35; riquadro(x - lungo / 2, gy + 7, lungo, 3 + io.taglia * 3, '#123a55'); riquadro(x + lungo / 2, gy + 6, 3, 5 + io.taglia * 3, '#123a55'); c.globalAlpha = 1;
                    }
                    const agita = io.stato === 'attesa' ? 1 : 2.4;
                    for (let i = 0; i < 6; i++) { const b = (o * 0.7 * agita + i / 6) % 1; riquadro(gx - 9 + (i * 7) % 19, gy + 9 - b * 12, i % 2 ? 2 : 1, i % 2 ? 2 : 1, '#eaf8ff'); }
                    const r = 5 + (o * 6 * agita) % 6; riquadro(gx - r, gy + 3, r * 2, 1, '#eaf8ff99');
                }
                riquadro(gx - 3, gy - 4, 7, 8, SCURO); riquadro(gx - 2, gy - 3, 5, 3, '#d8463c'); riquadro(gx - 2, gy, 5, 3, '#fff'); riquadro(gx, gy - 7, 1, 3, SCURO);
                if (io.stato === 'abbocca') { const y = gy - 40 + Math.sin(o * 18) * 2; riquadro(gx - 7, y - 3, 15, 30, SCURO); riquadro(gx - 6, y - 2, 13, 28, '#e9c46a'); riquadro(gx - 2, y + 2, 5, 13, '#b0573a'); riquadro(gx - 2, y + 18, 5, 5, '#b0573a'); }
            }
            for (const g of gocce) riquadro(g[0], g[1], 2, 2, '#eaf8ff');
            // Pescatore visto di spalle
            if (eroe.complete && eroe.naturalWidth) c.drawImage(eroe, 96, 0, 16, 26, 26 + sx * 0.5, riva - 26, 32, 52);
            const piega = d ? d.tensione * 16 : 0; // canna curva, a tratti
            let da = [54, riva + 5];
            for (const v of [0.2, 0.4, 0.55, 0.7, 0.85, 1]) {
                const a = [54 + (punta[0] - 54) * v - Math.sin(Math.PI * v) * piega * 0.5, riva + 5 + (punta[1] - riva - 5) * v - Math.sin(Math.PI * v) * piega];
                linea(...da, ...a, SCURO); linea(da[0] + 1, da[1], a[0] + 1, a[1], '#b9804c');
                da = a;
            }

            if (io.stato === 'carica') {
                const y = riva - 104;
                riquadro(6, y, 14, 104, SCURO); riquadro(8, y + 2, 10, 100, '#fffaf0'); riquadro(8, y + 2, 10, 10, '#e9c46a');
                riquadro(8, y + 102 - io.potenza * 100, 10, io.potenza * 100, io.potenza > 0.9 ? '#2f9e5b' : '#b0573a');
            } else if (io.stato === 'cattura') {
                const y = 60 + sy, h = H - 136, x = 130 + sx, limite = d.tensione > 0.75, lampo = limite && Math.sin(o * 24) > 0;
                // pesce e cursore | presa | tensione
                riquadro(x, y, 46, h + 4, lampo ? '#d8463c' : SCURO); riquadro(x + 2, y + 2, 22, h, '#1f4f8a'); riquadro(x + 26, y + 2, 7, h, '#fffaf0'); riquadro(x + 35, y + 2, 9, h, '#fffaf0');
                for (let i = 0; i < 6; i++) riquadro(x + 4 + (i * 7) % 18, y + 2 + h - ((o * 14 + i * h / 6) % h), 1, 1, '#9fd3e6');
                riquadro(x + 2, y + 2 + h * (1 - d.zona - d.alta), 22, h * d.alta, d.dentro ? '#5fc26f' : '#8a9a6a'); riquadro(x + 3, y + 3 + h * (1 - d.zona - d.alta), 20, 2, '#dff5c8');
                const presa = stringi(d.presa);
                riquadro(x + 26, y + 2 + h * (1 - presa), 7, h * presa, presa > 0.66 ? '#2f9e5b' : presa > 0.33 ? '#e9c46a' : '#b0573a');
                riquadro(x + 35, y + 2, 9, h * 0.25, '#f6c9bd'); // zona di rottura
                riquadro(x + 35, y + 2 + h * (1 - d.tensione), 9, h * d.tensione, limite ? '#d8463c' : d.tensione > 0.5 ? '#ef9a55' : '#6fa8bd');
                for (let k = 0; k < h; k += 5) riquadro(x + 35, y + 2 + k, 3, 1, '#26313b66'); // si distingue anche senza colori
                const fy = y + 2 + h * (1 - d.pos), g = Math.round(io.taglia * 2), colore = d.fase === 'riposo' ? '#9fd3e6' : d.tira > 0.5 ? '#d8463c' : '#ef9a55';
                riquadro(x + 5 - g, fy - 4 - g, 12 + g, 8 + g * 2, SCURO); riquadro(x + 6 - g, fy - 3 - g, 10 + g, 6 + g * 2, colore); riquadro(x + 17, fy - 4, 4, 8, SCURO); riquadro(x + 17, fy - 3, 3, 6, colore); riquadro(x + 7 - g, fy - 2, 2, 2, '#fff');
                if (d.fase === 'riposo') { riquadro(x + 14, fy - 11, 4, 1, '#fff'); riquadro(x + 16, fy - 10, 1, 1, '#fff'); riquadro(x + 15, fy - 9, 1, 1, '#fff'); riquadro(x + 14, fy - 8, 4, 1, '#fff'); } // Z
            }
        };
        const misura = () => {
            if (!mare.clientWidth) return;
            H = Math.max(200, Math.round(L * mare.clientHeight / mare.clientWidth));
            tela.width = L; tela.height = H;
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
                disegna(ora);
            }
            requestAnimationFrame(ciclo);
        });
    }

    return { apri, carica, probabilita, collezione, sprite, nuovaSfida, avanzaSfida, RARITA, COMPORTAMENTI, figura, riempiFigure, stelle, peso, badge, forteDebole, ciclo, per, suoni, vibra, get partita() { return partita; } };
})();
