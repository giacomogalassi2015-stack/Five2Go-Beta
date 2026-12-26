'use strict';
/* Sala slot, alla Stazione: Slot.apri(). Solo monete di gioco: non si comprano e non valgono soldi veri.
   5 rulli, 3 righe, 10 linee da sinistra a destra. La perla vale qualsiasi pesce. Si gioca in cinque mari (mari.js), che si
   aprono facendo miglia: ognuno ha la sua regola sui rulli e il suo bonus, che parte con tre ami d'oro o dopo GARANZIA giri.
   Il primo bonus, "La Grande Pescata", sta qui; gli altri in mari-scene.js, tranne la burrasca che usa gli stessi rulli.
   Il risultato di un giro è deciso e pagato subito, prima che i rulli si fermino: chi chiude a metà non perde niente.
   In alto le regole (si provano da node con Slot.motore), sotto lo schermo. */
const Slot = (() => {
    /* ── Regole dei rulli ── */
    // Premi per 3, 4 e 5 uguali, in volte la puntata. Sono tutti multipli di 0,2: con puntate da 5 in su le monete restano intere.
    const PREMI = { acciuga: [0.2, 1, 3], triglia: [0.4, 1, 4], tordo: [0.4, 1.2, 5], orata: [0.6, 2, 8], murena: [1, 3, 12], scorfano: [1.6, 6, 25], 'luna-piena': [3, 15, 60] };
    // Negli altri mari la regola in più fa vincere più spesso: i premi di linea sono un po' più bassi e alla fine si torna pari.
    const PREMI_LARGO = { acciuga: [0.2, 0.6, 2], triglia: [0.2, 0.8, 3], tordo: [0.4, 1, 4], orata: [0.4, 1.6, 6], murena: [0.8, 2.4, 10], scorfano: [1.2, 5, 20], 'luna-piena': [2, 12, 50] };
    const premiDi = (mare) => (mare === 'riomaggiore' ? PREMI : PREMI_LARGO);
    const JOLLY = 'perla', AMO = 'amo';
    // Quante volte c'è ogni simbolo su ciascun rullo: la perla solo su quelli in mezzo.
    const QUANTI = { acciuga: [9, 8, 8, 8, 9], triglia: [8, 8, 7, 8, 8], tordo: [7, 6, 7, 6, 7], orata: [6, 6, 5, 6, 6], murena: [5, 4, 5, 4, 5], scorfano: [3, 3, 3, 3, 3], 'luna-piena': [2, 2, 2, 2, 2], perla: [0, 3, 3, 3, 0], amo: [2, 2, 2, 2, 2] };
    const LINEE = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1]];
    const PUNTATE = [5, 10, 20], GARANZIA = 50, OMAGGI = 5; // giri gratis al giorno, alla puntata più bassa
    /** Rulli sempre uguali: mescolati con un seme fisso, con gli ami lontani fra loro (mai due nella stessa finestra). */
    const RULLI = [0, 1, 2, 3, 4].map((r) => {
        let seme = 77 + r * 131;
        const rnd = () => (seme = (seme * 48271) % 2147483647) / 2147483647;
        const altri = Object.entries(QUANTI).filter(([s]) => s !== AMO).flatMap(([s, n]) => Array(n[r]).fill(s));
        for (let i = altri.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [altri[i], altri[j]] = [altri[j], altri[i]]; }
        const passo = Math.floor(altri.length / QUANTI[AMO][r]);
        for (let k = QUANTI[AMO][r] - 1; k >= 0; k--) altri.splice(k * passo + 3 + r, 0, AMO);
        return altri;
    });
    const simbolo = (r, pos) => RULLI[r][((pos % RULLI[r].length) + RULLI[r].length) % RULLI[r].length];
    /** Vincite di una finestra: [{ linea, simbolo, quanti, volte }]. */
    const controlla = (griglia, premi = PREMI) => LINEE.flatMap((righe, linea) => {
        const fila = righe.map((y, r) => griglia[r][y]), primo = fila[0];
        if (!PREMI[primo]) return [];
        let quanti = 1;
        while (quanti < 5 && (fila[quanti] === primo || fila[quanti] === JOLLY)) quanti++;
        return quanti < 3 ? [] : [{ linea, simbolo: primo, quanti, volte: premi[primo][quanti - 3] }];
    });
    const TRIDENTE = 0.12, ONDE = [1, 2, 3, 5]; // quante volte batte il Gigante, quanto vale ogni onda di fila
    /** Un giro nel mare scelto. `passi` è quello che si vede, uno dopo l'altro: [{ griglia, vincite, per, che }]. */
    const estrai = (rnd = Math.random, mare = 'riomaggiore') => {
        const fermi = RULLI.map((x) => Math.floor(rnd() * x.length)), griglia = fermi.map((f, r) => [0, 1, 2].map((y) => simbolo(r, f + y)));
        const ami = griglia.flat().filter((s) => s === AMO).length, passi = [];
        const passo = (g, per = 1, che = '') => { const vincite = controlla(g, premiDi(mare)).map((v) => ({ ...v, volte: Mari.quinti(v.volte * per * (mare === 'manarola' && LINEE[v.linea].slice(0, v.quanti).some((y, r) => g[r][y] === JOLLY) ? 2 : 1)) })); passi.push({ griglia: g, vincite, per, che }); return vincite; };
        let g = griglia, che = '';
        if (mare === 'vernazza' && g[2].includes(JOLLY)) { g = g.map((col, r) => (r === 2 ? col.map((s) => (s === AMO ? s : JOLLY)) : col)); che = 'perle'; }
        if (mare === 'monterosso' && rnd() < TRIDENTE) {
            const dove = []; for (let r = 1; r < 5; r++) for (let y = 0; y < 3; y++) if (g[r][y] !== AMO && g[r][y] !== JOLLY) dove.push([r, y]);
            g = g.map((col) => [...col]); che = 'tridente';
            for (let n = 3; n > 0 && dove.length; n--) { const [[r, y]] = dove.splice(Math.floor(rnd() * dove.length), 1); g[r][y] = JOLLY; }
        }
        let vincite = passo(g, 1, che);
        if (mare === 'corniglia') for (let n = 1; vincite.length && n < 12; n++) {
            const via = new Set(vincite.flatMap((v) => LINEE[v.linea].slice(0, v.quanti).map((y, r) => `${r},${y}`)));
            g = g.map((col, r) => { const resta = col.filter((_, y) => !via.has(`${r},${y}`)); while (resta.length < 3) { const s = RULLI[r][Math.floor(rnd() * RULLI[r].length)]; if (s !== AMO) resta.unshift(s); } return resta; });
            vincite = passo(g, ONDE[Math.min(n, 3)], 'onda');
        }
        const tutte = passi.flatMap((x) => x.vincite);
        return { fermi, griglia, passi, vincite: tutte, volte: tutte.reduce((n, v) => n + Math.round(v.volte * 5), 0) / 5, ami };
    };

    /* ── Regole della Grande Pescata: niente schermo, misure in unità (la scena è larga 240) ── */
    const LARGO = 240, FONDO = 2400, ZONA = FONDO / 4;
    const FAUNA = [['acciuga', 'triglia', 'boga'], ['orata', 'tordo', 'sarago'], ['murena', 'scorfano', 'dentice'], ['murena-abissale', 'lucciola', 'luna-piena']];
    const VALE = [0.2, 0.2, 0.4, 0.8], ORO = 3, TESORO = 3, PERLA = 0.2, MASSIMO = 30, MINIMO = 3; // in volte la puntata
    const VITE = 2;
    const nuovaPescata = (rnd = Math.random) => {
        const fra = (a, b) => a + rnd() * (b - a), nuoto = (y, largo, lento) => ({ y, a: fra(30, largo), w: fra(0.45, 0.8) * lento * (rnd() < 0.5 ? -1 : 1), f: fra(0, 6.28) });
        const pesci = [], meduse = [], perle = [];
        for (let y = 130; y < FONDO - 110; y += fra(52, 78)) { const z = Math.min(3, Math.floor(y / ZONA)), oro = rnd() < 0.08; pesci.push({ ...nuoto(y, 84, 1 + z * 0.12), id: FAUNA[z][Math.floor(rnd() * 3)], vale: Math.round(VALE[z] * (oro ? ORO : 1) * 5) / 5, oro }); }
        for (let y = 330; y < FONDO - 130; y += fra(100, 135) - 48 * y / FONDO) meduse.push({ ...nuoto(y, 80, 0.8 + 0.5 * y / FONDO), r: 11 });
        for (let y = 230; y < FONDO - 250; y += fra(380, 460)) { const x = fra(70, 170), v = fra(-18, 18); for (let i = 0; i < 3; i++) perle.push({ x: x + v * i, y: y + i * 24 }); }
        return { fase: 'giu', t: 0, y: 0, x: LARGO / 2, mira: LARGO / 2, vite: VITE, scudo: 0, pausa: 0, giu: 0, pesci, meduse, perle, presi: [], volte: MINIMO, tesoro: false, eventi: [] };
    };
    const doveNuota = (o, t) => LARGO / 2 + o.a * Math.sin(o.w * t + o.f);
    const aggiungi = (p, quanto) => { p.volte = Math.min(MASSIMO, Math.round((p.volte + quanto) * 5) / 5); };
    const avanza = (p, s) => {
        if (p.fase === 'fine') return p;
        p.t += s;
        p.scudo = Math.max(0, p.scudo - s);
        p.x += (Math.min(LARGO - 28, Math.max(28, p.mira)) - p.x) * Math.min(1, s * 11);
        if (p.pausa > 0) { if ((p.pausa -= s) <= 0) { p.pausa = 0; p.fase = 'su'; p.eventi.push({ che: 'su' }); } return p; }
        if (p.fase === 'giu') {
            p.y += s * (88 + 62 * Math.min(1, p.y / 1700));
            p.giu = Math.max(p.giu, p.y);
            for (const x of p.perle) if (!x.presa && Math.hypot(x.x - p.x, x.y - p.y) < 17) { x.presa = true; aggiungi(p, PERLA); p.eventi.push({ che: 'perla', x: x.x, y: x.y }); }
            if (!p.scudo) for (const m of p.meduse) if (Math.hypot(doveNuota(m, p.t) - p.x, m.y - p.y) < m.r + 5) {
                p.vite -= 1; p.scudo = 1.3;
                p.eventi.push({ che: 'medusa', x: p.x, y: p.y });
                if (!p.vite) p.pausa = 0.7;
                break;
            }
            if (p.y >= FONDO) { p.y = FONDO; p.tesoro = true; p.pausa = 2; aggiungi(p, TESORO); p.eventi.push({ che: 'tesoro' }); }
        } else {
            p.y -= s * (150 + 45 * (1 - p.y / FONDO));
            for (const o of p.pesci) { const x = doveNuota(o, p.t); if (!o.preso && Math.abs(x - p.x) < 24 && Math.abs(o.y - p.y) < 14) { o.preso = true; p.presi.push(o); aggiungi(p, o.vale); p.eventi.push({ che: 'preso', o, x, y: o.y }); } }
            if (p.y <= 0) { p.y = 0; p.fase = 'fine'; p.eventi.push({ che: 'fine' }); }
        }
        return p;
    };
    /* ── Schermo ── */
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const caso = (a, b) => a + Math.random() * (b - a);
    const SCURO = '#2b1f33', MEMORIA = 'five2go-slot';
    // Fondo della casella: dice a colpo d'occhio quanto vale il simbolo.
    const CASELLE = { acciuga: ['#cfe9f2', '#9fcfe0'], triglia: ['#cfe9f2', '#9fcfe0'], tordo: ['#cdeccb', '#96cf9c'], orata: ['#cdeccb', '#96cf9c'], murena: ['#e2d3f7', '#b79be0'], scorfano: ['#ffd9b0', '#f2a65e'], 'luna-piena': ['#ffe98a', '#f0b429'], perla: ['#ffd3e6', '#f08cb8'], amo: ['#2f5f9a', '#142c5c'] };
    // Ogni mare ha la sua luce: tinta sul panorama, colori del mobile, acqua e colore delle lampadine.
    const TEMI = {
        riomaggiore: { tinta: ['#ff9d6b', '#ffc28a', '#ffe0b0'], mobile: ['#d8463c', '#8f2430', '#5c1626'], acqua: ['#2f8fae', '#14506e'], lume: '255,214,110' },
        manarola: { tinta: ['#1d2a66', '#34408a', '#5a5aa0'], mobile: ['#3a4fa8', '#1f2a6b', '#141a48'], acqua: ['#24478c', '#0d1c4a'], lume: '150,215,255' },
        corniglia: { tinta: ['#f4ffe0', '#eaffd8', '#fff3cc'], mobile: ['#4f9a48', '#2a6438', '#184226'], acqua: ['#3fb0a8', '#17706e'], lume: '225,255,130' },
        vernazza: { tinta: ['#4a5670', '#66738c', '#8a93a4'], mobile: ['#54708c', '#2b3e58', '#19263a'], acqua: ['#3d6a80', '#16303f'], lume: '190,225,255' },
        monterosso: { tinta: ['#ffffff', '#fffdf0', '#fff0c8'], mobile: ['#1fa3b0', '#0f6480', '#0a3f58'], acqua: ['#35b8cc', '#12769a'], lume: '255,236,140' }
    };
    const FESTE = [[50, 'Leggendaria!'], [25, "Rete d'oro!"], [10, 'Che pescata!']]; // da quante volte la puntata si fa festa grande
    let aperto = false, partita = null; // partita: per le prove

    /** Puntata, giri omaggio del giorno, attesa del bonus e una pescata eventualmente rimasta da giocare. */
    const leggi = () => {
        let x = {};
        try { x = JSON.parse(localStorage.getItem(MEMORIA)) ?? {}; } catch { /* memoria vuota o rovinata: si riparte */ }
        const n = (v, max) => stringi(Math.floor(Number(v)) || 0, 0, max), oggi = Tornei.motore.oggiQui();
        return { puntata: PUNTATE.includes(x.puntata) ? x.puntata : PUNTATE[0], giorno: oggi, mare: Mari.MARI.slice(0, Mari.quanti(n(x.miglia, 999999))).find((m) => m.id === x.mare)?.id ?? 'riomaggiore', miglia: n(x.miglia, 999999), tipo: Mari.BONUS[x.tipo] ? x.tipo : 'pescata', omaggi: x.giorno === oggi ? n(x.omaggi, OMAGGI) : OMAGGI, attesa: n(x.attesa, GARANZIA - 1), somma: n(x.somma, GARANZIA * PUNTATE.at(-1)), bonus: PUNTATE.includes(x.bonus) ? x.bonus : 0, record: n(x.record, 999999) };
    };
    const salva = (x) => { try { localStorage.setItem(MEMORIA, JSON.stringify(x)); } catch { /* vale solo per ora */ } };

    const mareDi = (id) => Mari.MARI.find((m) => m.id === id);
    /** Paga e incassa il giro in un colpo solo. */
    const gioca = (rnd = Math.random) => {
        const s = leggi(), omaggio = s.omaggi > 0, puntata = omaggio ? PUNTATE[0] : s.puntata, g = estrai(rnd, s.mare);
        const vinte = Math.round(g.volte * puntata);
        const r = PesciStore.cambia((a) => {
            if (!omaggio && a.monete < puntata) return { ok: false, motivo: `Ti mancano ${puntata - a.monete} monete: vendi un pesce!` };
            a.monete = Math.min(999999, a.monete - (omaggio ? 0 : puntata) + vinte);
            return { ok: true };
        });
        if (!r.ok) return r;
        if (omaggio) s.omaggi -= 1;
        s.attesa += 1; s.somma += puntata;
        const naturale = g.ami >= 3, bonus = naturale || s.attesa >= GARANZIA;
        // La pescata sicura vale la puntata media dei giri fatti per arrivarci, arrotondata per difetto a una di quelle possibili.
        if (bonus) { s.bonus = naturale ? puntata : PUNTATE.findLast((x) => x <= s.somma / s.attesa) ?? PUNTATE[0]; s.attesa = 0; s.somma = 0; }
        if (bonus) s.tipo = mareDi(s.mare).bonus;
        const prima = Mari.quanti(s.miglia), lunga = Math.max(0, ...g.vincite.map((v) => v.quanti));
        s.miglia += Mari.MIGLIA.giro + (lunga === 5 ? Mari.MIGLIA.cinque : lunga === 4 ? Mari.MIGLIA.quattro : 0) + (bonus ? Mari.MIGLIA.bonus : 0);
        salva(s);
        return { ok: true, ...g, mare: s.mare, omaggio, puntata, vinte, bonus, naturale, aperto: Mari.quanti(s.miglia) > prima ? Mari.MARI[Mari.quanti(s.miglia) - 1].id : '' };
    };
    /** Fine della pescata: le monete entrano una volta sola, anche se si chiude a metà. */
    const incassa = (p) => {
        const s = leggi();
        if (!s.bonus) return 0;
        const monete = Math.round(p.volte * s.bonus);
        s.bonus = 0; if (s.tipo === 'pescata') s.record = Math.max(s.record, monete);
        salva(s);
        PesciStore.premia({ monete });
        return monete;
    };

    /* ── Disegni fatti qui: la perla e l'amo d'oro, con lo stesso bordo scuro dei pesci ── */
    const pixel = (w, h, colore) => {
        const g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => colore(x, y))), t = Object.assign(document.createElement('canvas'), { width: w + 2, height: h + 2 }), c = t.getContext('2d');
        for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
            const qui = g[y]?.[x], bordo = !qui && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b]?.[x + a]);
            if (qui || bordo) { c.fillStyle = qui || SCURO; c.fillRect(x + 1, y + 1, 1, 1); }
        }
        return t;
    };
    const disegni = {};
    const immagine = (id) => disegni[id] ??= id === AMO ? pixel(22, 28, (x, y) => {
        const oro = (k) => (k < -0.6 ? '#fff3b0' : k < 0.7 ? '#ffcf3f' : '#d08a12');
        const anello = Math.hypot(x - 15, y - 3.5); if (anello <= 3.6 && anello >= 1.4) return oro(x - 15);
        if (y >= 7 && y <= 18 && x >= 14 && x <= 16) return oro(x - 15);
        const giro = Math.hypot(x - 9.5, y - 18); if (y >= 18 && giro <= 7 && giro >= 4) return oro((y - 22) / 3);
        if (y >= 10 && y < 18 && x >= 3 && x <= 5) return oro(x - 4);
        if (y >= 10 && y <= 14 && x > 5 && x - 5 <= y - 10) return '#ffcf3f'; // ardiglione
        return null;
    }) : id === JOLLY ? pixel(34, 27, (x, y) => {
        const perla = Math.hypot(x - 17, y - 14);
        if (perla <= 5.6) return Math.hypot(x - 15, y - 12) < 1.8 ? '#ffffff' : perla > 4.4 && y > 14 ? '#c9b4e0' : '#fbeffb';
        const su = ((x - 17) / 15) ** 2 + ((y - 14) / 13) ** 2;
        if (y < 14 && su <= 1) return su > 0.8 ? '#ffe3ef' : Math.abs(Math.atan2(x - 17, 15 - y) * 5 % 1) < 0.3 ? '#d85a94' : '#f58fbb';
        const giu = ((x - 17) / 16) ** 2 + ((y - 17) / 9) ** 2;
        if (y >= 16 && giu <= 1) return giu > 0.75 && y > 21 ? '#a83a70' : Math.floor(x / 3) % 2 ? '#e8709f' : '#d85a94';
        return null;
    }) : Pesca.sprite(PesciStore.specie(id));

    async function apri({ dove = document.body, chiusa = () => {} } = {}) {
        if (aperto) return;
        aperto = true;
        const el = document.createElement('dialog');
        el.className = 'pesca slot';
        el.setAttribute('aria-label', 'Sala slot');
        el.innerHTML = '<p class="p-attendi">Accendo le luci…</p>';
        dove.append(el);
        let scena = null, giro = 0; // scena: { p, puntata, ... } mentre si gioca il bonus
        const chiudi = () => {
            if (!aperto) return;
            aperto = false; partita = null;
            cancelAnimationFrame(giro);
            if (scena?.p && scena.fase !== 'pronto') incassa(scena.p); // se non è partita, la pescata resta da giocare
            removeEventListener('hashchange', chiudi); removeEventListener('pagehide', lascia); occhio.disconnect();
            el.remove(); chiusa();
        };
        const lascia = () => { if (scena?.p && scena.fase !== 'pronto') scena.pagata ??= incassa(scena.p); };
        const occhio = new ResizeObserver(() => misura()); // la tela segue lo spazio che resta
        let misura = () => {};
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi);
        addEventListener('pagehide', lascia);
        el.showModal();
        try { await Pesca.carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">La sala è chiusa. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (!el.open) return;
        const { suoni, vibra } = Pesca, fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.innerHTML = `<div class="p-testa"><h2>Sala slot</h2><button data-premi aria-label="Premi e regole">Premi</button><button data-audio></button><span class="m-monete" role="status"></span><button class="p-chiudi" aria-label="Esci dalla sala">✕</button></div>
            <div class="s-vetro"><canvas class="s-tela" role="img" aria-label="La Pescata d'Oro"></canvas><div class="s-scelte" hidden><button class="btn alt" data-basta></button><button class="btn" data-sali>Sali!</button></div><div class="s-sopra" hidden></div></div>
            <div class="s-plancia"><p class="s-msg" role="status"></p><div class="s-comandi"><div class="s-puntata" role="group" aria-label="Puntata"><button data-punta="-1" aria-label="Punta di meno">−</button><p></p><button data-punta="1" aria-label="Punta di più">+</button></div><button class="s-gira" data-gira></button></div><div class="s-barre"><p class="s-sicura"></p><button class="s-sicura s-rotta" data-rotta></button></div></div>`;
        const q = (x) => el.querySelector(x), tela = q('.s-tela'), c = tela.getContext('2d'), msg = q('.s-msg'), sopra = q('.s-sopra');
        const racconta = (cosa) => document.dispatchEvent(new CustomEvent('villaggio', { detail: ['slot', cosa] }));
        let H = 260, orologio = 0, prima = 0, fermi = [3, 9, 14, 20, 27], corsa = null, esito = null, mostrate = null, scossa = 0, vista = null, cade = null, cambiate = null, festa = null, daAprire = '', viaggio = null, lampo = 0;
        // vista: la finestra com'è diventata (onde, perle larghe, tridente); cade: da dove cadono i pesci; festa: la vincita grande
        const parti = []; // particelle: { che, x, y, vx, vy, vita, ... }

        /* ── Testi e pulsanti ── */
        const testata = (monete = PesciStore.leggi().monete) => {
            q('.m-monete').innerHTML = `<span aria-hidden="true">🪙</span> ${monete}<span hidden> monete</span>`;
            const b = q('[data-audio]'); b.textContent = suoni.muto ? '🔇' : '🔊'; b.setAttribute('aria-label', suoni.muto ? 'Accendi i suoni' : 'Spegni i suoni');
        };
        const plancia = () => {
            const s = leggi(), puntata = s.omaggi ? PUNTATE[0] : s.puntata, i = PUNTATE.indexOf(puntata), via = Boolean(corsa) || Boolean(scena);
            q('.s-puntata p').innerHTML = s.omaggi ? `<small>Oggi gratis</small><b>${s.omaggi} ${s.omaggi === 1 ? 'giro' : 'giri'}</b>` : `<small>Puntata</small><b>🪙 ${puntata}</b>`;
            q('[data-punta="-1"]').disabled = via || s.omaggi > 0 || i === 0;
            q('[data-punta="1"]').disabled = via || s.omaggi > 0 || i === PUNTATE.length - 1;
            const b = q('[data-gira]'); b.textContent = corsa ? 'FERMA' : 'GIRA'; b.disabled = Boolean(scena) || corsa?.fretta === true;
            const resta = GARANZIA - s.attesa;
            const nome = Mari.BONUS[mareDi(s.mare).bonus], dopo = Mari.MARI[Mari.quanti(s.miglia)], prima = Mari.MARI[Mari.quanti(s.miglia) - 1];
            q('.s-sicura').innerHTML = `<i style="--v:${s.attesa / GARANZIA * 100}%"></i><span>${resta === 1 ? 'Bonus al prossimo giro!' : `Bonus sicuro entro ${resta} giri`}</span>`;
            q('.s-sicura').title = nome;
            q('.s-rotta').innerHTML = `<i style="--v:${dopo ? (s.miglia - prima.soglia) / (dopo.soglia - prima.soglia) * 100 : 100}%"></i><span>🧭 ${dopo ? `${dopo.borgo} fra ${dopo.soglia - s.miglia} miglia` : 'Scegli il mare'}</span>`;
            q('.s-rotta').setAttribute('aria-label', `La rotta: scegli il mare.${dopo ? ` ${dopo.borgo} si apre fra ${dopo.soglia - s.miglia} miglia` : ''}`);
            q('.s-rotta').disabled = via;
            el.dataset.mare = s.mare;
        };
        const dici = (testo, tono = '') => { msg.textContent = testo; msg.dataset.tono = tono; };

        /* ── Un giro ── */
        /** Fa partire i rulli verso `verso`; quando sono tutti fermi chiama `dopo`. */
        const avvia = (verso, griglia, dopo) => {
            let durata = fermo ? 0.25 : 0.85, ami = 0;
            const rulli = verso.map((f, i) => {
                const attesa = ami >= 2 && !fermo; // due ami già usciti: questo rullo si fa aspettare
                durata += fermo ? 0.05 : attesa ? 1.15 : 0.27;
                ami += griglia[i].filter((s) => s === AMO).length;
                const n = RULLI[i].length, da = fermi[i];
                return { da, strada: ((da - f) % n + n) % n + n * (attesa ? 2 : 1), durata, attesa, fermo: false };
            });
            corsa = { t: 0, rulli, verso, griglia, dopo, fretta: false };
            mostrate = vista = cade = cambiate = null;
            suoni.nota(150, 0.12, { a: 320, forma: 'triangle', volume: 0.06 }); vibra(15);
        };
        const gira = () => {
            if (scena || viaggio) return;
            if (festa) { finisciFesta(); return; }
            if (corsa) { corsa.fretta = true; plancia(); return; }
            const saldo = PesciStore.leggi().monete, r = gioca();
            if (!r.ok) { dici(r.motivo, 'rosso'); return; }
            esito = r; if (r.aperto) daAprire = r.aperto;
            testata(saldo - (r.omaggio ? 0 : r.puntata));
            dici('');
            avvia(r.fermi, r.griglia, () => { corsa.n = -1; avanti(); });
            plancia();
        };
        const muovi = (s) => {
            corsa.t += s;
            if (corsa.n !== undefined) { if ((corsa.resta -= s * (corsa.fretta ? 2.5 : 1)) <= 0) avanti(); return; }
            corsa.rulli.forEach((r, i) => {
                if (r.fermo) return;
                if (corsa.fretta) r.durata = Math.min(r.durata, corsa.t + 0.12 + i * 0.03);
                const k = stringi(corsa.t / r.durata);
                fermi[i] = r.da - r.strada * (k < 1 ? 1 - (1 - k) ** 2.4 : 1);
                if (k < 1) return;
                r.fermo = true; r.colpo = corsa.t; fermi[i] = corsa.verso[i];
                const amo = corsa.griglia[i].includes(AMO);
                if (amo) { const n = corsa.griglia.slice(0, i + 1).flat().filter((x) => x === AMO).length; suoni.campanella(660 * 2 ** (n * 4 / 12), 0.6, 0.05); vibra(30); scintille(i, corsa.griglia[i].indexOf(AMO), 14); } else suoni.nota(130, 0.07, { a: 80, forma: 'triangle', volume: 0.08 });
            });
            if (corsa.rulli.every((r) => r.fermo) && corsa.t > corsa.rulli.at(-1).colpo + 0.18) corsa.dopo();
        };
        const accendi = (vincite, puntata) => { mostrate = vincite.length ? { t: 0, puntata, vincite, celle: new Set(vincite.flatMap((v) => LINEE[v.linea].slice(0, v.quanti).map((y, x) => `${x},${y}`))) } : null; };
        /** Rulli fermi: si vedono uno dopo l'altro i passi del giro (perle che si allargano, tridente, onde). */
        const avanti = () => {
            const passi = esito.passi, x = passi[corsa.n], y = passi[corsa.n + 1];
            if (!y) { arrivo(); return; }
            if (corsa.n < 0 && !y.che) { corsa.n = 0; if (passi.length === 1) { accendi(y.vincite, esito.puntata); arrivo(); return; } accendi(y.vincite, esito.puntata); corsa.resta = 0.95; corda(0); return; }
            if (y.che === 'onda') {
                // Chi ha vinto scoppia; gli altri scendono e dall'alto ne arrivano di nuovi.
                if (!corsa.via) { corsa.via = true; for (const q of mostrate.celle) { const [i, r] = q.split(',').map(Number); scintille(i, r, 7); } cade = { via: mostrate.celle, t: 0 }; mostrate = null; corsa.resta = 0.16; suoni.spruzzo(0.15, 0.05); return; }
                corsa.via = false;
                const da = y.griglia.map((col, i) => { const n = [0, 1, 2].filter((r) => cade.via.has(`${i},${r}`)).length, resta = [0, 1, 2].filter((r) => !cade.via.has(`${i},${r}`)); return col.map((_, r) => (r < n ? n : r - resta[r - n])); });
                corsa.n += 1; vista = y.griglia; cade = { t: 0, da }; mostrate = null; corsa.per = y.vincite.length ? y.per : 0; corsa.resta = y.vincite.length ? 1.15 : 0.45; corsa.accende = y.vincite;
                return;
            }
            // Perle larghe o tridente: prima si vede la finestra com'era, poi cambia.
            if (!corsa.pronta) { corsa.pronta = true; corsa.resta = y.che === 'tridente' ? 0.75 : 0.2; if (y.che === 'tridente') { cambiate = { t: 0, celle: [], gigante: true }; suoni.nota(70, 0.7, { a: 130, forma: 'triangle', volume: 0.1 }); } return; }
            corsa.n += 1;
            const prima = esito.griglia, celle = y.griglia.flatMap((col, i) => col.flatMap((s, r) => (s !== prima[i][r] ? [`${i},${r}`] : [])));
            vista = y.griglia; cambiate = { t: 0, celle, gigante: y.che === 'tridente' };
            for (const q of celle) { const [i, r] = q.split(',').map(Number); scintille(i, r, 9); }
            [0, 5, 9, 12].forEach((n, i) => suoni.campanella(587 * 2 ** (n / 12), 0.5, 0.04, i * 0.06)); vibra([30, 30, 60]); if (y.che === 'tridente') { scossa = 1; lampo = 0.6; }
            corsa.resta = 0.55; corsa.accende = y.vincite;
        };
        const corda = (n) => [0, 4, 7].forEach((x, i) => suoni.campanella(523 * 2 ** ((x + n * 3) / 12), 0.45, 0.04, i * 0.07));
        const arrivo = () => {
            const r = esito;
            corsa = null; testata();
            if (r.passi.length === 1) accendi(r.vincite, r.puntata);
            const livello = r.volte >= 10 ? FESTE.find(([v]) => r.volte >= v)[1] : '';
            if (r.vinte) {
                const bella = r.volte > 1; // se torna meno di quanto si è puntato non si fa festa
                dici(`+${r.vinte} 🪙`, bella ? 'buono' : '');
                if (livello) { inizioFesta(livello, r.vinte, r.volte, dopoGiro); plancia(); return; }
                if (bella) { corda(0); vibra(30); } else suoni.campanella(660, 0.2, 0.025);
            } else dici('');
            dopoGiro();
        };
        /** Finita la vincita: bonus, mare nuovo o si torna a girare. */
        const dopoGiro = () => {
            const r = esito;
            if (r.bonus) {
                dici(r.naturale ? 'Tre ami d\'oro!' : 'Bonus sicuro!', 'buono');
                [0, 7, 12, 19, 24].forEach((n, i) => suoni.campanella(392 * 2 ** (n / 12), 0.8, 0.05, i * 0.1)); vibra([60, 40, 60, 40, 160]);
                scena = { fase: 'attesa' };
                setTimeout(() => { if (el.isConnected) preparaBonus(); }, r.vinte && r.volte < 10 ? 1900 : 1300);
            } else if (daAprire) { scena = { fase: 'attesa' }; setTimeout(() => { if (el.isConnected) mostraMareNuovo(); }, r.vinte && r.volte < 10 ? 1200 : 500); }
            plancia();
        };
        const inizioFesta = (titolo, monete, volte, dopo) => {
            festa = { t: 0, titolo, monete, dopo, durata: fermo ? 1.6 : volte >= 25 ? 4.6 : 3.2 };
            [0, 4, 7, 12, 16, 19, 24, 28].slice(0, volte >= 25 ? 8 : 6).forEach((n, i) => suoni.campanella(523 * 2 ** (n / 12), 0.6, 0.05, i * 0.09)); vibra([40, 40, 40, 40, 160]);
            if (!fermo) for (let i = 0; i < (volte >= 25 ? 130 : 70); i++) parti.push({ che: 'moneta', x: caso(0, LARGO), y: caso(volte >= 25 ? -420 : -200, -10), vx: caso(-10, 10), vy: caso(60, 140), g: 130, vita: 4.5, giro: caso(0, 6) });
        };
        const finisciFesta = () => { const { dopo } = festa; festa = null; parti.length = 0; dopo(); };

        /* ── La rotta: mappa dei mari, mare nuovo, viaggio ── */
        const carta = (m, i, s) => {
            const chiuso = s.miglia < m.soglia, qui = m.id === s.mare;
            return `<li class="${chiuso ? 'chiuso' : ''}"><button data-mare="${m.id}" ${chiuso ? 'disabled' : ''} aria-pressed="${qui}"><i style="background-image:url(assets/pesca-${m.id}.png?v=f4cf9786)">${chiuso ? '🔒' : ''}</i><span><b>${m.borgo}</b><small>${chiuso ? `Si apre a ${m.soglia} miglia` : m.regola}</small><em>${Mari.BONUS[m.bonus]}</em></span></button></li>`;
        };
        const mostraRotta = () => {
            const s = leggi();
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello s-mappa"><h3>La rotta</h3><p>Hai fatto <b>${s.miglia} miglia</b>. Ogni giro ne vale una, un bonus ${Mari.MIGLIA.bonus}.</p><ol>${Mari.MARI.map((m, i) => carta(m, i, s)).join('')}</ol><button class="btn" data-ok>Resto qui</button></div>`;
            sopra.scrollTop = 0; sopra.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
        };
        const mostraMareNuovo = () => {
            const m = mareDi(daAprire); daAprire = ''; scena = null; mostrate = null;
            [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => suoni.campanella(440 * 2 ** (n / 12), 0.7, 0.05, i * 0.11)); vibra([40, 40, 40, 40, 200]);
            for (let i = 0; i < 8; i++) stelle(caso(20, LARGO - 20), caso(10, H * 0.5), ['#ffe15a', '#8ff0ff', '#ff9be0'][i % 3], 14);
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello s-nuovo" data-tema="${m.id}"><i style="background-image:url(assets/pesca-${m.id}.png?v=f4cf9786)"></i><p>Mare nuovo</p><h3>${m.borgo}</h3><p>${m.regola}</p><p><b>${Mari.BONUS[m.bonus]}.</b> ${m.premio}</p><button class="btn" data-mare="${m.id}">Salpa per ${m.borgo}</button><button class="btn alt" data-ok>Più tardi</button></div>`;
            plancia(); q('.s-nuovo [data-mare]').focus({ preventScroll: true });
        };
        const salpa = (id) => {
            sopra.hidden = true;
            if (id === leggi().mare) { q('[data-gira]').focus({ preventScroll: true }); return; }
            viaggio = { t: 0, verso: id }; mostrate = null; vista = null;
            suoni.tuffo(); suoni.spruzzo(0.8, 0.06); vibra([30, 60, 30]);
            racconta('salpa');
        };
        const arrivaMare = () => { const s = leggi(); s.mare = viaggio.verso; salva(s); viaggio.fatto = true; plancia(); dici(`${mareDi(s.mare).borgo}: ${Mari.BONUS[mareDi(s.mare).bonus]} con tre ami d'oro`); };

        /* ── Bonus ── */
        const preparaBonus = () => {
            const s = leggi();
            if (s.tipo === 'pescata') { preparaPescata(); return; }
            const spiega = s.tipo === 'burrasca' ? { regole: [`<b>${Mari.GIRI} giri</b> gratis nella tempesta.`, '<b>Le prime tre perle</b> restano ferme fino alla fine.', '<b>Ogni due giri</b> le vincite salgono: ×2, poi ×3.'], via: 'Affronta il mare', nuovo: () => Mari.burrasca(Math.random, Slot.motore) } : scene[s.tipo];
            scena = { tipo: s.tipo, p: spiega.nuovo(), puntata: s.bonus, fase: 'pronto', t: 0, n: undefined };
            parti.length = 0; mostrate = vista = null;
            el.classList.add('pescata'); q('.p-testa h2').textContent = Mari.BONUS[s.tipo];
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello"><h3>${Mari.BONUS[s.tipo]}</h3><ul>${spiega.regole.map((x) => `<li>${x}</li>`).join('')}</ul><button class="btn" data-comincia>${spiega.via}</button></div>`;
            misura(); plancia(); q('[data-comincia]').focus({ preventScroll: true });
        };
        const comincia = () => {
            sopra.hidden = true; scena.fase = 'gioca'; scena.t = 0; suoni.tuffo(); vibra(40); racconta(Mari.BONUS[scena.tipo].toLowerCase());
            if (scena.tipo === 'burrasca') { scena.ferme = []; scena.totale = 0; scena.n = -1; giroBurrasca(); }
            tasti();
        };
        const tasti = () => {
            const si = scena?.tipo === 'scalinata' && scena.fase === 'gioca' && scena.p.fase === 'gioca', b = q('[data-basta]');
            q('.s-scelte').hidden = !si;
            if (si) { b.textContent = `Mi fermo: ${Math.round(scena.p.volte * scena.puntata)} 🪙`; b.disabled = Boolean(scena.mossa) || !scena.p.salite; q('[data-sali]').focus({ preventScroll: true }); }
        };
        const giroBurrasca = () => {
            scena.n += 1; const g = scena.p.giri[scena.n];
            if (!g) { corsa = null; mostrate = null; scena.finita = scena.t; return; }
            if (g.per > (scena.per ?? 1)) { lampo = 1; scossa = 1; suoni.nota(60, 0.9, { a: 40, forma: 'sawtooth', volume: 0.06 }); }
            scena.per = g.per;
            avvia(g.fermi, g.griglia, () => {
                vista = g.griglia; const fretta = corsa.fretta; corsa = null; scena.ferme = g.ferme; scena.totale = g.totale;
                for (const q2 of g.nuove) { const [i, r] = q2.split(',').map(Number); scintille(i, r, 18); suoni.campanella(784, 0.5, 0.05); vibra(40); lampo = Math.max(lampo, 0.5); }
                if (g.volte) { accendi(g.vincite.map((v) => ({ ...v, volte: v.volte * g.per })), scena.puntata); corda(g.per); }
                scena.attesa = (g.volte ? 1.5 : 0.55) * (fretta ? 0.5 : 1);
            });
        };
        const nomeScena = { burrasca: { esito: (p) => ['Mare domato!', `${Mari.GIRI} giri, ${p.giri.at(-1).ferme.length} ${p.giri.at(-1).ferme.length === 1 ? 'perla ferma' : 'perle ferme'}`] } };
        const fineBonus = () => {
            if (scena.fase !== 'gioca') return;
            const { p, tipo, pagata } = scena, monete = pagata ?? incassa(p), [titolo, sotto] = (scene[tipo] ?? nomeScena[tipo]).esito(p);
            scena.fase = 'conto'; corsa = null; mostrate = null; testata(); tasti();
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello"><h3>${titolo}</h3><p class="s-totale">+${monete} 🪙</p><p>${sotto}</p><button class="btn" data-rulli>Torna ai rulli</button></div>`;
            suoni.preso(); vibra([40, 40, 120]); if (!fermo) for (let i = 0; i < 40; i++) parti.push({ che: 'moneta', x: caso(0, LARGO), y: caso(-180, -10), vx: caso(-10, 10), vy: caso(60, 140), g: 130, vita: 4, giro: caso(0, 6) });
            q('[data-rulli]').focus({ preventScroll: true });
        };

        /* ── La Grande Pescata ── */
        const preparaPescata = () => {
            const s = leggi();
            scena = { tipo: 'pescata', p: nuovaPescata(), puntata: s.bonus, fase: 'pronto', t: 0, cam: 0, scia: [], volo: [], conto: 0, lampo: 0 };
            parti.length = 0; mostrate = null;
            el.classList.add('pescata');
            q('.p-testa h2').textContent = 'La Grande Pescata';
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello"><h3>La Grande Pescata</h3><ul><li><b>Giù</b> trascina il dito e schiva le meduse: alla seconda si risale.</li><li><b>In fondo</b> c'è un forziere.</li><li><b>Su</b> passa sopra i pesci per prenderli. Più scendi, più valgono.</li></ul><button class="btn" data-lancia>Lancia l'amo</button></div>`;
            misura(); plancia();
            q('[data-lancia]').focus({ preventScroll: true });
        };
        const lancia = () => { sopra.hidden = true; scena.fase = 'gioca'; scena.t = 0; suoni.tuffo(); vibra(40); racconta('grande pescata'); tuffo(LARGO / 2, 0, 16); };
        const FATTI = {
            perla: (v) => { scena.scala = (scena.scala ?? 0) + 1; suoni.campanella(784 * 2 ** ((scena.scala % 8) * 2 / 12), 0.4, 0.04); vibra(10); stelle(v.x, v.y, '#ffe3f4', 8); },
            medusa: (v) => { suoni.nota(420, 0.35, { a: 70, forma: 'sawtooth', volume: 0.06 }); vibra([50, 30, 80]); scossa = 1; scena.lampo = 1; stelle(v.x, v.y, '#ff9be0', 16); },
            tesoro: () => { scena.aperto = scena.t; [0, 4, 7, 11, 14, 19, 23].forEach((n, i) => suoni.campanella(523 * 2 ** (n / 12), 0.9, 0.05, 0.25 + i * 0.08)); vibra([40, 60, 40, 60, 40, 60, 200]); },
            su: () => { suoni.strappo(1); },
            preso: ({ o, x, y }) => {
                const n = scena.p.presi.length; o.quando = scena.t;
                suoni.campanella((o.oro ? 1047 : 440) * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12 + (Math.floor(n / 5) % 3) * 0.5), 0.35, 0.045); vibra(o.oro ? [20, 20, 60] : 12);
                stelle(x, y, o.oro ? '#ffe15a' : '#d8fbff', o.oro ? 18 : 7);
                parti.push({ che: 'testo', x, y: y - 8, vx: 0, vy: -26, g: 0, vita: 0.9, testo: `+${Math.round(o.vale * scena.puntata)}`, oro: o.oro });
            },
            fine: () => {
                // I pesci saltano fuori dall'acqua uno dopo l'altro e diventano monete.
                const presi = scena.p.presi;
                scena.fase = 'aria'; scena.t = 0;
                const passo = Math.min(0.16, 2.6 / Math.max(1, presi.length));
                scena.volo = presi.map((o, i) => ({ o, via: 0.15 + i * passo, x: scena.p.x, vx: caso(-62, 62), vy: -caso(190, 262), giro: caso(-7, 7), scoppio: caso(0.72, 1) }));
                scena.durata = 1.7 + presi.length * passo;
                suoni.tuffo(); tuffo(scena.p.x, 0, 30); scossa = 0.8;
            }
        };
        const fatti = () => { for (const v of scena.p.eventi.splice(0)) FATTI[v.che](v); };
        const finePescata = () => {
            const { p, pagata } = scena, vecchio = leggi().record, monete = pagata ?? incassa(p);
            scena.fase = 'conto'; testata();
            const oro = p.presi.filter((o) => o.oro).length;
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello"><h3>${p.tesoro ? 'Forziere trovato!' : p.presi.length > 14 ? 'Rete piena!' : 'Bella pescata!'}</h3><p class="s-totale">+${monete} 🪙</p><p>${p.presi.length === 1 ? '1 pesce' : `${p.presi.length} pesci`}${oro ? `, ${oro} d'oro` : ''} · ${Math.round(p.giu / 10)} metri</p>${monete > vecchio && vecchio ? '<p><b>È il tuo record!</b></p>' : ''}<button class="btn" data-rulli>Torna ai rulli</button></div>`;
            suoni.preso(); vibra([40, 40, 120]);
            q('[data-rulli]').focus({ preventScroll: true });
        };
        const tornaRulli = () => { scena = null; parti.length = 0; vista = null; el.classList.remove('pescata'); sopra.hidden = true; q('.p-testa h2').textContent = 'Sala slot'; dici(''); misura(); plancia(); if (daAprire) mostraMareNuovo(); else q('[data-gira]').focus({ preventScroll: true }); };

        /* ── Particelle: le stesse per rulli e pescata ── */
        const stelle = (x, y, colore, n) => { for (let i = 0; i < (fermo ? n / 3 : n); i++) { const a = caso(0, 6.28), v = caso(20, 95); parti.push({ che: 'stella', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, vita: caso(0.35, 0.8), colore }); } };
        const tuffo = (x, y, n) => { for (let i = 0; i < n; i++) parti.push({ che: 'goccia', x: x + caso(-9, 9), y, vx: caso(-55, 55), vy: -caso(50, 170), g: 300, vita: 1.1, colore: i % 3 ? '#bff0ff' : '#ffffff' }); };
        const muoviParti = (s) => { for (let i = parti.length - 1; i >= 0; i--) { const p = parti[i]; p.vita -= s; p.vy += p.g * s; p.x += p.vx * s; p.y += p.vy * s; if (p.che === 'stella') { p.vx *= 1 - 2 * s; p.vy *= 1 - 2 * s; } if (p.vita <= 0) parti.splice(i, 1); } };
        const moneta = (x, y, giro) => { const l = Math.max(1, Math.abs(Math.cos(giro)) * 5); for (const [k, h, col, via] of [[l + 1, 6, SCURO, 0], [l, 5, '#d08a12', 0], [l * 0.85, 4.3, '#ffd24a', -0.4], [l * 0.4, 2.2, '#fff3b0', -0.8]]) { c.fillStyle = col; c.beginPath(); c.ellipse(x + via, y + via, k, h, 0, 0, 6.3); c.fill(); } };
        const scritta = (testo, x, y, grande, colore, bordo = SCURO) => { c.font = `800 ${grande}px "Plus Jakarta Sans", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = grande / 4; c.strokeStyle = bordo; c.strokeText(testo, x, y); c.fillStyle = colore; c.fillText(testo, x, y); };
        const disegnaParti = () => { for (const p of parti) { c.globalAlpha = stringi(p.vita * 3); if (p.che === 'moneta') moneta(p.x, p.y, p.giro + orologio * 7); else if (p.che === 'testo') scritta(p.testo, p.x, p.y, p.oro ? 16 : 12, p.oro ? '#ffe15a' : '#fff'); else { const l = p.che === 'goccia' ? 2 : p.vita > 0.3 ? 2 : 1; c.fillStyle = p.colore; c.fillRect(p.x - l / 2, p.y - l / 2, l, l); if (p.che === 'stella' && p.vita > 0.35) { c.fillRect(p.x - 2, p.y - 0.5, 4, 1); c.fillRect(p.x - 0.5, p.y - 2, 1, 4); } } } c.globalAlpha = 1; };
        const luce = (x, y, r, colore, forza = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${colore},${forza})`); g.addColorStop(1, `rgba(${colore},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
        const sfuma = (y0, y1, ...colori) => { const g = c.createLinearGradient(0, y0, 0, y1); colori.forEach((k, i) => g.addColorStop(i / (colori.length - 1), k)); return g; };

        /* ── La macchinetta ── */
        const CX = 7, CW = 45.2; // bordo e larghezza di un rullo
        const quadro = () => { const ch = Math.floor(stringi((H - 66) / 3, 34, 64)), alto = ch * 3, y = H - alto - 12; return { ch, alto, y }; };
        const scintille = (i, riga, n) => { const { ch, y } = quadro(); stelle(CX + CW * (i + 0.5), y + ch * (riga + 0.5), '#ffe15a', n); };
        const banco = [['boga', 0.5, 13, 0], ['orata', 0.75, 9, 2], ['triglia', 0.6, 17, 4]]; // pesci che passano nell'acqua dell'insegna: specie, altezza, velocità, sfasamento
        // Il panorama del borgo con la luce del suo mare, tinto una volta sola
        const foto = {}, tinti = {}, figure = { mare: (id) => foto[id] ??= Object.assign(new Image(), { src: `assets/pesca-${id}.png?v=f4cf9786` }), gigante: Object.assign(new Image(), { src: 'assets/simbolo-gigante.png?v=f4cf9786' }), chicco: Object.assign(new Image(), { src: 'assets/chicco.png?v=f4cf9786' }) };
        const panorama = (id) => {
            if (tinti[id]) return tinti[id];
            const im = figure.mare(id); if (!im.complete || !im.naturalWidth) return null;
            const t = Object.assign(document.createElement('canvas'), { width: 360, height: 220 }), k = t.getContext('2d'); k.drawImage(im, 0, 0);
            const g = k.createLinearGradient(0, 0, 0, 220); TEMI[id].tinta.forEach((x, i, v) => g.addColorStop(i / (v.length - 1), x)); k.globalCompositeOperation = 'multiply'; k.fillStyle = g; k.fillRect(0, 0, 360, 220);
            return tinti[id] = t;
        };
        // Ombra di un simbolo, per staccarlo dalla casella
        const ombre = {}, ombra = (id) => ombre[id] ??= (() => { const im = immagine(id), t = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), k = t.getContext('2d'); k.drawImage(im, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#1b1430'; k.fillRect(0, 0, t.width, t.height); return t; })();
        const lumini = Array.from({ length: 70 }, (_, i) => { const a = Math.sin((i + 1) * 91.7) * 9973, b = Math.sin((i + 1) * 37.3) * 7919, x = (a - Math.floor(a)) * 250; return [x, 96 + (b - Math.floor(b)) * 108 + Math.max(0, x - 190) * 0.9, ['255,214,110', '255,240,190', '120,210,255', '255,150,150'][i % 4]]; }).filter(([, y]) => y < 208);
        const oro = (y0, y1) => sfuma(y0, y1, '#fff6c8', '#ffd35a', '#c98512', '#ffe08a', '#a8650e');
        const insegna = (mare, cima, s) => {
            const o = orologio, tema = TEMI[mare], acqua = Math.min(26, cima * 0.2), riva = cima - acqua, im = panorama(mare), dx = -18 + Math.sin(o * 0.09) * 16, dy = riva - 216;
            c.fillStyle = tema.tinta[1]; c.fillRect(0, 0, LARGO, cima);
            if (im) { if (dy > 0) c.drawImage(im, 0, 0, 360, 1, dx, 0, 360, dy + 1); c.drawImage(im, dx, dy); }
            if (mare === 'riomaggiore') { luce(196, riva - 26, 78, '255,226,140', 0.95); c.fillStyle = '#fff0b0'; c.beginPath(); c.arc(196, riva - 20, 13, 0, 6.3); c.fill(); }
            if (mare === 'manarola') {
                for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * Math.abs(Math.sin(o * 1.3 + i * 2))})`; c.fillRect((i * 53) % LARGO, (i * 31) % Math.max(20, riva - 60), 1, 1); }
                luce(208, 34, 46, '220,235,255', 0.75); c.fillStyle = '#f4f8ff'; c.beginPath(); c.arc(208, 34, 11, 0, 6.3); c.fill(); c.fillStyle = tema.tinta[0]; c.beginPath(); c.arc(203, 31, 9, 0, 6.3); c.fill();
                lumini.forEach(([x, y, k], i) => { const a = 0.55 + 0.45 * Math.sin(o * (1.2 + i % 4 * 0.5) + i * 1.7); if (dy + y < 0 || dy + y > riva) return; if (i % 3 === 0) luce(dx + x, dy + y, 9, k, a * 0.7); c.fillStyle = `rgba(${k},${a})`; c.fillRect(dx + x - 1, dy + y - 1, 2, 2); });
            }
            if (mare === 'corniglia') for (let i = 0; i < 9; i++) { const y = (o * (9 + i % 3 * 4) + i * 41) % (cima + 10), x = (i * 61 + Math.sin(o + i) * 14 + o * 6) % (LARGO + 20) - 10; c.fillStyle = i % 2 ? '#7fc24a' : '#d98a3a'; c.fillRect(x, y, 4, 2); c.fillRect(x + 1, y - 1, 2, 4); }
            if (mare === 'monterosso') { luce(40, 14, 80, '255,245,190', 0.8); const g = figure.gigante, z = stringi(riva / 200, 0.3, 0.64); if (g.complete && g.naturalWidth) c.drawImage(g, LARGO - 144 * z + 4, riva + 3 - 152 * z, 144 * z, 152 * z); }
            // Acqua con i pesci e la schiuma
            const mosso = mare === 'vernazza' ? 3.2 : 1.5;
            c.fillStyle = sfuma(riva, cima, ...tema.acqua); c.fillRect(0, riva, LARGO, acqua);
            c.save(); c.beginPath(); c.rect(0, riva + 2, LARGO, acqua - 2); c.clip(); c.globalAlpha = 0.6; for (const [id, dove, v, via] of banco) c.drawImage(immagine(id), Math.round(LARGO + 50 - ((o * v + via * 60) % (LARGO + 120))), Math.round(riva + acqua * dove - 10 + Math.sin(o * 1.3 + via) * 2)); c.restore();
            c.fillStyle = '#e8fbffd0'; for (let x = 0; x < LARGO; x += 3) c.fillRect(x, riva - mosso + Math.sin(x * 0.07 + o * 2.2) * mosso, 3.2, mosso);
            if (mare === 'vernazza') {
                c.strokeStyle = '#cfe4f580'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 46; i++) { const x = (i * 37 + o * -70) % (LARGO + 40), y = (i * 29 + o * 230) % (cima + 20) - 10, q = x < -20 ? x + LARGO + 40 : x; c.moveTo(q, y); c.lineTo(q - 3, y + 9); } c.stroke();
                if (!fermo && Math.random() < s * 0.12) lampo = Math.max(lampo, 0.55);
                if (lampo > 0.25) { c.strokeStyle = '#f4faff'; c.lineWidth = 2; c.beginPath(); let x = 176; c.moveTo(x, 0); for (let y = 10, i = 0; y < riva; y += 11, i++) { x += [9, -13, 6, 10, -15][i % 5]; c.lineTo(x, y); } c.stroke(); }
            }
        };
        const titolone = (righe, cima, g) => {
            c.font = `700 ${g}px Fraunces, Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
            righe.forEach((testo, i) => { const yy = cima * (righe.length === 1 && cima > 96 && !scena ? 0.17 : 0.36) + (i - (righe.length - 1) / 2) * g * 1.04 + Math.sin(orologio * 1.6 + i) * 1.2; c.lineWidth = g * 0.34; c.strokeStyle = SCURO; c.strokeText(testo, LARGO / 2, yy + g * 0.07); c.lineWidth = g * 0.13; c.strokeStyle = '#a8500e'; c.strokeText(testo, LARGO / 2, yy + g * 0.02); c.fillStyle = sfuma(yy - g / 2, yy + g / 2, '#fffbe0', '#ffd34a', '#f0962a'); c.fillText(testo, LARGO / 2, yy); });
        };
        const disegnaMacchina = (dt) => {
            const { ch, alto, y } = quadro(), o = orologio, cima = y - 11, mare = scena?.tipo === 'burrasca' ? 'vernazza' : leggiMare(), tema = TEMI[mare], tempesta = scena?.tipo === 'burrasca' && scena.fase === 'gioca' ? scena : null;
            if (lampo > 0) lampo = Math.max(0, lampo - dt * 1.8);
            c.save(); c.beginPath(); c.rect(0, 0, LARGO, cima); c.clip();
            insegna(mare, cima, dt);
            luce(LARGO / 2, cima * 0.42, 110, tema.lume, 0.28 + 0.06 * Math.sin(o * 3));
            if (tempesta) {
                titolone([`×${tempesta.per ?? 1}`], cima * 0.92, Math.min(54, cima * 0.4));
                scritta(`Giro ${Math.min(Mari.GIRI, tempesta.n + 1)} di ${Mari.GIRI}`, LARGO / 2, 14, 13, '#fff'); scritta(`🪙 ${Math.round(Math.max(Mari.MINIMO, tempesta.totale) * tempesta.puntata)}`, LARGO / 2, cima - 16, 19, '#ffe15a');
            } else { const righe = mareDi(mare).insegna, due = cima > 96; titolone(due ? righe : [righe.join(' ')], cima, due ? Math.min(32, cima * 0.205) : Math.min(23, cima * 0.4)); }
            c.restore();
            // Mobile, con le lampadine che si rincorrono
            c.fillStyle = SCURO; c.fillRect(0, cima - 1.5, LARGO, H); c.fillStyle = sfuma(cima, H, tema.mobile[0], tema.mobile[1]); c.fillRect(0, cima, LARGO, H - cima); c.fillStyle = '#ffffff40'; c.fillRect(0, cima, LARGO, 1);
            c.fillStyle = SCURO; c.beginPath(); c.roundRect(CX - 5.5, y - 5.5, CW * 5 + 11, alto + 11, 7); c.fill(); c.fillStyle = oro(y - 5, y + alto + 5); c.beginPath(); c.roundRect(CX - 4.5, y - 4.5, CW * 5 + 9, alto + 9, 6); c.fill(); c.fillStyle = '#fffbe0b0'; c.fillRect(CX - 1, y - 4, CW * 5 + 2, 1);
            const veloce = corsa ? 9 : mostrate || festa ? 7 : 2.5; let i0 = 0;
            for (let x = 9; x < LARGO - 4; x += 11.1) for (const yy of [cima + 3, H - 3.5]) { const su = (Math.floor(i0++ / 2) + Math.floor(o * veloce)) % 3 === 0; if (su) luce(x, yy, 8, tema.lume, 0.7); c.fillStyle = su ? '#fffbe0' : `rgba(${tema.lume},.35)`; c.fillRect(x - 1.5, yy - 1.5, 3, 3); }
            // Rulli
            c.fillStyle = SCURO; c.fillRect(CX - 1.5, y - 1.5, CW * 5 + 3, alto + 3);
            c.save(); c.beginPath(); c.rect(CX, y, CW * 5, alto); c.clip();
            const ferma = (i, k) => tempesta?.ferme.includes(`${i},${k}`);
            for (let i = 0; i < 5; i++) {
                const x = CX + CW * i, r = corsa?.n === undefined ? corsa?.rulli[i] : null, corre = r && !r.fermo, veloci = corre && corsa.t / r.durata < 0.72, base = Math.floor(fermi[i]), resto = vista ? 0 : fermi[i] - base;
                const colpo = r?.fermo ? Math.sin(stringi((corsa.t - r.colpo) / 0.18) * Math.PI) * 4 : 0; // il rullo si assesta
                for (let k = 0; k < (vista ? 3 : 4); k++) {
                    const qui = `${i},${k}`; let s = vista ? vista[i][k] : simbolo(i, base + k);
                    if (tempesta && !vista) { const n = RULLI[i].length, q2 = r ? (((base + k - corsa.verso[i]) % n) + n) % n : 9; s = r && q2 < 3 && corsa.t / r.durata > 0.5 ? corsa.griglia[i][q2] : s === AMO ? 'acciuga' : s === JOLLY ? 'tordo' : s; }
                    const giu = cade?.da ? -cade.da[i][k] * ch * (1 - stringi(cade.t / 0.32)) ** 2 : 0;
                    const yy = y + (k - resto) * ch + colpo + giu, vince = mostrate?.celle.has(qui), spento = mostrate && !vince, [su, sotto] = CASELLE[s];
                    if (cade?.via?.has(qui)) { c.fillStyle = '#fff'; c.globalAlpha = 1 - stringi(cade.t / 0.16); c.fillRect(x, yy, CW, ch); c.globalAlpha = 1; continue; }
                    c.fillStyle = sfuma(yy, yy + ch, su, sotto); c.beginPath(); c.roundRect(x + 1, yy + 1, CW - 2, ch - 2, 5); c.fill();
                    c.fillStyle = '#ffffff66'; c.beginPath(); c.roundRect(x + 3, yy + 2.5, CW - 6, ch * 0.3, 4); c.fill(); c.fillStyle = '#1b143022'; c.beginPath(); c.roundRect(x + 1, yy + ch - 6, CW - 2, 5, 4); c.fill();
                    if (s === AMO) luce(x + CW / 2, yy + ch / 2, 24, '255,214,90', 0.45 + 0.2 * Math.sin(o * 5 + i)); else if (s === JOLLY) luce(x + CW / 2, yy + ch / 2, 24, '255,255,255', 0.35 + 0.2 * Math.sin(o * 4 + i));
                    if (vince) { c.save(); c.beginPath(); c.rect(x + 1, yy + 1, CW - 2, ch - 2); c.clip(); c.translate(x + CW / 2, yy + ch / 2); c.rotate(o * 1.4); c.fillStyle = '#fffbe08c'; for (let a = 0; a < 8; a++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -46); c.lineTo(7, -46); c.fill(); } c.restore(); }
                    const im = immagine(s), nuova = cambiate?.celle.includes(qui) ? 0.7 * Math.max(0, 1 - cambiate.t * 3) : 0, z = (vince ? 1.1 + 0.09 * Math.sin(o * 9 + i) : 1) + nuova, w = im.width * z, h = im.height * z, dx = x + (CW - w) / 2, dy = yy + (ch - h) / 2;
                    if (veloci) { c.globalAlpha = 0.35; c.drawImage(im, dx, dy - 7, w, h + 14); c.globalAlpha = 0.7; } else { c.globalAlpha = 0.28; c.drawImage(ombra(s), dx + 1.5, dy + 3, w, h); c.globalAlpha = 1; }
                    c.drawImage(im, dx, dy, w, h); c.globalAlpha = 1;
                    if (spento) { c.fillStyle = '#1b1430a0'; c.fillRect(x, yy, CW, ch); }
                    if (vince) { c.lineWidth = 2.5; c.strokeStyle = Math.sin(o * 9) > 0 ? '#fffbe0' : '#ffb52e'; c.beginPath(); c.roundRect(x + 2, yy + 2, CW - 4, ch - 4, 5); c.stroke(); }
                }
                if (tempesta) for (let k = 0; k < 3; k++) if (ferma(i, k)) { // la perla ferma sta sopra al rullo che gira
                    const yy = y + k * ch, im = immagine(JOLLY); if (!mostrate) { c.fillStyle = sfuma(yy, yy + ch, ...CASELLE[JOLLY]); c.beginPath(); c.roundRect(x + 1, yy + 1, CW - 2, ch - 2, 5); c.fill(); luce(x + CW / 2, yy + ch / 2, 26, '255,255,255', 0.5 + 0.2 * Math.sin(o * 4 + k)); c.drawImage(im, x + (CW - im.width) / 2, yy + (ch - im.height) / 2); }
                    c.lineWidth = 3; c.strokeStyle = '#ffd34a'; c.beginPath(); c.roundRect(x + 2, yy + 2, CW - 4, ch - 4, 5); c.stroke();
                }
                if (corre && r.attesa && corsa.rulli[i - 1].fermo) { luce(x + CW / 2, y + alto / 2, 70, '255,225,90', 0.35); c.lineWidth = 3; c.strokeStyle = `rgba(255,225,90,${0.6 + 0.4 * Math.sin(o * 14)})`; c.strokeRect(x + 1.5, y + 1.5, CW - 3, alto - 3); }
                if (i) { c.fillStyle = '#7a4a0c'; c.fillRect(x - 0.9, y, 1.8, alto); c.fillStyle = '#ffd97a'; c.fillRect(x - 0.4, y, 0.8, alto); }
            }
            c.fillStyle = sfuma(y, y + alto, '#1b1430aa', '#1b143000', '#1b143000', '#1b143000', '#1b1430aa'); c.fillRect(CX, y, CW * 5, alto); // il vetro è curvo
            const riflesso = (o % 7) * 160 - 60; if (!corsa && !mostrate && riflesso < 340) { c.fillStyle = '#ffffff30'; c.beginPath(); c.moveTo(riflesso, y); c.lineTo(riflesso + 22, y); c.lineTo(riflesso - 28, y + alto); c.lineTo(riflesso - 50, y + alto); c.fill(); }
            if (mostrate) { // una linea vincente alla volta
                const v = mostrate.vincite[Math.floor(mostrate.t / 0.9) % mostrate.vincite.length], punti = LINEE[v.linea].slice(0, v.quanti).map((r, i) => [CX + CW * (i + 0.5), y + ch * (r + 0.5)]);
                for (const [l, k] of [[6, SCURO], [3.4, '#ff9a2e'], [1.6, '#fffbe0']]) { c.lineWidth = l; c.strokeStyle = k; c.lineJoin = c.lineCap = 'round'; c.beginPath(); punti.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); }
                const [a, b] = punti.at(-1); scritta(`+${Math.round(v.volte * mostrate.puntata)}`, a, b, 17, '#fff');
            }
            c.restore();
            if (cade) { cade.t += dt; if (cade.da && cade.t > 0.34 && corsa?.accende) { accendi(corsa.accende, esito.puntata); if (corsa.accende.length) { corda(corsa.n); vibra(25); } corsa.accende = null; } }
            if (cambiate) { cambiate.t += dt; if (!cambiate.gigante || cambiate.celle.length) if (cambiate.t > 0.3 && corsa?.accende) { accendi(corsa.accende, esito.puntata); corsa.accende = null; } }
            if (corsa?.per > 1 && mostrate) scritta(`Onda ×${corsa.per}`, LARGO / 2, y - 4, 22, '#8ff0ff');
            if (cambiate?.gigante && cambiate.t < 1.1) { // il Gigante si affaccia sui rulli
                const g = figure.gigante, t = cambiate.celle.length ? 1 - stringi((cambiate.t - 0.4) * 2) : stringi(cambiate.t * 2.4), z = 1.05; if (g.complete && g.naturalWidth && t > 0) { c.save(); c.beginPath(); c.rect(0, 0, LARGO, y + alto); c.clip(); c.globalAlpha = Math.min(1, t * 1.5); luce(LARGO / 2, y + alto / 2, 130, '255,236,140', 0.8 * t); c.drawImage(g, LARGO / 2 - 72 * z, y + alto - 152 * z * t, 144 * z, 152 * z); c.restore(); scritta('Il Gigante!', LARGO / 2, y + 14, 22, '#ffe15a'); }
            }
            if (lampo > 0) { c.fillStyle = `rgba(235,245,255,${lampo * 0.5})`; c.fillRect(0, 0, LARGO, tempesta || corsa ? H : cima); }
        };
        /** Vincita grande: raggi, titolo e monete che si contano. Si salta toccando. */
        const disegnaFesta = (s) => {
            festa.t += s; const o = orologio, k = stringi(festa.t * 4), y = H * 0.44;
            c.fillStyle = `rgba(20,12,40,${0.72 * k})`; c.fillRect(0, 0, LARGO, H);
            c.save(); c.translate(LARGO / 2, y); c.rotate(o * 0.35); const g = c.createRadialGradient(0, 0, 10, 0, 0, 230); g.addColorStop(0, 'rgba(255,214,90,.75)'); g.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = g; for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-26, -260); c.lineTo(26, -260); c.fill(); } c.restore();
            const z = k < 1 ? k * 1.25 : 1 + 0.03 * Math.sin(o * 6); c.save(); c.translate(LARGO / 2, y - 26); c.scale(z, z); c.font = '700 35px Fraunces, Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 11; c.strokeStyle = SCURO; c.strokeText(festa.titolo, 0, 2); c.fillStyle = sfuma(-18, 18, '#fffbe0', '#ffd34a', '#f0962a'); c.fillText(festa.titolo, 0, 0); c.restore();
            scritta(`+${Math.round(festa.monete * stringi(festa.t / (festa.durata * 0.55)) ** 0.8)}`, LARGO / 2, y + 26, 42, '#fff');
            if (festa.t > festa.durata) finisciFesta();
        };
        /** Si cambia mare: un'onda copre tutto e quando si ritira il borgo è un altro. */
        const disegnaViaggio = (s) => {
            viaggio.t += s * (fermo ? 3 : 1); const t = viaggio.t / 0.75, su = t < 1 ? 1 - (1 - t) ** 2 : 1 - stringi(t - 1.15) ** 2, y = H - (H + 30) * su;
            const onda2 = (x, f) => y + Math.sin(x * 0.05 + orologio * 5 + f) * 7; for (const [col, f, d] of [['#9fe8ff', 0, -9], ['#2c9cc0', 1, 0], ['#14608f', 2, 14]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H + 9); for (let x = 0; x <= LARGO; x += 5) c.lineTo(x, onda2(x, f) + d); c.lineTo(LARGO, H + 9); c.fill(); }
            if (t > 1 && !viaggio.fatto) arrivaMare();
            if (t > 0.6 && t < 1.5) scritta(mareDi(viaggio.verso).borgo, LARGO / 2, H * 0.45, 30, '#fffbe0');
            if (t > 2.15) { viaggio = null; plancia(); q('[data-gira]').focus({ preventScroll: true }); }
        };
        let mareOra = leggi().mare; const leggiMare = () => { if (viaggio?.fatto) mareOra = viaggio.verso; return mareOra; };
        const scene = {};
        /* ── Il mare della pescata ── */
        const ACQUA = [[0, [64, 178, 196]], [300, [26, 126, 168]], [700, [18, 88, 140]], [1200, [34, 56, 116]], [1700, [26, 28, 78]], [2400, [10, 10, 38]]];
        const acqua = (y) => { const i = Math.max(1, ACQUA.findIndex(([d]) => d >= y)), [a, da] = ACQUA[i - 1], [b, al] = ACQUA[i] ?? ACQUA.at(-1), k = stringi((y - a) / (b - a || 1)); return `rgb(${da.map((v, j) => Math.round(v + (al[j] - v) * k)).join()})`; };
        const sasso = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
        const roccia = (y, lato) => 9 + 7 * Math.sin(y * 0.021 + lato * 2) + 5 * Math.sin(y * 0.053 + lato) + sasso(Math.floor(y / 8) + lato * 900) * 5;
        const buio = document.createElement('canvas'), cb = buio.getContext('2d');
        // Case di un borgo sulla scogliera, sempre uguali
        const case_ = Array.from({ length: 13 }, (_, i) => ({ x: 146 + (i % 5) * 19 + (i > 4 ? 8 : 0) + (i > 9 ? 12 : 0), y: -20 - Math.floor(i / 5) * 19 - (i % 5) * 5, w: 17, h: 24 + sasso(i) * 8, k: ['#e8735a', '#f2b05e', '#e9d08a', '#d98fa0', '#f0c9a0'][Math.floor(sasso(i + 40) * 5)] }));
        const cielo = () => {
            c.fillStyle = sfuma(-H * 0.75, 0, '#2a1f5c', '#8a3f7c', '#f0785a', '#ffd27a'); c.fillRect(0, -H, LARGO, H);
            for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * Math.abs(Math.sin(orologio * 1.5 + i))})`; c.fillRect(sasso(i) * LARGO, -H * 0.42 - sasso(i + 50) * H * 0.4, 1, 1); }
            luce(62, -12, 90, '255,236,170', 0.8); c.fillStyle = '#fff4c8'; c.beginPath(); c.arc(62, -10, 17, 0, 6.3); c.fill();
            c.fillStyle = '#5a3a5c'; c.beginPath(); c.moveTo(128, 2); for (let x = 128; x <= LARGO; x += 6) c.lineTo(x, -8 - (x - 128) * 0.62 - sasso(x) * 6); c.lineTo(LARGO, 2); c.fill();
            for (const h of [...case_].reverse()) { c.fillStyle = SCURO; c.fillRect(h.x - 1, h.y - h.h - 1, h.w + 2, h.h + 2); c.fillStyle = h.k; c.fillRect(h.x, h.y - h.h, h.w, h.h); c.fillStyle = '#8f3a3a'; c.fillRect(h.x - 1, h.y - h.h - 1, h.w + 2, 4); for (const a of [3, 10]) for (const b of [8, 17]) { c.fillStyle = sasso(h.x + a + b) > 0.35 ? '#fff0a8' : '#5a4a6c'; c.fillRect(h.x + a, h.y - h.h + b, 4, 5); } }
        };
        const onda = (x) => Math.sin(x * 0.06 + orologio * 2) * 1.6 + Math.sin(x * 0.023 - orologio * 1.3) * 1.6;
        // Gozzo di profilo: prua a destra, bordo chiaro, riga azzurra
        const gozzo = pixel(76, 22, (x, y) => {
            const alto = 5 - Math.round(5 * ((x - 38) / 38) ** 2 * (x > 38 ? 1.25 : 0.8)) + 1, fondo = 21 - Math.round(9 * Math.abs((x - 36) / 40) ** 3);
            if (x > 72 && y < 3 && x < 75) return '#fffaf0';
            if (y < alto || y > fondo || x < 1 + (y - alto) * 0.35 || x > 75 - (y - alto) * 0.75) return null;
            return y < alto + 2 ? '#fffaf0' : y < alto + 4 ? '#2f7fb0' : y > fondo - 3 ? '#8f2430' : (y - alto) % 4 === 3 ? '#b5352f' : '#d8463c';
        });
        const { chicco } = figure;
        const disegnaBarca = () => { const x = LARGO / 2, y = onda(x), a = Math.sin(orologio * 1.4) * 0.05; c.save(); c.translate(x, y); c.rotate(a); c.drawImage(gozzo, -39, -13); luce(30, -26, 26, '255,236,150', 0.9); c.fillStyle = SCURO; c.fillRect(29, -24, 2, 15); if (chicco.complete && chicco.naturalWidth) { c.imageSmoothingEnabled = true; c.save(); c.beginPath(); c.rect(-40, -60, 80, 53); c.clip(); c.drawImage(chicco, -24, -39, 38, 38 * chicco.naturalHeight / chicco.naturalWidth); c.restore(); c.imageSmoothingEnabled = false; } c.fillStyle = '#fff6c0'; c.fillRect(27, -28, 6, 6); c.restore(); };
        const medusa = (m, x) => {
            const batte = Math.sin(orologio * 4 + m.f), r = 11 + batte * 1.4, y = m.y;
            luce(x, y, 30, '255,120,220', 0.5);
            for (let i = -2; i <= 2; i++) for (let k = 0; k < 6; k++) { c.fillStyle = `rgba(255,170,235,${0.85 - k * 0.12})`; c.fillRect(Math.round(x + i * 4 + Math.sin(orologio * 5 + k * 0.8 + i) * 2), y + 3 + k * 3, 2, 3); }
            for (let k = -9; k <= 3; k++) { const l = r * Math.sqrt(Math.max(0, 1 - (k / 9.5) ** 2)); c.fillStyle = k < -5 ? '#ffd9f6' : k < 0 ? '#ff8fdc' : '#d94fb4'; c.fillRect(Math.round(x - l), y + k, Math.round(l * 2), 1.2); }
            c.fillStyle = '#fff'; c.fillRect(x - 5, y - 6, 3, 2);
        };
        /** Versione dorata dello stesso disegno. */
        const dorato = {};
        const immagineOro = (id) => dorato[id] ??= (() => { const im = immagine(id), t = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), k = t.getContext('2d'); k.drawImage(im, 0, 0); k.globalCompositeOperation = 'source-atop'; k.globalAlpha = 0.62; k.fillStyle = '#ffc21f'; k.fillRect(0, 0, t.width, t.height); return t; })();
        const nuota = (o, x, y, verso, angolo = 0) => { if (o.oro) luce(x, y, 30, '255,214,80', 0.55); const im = o.oro ? immagineOro(o.id) : immagine(o.id); c.save(); c.translate(x, y); c.rotate(angolo); c.scale(verso, 1); c.drawImage(im, -im.width / 2, -im.height / 2); c.restore(); if (o.oro && Math.sin(orologio * 6 + o.f) > 0.4) { c.fillStyle = '#fff'; c.fillRect(x - 9, y - 8, 1, 5); c.fillRect(x - 11, y - 6, 5, 1); } };
        const pallina = pixel(10, 10, (x, y) => { const d = Math.hypot(x - 4.5, y - 4.5); return d > 5 ? null : Math.hypot(x - 3, y - 3) < 1.5 ? '#ffffff' : d > 3.6 && x + y > 9 ? '#c9b4e0' : '#fbeffb'; });
        const forziere = (x, y, quanto, raggi = true) => {
            if (quanto > 0 && !raggi) luce(x, y - 14, 44, '255,220,110', 0.7 * quanto);
            if (quanto > 0 && raggi) { const raggio = c.createRadialGradient(x, y - 14, 10, x, y - 14, 255); raggio.addColorStop(0, `rgba(255,214,90,${0.4 * quanto})`); raggio.addColorStop(1, 'rgba(255,214,90,0)'); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.3 + Math.sin(orologio + i) * 0.06; c.fillStyle = raggio; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + Math.cos(a - 0.07) * 260, y + Math.sin(a - 0.07) * 260); c.lineTo(x + Math.cos(a + 0.07) * 260, y + Math.sin(a + 0.07) * 260); c.fill(); } c.restore(); luce(x, y - 14, 80, '255,220,110', 0.8 * quanto); }
            c.fillStyle = SCURO; c.fillRect(x - 23, y - 17, 46, 19); c.fillStyle = '#8a4f24'; c.fillRect(x - 22, y - 16, 44, 17); c.fillStyle = '#b8743a'; c.fillRect(x - 22, y - 16, 44, 3);
            c.fillStyle = '#ffcf3f'; for (const a of [-22, -2, 18]) c.fillRect(x + a, y - 16, 4, 17);
            if (quanto > 0) { for (let i = 0; i < 11; i++) { c.fillStyle = i % 3 ? '#ffd24a' : '#fff3b0'; c.fillRect(x - 19 + i * 3.6, y - 19 - (i * 7 % 5), 4, 5); } }
            const su = 13 * quanto; c.fillStyle = SCURO; c.fillRect(x - 24, y - 28 - su, 48, 12); c.fillStyle = '#a05f2c'; c.fillRect(x - 23, y - 27 - su, 46, 10); c.fillStyle = '#ffcf3f'; for (const a of [-23, -2, 19]) c.fillRect(x + a, y - 27 - su, 4, 10); if (!quanto) { c.fillStyle = '#fff3b0'; c.fillRect(x - 3, y - 19, 6, 6); }
        };
        const arredi = (da, a) => { // coralli, posidonia, un relitto e luci dell'abisso, sempre negli stessi posti
            for (let n = Math.floor(da / 46); n <= a / 46; n++) {
                const y = n * 46 + 20, lato = n % 2, x = lato ? LARGO - roccia(y, 1) : roccia(y, 0), v = lato ? -1 : 1, z = Math.floor(y / ZONA);
                if (y < 70 || y > FONDO - 40) continue;
                if (z === 0) for (let i = 0; i < 5; i++) for (let k = 0; k < 7; k++) { c.fillStyle = k > 4 ? '#8fd05a' : '#3f9a5a'; c.fillRect(x + v * (i * 3 - 4) + Math.sin(orologio * 1.6 + k * 0.5 + i) * k * 0.5, y - k * 4 - i % 2 * 3, 2, 4); }
                else if (z === 1) { const k = ['#ff7a6a', '#ffb052', '#e86ab0'][n % 3]; c.fillStyle = k; for (const [a2, b, w, h] of [[0, -4, 12, 4], [3, -13, 3, 10], [9, -18, 3, 15], [6, -9, 8, 3], [13, -12, 3, 8]]) c.fillRect(v > 0 ? x + a2 - 3 : x - a2 - w + 3, y + b, w, h); }
                else if (z === 2) { c.fillStyle = '#7a6cb8'; for (let i = 0; i < 4; i++) { c.fillRect(v > 0 ? x + i * 4 - 3 : x - i * 4, y - 14 + i * 3, 3, 14 - i * 3); c.fillRect(v > 0 ? x + i * 4 - 4 : x - i * 4 - 1, y - 16 + i * 3, 5, 2); } }
                else { luce(x + v * 8, y, 16, n % 3 ? '90,240,220' : '190,130,255', 0.6 + 0.3 * Math.sin(orologio * 2 + n)); c.fillStyle = n % 3 ? '#a8fff0' : '#e0c4ff'; for (let i = 0; i < 4; i++) c.fillRect(x + v * (3 + i * 3), y - 5 + (i * 5) % 9, 2, 2); }
            }
        };
        const relitto = () => { const x = 176, y = 1350; c.save(); c.translate(x, y); c.rotate(-0.22); c.fillStyle = '#16183f'; c.beginPath(); c.moveTo(-70, -16); c.lineTo(66, -22); c.lineTo(48, 16); c.lineTo(-48, 18); c.fill(); c.fillRect(-20, -78, 5, 64); c.fillRect(22, -58, 4, 40); c.fillRect(-38, -62, 42, 3); c.fillStyle = '#26295c'; for (let i = 0; i < 6; i++) c.fillRect(-46 + i * 17, -8, 7, 7); c.fillStyle = '#ffd97a66'; c.fillRect(-12, -8, 7, 7); c.restore(); };
        const disegnaPescata = (s) => {
            const { p } = scena, o = orologio;
            // Telecamera: scendendo si guarda sotto l'amo, salendo sopra; in superficie si vede il cielo.
            const vuole = scena.fase === 'pronto' ? -H * 0.6 : scena.fase !== 'gioca' ? -H * 0.72 : p.fase === 'giu' && !p.pausa ? Math.max(p.y - H * 0.34, -H * 0.6) : p.pausa && p.tesoro ? p.y - H * 0.62 : p.y - H * 0.66;
            scena.cam += (vuole - scena.cam) * Math.min(1, s * (scena.t < 0.05 && scena.fase === 'pronto' ? 1000 : 4.5));
            const cam = scena.cam, giu = cam + H;
            c.save(); c.translate(0, -cam);
            if (cam < 4) cielo();
            const cima = Math.max(0, cam); c.fillStyle = sfuma(cima, giu, ...[0, 0.25, 0.5, 0.75, 1].map((k) => acqua(cima + (giu - cima) * k))); c.fillRect(0, cima, LARGO, giu - cima + 1);
            if (cam < 520) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = 10 + i * 46 + Math.sin(o * 0.35 + i * 1.7) * 14, g = sfuma(0, 520, 'rgba(255,240,180,.17)', 'rgba(255,240,180,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 20, 0); c.lineTo(x - 50, 520); c.lineTo(x - 110, 520); c.fill(); } c.restore(); }
            for (let n = Math.floor(cam / 30); n <= giu / 30; n++) if (n > 0) { const x = sasso(n) * LARGO + Math.sin(o + n) * 5; c.fillStyle = n * 30 > 1700 ? '#8ff0e0aa' : '#ffffff40'; c.fillRect(x, n * 30 + Math.sin(o * 0.7 + n) * 6, n % 3 ? 1 : 2, n % 3 ? 1 : 2); }
            if (cam < 1450 && giu > 1240) relitto();
            // Rocce ai lati, a blocchi
            for (let y = Math.max(8, Math.floor(cam / 4) * 4); y < Math.min(giu, FONDO + 30); y += 4) for (const lato of [0, 1]) { const l = Math.round(roccia(y, lato) * stringi(y / 60)), x = lato ? LARGO - l : 0, buia = y / FONDO; c.fillStyle = `rgb(${Math.round(66 - 46 * buia)},${Math.round(62 - 46 * buia)},${Math.round(84 - 36 * buia)})`; c.fillRect(x, y, l, 4.3); c.fillStyle = `rgba(190,220,235,${0.3 - 0.2 * buia})`; c.fillRect(lato ? x : l - 2, y, 2, 4.3); }
            arredi(cam - 40, giu + 40);
            if (giu > FONDO - 40) { c.fillStyle = '#1d1a48'; c.fillRect(0, FONDO + 26, LARGO, 400); for (let x = 0; x < LARGO; x += 4) { c.fillStyle = '#3a3474'; c.fillRect(x, FONDO + 24 - Math.sin(x * 0.05) * 4, 4.3, 8); } forziere(LARGO / 2, FONDO + 25, p.tesoro ? stringi((scena.t - scena.aperto) * 2.5) : 0); }
            const sale = p.fase !== 'giu' || p.pausa > 0;
            if (!sale) for (const x of p.perle) if (!x.presa && x.y > cam - 10 && x.y < giu + 10) { luce(x.x, x.y, 14, '255,220,245', 0.6); c.drawImage(pallina, x.x - 6, x.y - 6 + Math.sin(o * 3 + x.y) * 1.5); }
            c.globalAlpha = sale ? 1 : 0.55; // scendendo i pesci non si prendono: restano sullo sfondo
            for (const x of p.pesci) if (!x.preso && x.y > cam - 30 && x.y < giu + 30) { const qui = doveNuota(x, p.t); nuota(x, qui, x.y + Math.sin(o * 2 + x.f) * 2, Math.cos(x.w * p.t + x.f) * x.w > 0 ? -1 : 1); }
            c.globalAlpha = 1;
            if (!sale) for (const m of p.meduse) if (m.y > cam - 30 && m.y < giu + 30) medusa(m, doveNuota(m, p.t));
            if (scena.fase === 'gioca') {
                scena.scia.unshift([p.x, p.y]); if (scena.scia.length > 90) scena.scia.pop();
                c.strokeStyle = '#ffffffb0'; c.lineWidth = 1; c.beginPath(); c.moveTo(LARGO / 2, Math.min(0, cam)); c.quadraticCurveTo(LARGO / 2 + (p.x - LARGO / 2) * 0.3, Math.max(cam - 40, p.y - 120), p.x, p.y - 12); c.stroke();
                // I pesci presi seguono l'amo a grappolo
                p.presi.slice(-16).reverse().forEach((x, i) => { const [a, b] = scena.scia[Math.min(scena.scia.length - 1, 2 + i * 3)] ?? [p.x, p.y], k = stringi((scena.t - x.quando) * 5); nuota({ ...x, oro: x.oro }, a + Math.sin(o * 9 + i * 1.7) * 4 + (i % 3 - 1) * 9 * k, Math.max(b, p.y) + 16 + i * 4 * k, 1, Math.PI / 2 + Math.sin(o * 11 + i) * 0.22); });
                if (p.presi.length === 0 && Math.random() < s * 14) parti.push({ che: 'goccia', x: p.x + caso(-4, 4), y: p.y - 10, vx: caso(-5, 5), vy: -caso(15, 35), g: 0, vita: 0.9, colore: '#d8fbffb0' });
            }
            // Nell'abisso resta solo la luce dell'amo, più quella di chi brilla da sé
            const notte = stringi((cam + H / 2 - 1050) / 900) * 0.8;
            if (notte > 0.02 && scena.fase === 'gioca') {
                const w = 120, h = Math.ceil(H / 2); if (buio.width !== w || buio.height !== h) { buio.width = w; buio.height = h; }
                cb.globalCompositeOperation = 'source-over'; cb.clearRect(0, 0, w, h); cb.fillStyle = `rgba(6,4,28,${notte})`; cb.fillRect(0, 0, w, h); cb.globalCompositeOperation = 'destination-out';
                const buco = (x, y, r, f) => { const X = x / 2, Y = (y - cam) / 2, R = r / 2, g = cb.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(0,0,0,${f})`); g.addColorStop(0.5, `rgba(0,0,0,${f * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)'); cb.fillStyle = g; cb.fillRect(X - R, Y - R, R * 2, R * 2); };
                buco(p.x, p.y, 125, 1);
                if (!sale) for (const m of p.meduse) if (m.y > cam - 40 && m.y < giu + 40) buco(doveNuota(m, p.t), m.y, 42, 0.9);
                for (const x of p.pesci) if (!x.preso && x.y > cam - 40 && x.y < giu + 40) buco(doveNuota(x, p.t), x.y, x.oro ? 60 : 36, x.oro ? 0.95 : 0.55);
                if (giu > FONDO - 60) buco(LARGO / 2, FONDO + 10, p.tesoro ? 260 : 80, 0.95);
                c.drawImage(buio, 0, cam, LARGO, h * 2);
            }
            if (scena.fase === 'gioca' && (!p.scudo || Math.sin(o * 40) > -0.2)) { const im = immagine(AMO); luce(p.x, p.y, 46, '255,226,140', 0.5); c.save(); c.translate(p.x, p.y); c.rotate(stringi((p.mira - p.x) / 90, -0.5, 0.5)); c.drawImage(im, -im.width / 2 - 4, -16); c.restore(); }
            // Superficie, barca e pesci in volo
            if (cam < 10) { c.fillStyle = '#d8fbffcc'; for (let x = 0; x < LARGO; x += 3) c.fillRect(x, onda(x) - 1, 3.2, 2.5); disegnaBarca(); }
            for (const v of scena.volo) if (scena.fase === 'aria' && !v.via_) {
                const t = scena.t - v.via; if (t < 0) continue;
                if (!v.uscito) { v.uscito = true; suoni.spruzzo(0.12, 0.03); tuffo(v.x, 0, 4); }
                const x = v.x + v.vx * t, y = v.vy * t + 150 * t * t;
                if (t > v.scoppio) {
                    v.via_ = true; const vale = Math.round(v.o.vale * scena.puntata); scena.conto += vale;
                    stelle(x, y, v.o.oro ? '#ffe15a' : '#fff3b0', v.o.oro ? 16 : 8); for (let i = 0; i < (fermo ? 1 : v.o.oro ? 8 : 3); i++) parti.push({ che: 'moneta', x, y, vx: caso(-50, 50), vy: caso(-90, -20), g: 260, vita: 1.3, giro: caso(0, 6) });
                    parti.push({ che: 'testo', x, y, vx: 0, vy: -20, g: 0, vita: 0.8, testo: `+${vale}`, oro: v.o.oro });
                    const n = scena.suonati = (scena.suonati ?? 0) + 1; suoni.campanella(523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][n % 8] / 12), 0.3, 0.04); vibra(10);
                } else nuota(v.o, x, y, 1, v.giro * t);
            }
            disegnaParti();
            c.restore();
            if (scena.lampo > 0) { scena.lampo -= s * 3; c.fillStyle = `rgba(255,120,220,${stringi(scena.lampo) * 0.45})`; c.fillRect(0, 0, LARGO, H); }
            // Cruscotto: raccolto, vite, profondità
            if (scena.fase === 'gioca') {
                scritta(`🪙 ${Math.round(p.volte * scena.puntata)}`, LARGO / 2, 18, 17, '#ffe15a');
                if (p.fase === 'giu') for (let i = 0; i < VITE; i++) { c.globalAlpha = i < p.vite ? 1 : 0.3; scritta(i < p.vite ? '❤️' : '🖤', 18 + i * 18, 18, 12, '#fff'); } c.globalAlpha = 1;
                scritta(`${Math.round(p.y / 10)} m`, LARGO - 26, 18, 12, '#fff');
                const h = H - 80; c.fillStyle = '#0006'; c.fillRect(LARGO - 7, 40, 4, h); c.fillStyle = '#ffe15a'; c.fillRect(LARGO - 7, 40, 4, h * p.giu / FONDO); c.fillStyle = '#fff'; c.fillRect(LARGO - 10, 38 + h * p.y / FONDO, 10, 4);
                if (scena.t < 1.6 && p.fase === 'giu') scritta('Schiva le meduse!', LARGO / 2, H * 0.72, 17, '#fff');
                if (p.pausa && p.tesoro) scritta('Il forziere!', LARGO / 2, H * 0.24, 25, '#ffe15a');
                if (p.fase === 'su') { scena.risale ??= scena.t; if (scena.t - scena.risale < 1.3) scritta('Su! Prendili tutti!', LARGO / 2, H * 0.24, 19, '#ffe15a'); }
            } else if (scena.fase === 'aria') { const base = Math.round(p.volte * scena.puntata) - Math.round(p.presi.reduce((n, x) => n + x.vale, 0) * scena.puntata); scritta(`🪙 ${Math.min(Math.round(p.volte * scena.puntata), Math.max(0, base) + scena.conto)}`, LARGO / 2, 34, 28, '#ffe15a'); }
        };

        Object.assign(scene, MariScene({ c, LARGO, SCURO, scritta, luce, sfuma, stelle, parti, immagine, forziere, moneta, suoni, vibra, fermo, figure, caso, stringi, tasti, fine: () => fineBonus(), H: () => H, ora: () => orologio, scena: () => scena, monete: (v) => Math.round(v * scena.puntata), scuoti: (n) => { scossa = n; } }));

        /* ── Ciclo ── */
        const passo = (ora) => {
            if (!aperto) return;
            giro = requestAnimationFrame(passo);
            const s = Math.min(0.05, (ora - prima) / 1000 || 0); prima = ora; orologio += s;
            c.setTransform(tela.width / LARGO, 0, 0, tela.width / LARGO, 0, 0); c.imageSmoothingEnabled = false;
            muoviParti(s);
            if (scossa > 0) { scossa = Math.max(0, scossa - s * 2.5); if (!fermo) c.translate(caso(-4, 4) * scossa, caso(-4, 4) * scossa); }
            if (scena?.p && scena.tipo !== 'pescata') {
                scena.t += s;
                if (scena.tipo === 'burrasca') {
                    if (corsa) muovi(s); else if (scena.fase === 'gioca' && !scena.finita && (scena.attesa -= s) <= 0) giroBurrasca();
                    if (mostrate) mostrate.t += s;
                    disegnaMacchina(s);
                    if (scena.finita && scena.t - scena.finita > 0.9) fineBonus();
                } else scene[scena.tipo].disegna(scena.fase === 'gioca' ? s : 0);
                disegnaParti();
            } else if (scena?.p) {
                scena.t += s;
                if (scena.fase === 'gioca') { for (let r = s; r > 0; r -= 1 / 60) avanza(scena.p, Math.min(r, 1 / 60)); fatti(); }
                disegnaPescata(s);
                if (scena.fase === 'aria' && scena.t > scena.durata) finePescata();
            } else { if (corsa) muovi(s); if (mostrate) mostrate.t += s; disegnaMacchina(s); if (festa) disegnaFesta(s); disegnaParti(); if (viaggio) disegnaViaggio(s); }
        };
        misura = () => { const r = q('.s-vetro').getBoundingClientRect(); if (!r.width) return; const largo = Math.round(Math.min(960, r.width * Math.min(2, devicePixelRatio || 1))); tela.width = largo; tela.height = Math.round(largo * r.height / r.width); H = LARGO * r.height / r.width; };

        /* ── Premi e regole ── */
        const mostraPremi = () => {
            const s = leggi(), riga = (id, testo) => `<tr><th><canvas data-s="${id}"></canvas></th>${testo}</tr>`, puntata = s.omaggi ? PUNTATE[0] : s.puntata, m = mareDi(s.mare);
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello s-premi"><h3>${m.borgo}, puntata ${puntata}</h3><table><tr><td></td><td>3</td><td>4</td><td>5</td></tr>${Object.entries(premiDi(s.mare)).reverse().map(([id, v]) => riga(id, v.map((x) => `<td>${Math.round(x * puntata)}</td>`).join(''))).join('')}${riga(JOLLY, '<td colspan="3">Vale qualsiasi pesce</td>')}${riga(AMO, `<td colspan="3">Tre: ${Mari.BONUS[m.bonus]}</td>`)}</table>
                <p>Contano ${LINEE.length} linee, da sinistra a destra. Se ne vinci più d'una, si sommano.</p><p><b>In questo mare:</b> ${m.regola}</p><p><b>${Mari.BONUS[m.bonus]}:</b> ${m.premio}</p><p>Ogni giorno ${OMAGGI} giri gratis. Si gioca solo con le monete del gioco: non si comprano e non valgono soldi veri. In media ne tornano poco più di 90 ogni 100, contando i bonus, in tutti i mari.</p><button class="btn" data-ok>Ho capito</button></div>`;
            sopra.querySelectorAll('canvas').forEach((t) => { const im = immagine(t.dataset.s); t.width = im.width; t.height = im.height; t.getContext('2d').drawImage(im, 0, 0); });
            q('[data-ok]').focus({ preventScroll: true });
        };

        el.onclick = ({ target }) => {
            const b = target.closest('button');
            if (!b) return;
            suoni.sveglia();
            const d = b.dataset;
            if (b.matches('.p-chiudi')) chiudi();
            else if ('audio' in d) { suoni.cambia(); testata(); }
            else if ('premi' in d) { if (!scena && !corsa && !festa && !viaggio) mostraPremi(); }
            else if ('rotta' in d) { if (!scena && !corsa && !festa && !viaggio) mostraRotta(); }
            else if (d.mare) salpa(d.mare);
            else if ('comincia' in d) comincia();
            else if ('sali' in d) scene.scalinata.tocca();
            else if ('basta' in d) scene.scalinata.basta();
            else if ('ok' in d) { sopra.hidden = true; q('[data-gira]').focus({ preventScroll: true }); }
            else if ('gira' in d) gira();
            else if (d.punta) { const s = leggi(); s.puntata = PUNTATE[stringi(PUNTATE.indexOf(s.puntata) + Number(d.punta), 0, PUNTATE.length - 1)]; salva(s); suoni.nota(500, 0.04, { volume: 0.02 }); plancia(); }
            else if ('lancia' in d) lancia();
            else if ('rulli' in d) tornaRulli();
        };
        // Il dito guida l'amo ovunque tocchi: conta quanto si sposta, così la mano non copre la scena.
        let dito = null;
        const gioco = () => scena?.fase === 'gioca' && scena.tipo === 'pescata';
        const vetro = q('.s-vetro');
        vetro.onpointerdown = (ev) => {
            if (ev.target.closest('button, .s-sopra')) return;
            if (festa) { finisciFesta(); return; }
            if (scena?.fase === 'gioca' && scena.tipo !== 'pescata') { suoni.sveglia(); const a = vetro.getBoundingClientRect(), z = LARGO / a.width; if (scena.tipo === 'burrasca') { if (corsa) corsa.fretta = true; } else scene[scena.tipo].tocca((ev.clientX - a.left) * z, (ev.clientY - a.top) * z); return; }
            if (!gioco()) return; vetro.setPointerCapture(ev.pointerId); dito = { x: ev.clientX, da: scena.p.mira }; };
        vetro.onpointermove = (ev) => { if (!gioco()) return; const z = LARGO / vetro.clientWidth; if (dito) scena.p.mira = stringi(dito.da + (ev.clientX - dito.x) * z * 1.35, 28, LARGO - 28); else if (ev.pointerType === 'mouse') scena.p.mira = stringi((ev.clientX - vetro.getBoundingClientRect().left) * z, 28, LARGO - 28); };
        vetro.onpointerup = vetro.onpointercancel = () => { dito = null; };
        el.onkeydown = (ev) => {
            if (scena?.fase === 'gioca' && scene[scena.tipo] && !ev.target.closest('button') && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(ev.key)) { ev.preventDefault(); if (!ev.repeat) scene[scena.tipo].tasto(ev.key); return; } const v = { ArrowLeft: -26, ArrowRight: 26 }[ev.key]; if (v && gioco()) { ev.preventDefault(); scena.p.mira = stringi(scena.p.mira + v, 28, LARGO - 28); } };

        occhio.observe(vetro);
        testata(); plancia(); misura();
        document.fonts?.load?.('700 20px Fraunces').catch(() => {});
        giro = requestAnimationFrame(passo);
        if (leggi().bonus) { preparaBonus(); } else { dici(`Tre ami d'oro: ${Mari.BONUS[mareDi(leggi().mare).bonus]}!`); q('[data-gira]').focus({ preventScroll: true }); }
        racconta('sala');
        partita = { get scena() { return scena; }, get corsa() { return corsa; }, get esito() { return esito; }, get festa() { return festa; }, get viaggio() { return viaggio; } };
    }

    return { apri, gioca, get aperto() { return aperto; }, get partita() { return partita; }, motore: { PREMI, QUANTI, LINEE, RULLI, PUNTATE, GARANZIA, OMAGGI, JOLLY, AMO, MASSIMO, simbolo, premiDi, controlla, estrai, nuovaPescata, avanza, doveNuota, FONDO, LARGO } };
})();
