'use strict';
/* Gatti di Porto: la seconda slot del Casinò, Gatti.apri(). Solo monete di gioco: non si comprano e non valgono soldi veri.
   Niente rulli né linee: una griglia piena di pesci e quattro gatti. Ogni gatto cammina sui pesci del suo colore che ha accanto
   e li mangia; poi i pesci cadono, ne arrivano altri e si riparte, finché nessuno può più muoversi.
   Tutto il giro, giri gratis compresi, è deciso e pagato subito: lo schermo lo racconta (`fatti`). Chi chiude a metà non perde niente.
   In alto le regole (si provano da node con Gatti.motore), sotto lo schermo. */
const Gatti = (() => {
    const LATO = 6, LATO_MAX = 8, PUNTATE = [5, 10, 20], TETTO = 500, RETATA = 14, GRATIS = 5, CAMPANE = 3;
    const GATTI = [{ nome: 'Acciughina', colore: 'arancio' }, { nome: 'Blu', colore: 'blu' }, { nome: 'Basilico', colore: 'verde' }, { nome: 'Sciacchetrà', colore: 'viola' }];
    // Quanto vale un pesce, in volte la puntata: base del colore per il suo livello.
    const BASE = [0.015, 0.019, 0.023, 0.034], LIVELLI = [1, 1.6, 2.6, 4.5, 8];
    const vale = (c, livello) => BASE[c] * LIVELLI[livello];
    const RARO = 0.06, SPECIALI = [['gomitolo', 34], ['lisca', 20], ['banchetto', 4], ['moneta', 16], ['petardo', 9], ['retino', 14], ['campana', 45]];
    const MONETE = [[0.2, 40], [0.4, 28], [1, 20], [3, 8], [10, 3], [25, 1]];
    const LATI = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const scegli = (tavola, rnd) => { let n = rnd() * tavola.reduce((s, [, p]) => s + p, 0); for (const [v, p] of tavola) if ((n -= p) < 0) return v; return tavola[0][0]; };
    const speciale = (rnd, senza) => { const k = scegli(senza ? SPECIALI.filter(([x]) => x !== senza) : SPECIALI, rnd); return k === 'moneta' ? { k, vale: scegli(MONETE, rnd) } : { k }; };
    const cella = (rnd) => (rnd() < RARO ? speciale(rnd) : { k: 'pesce', c: Math.floor(rnd() * 4) });
    const copia = (g) => g.map((col) => [...col]);
    const dovE = (g, c) => { for (let x = 0; x < g.length; x++) for (let y = 0; y < g.length; y++) if (g[x][y]?.k === 'gatto' && g[x][y].c === c) return [x, y]; return null; };
    const buono = (q, c) => q && q.k !== 'gatto' && (q.k !== 'pesce' || q.c === c);
    /** Fin dove può arrivare un gatto partendo da qui: guarda avanti qualche passo per scegliere la strada più lunga. */
    const strada = (g, x, y, c, fondo, visti) => {
        let meglio = 0;
        if (fondo) for (const [a, b] of LATI) { const X = x + a, Y = y + b, q = X * 9 + Y; if (visti.has(q) || !buono(g[X]?.[Y], c)) continue; visti.add(q); meglio = Math.max(meglio, 1 + strada(g, X, Y, c, fondo - 1, visti)); visti.delete(q); }
        return meglio;
    };
    const passo = (g, x, y, c) => {
        let scelta = null, punti = 0;
        for (const [a, b] of LATI) { const X = x + a, Y = y + b; if (!buono(g[X]?.[Y], c)) continue; const p = 1 + strada(g, X, Y, c, 5, new Set([X * 9 + Y])); if (p > punti) { punti = p; scelta = [X, Y]; } }
        return scelta;
    };

    /** Una caduta di pesci dall'inizio alla fine. `st` porta avanti lato, livelli, retata, campane e totale. */
    const round = (st, rnd, fatti) => {
        const di = (che, x = {}) => fatti.push({ che, ...x, totale: st.totale });
        const paga = (v) => { const prima = st.totale; st.totale = Math.min(TETTO, st.totale + v); return st.totale - prima; };
        let g = Array.from({ length: st.lato }, () => Array.from({ length: st.lato }, () => cella(rnd)));
        const posti = Array.from({ length: st.lato ** 2 }, (_, i) => i);
        for (let c = 0; c < 4; c++) { const i = posti.splice(Math.floor(rnd() * posti.length), 1)[0]; g[Math.floor(i / st.lato)][i % st.lato] = { k: 'gatto', c }; }
        di('inizio', { griglia: copia(g), lato: st.lato, livelli: [...st.livelli] });
        const scambiati = new Set();
        for (let onda = 0; onda < 60 && st.totale < TETTO; onda++) {
            let mosso = false, botti = [];
            for (let c = 0; c < 4; c++) {
                let [x, y] = dovE(g, c);
                for (let q; (q = passo(g, x, y, c));) {
                    const [X, Y] = q, cosa = g[X][Y];
                    g[x][y] = null; g[X][Y] = { k: 'gatto', c }; mosso = true;
                    const piu = cosa.k === 'pesce' || cosa.k === 'gomitolo' ? paga(vale(c, st.livelli[c])) : cosa.k === 'moneta' ? paga(cosa.vale) : 0;
                    if (piu && cosa.k !== 'moneta') { st.retata += 1; if (st.retata >= RETATA) { st.retata = 0; st.doni += 1; } }
                    di('passo', { c, da: [x, y], a: q, cosa, piu, retata: st.retata, doni: st.doni });
                    [x, y] = q;
                    if (cosa.k === 'lisca' || cosa.k === 'banchetto') { for (let k = 0; k < 4; k++) if (cosa.k === 'banchetto' || k === c) st.livelli[k] = Math.min(LIVELLI.length - 1, st.livelli[k] + 1); di('sale', { c: cosa.k === 'banchetto' ? -1 : c, livelli: [...st.livelli] }); }
                    if (cosa.k === 'campana') { st.campane += 1; if (st.gratis !== null) st.gratis += 1; di('campana', { campane: st.campane, a: q, gratis: st.gratis }); }
                    if (cosa.k === 'retino') { // pesci degli altri che prendono il suo colore
                        const altri = []; g.forEach((col, i) => col.forEach((v, j) => { if (v?.k === 'pesce' && v.c !== c) altri.push([i, j]); }));
                        const quali = []; for (let n = 0; n < 5 && altri.length; n++) { const [z] = altri.splice(Math.floor(rnd() * altri.length), 1); g[z[0]][z[1]] = { k: 'pesce', c }; quali.push(z); }
                        di('tinge', { c, quali });
                    }
                    if (cosa.k === 'petardo') botti.push(q);
                }
            }
            for (const [x, y] of botti) { // fa posto intorno e allarga il porto
                const via = []; for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++) if (g[i]?.[j]?.k === 'pesce') { g[i][j] = null; via.push([i, j]); }
                di('botto', { a: [x, y], via });
            }
            if (botti.length && st.lato < LATO_MAX) { st.lato += 1; g.forEach((col) => col.unshift(null)); g.push(Array(st.lato).fill(null)); di('cresce', { lato: st.lato }); }
            if (!mosso) {
                // Nessuno può muoversi: due gatti vicini si scambiano il posto, una volta per coppia.
                let fatto = false;
                for (let c = 0; c < 4 && !fatto; c++) { const [x, y] = dovE(g, c); for (const [a, b] of LATI) { const v = g[x + a]?.[y + b]; if (v?.k !== 'gatto' || scambiati.has([c, v.c].sort().join())) continue; scambiati.add([c, v.c].sort().join()); g[x][y] = v; g[x + a][y + b] = { k: 'gatto', c }; di('scambio', { c, d: v.c, da: [x, y], a: [x + a, y + b] }); fatto = true; break; } }
                if (!fatto) break;
                continue;
            }
            // Cade tutto, gatti compresi, e dall'alto arrivano pesci nuovi
            const da = g.map((col) => { const resta = col.flatMap((v, y) => (v ? [y] : [])), n = st.lato - resta.length; return [...Array(n).fill(0).map((_, i) => i - n), ...resta]; });
            g = g.map((col) => { const resta = col.filter(Boolean); return [...Array.from({ length: st.lato - resta.length }, () => cella(rnd)), ...resta]; });
            const nuove = da.flatMap((col, x) => col.flatMap((y0, y) => (y0 < 0 ? [[x, y]] : [])));
            while (st.doni > 0 && nuove.length) { st.doni -= 1; const [q] = nuove.splice(Math.floor(rnd() * nuove.length), 1); g[q[0]][q[1]] = speciale(rnd, 'campana'); }
            di('cade', { griglia: copia(g), da });
        }
        di('fermo');
    };
    /** Un giro intero, con i giri gratis se escono tre campane. */
    const estrai = (rnd = Math.random) => {
        const st = { lato: LATO, livelli: [0, 0, 0, 0], retata: 0, doni: 0, campane: 0, gratis: null, totale: 0 }, fatti = [];
        round(st, rnd, fatti);
        const base = st.totale; let giri = 0;
        if (st.campane >= CAMPANE) {
            st.gratis = GRATIS + st.campane - CAMPANE; st.lato = Math.max(st.lato, LATO + 1); st.livelli = st.livelli.map((x) => Math.max(1, x));
            fatti.push({ che: 'bonus', gratis: st.gratis, totale: st.totale });
            while (st.gratis > 0 && giri < 20 && st.totale < TETTO) { st.gratis -= 1; giri += 1; fatti.push({ che: 'gratis', n: giri, restano: st.gratis, totale: st.totale }); round(st, rnd, fatti); }
            fatti.push({ che: 'fineBonus', vinto: st.totale - base, giri, totale: st.totale });
        }
        return { fatti, volte: st.totale, base, giri, lato: st.lato, livelli: st.livelli };
    };

    /* ── Schermo ── */
    const MEMORIA = 'five2go-gatti', L = 360; // L: larghezza della scena; l'altezza segue lo spazio
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), caso = (a, b) => a + Math.random() * (b - a);
    const TINTE = [['#ffd08a', '#ff8a2b', '#c24a08'], ['#a9dcff', '#3a93f5', '#1348a8'], ['#c9f58e', '#3fb54a', '#12703a'], ['#eec0ff', '#a951e0', '#5c1f98']];
    const SCURO = '#1a1236', ORO = ['#fff8d0', '#ffd23f', '#c77a08'];
    let aperto = false, partita = null; // partita: per le prove
    const leggi = () => { let x = {}; try { x = JSON.parse(localStorage.getItem(MEMORIA)) ?? {}; } catch { /* si riparte */ } return { puntata: PUNTATE.includes(x.puntata) ? x.puntata : PUNTATE[0], veloce: x.veloce === true, record: stringi(Math.floor(Number(x.record)) || 0, 0, 999999) }; };
    const salva = (x) => { try { localStorage.setItem(MEMORIA, JSON.stringify(x)); } catch { /* vale solo per ora */ } };
    /** Paga e incassa il giro in un colpo solo. */
    const gioca = (rnd = Math.random) => {
        const s = leggi(), r = estrai(rnd), vinte = Math.round(r.volte * s.puntata);
        const esito = PesciStore.cambia((a) => {
            if (a.monete < s.puntata) return { ok: false, motivo: `Ti mancano ${s.puntata - a.monete} monete: vendi un pesce!` };
            a.monete = Math.min(999999, a.monete - s.puntata + vinte);
            return { ok: true };
        });
        if (!esito.ok) return esito;
        if (vinte > s.record) salva({ ...s, record: vinte });
        return { ok: true, ...r, puntata: s.puntata, vinte };
    };

    /* ── Disegni: ogni figura sta in un quadrato da 100, centro in 0,0 ── */
    const figure = {};
    const figura = (nome, disegna) => figure[nome] ??= (() => { const t = Object.assign(document.createElement('canvas'), { width: 168, height: 168 }), k = t.getContext('2d'); k.translate(84, 84); k.scale(1.4, 1.4); k.lineJoin = k.lineCap = 'round'; disegna(k); return t; })();
    const lucido = (k, r, tre, x = -r * 0.35, y = -r * 0.45) => { const g = k.createRadialGradient(x, y, r * 0.05, 0, 0, r * 1.15); g.addColorStop(0, tre[0]); g.addColorStop(0.5, tre[1]); g.addColorStop(1, tre[2]); return g; };
    const forma = (k, riempi, bordo = 5, colore = SCURO) => { k.lineWidth = bordo; k.strokeStyle = colore; k.stroke(); k.fillStyle = riempi; k.fill(); };
    const tondo = (k, x, y, a, b = a, giro = 0) => { k.beginPath(); k.ellipse(x, y, a, b, giro, 0, 6.3); };
    const freccia = (k, x, y, z) => { k.beginPath(); k.moveTo(x, y - z); k.lineTo(x + z, y); k.lineTo(x + z * 0.45, y); k.lineTo(x + z * 0.45, y + z * 0.9); k.lineTo(x - z * 0.45, y + z * 0.9); k.lineTo(x - z * 0.45, y); k.lineTo(x - z, y); k.closePath(); };
    const pesce = (c, livello) => figura(`p${c}${livello}`, (k) => {
        const t = TINTE[c], bordo = livello >= 3 ? '#ffd23f' : livello === 2 ? '#eef4ff' : SCURO;
        if (livello === 4) { const g = k.createRadialGradient(0, 0, 10, 0, 0, 56); g.addColorStop(0, 'rgba(255,220,90,.9)'); g.addColorStop(1, 'rgba(255,220,90,0)'); k.fillStyle = g; k.fillRect(-60, -60, 120, 120); }
        const corpo = () => { k.beginPath(); k.moveTo(-40, 0); k.bezierCurveTo(-30, -33, 8, -36, 22, -8); k.lineTo(42, -25); k.quadraticCurveTo(36, 0, 42, 25); k.lineTo(22, 8); k.bezierCurveTo(8, 36, -30, 33, -40, 0); k.closePath(); };
        k.beginPath(); k.moveTo(-16, -22); k.quadraticCurveTo(-4, -44, 14, -32); k.lineTo(8, -18); k.closePath(); forma(k, t[2], 6);
        corpo(); if (livello >= 2) { k.lineWidth = 13; k.strokeStyle = SCURO; k.stroke(); } forma(k, lucido(k, 42, t), livello >= 2 ? 8 : 6, bordo);
        k.save(); corpo(); k.clip(); k.strokeStyle = t[2]; k.globalAlpha = 0.55; k.lineWidth = 3.5; for (let i = 0; i < 3; i++) { k.beginPath(); k.arc(-14 + i * 12, 0, 13, -0.9, 0.9); k.stroke(); }
        if (livello >= 1) { k.globalAlpha = 0.9; k.fillStyle = t[0]; for (let i = 0; i < 2; i++) { k.beginPath(); k.moveTo(-4 + i * 13, -40); k.lineTo(2 + i * 13, -40); k.lineTo(-2 + i * 13, 40); k.lineTo(-8 + i * 13, 40); k.fill(); } }
        k.globalAlpha = 0.5; k.fillStyle = '#fff'; tondo(k, -12, -17, 17, 6, -0.15); k.fill(); k.restore();
        tondo(k, -23, -5, 8); forma(k, '#fff', 3); k.fillStyle = SCURO; tondo(k, -24.5, -4.5, 4.4); k.fill(); k.fillStyle = '#fff'; tondo(k, -26, -6.5, 1.6); k.fill();
        k.strokeStyle = SCURO; k.lineWidth = 2.6; k.beginPath(); k.arc(-32, 7, 5, 0.2, 1.7); k.stroke();
        if (livello >= 3) { k.beginPath(); k.moveTo(-26, -28); k.lineTo(-30, -47); k.lineTo(-18, -38); k.lineTo(-10, -50); k.lineTo(-3, -38); k.lineTo(8, -46); k.lineTo(4, -27); k.closePath(); forma(k, ORO[1], 4); k.fillStyle = '#ff5a7a'; tondo(k, -10, -33, 3); k.fill(); }
    });
    /** Gatto: `bocca` aperta mentre mangia. */
    const gatto = (c, bocca = false, chiusi = false) => figura(`g${c}${bocca}${chiusi}`, (k) => {
        const t = TINTE[c];
        k.beginPath(); k.moveTo(22, 34); k.bezierCurveTo(52, 34, 50, 2, 38, 4); k.lineWidth = 15; k.strokeStyle = SCURO; k.stroke(); k.lineWidth = 8; k.strokeStyle = t[1]; k.stroke(); // coda
        k.beginPath(); k.moveTo(-23, 46); k.bezierCurveTo(-30, 12, 30, 12, 23, 46); k.closePath(); forma(k, lucido(k, 30, t, 0, 20), 5); k.fillStyle = '#fff4e0'; tondo(k, 0, 40, 10, 8); k.fill();
        for (const v of [-1, 1]) { k.beginPath(); k.moveTo(v * 34, -10); k.lineTo(v * 31, -45); k.lineTo(v * 7, -30); k.closePath(); forma(k, t[1], 5); k.beginPath(); k.moveTo(v * 28, -20); k.lineTo(v * 27, -36); k.lineTo(v * 15, -28); k.closePath(); k.fillStyle = '#ffb3c4'; k.fill(); }
        tondo(k, 0, -6, 37, 30); forma(k, lucido(k, 40, t), 5);
        k.strokeStyle = t[2]; k.lineWidth = 4; for (const x of [-9, 0, 9]) { k.beginPath(); k.moveTo(x, -33 + Math.abs(x) * 0.15); k.lineTo(x * 0.8, -23); k.stroke(); }
        k.fillStyle = '#fff4e0'; tondo(k, -8, 9, 11, 9); k.fill(); tondo(k, 8, 9, 11, 9); k.fill();
        for (const v of [-1, 1]) {
            if (chiusi) { k.strokeStyle = SCURO; k.lineWidth = 4; k.beginPath(); k.arc(v * 16, -5, 7, 3.4, 6.1); k.stroke(); } else { tondo(k, v * 16, -6, 9.5, 11); forma(k, '#fff', 3); k.fillStyle = SCURO; tondo(k, v * 15, -5, 5, 8); k.fill(); k.fillStyle = '#fff'; tondo(k, v * 15 - 2, -9, 2.4); k.fill(); }
            k.strokeStyle = '#fff'; k.lineWidth = 2; for (const y of [6, 11]) { k.beginPath(); k.moveTo(v * 20, y); k.lineTo(v * 37, y + (y - 8) * 1.2); k.stroke(); }
        }
        if (bocca) { tondo(k, 0, 14, 11, 12); forma(k, '#8c1d3f', 3.5); k.fillStyle = '#ff7d9a'; tondo(k, 0, 20, 7, 5); k.fill(); } else { k.strokeStyle = SCURO; k.lineWidth = 3; k.beginPath(); k.arc(-5, 8, 5, 0.2, 2.6); k.stroke(); k.beginPath(); k.arc(5, 8, 5, 0.5, 2.9); k.stroke(); }
        k.beginPath(); k.moveTo(-5, 1); k.lineTo(5, 1); k.lineTo(0, 7); k.closePath(); k.fillStyle = '#ff6f91'; k.fill();
        // Il cappello di ognuno: paglia, marinaio, foglia di basilico, grappolo
        if (c === 0) { tondo(k, 0, -33, 31, 7); forma(k, '#f4cf6a', 4); k.beginPath(); k.moveTo(-16, -35); k.bezierCurveTo(-16, -56, 16, -56, 16, -35); k.closePath(); forma(k, '#ffe08a', 4); k.fillStyle = '#e0452f'; k.fillRect(-15, -41, 30, 5); }
        if (c === 1) { k.beginPath(); k.moveTo(-20, -34); k.lineTo(-24, -47); k.quadraticCurveTo(0, -58, 24, -47); k.lineTo(20, -34); k.closePath(); forma(k, '#fff', 4); k.fillStyle = '#1c3f94'; k.fillRect(-19, -39, 38, 5); }
        if (c === 2) for (const v of [-1, 1]) { k.beginPath(); k.moveTo(0, -32); k.quadraticCurveTo(v * 6, -54, v * 25, -50); k.quadraticCurveTo(v * 24, -34, 0, -32); forma(k, v > 0 ? '#7fe06a' : '#4fc05a', 4); }
        if (c === 3) { for (const [x, y] of [[-10, -44], [0, -46], [10, -44], [-5, -37], [5, -37], [0, -30]]) { tondo(k, x, y, 6.5); forma(k, '#6b2aa0', 3); k.fillStyle = '#d9a8ff'; tondo(k, x - 2, y - 2, 1.8); k.fill(); } }
    });
    const RARI = {
        gomitolo: ['Gomitolo', 'Lo mangia chiunque, come un pesce del suo colore.', (k) => { tondo(k, 0, 0, 35); forma(k, lucido(k, 36, ['#fff', '#ffc4dd', '#e8559a']), 6); [TINTE[0][1], TINTE[1][1], TINTE[2][1], TINTE[3][1]].forEach((col, i) => { k.strokeStyle = col; k.lineWidth = 5; k.beginPath(); k.ellipse(0, 0, 30, 9 + i * 5, i * 0.8, 0.3, 3.4); k.stroke(); }); k.strokeStyle = SCURO; k.lineWidth = 8; k.beginPath(); k.moveTo(22, 27); k.quadraticCurveTo(42, 34, 38, 44); k.stroke(); k.strokeStyle = '#ffc4dd'; k.lineWidth = 4; k.stroke(); }],
        lisca: ["Lisca d'oro", 'I pesci di chi la prende salgono di un livello.', (k) => { k.save(); k.rotate(-0.5); for (const [l, col] of [[13, SCURO], [6, ORO[1]]]) { k.lineWidth = l; k.strokeStyle = col; k.beginPath(); k.moveTo(-22, 0); k.lineTo(34, 0); for (const x of [-6, 7, 20]) { k.moveTo(x, -15); k.lineTo(x, 15); } k.moveTo(42, -13); k.lineTo(33, 0); k.lineTo(42, 13); k.stroke(); } k.beginPath(); k.moveTo(-42, 0); k.quadraticCurveTo(-26, -20, -14, 0); k.quadraticCurveTo(-26, 20, -42, 0); forma(k, ORO[1], 5); k.fillStyle = SCURO; tondo(k, -28, -2, 3); k.fill(); k.restore(); freccia(k, 24, -24, 15); forma(k, '#6be06a', 5); }],
        banchetto: ['Banchetto', 'Salgono di livello tutti e quattro.', (k) => { tondo(k, 0, 18, 42, 14); forma(k, '#eef4ff', 5); k.beginPath(); k.arc(0, 14, 32, Math.PI, 0); k.closePath(); forma(k, lucido(k, 34, ORO), 5); tondo(k, 0, -22, 6); forma(k, ORO[1], 4); TINTE.forEach((t, i) => { freccia(k, -27 + i * 18, 0, 8); forma(k, t[1], 3.5); }); }],
        moneta: ['Moneta', 'Paga subito quello che c’è scritto.', (k) => { tondo(k, 0, 0, 38); forma(k, lucido(k, 40, ORO), 6); tondo(k, 0, 0, 29); k.lineWidth = 3; k.strokeStyle = '#c77a08'; k.stroke(); }],
        petardo: ['Petardo', 'Fa saltare i pesci intorno e allarga il porto, fino a 8 per 8.', (k) => { k.save(); k.rotate(0.35); k.beginPath(); k.roundRect(-15, -18, 30, 54, 7); forma(k, lucido(k, 36, ['#ff9a8a', '#ee3b3b', '#96122c'], -10, -5), 5); k.fillStyle = '#ffd23f'; k.fillRect(-13, -4, 26, 6); k.fillRect(-13, 18, 26, 6); k.beginPath(); k.moveTo(0, -20); k.quadraticCurveTo(2, -34, 12, -34); k.lineWidth = 5; k.strokeStyle = SCURO; k.stroke(); k.restore(); k.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 7 : 17, a = i * Math.PI / 8; k.lineTo(25 + Math.cos(a) * r, -30 + Math.sin(a) * r); } k.closePath(); forma(k, '#ffe45a', 4, '#e8590c'); }],
        retino: ['Retino', 'Cinque pesci degli altri diventano del suo colore.', (k) => { for (const [l, col] of [[13, SCURO], [7, '#b8743a']]) { k.lineWidth = l; k.strokeStyle = col; k.beginPath(); k.moveTo(8, 8); k.lineTo(38, 40); k.stroke(); } tondo(k, -10, -12, 29); forma(k, '#d8f4ffb0', 6); k.save(); tondo(k, -10, -12, 27); k.clip(); k.strokeStyle = '#5a86b8'; k.lineWidth = 2.5; for (let i = -60; i < 60; i += 11) { k.beginPath(); k.moveTo(i, -50); k.lineTo(i + 60, 30); k.moveTo(i, 30); k.lineTo(i + 60, -50); k.stroke(); } k.restore(); tondo(k, -10, -12, 29); k.lineWidth = 5; k.strokeStyle = '#ffd23f'; k.stroke(); }],
        campana: ['Campana', `Tre nello stesso giro: ${GRATIS} giri gratis.`, (k) => { tondo(k, 0, 30, 9); forma(k, '#c77a08', 5); k.beginPath(); k.moveTo(-38, 26); k.quadraticCurveTo(-26, 16, -25, -8); k.bezierCurveTo(-24, -42, 24, -42, 25, -8); k.quadraticCurveTo(26, 16, 38, 26); k.closePath(); forma(k, lucido(k, 44, ORO, -12, -20), 6); k.fillStyle = '#ffffff99'; tondo(k, -11, -12, 5, 15, 0.15); k.fill(); tondo(k, 0, -38, 6); forma(k, ORO[1], 4); }]
    };
    const raro = (id) => figura(id, RARI[id][2]);
    const disegnoDi = (q, livelli) => (q.k === 'pesce' ? pesce(q.c, livelli[q.c]) : raro(q.k));

    async function apri({ dove = document.body, chiusa = () => {} } = {}) {
        if (aperto) return;
        aperto = true;
        const el = document.createElement('dialog');
        el.className = 'pesca slot gatti'; el.setAttribute('aria-label', 'Gatti di Porto');
        const { suoni, vibra } = Pesca, fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.innerHTML = '<p class="p-attendi">Arrivano i gatti…</p>';
        dove.append(el);
        const esci = () => { aperto = false; removeEventListener('hashchange', esci); el.remove(); chiusa(); };
        el.addEventListener('close', esci); addEventListener('hashchange', esci);
        el.showModal();
        try { await Pesca.carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">Il porto è chiuso. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = () => el.close();
            return;
        }
        if (!el.open) return;
        el.removeEventListener('close', esci); removeEventListener('hashchange', esci);
        el.innerHTML = `<div class="p-testa"><h2>Gatti di Porto</h2><button data-premi aria-label="Premi e regole">Premi</button><button data-audio></button><span class="m-monete" role="status"></span><button class="p-chiudi" aria-label="Esci">✕</button></div>
            <div class="s-vetro"><canvas class="s-tela" role="img" aria-label="Griglia di pesci con quattro gatti"></canvas><div class="s-sopra" hidden></div></div>
            <div class="s-plancia"><p class="s-msg" role="status"></p><div class="s-comandi"><div class="s-puntata" role="group" aria-label="Puntata"><button data-punta="-1" aria-label="Punta di meno">−</button><p></p><button data-punta="1" aria-label="Punta di più">+</button></div><button class="g-veloce" data-veloce>⚡<small>Veloce</small></button><button class="s-gira" data-gira></button></div></div>`;
        const q = (x) => el.querySelector(x), tela = q('.s-tela'), c = tela.getContext('2d'), msg = q('.s-msg'), sopra = q('.s-sopra'), vetro = q('.s-vetro');
        let H = 500, giro = 0, prima = 0, orologio = 0, scossa = 0, lampo = 0;
        let corsa = null, festa = null; // corsa: { r, i, t, dura, fretta }
        // Quello che si vede: griglia, gatti con la loro posizione, livelli, contatori
        const v = { g: [], lato: LATO, largo: LATO, gatti: GATTI.map((_, i) => ({ x: i, y: 0, da: [i, 0], t: 1, bocca: 0 })), livelli: [0, 0, 0, 0], salito: [0, 0, 0, 0], retata: 0, campane: 0, gratis: null, totale: 0, mostra: 0, cade: null, raggi: null, notte: 0 };
        const parti = [];
        const chiudi = () => { if (!aperto) return; aperto = false; partita = null; cancelAnimationFrame(giro); removeEventListener('hashchange', chiudi); occhio.disconnect(); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi); addEventListener('hashchange', chiudi);
        const misura = () => { const r = vetro.getBoundingClientRect(); if (!r.width) return; const largo = Math.round(Math.min(1080, r.width * Math.min(2.5, devicePixelRatio || 1))); tela.width = largo; tela.height = Math.round(largo * r.height / r.width); H = L * r.height / r.width; fondale = null; };
        const occhio = new ResizeObserver(() => misura());
        const testata = (monete = PesciStore.leggi().monete) => { q('.m-monete').innerHTML = `<span aria-hidden="true">🪙</span> ${monete}<span hidden> monete</span>`; const b = q('[data-audio]'); b.textContent = suoni.muto ? '🔇' : '🔊'; b.setAttribute('aria-label', suoni.muto ? 'Accendi i suoni' : 'Spegni i suoni'); };
        const plancia = () => {
            const s = leggi(), i = PUNTATE.indexOf(s.puntata);
            q('.s-puntata p').innerHTML = `<small>Puntata</small><b>🪙 ${s.puntata}</b>`;
            q('[data-punta="-1"]').disabled = Boolean(corsa) || i === 0; q('[data-punta="1"]').disabled = Boolean(corsa) || i === PUNTATE.length - 1;
            q('[data-gira]').textContent = corsa ? (corsa.fretta ? 'SALTA' : 'CORRI') : 'GIRA'; q('[data-veloce]').setAttribute('aria-pressed', String(s.veloce));
        };
        const dici = (testo, tono = '') => { msg.textContent = testo; msg.dataset.tono = tono; };
        const monete = (volte) => Math.round(volte * (corsa?.r.puntata ?? leggi().puntata));
        const nota = (n, tra = 0, forza = 0.04) => suoni.campanella(440 * 2 ** (n / 12), 0.35, forza, tra);
        const raccontaVillaggio = (cosa) => document.dispatchEvent(new CustomEvent('villaggio', { detail: ['slot', cosa] }));

        /* ── Misure della griglia ── */
        const campo = () => { const lato = Math.min(L - 20, H - 122), x = (L - lato) / 2, y = H - lato - 10; return { lato, x, y, z: lato / v.largo }; };
        const centro = (x, y) => { const k = campo(); return [k.x + (x + 0.5) * k.z, k.y + (y + 0.5) * k.z]; };
        const stelle = (x, y, colore, n, forza = 1) => { for (let i = 0; i < (fermo ? n / 3 : n); i++) { const a = caso(0, 6.28), s = caso(30, 130) * forza; parti.push({ che: 'stella', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 90, vita: caso(0.35, 0.8), colore, r: caso(1.5, 4) }); } };
        const testo = (x, y, scritta, colore = '#fff', r = 15) => parti.push({ che: 'testo', x, y, vx: 0, vy: -30, g: 0, vita: 0.9, scritta, colore, r });
        const pioggia = (n) => { if (!fermo) for (let i = 0; i < n; i++) parti.push({ che: 'moneta', x: caso(0, L), y: caso(-n * 4, -10), vx: caso(-12, 12), vy: caso(90, 190), g: 190, vita: 4, r: caso(6, 11), giro: caso(0, 6) }); };

        /* ── Racconto del giro: ogni fatto cambia la vista e dice quanto dura ── */
        const FATTI = {
            inizio: (f) => { v.g = f.griglia; v.lato = f.lato; v.livelli = [...f.livelli]; v.cade = { t: 0, da: f.griglia.map((col, x) => col.map((_, y) => y - f.lato - 1 - x * 0.35)), dura: 0.55 }; sistema(); suoni.spruzzo(0.25, 0.04); return 0.62; },
            passo: (f) => {
                const g = v.gatti[f.c], [x, y] = centro(...f.a), n = (corsa.fila = f.c === corsa.ultimo ? corsa.fila + 1 : 0); corsa.ultimo = f.c;
                v.g[f.da[0]][f.da[1]] = null; v.g[f.a[0]][f.a[1]] = null;
                Object.assign(g, { da: [g.x, g.y], x: f.a[0], y: f.a[1], t: 0, bocca: 0.22, verso: f.a[0] === g.x ? g.verso : f.a[0] > g.x ? -1 : 1 });
                v.retata = f.retata; const nuovi = monete(f.totale) - monete(v.totale); v.totale = f.totale;
                nota([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, n)] + f.c * 0, 0.04, 0.035);
                stelle(x, y, f.cosa.k === 'pesce' ? TINTE[f.c][1] : '#ffe45a', f.cosa.k === 'pesce' ? 7 : 18);
                if (f.cosa.k === 'moneta') { testo(x, y - 14, `+${Math.max(1, monete(f.piu))}`, '#ffe45a', 24); [7, 12, 16].forEach((m, i) => nota(m, i * 0.06)); } else if (nuovi > 0) testo(x, y - 12, `+${nuovi}`);
                return f.cosa.k === 'pesce' ? 0.17 : 0.3;
            },
            sale: (f) => { v.livelli = f.livelli; for (let i = 0; i < 4; i++) if (f.c < 0 || f.c === i) { v.salito[i] = 1; v.g.forEach((col, x) => col.forEach((k, y) => { if (k?.k === 'pesce' && k.c === i) stelle(...centro(x, y), '#ffe45a', 5, 0.6); })); } [0, 4, 7, 12].forEach((m, i) => nota(m + 5, i * 0.07)); vibra(25); annuncia(f.c < 0 ? 'Tutti di livello!' : `${GATTI[f.c].nome}: livello ${f.livelli[f.c] + 1}`); return 0.6; },
            campana: (f) => { v.campane = f.campane; v.gratis = f.gratis; const [x, y] = centro(...f.a); stelle(x, y, '#ffe45a', 26); [12, 19, 24].forEach((m, i) => nota(m, i * 0.12, 0.05)); vibra([30, 30, 60]); if (f.gratis !== null) annuncia('+1 giro'); return 0.5; },
            tinge: (f) => { const g = v.gatti[f.c]; v.raggi = { t: 0, da: centro(g.x, g.y), a: f.quali.map((k) => centro(...k)), colore: TINTE[f.c][1] }; for (const [x, y] of f.quali) { v.g[x][y] = { k: 'pesce', c: f.c }; stelle(...centro(x, y), TINTE[f.c][0], 9); } [0, 3, 7, 10, 15].forEach((m, i) => nota(m, i * 0.05)); return 0.55; },
            botto: (f) => { for (const [x, y] of f.via) { v.g[x][y] = null; stelle(...centro(x, y), '#ff9a3d', 8); } const [x, y] = centro(...f.a); stelle(x, y, '#fff3b0', 40, 2); scossa = 1; lampo = 0.8; suoni.nota(160, 0.5, { a: 35, forma: 'sawtooth', volume: 0.09 }); suoni.spruzzo(0.4, 0.09); vibra([80, 30, 60]); return 0.45; },
            cresce: (f) => { v.lato = f.lato; v.g.forEach((col) => col.unshift(null)); v.g.push(Array(f.lato).fill(null)); for (const g of v.gatti) { g.y += 1; g.da = [g.x, g.y]; g.t = 1; } annuncia(`Il porto si allarga: ${f.lato}×${f.lato}`); [0, 5, 12].forEach((m, i) => nota(m - 5, i * 0.1)); return 0.6; },
            scambio: (f) => { const a = v.gatti[f.c], b = v.gatti[f.d]; Object.assign(a, { da: [...f.da], x: f.a[0], y: f.a[1], t: 0 }); Object.assign(b, { da: [...f.a], x: f.da[0], y: f.da[1], t: 0 }); const [x, y] = centro((f.a[0] + f.da[0]) / 2, (f.a[1] + f.da[1]) / 2); stelle(x, y, '#fff', 20); testo(x, y - 20, 'Miao!', '#ffe45a', 18); suoni.nota(520, 0.22, { a: 880, forma: 'triangle', volume: 0.06 }); suoni.nota(760, 0.25, { a: 430, forma: 'triangle', volume: 0.05, tra: 0.12 }); return 0.5; },
            cade: (f) => { const mossi = f.da; v.g = f.griglia; v.cade = { t: 0, da: mossi, dura: 0.36 }; corsa.ultimo = -1; sistema(); suoni.nota(170, 0.09, { a: 90, forma: 'triangle', volume: 0.05 }); return 0.44; },
            fermo: () => 0.25,
            bonus: (f) => { v.gratis = f.gratis; v.cartello = { t: 0, dura: 2.6, su: 'Giri gratis', grande: String(f.gratis), giu: 'I livelli e il porto grande restano!' }; pioggia(40); [0, 4, 7, 12, 16, 19, 24].forEach((m, i) => nota(m, i * 0.1, 0.05)); vibra([60, 40, 60, 40, 200]); raccontaVillaggio('giri gratis dei gatti'); return 2.6; },
            gratis: (f) => { v.gratis = f.restano; v.inBonus = true; annuncia(f.restano ? `Giro gratis ${f.n}` : 'Ultimo giro gratis!'); return 0.35; },
            fineBonus: () => 0.3
        };
        const annuncia = (scritta) => { v.annuncio = { t: 0, scritta }; };
        /** Rimette i gatti dove dice la griglia. */
        const sistema = () => { for (let i = 0; i < 4; i++) { const p = dovE(v.g, i); if (p) Object.assign(v.gatti[i], { x: p[0], y: p[1], da: p, t: 1 }); } };
        const avanti = () => {
            const f = corsa.r.fatti[corsa.i++];
            if (!f) { fine(); return; }
            corsa.dura += FATTI[f.che](f); if (f.che !== 'passo') v.totale = f.totale;
        };
        const gira = () => {
            if (festa) { finisciFesta(); return; }
            if (corsa) { if (corsa.fretta) salta(); else { corsa.fretta = true; plancia(); } return; }
            const saldo = PesciStore.leggi().monete, r = gioca();
            if (!r.ok) { dici(r.motivo, 'rosso'); return; }
            corsa = { r, i: 0, dura: 0, fretta: false, ultimo: -1, fila: 0 };
            Object.assign(v, { totale: 0, mostra: 0, campane: 0, gratis: null, inBonus: false, retata: 0, cartello: null, annuncio: null, raggi: null });
            testata(saldo - r.puntata); dici(''); vibra(15); plancia();
        };
        /** Subito alla fine: la griglia resta com'è nell'ultimo fatto. */
        const salta = () => { const { r } = corsa, ultimo = r.fatti.findLast((f) => f.griglia); v.g = copia(ultimo.griglia); v.lato = ultimo.griglia.length; v.livelli = [...r.livelli]; v.cade = v.cartello = v.raggi = null; v.gratis = null; sistema(); for (const f of r.fatti.slice(r.fatti.indexOf(ultimo) + 1)) if (f.che === 'passo') { v.g[f.da[0]][f.da[1]] = null; v.g[f.a[0]][f.a[1]] = { k: 'gatto', c: f.c }; } else if (f.che === 'scambio') { v.g[f.da[0]][f.da[1]] = { k: 'gatto', c: f.d }; v.g[f.a[0]][f.a[1]] = { k: 'gatto', c: f.c }; } sistema(); v.totale = r.volte; fine(); };
        const fine = () => {
            const { r } = corsa; corsa = null; v.inBonus = false; v.gratis = null; v.totale = r.volte; v.puntata = r.puntata; v.mostra = r.vinte; v.annuncio = null;
            testata(); dici(r.vinte ? `Vinte ${r.vinte} 🪙` : 'Niente pesci, stavolta', r.vinte > r.puntata ? 'buono' : '');
            if (r.volte >= 8 || r.giri) { festa = { t: 0, vinte: r.vinte, titolo: r.volte >= 60 ? 'Colpo da maestri!' : r.volte >= 20 ? 'Pancia piena!' : r.volte >= 8 ? 'Che scorpacciata!' : 'Giri finiti!', dura: r.volte >= 20 ? 4.4 : 3 }; pioggia(r.volte >= 20 ? 120 : 60); [0, 4, 7, 12, 16, 19, 24].forEach((m, i) => nota(m, i * 0.09, 0.05)); vibra([40, 40, 40, 40, 160]); }
            else if (r.vinte > r.puntata) [0, 4, 7].forEach((m, i) => nota(m, i * 0.08));
            plancia();
        };
        const finisciFesta = () => { festa = null; parti.length = 0; };

        /* ── Pittura ── */
        const scritta = (t, x, y, r, colore = '#fff', bordo = SCURO, carattere = '800 #px "Plus Jakarta Sans", system-ui, sans-serif') => { c.font = carattere.replace('#', r); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = r * 0.28; c.strokeStyle = bordo; c.strokeText(t, x, y); c.fillStyle = colore; c.fillText(t, x, y); };
        const TITOLI = '700 #px Fraunces, Georgia, serif';
        const sfuma = (y0, y1, ...k) => { const g = c.createLinearGradient(0, y0, 0, y1); k.forEach((x, i) => g.addColorStop(i / (k.length - 1), x)); return g; };
        const luce = (x, y, r, colore, forza) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${colore},${forza})`); g.addColorStop(1, `rgba(${colore},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
        const metti = (im, x, y, r, sx = 1, sy = 1, giro2 = 0) => { c.save(); c.translate(x, y); if (giro2) c.rotate(giro2); c.scale(sx, sy); c.drawImage(im, -r * 0.6, -r * 0.6, r * 1.2, r * 1.2); c.restore(); };
        const veduta = Object.assign(new Image(), { src: 'assets/pesca-vernazza.png?v=f4cf9786' }); veduta.onload = () => { fondale = null; };
        let fondale = null;
        /** Il porto di notte, sfocato: si dipinge una volta sola. */
        const dipingiFondale = () => {
            const t = Object.assign(document.createElement('canvas'), { width: L, height: Math.ceil(H) }), k = t.getContext('2d'), { y } = campo();
            const g = k.createLinearGradient(0, 0, 0, H); [['#241155', 0], ['#5b2a8c', 0.22], ['#c2487f', 0.4], ['#1d2c74', 0.62], ['#0c1440', 1]].forEach(([col, a]) => g.addColorStop(a, col)); k.fillStyle = g; k.fillRect(0, 0, L, H);
            if (veduta.complete && veduta.naturalWidth) {
                const giu = y - 40, su = giu - 220, tinta = k.createLinearGradient(0, su, 0, giu); tinta.addColorStop(0, '#5a37b0'); tinta.addColorStop(0.6, '#a05ab4'); tinta.addColorStop(1, '#d98a9c');
                k.drawImage(veduta, 0, 0, 360, 1, 0, 0, L, Math.max(0, su + 1)); k.drawImage(veduta, 0, su, L, 220); k.globalCompositeOperation = 'multiply'; k.fillStyle = '#5a37b0'; k.fillRect(0, 0, L, Math.max(0, su)); k.fillStyle = tinta; k.fillRect(0, Math.max(0, su), L, giu - Math.max(0, su)); k.globalCompositeOperation = 'source-over';
                k.fillStyle = '#18246e'; k.fillRect(0, giu, L, H - giu);
            }
            const w = k.createLinearGradient(0, y + 20, 0, H); w.addColorStop(0, 'rgba(24,36,110,0)'); w.addColorStop(0.2, '#18246e'); w.addColorStop(1, '#0a1038'); k.fillStyle = w; k.fillRect(0, y + 10, L, H);
            return t;
        };
        const disegna = (s) => {
            const o = orologio, k = campo(), { z } = k;
            fondale ??= dipingiFondale(); c.drawImage(fondale, 0, 0, L, H);
            v.notte += ((v.inBonus ? 1 : 0) - v.notte) * Math.min(1, s * 3); if (v.notte > 0.02) { c.fillStyle = `rgba(255,120,30,${0.22 * v.notte})`; c.fillRect(0, 0, L, H); luce(L / 2, k.y, 240, '255,190,80', 0.5 * v.notte); }
            for (let i = 0; i < 22; i++) { const x = (i * 97) % L, y = (i * 53) % Math.max(20, k.y), a = 0.25 + 0.6 * Math.abs(Math.sin(o * 1.2 + i * 2)); c.fillStyle = `rgba(255,240,200,${a})`; tondo(c, x, y, 0.9 + i % 3 * 0.4); c.fill(); if (i % 5 === 0) luce(x, y, 14, '255,210,120', a * 0.5); }
            // Titolo, se c'è posto, poi le quattro schede
            const schede = k.y - 62, spazio = schede - 4;
            if (spazio > 26) { const r = Math.min(38, spazio * 0.52), yt = Math.min(spazio / 2 + 2, 42), oro = sfuma(yt - r / 2, yt + r / 2, '#fffbe0', '#ffd23f', '#ff8a2b'); scritta(!v.inBonus ? 'Gatti di Porto' : v.gratis ? `Ancora ${v.gratis} ${v.gratis === 1 ? 'giro' : 'giri'}` : 'Ultimo giro!', L / 2, yt + Math.sin(o * 1.5), r, oro, SCURO, TITOLI); }
            const lw = (L - 20 - 18) / 4;
            for (let i = 0; i < 4; i++) {
                const x = 10 + i * (lw + 6), su = v.salito[i] = Math.max(0, v.salito[i] - s * 1.4), t = TINTE[i];
                c.save(); c.translate(x + lw / 2, schede + 20); c.scale(1 + su * 0.12, 1 + su * 0.12); c.translate(-lw / 2, -20);
                c.beginPath(); c.roundRect(0, 0, lw, 40, 11); c.fillStyle = sfuma(0, 40, `${t[2]}f0`, '#140d33f0'); c.fill(); c.lineWidth = su ? 2.6 : 1.6; c.strokeStyle = su ? '#ffe45a' : t[1]; c.stroke();
                metti(gatto(i, false, su > 0.3), 20, 19, 38); metti(pesce(i, v.livelli[i]), 55, 14, 31);
                for (let n = 0; n < 5; n++) { c.fillStyle = n <= v.livelli[i] ? '#ffd23f' : '#ffffff30'; c.beginPath(); c.roundRect(37 + n * 8, 30, 6, 4.5, 2); c.fill(); }
                c.restore();
            }
            // Retata e campane
            const ry = k.y - 15; c.beginPath(); c.roundRect(12, ry - 5, L - 126, 9, 5); c.fillStyle = '#0b0728c0'; c.fill(); if (v.retata) { c.beginPath(); c.roundRect(12, ry - 5, Math.max(9, (L - 126) * v.retata / RETATA), 9, 5); c.fillStyle = sfuma(ry - 5, ry + 4, '#b6ffe0', '#22c79a'); c.fill(); } scritta('Sorpresa', 12 + (L - 126) / 2, ry, 8.5);
            for (let i = 0; i < 3; i++) { const si = v.campane > i; c.globalAlpha = si ? 1 : 0.35; metti(raro('campana'), L - 90 + i * 30, ry - 1, si ? 27 + Math.sin(o * 6 + i) : 24, 1, 1, si ? Math.sin(o * 7 + i) * 0.15 : 0); c.globalAlpha = 1; }
            // Griglia di vetro
            v.largo += (v.lato - v.largo) * Math.min(1, s * 9);
            c.beginPath(); c.roundRect(k.x - 5, k.y - 5, k.lato + 10, k.lato + 10, 16); c.fillStyle = '#0c0830d9'; c.fill(); c.lineWidth = 3; c.strokeStyle = sfuma(k.y, k.y + k.lato, ...(v.inBonus ? ['#fff3b0', '#ff9a2e', '#ffe45a'] : ['#ffe9a8', '#c98a2a', '#ffd97a'])); c.stroke();
            c.save(); c.beginPath(); c.roundRect(k.x - 2, k.y - 2, k.lato + 4, k.lato + 4, 13); c.clip();
            for (let x = 0; x < v.lato; x++) for (let y = 0; y < v.lato; y++) { c.fillStyle = (x + y) % 2 ? '#ffffff0b' : '#ffffff14'; c.beginPath(); c.roundRect(k.x + x * z + 1.2, k.y + y * z + 1.2, z - 2.4, z - 2.4, z * 0.2); c.fill(); }
            const caduta = v.cade; if (caduta) { caduta.t += s * (corsa?.passo ?? 1); if (caduta.t > caduta.dura + 0.06) v.cade = null; }
            const molla = (t) => (t < 0.75 ? (t / 0.75) ** 2 : 1 - Math.sin((t - 0.75) / 0.25 * Math.PI) * 0.05);
            const alto = (x, y) => (v.cade?.da[x]?.[y] === undefined ? y : v.cade.da[x][y] + (y - v.cade.da[x][y]) * molla(stringi(v.cade.t / v.cade.dura)));
            const puntata = corsa?.r.puntata ?? v.puntata ?? leggi().puntata;
            v.g.forEach((col, x) => col.forEach((cosa, y) => {
                if (!cosa || cosa.k === 'gatto') return;
                const X = k.x + (x + 0.5) * z, Y = k.y + (alto(x, y) + 0.5) * z, vivo = !corsa ? Math.sin(o * 1.8 + x * 0.9 + y * 0.7) * 0.02 : 0;
                if (cosa.k !== 'pesce') luce(X, Y, z * 0.7, '255,225,120', 0.35 + 0.2 * Math.sin(o * 4 + x));
                metti(disegnoDi(cosa, v.livelli), X, Y, z * (cosa.k === 'pesce' ? 0.94 : 1), 1 + vivo, 1 - vivo, cosa.k === 'campana' ? Math.sin(o * 5 + x) * 0.16 : 0);
                if (cosa.k === 'moneta') { const n = String(Math.max(1, Math.round(cosa.vale * puntata))); c.font = `800 ${z * (n.length > 2 ? 0.27 : 0.36)}px "Plus Jakarta Sans", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#6b3a00'; c.fillText(n, X, Y + 1); }
            }));
            if (v.raggi) { v.raggi.t += s; const a = 1 - stringi(v.raggi.t * 2.2); if (!a) v.raggi = null; else { c.lineCap = 'round'; for (const [x, y] of v.raggi.a) for (const [l, col] of [[7, v.raggi.colore], [2.5, '#fff']]) { c.globalAlpha = a; c.lineWidth = l * a; c.strokeStyle = col; c.beginPath(); c.moveTo(...v.raggi.da); c.lineTo(x, y); c.stroke(); } c.globalAlpha = 1; } }
            if (v.g.length) v.gatti.forEach((g, i) => { // salto da una casella all'altra, schiacciandosi all'arrivo
                g.t = Math.min(1, g.t + s * (corsa?.passo ?? 1) / 0.15); g.bocca = Math.max(0, g.bocca - s);
                const t = g.t, x = g.da[0] + (g.x - g.da[0]) * t, y = t < 1 ? g.da[1] + (g.y - g.da[1]) * t : alto(g.x, g.y), su = Math.sin(t * Math.PI) * 0.22, X = k.x + (x + 0.5) * z, Y = k.y + (y + 0.5 - su) * z, respiro = Math.sin(o * 3 + i * 1.3) * 0.025, schiaccia = t < 1 ? su * 0.5 : respiro;
                luce(X, Y + z * 0.1, z * 0.75, ['255,150,60', '80,160,255', '110,230,110', '200,110,255'][i], 0.6); c.fillStyle = '#0006'; tondo(c, X, k.y + (y + 0.93) * z, z * 0.3, z * 0.07); c.fill();
                metti(gatto(i, g.bocca > 0, g.bocca <= 0 && Math.sin(o * 0.9 + i * 2) > 0.985), X, Y, z * 1.12, (g.verso ?? 1) * (1 - schiaccia * 0.6), 1 + schiaccia);
            });
            c.restore();
            // Vincita del giro, sopra la griglia
            const vero = Math.round(v.totale * puntata); v.mostra += (vero - v.mostra) * Math.min(1, s * 10); if (Math.abs(vero - v.mostra) < 0.6) v.mostra = vero;
            if (corsa) dici(v.mostra ? `Vincita ${Math.round(v.mostra)} 🪙` : v.inBonus ? 'Giri gratis' : 'A caccia!', v.mostra > puntata ? 'buono' : '');
            if (v.annuncio) { const a = v.annuncio; a.t += s; const e = stringi(a.t * 6), via = stringi((1.15 - a.t) * 4); if (a.t > 1.15) v.annuncio = null; else { c.globalAlpha = via; const y = k.y + k.lato * 0.5, r = Math.min(27, 560 / a.scritta.length); c.fillStyle = '#0c0830c0'; c.beginPath(); c.roundRect(L / 2 - 160 * e, y - 26, 320 * e, 52, 26); c.fill(); scritta(a.scritta, L / 2, y, r * e + 0.1, '#ffe45a'); c.globalAlpha = 1; } }
            if (v.cartello) { const a = v.cartello; a.t += s * (corsa?.passo ?? 1); if (a.t > a.dura) v.cartello = null; else { const e = stringi(a.t * 4), y = H * 0.46; c.fillStyle = `rgba(16,8,44,${0.8 * e})`; c.fillRect(0, 0, L, H); raggiera(y); c.save(); c.translate(L / 2, y); c.scale(e, e); scritta(a.su, 0, -74, 34, '#fffbe0', SCURO, TITOLI); scritta(a.grande, 0, 4, 96, sfuma(-40, 50, '#fffbe0', '#ffd23f', '#ff7a2b'), SCURO, TITOLI); scritta(a.giu, 0, 78, 15); c.restore(); for (let i = 0; i < 4; i++) metti(gatto(i, true), 52 + i * 85, H - 56 - Math.abs(Math.sin(o * 5 + i)) * 20, 74); } }
        };
        const raggiera = (y) => { c.save(); c.translate(L / 2, y); c.rotate(orologio * 0.3); const g = c.createRadialGradient(0, 0, 10, 0, 0, 330); g.addColorStop(0, 'rgba(255,214,90,.7)'); g.addColorStop(1, 'rgba(255,120,60,0)'); c.fillStyle = g; for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-38, -360); c.lineTo(38, -360); c.fill(); } c.restore(); };
        const disegnaFesta = (s) => { festa.t += s; const e = stringi(festa.t * 4), y = H * 0.42; c.fillStyle = `rgba(16,8,44,${0.82 * e})`; c.fillRect(0, 0, L, H); raggiera(y); c.save(); c.translate(L / 2, y); c.scale(e, e); scritta(festa.titolo, 0, -48, Math.min(40, 640 / festa.titolo.length), '#fffbe0', SCURO, TITOLI); scritta(`+${Math.round(festa.vinte * stringi(festa.t / (festa.dura * 0.55)) ** 0.8)}`, 0, 22, 66, sfuma(-10, 55, '#fffbe0', '#ffd23f', '#ff8a2b')); c.restore(); for (let i = 0; i < 4; i++) metti(gatto(i, Math.sin(orologio * 8 + i) > 0, false), 52 + i * 85, H - 60 - Math.abs(Math.sin(orologio * 5 + i * 0.8)) * 24, 80); if (festa.t > festa.dura) finisciFesta(); };
        const disegnaParti = (s) => {
            for (let i = parti.length - 1; i >= 0; i--) {
                const p = parti[i]; p.vita -= s; if (p.vita <= 0) { parti.splice(i, 1); continue; } p.vy += p.g * s; p.x += p.vx * s; p.y += p.vy * s; c.globalAlpha = stringi(p.vita * 3);
                if (p.che === 'testo') scritta(p.scritta, p.x, p.y, p.r, p.colore); else if (p.che === 'moneta') { const w = Math.max(1.5, Math.abs(Math.cos(p.giro + orologio * 6)) * p.r); tondo(c, p.x, p.y, w + 1.4, p.r + 1.4); c.fillStyle = '#8a4c00'; c.fill(); tondo(c, p.x, p.y, w, p.r); c.fillStyle = '#ffd23f'; c.fill(); tondo(c, p.x - w * 0.2, p.y - p.r * 0.2, w * 0.5, p.r * 0.5); c.fillStyle = '#fff3b0'; c.fill(); }
                else { c.fillStyle = p.colore; tondo(c, p.x, p.y, p.r * stringi(p.vita * 2, 0.3)); c.fill(); }
            }
            c.globalAlpha = 1;
        };
        const passoTela = (ora) => {
            if (!aperto) return;
            giro = requestAnimationFrame(passoTela);
            const s = Math.min(0.05, (ora - prima) / 1000 || 0); prima = ora; orologio += s;
            if (corsa) { corsa.passo = (leggiVeloce ? 2.1 : 1) * (corsa.fretta ? 2.6 : 1); corsa.dura -= s * corsa.passo; for (let n = 0; corsa && corsa.dura <= 0 && n < 6; n++) avanti(); }
            c.setTransform(tela.width / L, 0, 0, tela.width / L, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
            if (scossa > 0) { scossa = Math.max(0, scossa - s * 2.5); if (!fermo) c.translate(caso(-6, 6) * scossa, caso(-6, 6) * scossa); }
            disegna(s); if (festa) disegnaFesta(s); disegnaParti(s);
            if (lampo > 0) { lampo -= s * 2.5; c.fillStyle = `rgba(255,240,210,${stringi(lampo) * (fermo ? 0.2 : 0.6)})`; c.fillRect(0, 0, L, H); }
        };
        let leggiVeloce = leggi().veloce;

        const mostraPremi = () => {
            const { puntata } = leggi(), n = (x) => x.toLocaleString('it-IT', { maximumFractionDigits: 1 });
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello s-premi g-premi"><h3>Come si gioca</h3><p>Ogni gatto mangia i pesci del suo colore che ha accanto. Poi i pesci cadono e si riparte, finché tutti sono fermi. Due gatti vicini e bloccati si scambiano il posto.</p>
                <h4>10 pesci, puntata ${puntata}</h4><table><tr><td>Livello</td>${LIVELLI.map((_, i) => `<td>${i + 1}</td>`).join('')}</tr>${GATTI.map((_, i) => `<tr><th><canvas data-p="${i}"></canvas></th>${LIVELLI.map((_, l) => `<td>${n(vale(i, l) * 10 * puntata)}</td>`).join('')}</tr>`).join('')}</table>
                <h4>Le sorprese</h4><ul>${Object.entries(RARI).map(([id, [nome, cosa]]) => `<li><canvas data-r="${id}"></canvas><span><b>${nome}.</b> ${cosa}</span></li>`).join('')}</ul><p>Ogni ${RETATA} pesci mangiati arriva una sorpresa. Nei giri gratis livelli e porto non tornano indietro, e ogni campana regala un altro giro.</p><p>Si vince fino a ${TETTO} volte la puntata. Si gioca solo con le monete del gioco: non si comprano e non valgono soldi veri. In media ne tornano poco più di 90 ogni 100.</p><button class="btn" data-ok>Ho capito</button></div>`;
            sopra.querySelectorAll('canvas').forEach((t) => { const im = t.dataset.r ? raro(t.dataset.r) : pesce(Number(t.dataset.p), 0); t.width = im.width; t.height = im.height; t.getContext('2d').drawImage(im, 0, 0); });
            sopra.scrollTop = 0; q('[data-ok]').focus({ preventScroll: true });
        };
        el.onclick = ({ target }) => {
            const b = target.closest('button'); suoni.sveglia();
            if (!b) { if (festa && target.closest('.s-vetro')) finisciFesta(); return; }
            const d = b.dataset;
            if (b.matches('.p-chiudi')) chiudi();
            else if ('audio' in d) { suoni.cambia(); testata(); }
            else if ('premi' in d) { if (!corsa && !festa) mostraPremi(); }
            else if ('ok' in d) { sopra.hidden = true; q('[data-gira]').focus({ preventScroll: true }); }
            else if ('gira' in d) { sopra.hidden = true; gira(); }
            else if ('veloce' in d) { const s = leggi(); s.veloce = leggiVeloce = !s.veloce; salva(s); plancia(); }
            else if (d.punta) { const s = leggi(); s.puntata = PUNTATE[stringi(PUNTATE.indexOf(s.puntata) + Number(d.punta), 0, PUNTATE.length - 1)]; salva(s); v.puntata = s.puntata; v.totale = 0; v.mostra = 0; suoni.nota(500, 0.04, { volume: 0.02 }); plancia(); }
        };
        // Una griglia già pronta, per non aprire su un porto vuoto
        v.g = copia(estrai().fatti[0].griglia); sistema();
        occhio.observe(vetro); testata(); plancia(); misura();
        document.fonts?.load?.('700 20px Fraunces').then(() => {}, () => {});
        dici('Ogni gatto mangia il suo colore'); q('[data-gira]').focus({ preventScroll: true });
        giro = requestAnimationFrame(passoTela); raccontaVillaggio('gatti');
        partita = { get corsa() { return corsa; }, get festa() { return festa; }, get vista() { return v; } };
    }

    return { apri, gioca, get aperto() { return aperto; }, get partita() { return partita; }, motore: { estrai, vale, PUNTATE, TETTO, LATO, LATO_MAX, CAMPANE, GRATIS } };
})();
