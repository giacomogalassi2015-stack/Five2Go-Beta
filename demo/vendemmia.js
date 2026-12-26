'use strict';
/* La vendemmia sul trenino: Vendemmia.apri(borgo), dal cartello Sentieri. Si porta l'uva a valle sulla monorotaia delle vigne.
   Si tiene premuto per frenare e si tocca per fischiare. L'uva salta fuori dove la rotaia cambia pendenza di colpo e si va troppo forte:
   non ci sono trappole nascoste, il limite si legge dalla rotaia (`limite`). Alle piazzole si rallenta e si caricano le ceste.
   In alto le regole (si provano da node con Vendemmia.motore), sotto lo schermo. Misure in metri e secondi. */
const Vendemmia = (() => {
    const PASSO = 0.5, CARROZZE = 3, INIZIO = 30, CESTA = 5, CESTE = 6, PIAZZOLE = 4, PIENO = INIZIO + CESTA * CESTE * PIAZZOLE;
    const LENTO = 7, SCOSSA = 9.5, FISCHIO = 1.4, SENTE = 32; // velocità per caricare, quanto regge l'uva, ricarica del fischio, fin dove si sente
    // Ogni borgo ha la sua discesa: lunghezza, pendenze in gradi, quanto sono secchi i cambi, cosa succede in più.
    const LINEE = {
        riomaggiore: { nome: 'Riomaggiore', lungo: 540, piano: 7, ripido: 27, secco: 9, cinghiali: 1, stormi: 0, tempo: 72, freno: 11, cielo: 'giorno', dice: 'La discesa più dolce, per prendere la mano.' },
        manarola: { nome: 'Manarola', lungo: 600, piano: 7, ripido: 31, secco: 8, cinghiali: 2, stormi: 0, tempo: 80, freno: 11, cielo: 'tramonto', dice: 'Le vigne sono piene di cinghiali: fischia!' },
        monterosso: { nome: 'Monterosso', lungo: 640, piano: 6, ripido: 33, secco: 7.5, cinghiali: 1, stormi: 2, tempo: 86, freno: 11, cielo: 'giorno', dice: 'I gabbiani rubano l’uva: un fischio e scappano.' },
        vernazza: { nome: 'Vernazza', lungo: 640, piano: 7, ripido: 33, secco: 7.5, cinghiali: 2, stormi: 1, tempo: 88, freno: 8, cielo: 'pioggia', dice: 'Piove: la rotaia è bagnata e il freno tiene meno.' },
        corniglia: { nome: 'Corniglia', lungo: 700, piano: 6, ripido: 39, secco: 6.5, cinghiali: 2, stormi: 2, tempo: 96, freno: 11, cielo: 'notte', dice: 'La più ripida, e fa buio. Occhio ai salti!' }
    };
    const STELLE = [0.3, 0.6, 0.85]; // parte del carico pieno da portare a valle
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const liscio = (k) => k * k * (3 - 2 * k);

    /** Disegna la rotaia: a tratti di pendenza diversa, uniti da curve più o meno secche. */
    const traccia = (L, rnd) => {
        const fra = (a, b) => a + rnd() * (b - a), n = Math.ceil(L.lungo / PASSO) + 200, angoli = new Float32Array(n), xs = new Float32Array(n), ys = new Float32Array(n);
        const piazzole = Array.from({ length: PIAZZOLE }, (_, i) => ({ da: L.lungo * (0.1 + 0.2 * i) + fra(0, 18), ceste: CESTE, prese: 0 }));
        for (const p of piazzole) p.a = p.da + 17;
        const tratti = []; let s = 0, forte = false;
        const inPiazzola = (a, b) => piazzole.find((p) => b > p.da - 10 && a < p.a + 3);
        while (s < L.lungo - 34) {
            forte = !forte;
            let lungo = forte ? fra(24, 46) : fra(12, 24), gradi = forte ? fra(L.ripido * 0.7, L.ripido) : fra(L.piano - 4, L.piano + 4);
            const p = inPiazzola(s, s + lungo);
            if (p) { if (s >= p.da - 10.5) { gradi = L.piano; lungo = p.a + 4 - s; forte = false; } else lungo = p.da - 10 - s; }
            if (lungo > 0.5) tratti.push({ da: s, gradi }); s += Math.max(0.5, lungo);
        }
        tratti.push({ da: L.lungo - 34, gradi: 4 });
        for (let i = 0, k = 0; i < n; i++) {
            const qui = i * PASSO; while (tratti[k + 1] && tratti[k + 1].da <= qui) k++;
            const prima = tratti[k - 1]?.gradi ?? tratti[k].gradi, t = tratti[k], salto = Math.abs(t.gradi - prima), curva = Math.max(3, salto * L.secco / 26);
            angoli[i] = (prima + (t.gradi - prima) * liscio(stringi((qui - t.da) / curva))) * Math.PI / 180;
            if (i) { xs[i] = xs[i - 1] + Math.cos(angoli[i]) * PASSO; ys[i] = ys[i - 1] + Math.sin(angoli[i]) * PASSO; }
        }
        // Cinghiali e stormi lontani dalle piazzole e fra loro
        const occupati = [], posto = () => { for (let k = 0; k < 200; k++) { const q = fra(L.lungo * 0.14, L.lungo - 70); if (!piazzole.some((p) => q > p.da - 22 && q < p.a + 14) && !occupati.some((o) => Math.abs(o - q) < 60)) { occupati.push(q); return q; } } return null; };
        const bestie = (quante, che) => Array.from({ length: quante }, () => ({ che, s: posto(), stato: 'attesa', t: 0 })).filter((x) => x.s !== null);
        return { angoli, xs, ys, piazzole, bestie: [...bestie(L.cinghiali, 'cinghiale'), ...bestie(L.stormi, 'gabbiani')], tratti };
    };
    const leggi_ = (v, s) => { const k = stringi(s / PASSO, 0, v.length - 1.01), i = Math.floor(k); return v[i] + (v[i + 1] - v[i]) * (k - i); };
    const piega = (T, s) => Math.abs(leggi_(T.angoli, s + 0.75) - leggi_(T.angoli, s - 0.75)) / 1.5;
    /** Quanto forte si può andare senza perdere uva nei prossimi metri. */
    const limite = (p, avanti = 16) => { let k = 0; for (let d = -CARROZZE * 2.6; d < avanti; d += 0.5) k = Math.max(k, piega(p.T, p.s + d)); return Math.min(30, Math.sqrt(SCOSSA / Math.max(k, 0.0058))); };

    const nuova = (borgo, rnd = Math.random) => { const L = LINEE[borgo]; return { borgo, L, T: traccia(L, rnd), s: 8, v: 0, t: 0, kg: INIZIO, persi: 0, carico: 0, fischio: 0, fase: 'gioca', eventi: [] }; };
    const perdi = (p, kg, che) => { const via = Math.min(p.kg, kg); if (via > 0) { p.kg -= via; p.persi += via; p.eventi.push({ che, kg: via }); } };
    const fischia = (p) => {
        if (p.fase !== 'gioca' || p.fischio > 0) return false;
        p.fischio = FISCHIO; p.eventi.push({ che: 'fischio' });
        for (const b of p.T.bestie) if (['fermo', 'arriva', 'ruba'].includes(b.stato) && b.s - p.s < SENTE) { b.stato = 'via'; b.t = 0; p.eventi.push({ che: 'scappa', b }); }
        return true;
    };
    const avanza = (p, dt, frena) => {
        if (p.fase !== 'gioca') return p;
        p.t += dt; p.fischio = Math.max(0, p.fischio - dt);
        const angolo = leggi_(p.T.angoli, p.s), motore = p.v < 7 ? 4.5 : 0; // il motore fa solo partire, poi spinge la discesa
        p.a = 9.8 * Math.sin(angolo) * 0.82 + (frena ? 0 : motore) - 0.006 * p.v * p.v - 0.35 - (frena ? p.L.freno : 0);
        p.v = Math.max(0, p.v + p.a * dt); p.s += p.v * dt;
        // Scossoni, carrozza per carrozza
        let forza = 0;
        for (let i = 1; i <= CARROZZE; i++) forza = Math.max(forza, p.v * p.v * piega(p.T, p.s - i * 2.6));
        p.scossa = forza / SCOSSA;
        if (forza > SCOSSA) perdi(p, (forza - SCOSSA) * 3.4 * dt, 'scossa');
        for (const z of p.T.piazzole) if (z.prese < z.ceste && p.s > z.da && p.s < z.a && p.v < LENTO) { p.carico += dt; if (p.carico > 0.22) { p.carico = 0; z.prese += 1; p.kg += CESTA; p.eventi.push({ che: 'cesta', z }); } }
        for (const b of p.T.bestie) {
            const manca = b.s - p.s; b.t += dt;
            if (b.stato === 'attesa' && manca < 44) { b.stato = b.che === 'cinghiale' ? 'fermo' : 'arriva'; b.t = 0; p.eventi.push({ che: 'vedo', b }); }
            else if (b.stato === 'arriva' && manca < 6) { b.stato = 'ruba'; b.t = 0; }
            else if (b.stato === 'ruba') { b.s = p.s; perdi(p, 4 * dt, 'becco'); if (b.t > 6) { b.stato = 'via'; b.t = 0; } }
            else if (b.stato === 'fermo') { if (manca < 1.6) { b.stato = 'via'; b.t = 0; p.eventi.push({ che: 'botta', b }); if (p.v > 2) perdi(p, 6 + p.v * 1.1, 'urto'); p.v *= 0.2; } else if (p.v < 1 && manca < 14 && b.t > 3) { b.stato = 'via'; b.t = 0; } }
        }
        if (p.t > p.L.tempo) perdi(p, 1.5 * dt, 'caldo');
        if (p.s >= p.L.lungo) { p.fase = 'fine'; p.eventi.push({ che: 'fine' }); }
        return p;
    };
    const stelle = (kg) => STELLE.filter((x) => kg >= PIENO * x).length;

    /* ── Schermo ── */
    const L0 = 240, Z = 6.2, MEMORIA = 'five2go-vendemmia', SCURO = '#2b1f33'; // L0: larghezza della scena; Z: pixel per metro
    const TRE = 50; // monete la prima volta che un borgo arriva a tre stelle
    const CIELI = {
        giorno: { su: ['#5fb4e6', '#a9dcf0', '#ffeec4'], tinta: null, mare: ['#3fa4c4', '#1f7396'], terra: ['#7fae4a', '#5c8c3c'], muro: ['#c2b497', '#93866e'], vite: ['#4f8a3a', '#7dbb4c'] },
        tramonto: { su: ['#6a4a9c', '#e8788a', '#ffd08a'], tinta: '#ffb78a', mare: ['#c2718a', '#5a4a86'], terra: ['#a8904a', '#7c6a3c'], muro: ['#c99e80', '#8f6a5c'], vite: ['#5c7a3a', '#93a84a'] },
        pioggia: { su: ['#5c6c80', '#8a9aa8', '#b8c0c4'], tinta: '#8c9cb0', mare: ['#567888', '#34505f'], terra: ['#5f8248', '#456638'], muro: ['#8f8c86', '#63625f'], vite: ['#3c6a38', '#5f8f48'] },
        notte: { su: ['#141a48', '#2c3476', '#5c5a9c'], tinta: '#4a5aa8', mare: ['#24407a', '#142552'], terra: ['#35583f', '#264431'], muro: ['#5d6284', '#3f4362'], vite: ['#2a5438', '#417a48'] }
    };
    let aperto = false, partita = null;
    const leggi = () => { let x = {}; try { x = JSON.parse(localStorage.getItem(MEMORIA)) ?? {}; } catch { /* si riparte */ } return Object.fromEntries(Object.keys(LINEE).map((b) => [b, { kg: stringi(Math.floor(Number(x[b]?.kg)) || 0, 0, PIENO), stelle: stringi(Math.floor(Number(x[b]?.stelle)) || 0, 0, 3) }])); };
    /** Fine corsa: una moneta ogni 6 kg, più il premio la prima volta delle tre stelle. */
    const consegna = (p) => {
        const s = leggi(), kg = Math.round(p.kg), n = stelle(p.kg), prima = s[p.borgo], premio = n === 3 && prima.stelle < 3 ? TRE : 0, monete = Math.round(kg / 6) + premio;
        s[p.borgo] = { kg: Math.max(prima.kg, kg), stelle: Math.max(prima.stelle, n) };
        try { localStorage.setItem(MEMORIA, JSON.stringify(s)); } catch { /* vale solo per ora */ }
        if (monete) PesciStore.premia({ monete });
        return { kg, stelle: n, monete, premio, record: kg > prima.kg && prima.kg > 0 };
    };
    const caso = (a, b) => a + Math.random() * (b - a), sasso = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

    async function apri(borgo = 'riomaggiore', { dove = document.body, chiusa = () => {} } = {}) {
        if (aperto) return;
        if (!LINEE[borgo]) borgo = 'riomaggiore';
        aperto = true;
        const el = document.createElement('dialog'); el.className = 'pesca slot vendemmia'; el.setAttribute('aria-label', 'La vendemmia sul trenino');
        el.innerHTML = '<p class="p-attendi">Carico le ceste…</p>'; dove.append(el);
        let giro = 0, occhio = null, pausa = () => {}; const nascosto = () => { if (document.hidden) pausa(); };
        const chiudi = () => { if (!aperto) return; aperto = false; partita = null; cancelAnimationFrame(giro); occhio?.disconnect(); removeEventListener('hashchange', chiudi); removeEventListener('blur', molla); document.removeEventListener('visibilitychange', nascosto); el.remove(); chiusa(); };
        let frena = false; const molla = () => { frena = false; el.querySelector('[data-frena]')?.classList.remove('giu'); };
        el.addEventListener('close', chiudi); addEventListener('hashchange', chiudi); addEventListener('blur', molla); document.addEventListener('visibilitychange', nascosto);
        el.showModal();
        try { await Pesca.carica(); } catch (errore) {
            console.error(errore); if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">Il trenino è fermo. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>'; el.querySelector('button').onclick = chiudi; return;
        }
        if (!el.open) return;
        const { suoni, vibra } = Pesca, fermo = matchMedia('(prefers-reduced-motion: reduce)').matches, linea = LINEE[borgo], K = CIELI[linea.cielo];
        el.innerHTML = `<div class="p-testa"><h2>La vendemmia</h2><button data-audio></button><button class="p-chiudi" aria-label="Esci">✕</button></div>
            <div class="s-vetro"><canvas class="s-tela" role="img" aria-label="Il trenino dell'uva scende fra le vigne"></canvas>
            <div class="v-tasti" hidden><button class="v-comando v-fischia" data-fischia><b>Fischia</b></button><button class="v-comando v-frena" data-frena><b>Frena</b><small>tieni premuto</small></button></div><div class="s-sopra" hidden></div><p class="solo-voce" role="status"></p></div>`;
        const q = (x) => el.querySelector(x), tela = q('.s-tela'), c = tela.getContext('2d'), vetro = q('.s-vetro'), sopra = q('.s-sopra'), voce = q('.solo-voce');
        let H = 480, prima = 0, orologio = 0, resto = 0, scossa = 0, p = nuova(borgo), fase = 'pronto', clac = 0, frase = null, finita = 0, camY = null, uva = 0;
        const parti = [], ceste = [];
        const carica = (nome) => Object.assign(new Image(), { src: `assets/${nome}.png?v=f4cf9786` }), chicco = carica('chicco'), albero = carica('albero'), veduta = carica(`pesca-${borgo}`);
        const audio = () => { const b = q('[data-audio]'); b.textContent = suoni.muto ? '🔇' : '🔊'; b.setAttribute('aria-label', suoni.muto ? 'Accendi i suoni' : 'Spegni i suoni'); };
        const misura = () => { const r = vetro.getBoundingClientRect(); if (!r.width) return; const w = Math.min(r.width, r.height / 1.15); tela.style.width = w + 'px'; tela.style.left = (r.width - w) / 2 + 'px'; // schermo largo: scena al centro
            const largo = Math.round(Math.min(960, w * Math.min(2, devicePixelRatio || 1))); tela.width = largo; tela.height = Math.round(largo * r.height / w); H = L0 * r.height / w; };
        const dici = (testo, tono = '#fff', dura = 1.5) => { frase = { testo, tono, t: 0, dura }; voce.textContent = testo; };
        const raccontaVillaggio = (cosa) => document.dispatchEvent(new CustomEvent('villaggio', { detail: ['vendemmia', cosa] }));

        /* ── Punti sulla rotaia ── */
        const punto = (s) => [leggi_(p.T.xs, s) * Z, leggi_(p.T.ys, s) * Z, leggi_(p.T.angoli, s)];
        const chicchi = (x, y, n, vx = 0) => { for (let i = 0; i < (fermo ? n / 3 : n); i++) parti.push({ x: x + caso(-5, 5), y: y - caso(4, 12), vx: vx + caso(-30, 30), vy: -caso(30, 90), g: 230, vita: caso(0.6, 1.1), colore: ['#7a3fa8', '#a86ad0', '#c9d86a'][Math.floor(caso(0, 3))], r: 2 }); };
        const FATTI = {
            cesta: ({ z }) => { const [x, y] = punto(p.s - 2.6 * (1 + z.prese % CARROZZE)); ceste.push({ t: 0, da: [leggi_(p.T.xs, (z.da + z.a) / 2) * Z - 18 + z.prese * 6, leggi_(p.T.ys, (z.da + z.a) / 2) * Z - 26], a: [x, y - 12] }); suoni.campanella(440 * 2 ** ([0, 2, 4, 7, 9, 12][z.prese - 1] / 12), 0.3, 0.05); vibra(12); if (z.prese === z.ceste) dici('Piazzola vuota!', '#c9f07a', 1); },
            scossa: ({ kg }) => { uva += kg; if (uva > 0.5) { const [x, y] = punto(p.s - caso(2, 8)); chicchi(x, y - 6, Math.min(8, Math.ceil(uva * 3)), p.v * Z * 0.6); uva = 0; vibra(20); } scossa = Math.max(scossa, 0.5); if (!frase || frase.t > 0.6) dici('Piano! Perdi uva', '#ffb0a0', 0.9); },
            becco: ({ kg }) => { uva += kg; if (uva > 0.7) { const [x, y] = punto(p.s - 5); chicchi(x, y - 8, 3); uva = 0; } },
            urto: () => { const [x, y] = punto(p.s - 3); chicchi(x, y - 6, 26, 40); },
            caldo: () => { if (!p.avviso) { p.avviso = true; dici("È tardi, l'uva si scalda!", '#ffb0a0', 2); } },
            fischio: () => { suoni.nota(740, 0.16, { forma: 'triangle', volume: 0.09 }); suoni.nota(990, 0.3, { forma: 'triangle', volume: 0.09, tra: 0.14 }); vibra(25); const [x, y] = punto(p.s); for (let i = 0; i < 7; i++) parti.push({ x: x - 3, y: y - 24, vx: caso(-12, 25), vy: -caso(15, 40), g: -10, vita: caso(0.5, 1), colore: '#ffffffd0', r: 4 }); },
            vedo: ({ b }) => { dici(b.che === 'cinghiale' ? 'Un cinghiale! Fischia!' : 'Gabbiani! Fischia!', '#ffe15a', 1.6); if (b.che === 'cinghiale') suoni.nota(110, 0.25, { a: 70, forma: 'sawtooth', volume: 0.05 }); else suoni.nota(1200, 0.2, { a: 800, forma: 'triangle', volume: 0.04 }); },
            scappa: () => suoni.campanella(880, 0.4, 0.05),
            botta: () => { scossa = 1.4; suoni.nota(120, 0.4, { a: 40, forma: 'sawtooth', volume: 0.09 }); vibra([90, 40, 90]); dici('Bum! Il cinghiale!', '#ffb0a0', 1.3); },
            fine: () => { fase = 'arrivo'; finita = orologio; molla(); q('.v-tasti').hidden = true; [0, 4, 7, 12, 16].forEach((n, i) => suoni.campanella(523 * 2 ** (n / 12), 0.6, 0.05, i * 0.1)); vibra([40, 40, 40, 40, 160]); dici('Arrivati in cantina!', '#ffe15a', 2); }
        };
        const conto = () => {
            const r = consegna(p); fase = 'conto'; sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello"><h3>${['Poca uva…', 'Si fa il vino!', 'Buona vendemmia!', 'Annata da Sciacchetrà!'][r.stelle]}</h3><p class="v-stelle" role="img" aria-label="${r.stelle} stelle su 3">${[1, 2, 3].map((n) => `<i class="${n <= r.stelle ? 'si' : ''}">★</i>`).join('')}</p><p class="s-totale">${r.kg} kg</p><p>su ${PIENO} · persi ${Math.round(p.persi)} kg · ${Math.round(p.t)} secondi</p>${r.record ? '<p><b>È il tuo record!</b></p>' : ''}<p><b>+${r.monete} 🪙</b>${r.premio ? ` con il premio delle tre stelle` : ''}</p><button class="btn" data-via>Ancora</button><button class="btn alt" data-esci>Torna al borgo</button></div>`;
            suoni.preso?.(); q('[data-via]').focus({ preventScroll: true }); raccontaVillaggio(`${linea.nome}: ${r.stelle} stelle`);
        };
        const presenta = () => {
            const s = leggi()[borgo]; fase = 'pronto'; sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello"><h3>Le vigne di ${linea.nome}</h3><p>${linea.dice}</p><p class="v-vero">I trenini veri portano giù l'uva dalle vigne: sono da lavoro, non ci si sale.</p><ul><li><b>Frena</b> prima dei salti: se la velocità è rossa, l'uva vola via.</li><li><b>Alle piazzole</b> passa piano, o fermati, per caricare le ceste.</li><li><b>Fischia</b> per mandare via gli animali.</li></ul>${s.kg ? `<p>Il tuo record: <b>${s.kg} kg</b> ${'★'.repeat(s.stelle)}</p>` : ''}<button class="btn" data-via>Si parte!</button></div>`;
            q('[data-via]').focus({ preventScroll: true });
        };
        const via = () => { p = nuova(borgo); parti.length = ceste.length = 0; camY = null; frase = null; uva = 0; molla(); sopra.hidden = true; q('.v-tasti').hidden = false; fase = 'gioca'; dici('Giù verso la cantina!', '#ffe15a', 1.4); suoni.nota(740, 0.16, { forma: 'triangle', volume: 0.08 }); suoni.nota(990, 0.3, { forma: 'triangle', volume: 0.08, tra: 0.14 }); q('[data-frena]').focus({ preventScroll: true }); };

        /* ── Pittura ── */
        const scritta = (t, x, y, r, colore = '#fff', dove2 = 'center') => { c.font = `800 ${r}px "Plus Jakarta Sans", system-ui, sans-serif`; c.textAlign = dove2; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = r / 3.6; c.strokeStyle = SCURO; c.strokeText(t, x, y); c.fillStyle = colore; c.fillText(t, x, y); };
        const sfuma = (y0, y1, ...k) => { const g = c.createLinearGradient(0, y0, 0, y1); k.forEach((x, i) => g.addColorStop(i / (k.length - 1), x)); return g; };
        const luce = (x, y, r, colore, forza) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${colore},${forza})`); g.addColorStop(1, `rgba(${colore},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
        const pronta = (im) => im.complete && im.naturalWidth;
        let tinto = null;
        const panorama = () => { if (tinto || !pronta(veduta)) return tinto; const t = Object.assign(document.createElement('canvas'), { width: 360, height: 220 }), k = t.getContext('2d', { willReadFrequently: true }); k.drawImage(veduta, 0, 0);
            // Via il cielo del disegno: si parte dall'alto e si toglie tutto quello che ha i colori del cielo di destra, o è nuvola
            const im = k.getImageData(0, 0, 360, 220), d = im.data, col = (i) => (d[i] >> 2 << 12) | (d[i + 1] >> 2 << 6) | (d[i + 2] >> 2), cieli = new Set(), visti = new Uint8Array(360 * 220), pila = [];
            for (let y = 0; y < 160; y++) for (let x = 250; x < 360; x++) cieli.add(col((y * 360 + x) * 4));
            for (let x = 0; x < 360; x++) pila.push(x);
            while (pila.length) { const n = pila.pop(); if (visti[n]) continue; visti[n] = 1; const i = n * 4; if (!cieli.has(col(i)) && Math.min(d[i], d[i + 1], d[i + 2]) < 215) continue; d[i + 3] = 0; const x = n % 360; if (x) pila.push(n - 1); if (x < 359) pila.push(n + 1); if (n >= 360) pila.push(n - 360); if (n < 360 * 219) pila.push(n + 360); }
            k.putImageData(im, 0, 0); k.globalCompositeOperation = 'source-atop';
            if (K.tinta) { const pieno = Object.assign(document.createElement('canvas'), { width: 360, height: 220 }), m = pieno.getContext('2d'); m.drawImage(t, 0, 0); m.globalCompositeOperation = 'multiply'; m.fillStyle = K.tinta; m.fillRect(0, 0, 360, 220); m.globalCompositeOperation = 'destination-in'; m.drawImage(t, 0, 0); return tinto = pieno; } return tinto = t; };
        const rett = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
        /** Una fascia di vigna: gradoni piatti tenuti da muretti a secco, che seguono la rotaia. `giu`: quanto sta sotto la rotaia. */
        const fascia = (cx, cy, giu, passo, scuro, seme, para = 1) => {
            const da = Math.floor((cx * para - 30) / passo), a = Math.ceil((cx * para + L0 + 30) / passo);
            for (let i = da; i <= a; i++) {
                const X = i * passo, x = X - cx * para, sRif = trova((X + passo) / para), y = leggi_(p.T.ys, sRif) * Z + giu - cy;
                if (y > H + 10) continue;
                rett(x, y, passo + 1, H - y + 2, K.muro[scuro ? 1 : 0]);
                for (let r = 0; r < 9 && y + 9 + r * 7 < H; r++) for (let k = 0; k < passo; k += 9) { const o = (r % 2) * 4; rett(x + (k + o) % passo, y + 8 + r * 7, 8, 1, '#2b1f3340'); rett(x + (k + o) % passo, y + 8 + r * 7, 1, 7, '#2b1f3330'); if (sasso(i * 31 + r * 7 + k) > 0.8) rett(x + (k + o) % passo + 1, y + 9 + r * 7, 6, 5, '#ffffff1c'); }
                rett(x, y, passo + 1, 4, K.terra[0]); rett(x, y + 4, passo + 1, 3, K.terra[1]); rett(x + passo - 1, y + 4, 2, H, '#2b1f3355');
                for (let k = 5; k < passo - 5; k += 13) { // viti: palo, foglie, grappolo
                    const n = sasso(i * 17 + k + seme), vento = Math.sin(orologio * 1.6 + X * 0.05 + k) * 0.8, h = 13 + n * 5;
                    rett(x + k, y - h, 2, h, '#6b4a33'); rett(x + k - 5 + vento, y - h - 2, 12, 7, K.vite[0]); rett(x + k - 3 + vento, y - h - 4, 8, 5, K.vite[1]); rett(x + k - 6 + vento, y - h + 3, 5, 5, K.vite[0]);
                    if (n > 0.35) { const col = n > 0.68 ? '#7a3fa8' : '#d3d96a'; rett(x + k + 3 + vento, y - h + 5, 4, 3, col); rett(x + k + 4 + vento, y - h + 8, 2, 3, col); }
                }
            }
        };
        /** Dalla x orizzontale alla strada percorsa. */
        const trova = (X) => { const m = X / Z, v = p.T.xs; if (m <= 0) return m; let a = 0, b = v.length - 1; while (b - a > 1) { const k = (a + b) >> 1; if (v[k] < m) a = k; else b = k; } return a * PASSO; };
        const cesta = (x, y, pieno = true) => { rett(x - 6, y - 7, 12, 8, SCURO); rett(x - 5, y - 6, 10, 6, '#c98a45'); rett(x - 5, y - 4, 10, 1, '#8f5a28'); if (pieno) { rett(x - 5, y - 9, 10, 3, '#7a3fa8'); rett(x - 3, y - 11, 6, 3, '#a86ad0'); } };
        const carrozza = (i, cx, cy) => {
            const s = p.s - i * 2.6, [X, Y, a] = punto(s), trema = p.scossa > 1 && !fermo ? caso(-1.5, 1.5) : Math.sin(orologio * 24 + i) * Math.min(0.6, p.v * 0.04);
            c.save(); c.translate(X - cx, Y - cy + trema); c.rotate(a);
            if (i) {
                const carico = stringi(p.kg / PIENO * CARROZZE - (CARROZZE - i)), alto = Math.max(p.kg > 1 ? 0.12 : 0, stringi(p.kg / PIENO + carico * 0.4)); // la prima a riempirsi è la più vicina
                for (let r = 0; r < Math.round(alto * 5); r++) for (let k = 0; k < 5 - r * 0.6; k++) { const u = (k * 7 + r * 3 + i) % 5; rett(-7 + r + k * 3, -14 - r * 2.4, 3.4, 3.4, u === 0 ? '#d3d96a' : u % 2 ? '#7a3fa8' : '#a86ad0'); }
                rett(-8, -13, 16, 9, SCURO); rett(-7, -12, 14, 7, '#d9a05a'); rett(-7, -9, 14, 1, '#a86a30'); rett(-3, -12, 1, 7, '#a86a30'); rett(3, -12, 1, 7, '#a86a30'); rett(8, -7, 3, 2, SCURO);
            } else {
                if (linea.cielo === 'notte') { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(10, 0, 120, 0); g.addColorStop(0, 'rgba(255,236,150,.55)'); g.addColorStop(1, 'rgba(255,236,150,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(10, -12); c.lineTo(125, -44); c.lineTo(125, 16); c.fill(); c.restore(); }
                if (pronta(chicco)) { c.imageSmoothingEnabled = true; c.drawImage(chicco, -15, -35, 27, 26); c.imageSmoothingEnabled = false; }
                rett(-10, -13, 21, 10, SCURO); rett(-9, -12, 19, 8, '#d8463c'); rett(-9, -12, 19, 2, '#ff8a6a'); rett(3, -19, 5, 7, SCURO); rett(4, -18, 3, 6, '#5a5a6c'); rett(8, -10, 3, 4, '#ffe15a'); rett(-9, -7, 19, 1, '#fff0c8');
            }
            for (const k of [-5, 4]) { rett(k - 1, -5, 5, 5, SCURO); rett(k, -4, 3, 3, '#8a8a9c'); }
            if (frena && i === 0 && p.v > 2 && Math.random() < 0.5) parti.push({ x: X - 4, y: Y - 1, vx: caso(-50, -10), vy: -caso(10, 40), g: 160, vita: 0.3, colore: '#ffd24a', r: 1.5 });
            c.restore();
        };
        const cinghiale = (x, y, o, corre) => { const s = corre ? Math.sin(o * 26) * 2 : Math.sin(o * 3) * 0.5; rett(x - 11, y - 14 + s * 0.3, 20, 11, SCURO); rett(x - 10, y - 13 + s * 0.3, 18, 9, '#6b4a3c'); rett(x - 9, y - 15 + s * 0.3, 14, 3, '#3f2a26'); rett(x - 17, y - 11 + s * 0.3, 8, 8, SCURO); rett(x - 16, y - 10 + s * 0.3, 7, 6, '#7d5846'); rett(x - 18, y - 7 + s * 0.3, 3, 3, '#d99a8a'); rett(x - 13, y - 9 + s * 0.3, 2, 2, '#fff'); rett(x - 16, y - 5 + s * 0.3, 1, 3, '#fff'); for (const k of [-8, -3, 2, 6]) rett(x + k, y - 4, 3, 4 + (corre ? Math.sin(o * 26 + k) * 2 : 0), SCURO); };
        const gabbiano = (x, y, o) => { const a = Math.sin(o * 12) * 5; rett(x - 4, y - 2, 9, 4, '#fff'); rett(x - 7, y - 3, 4, 3, '#fff'); rett(x - 9, y - 2, 2, 1, '#ffb52e'); c.fillStyle = '#c4ced8'; c.beginPath(); c.moveTo(x - 2, y - 1); c.lineTo(x + 2, y - 5 - a); c.lineTo(x + 4, y - 1); c.fill(); };
        const disegna = (s) => {
            const o = orologio, [tx, ty] = punto(p.s), cx = tx - 74, vuoleY = ty - H * 0.44; camY = camY === null ? vuoleY : camY + (vuoleY - camY) * Math.min(1, s * 6); const cy = camY, fatta = p.s / p.L.lungo;
            c.fillStyle = sfuma(0, H * 0.75, ...K.su); c.fillRect(0, 0, L0, H);
            // Mare e borgo: scendendo si avvicinano
            const riva = H * (0.62 - 0.2 * fatta), im = panorama();
            if (linea.cielo === 'notte') for (let i = 0; i < 40; i++) rett(sasso(i) * L0, sasso(i + 60) * riva, 1, 1, `rgba(255,255,255,${0.3 + 0.6 * Math.abs(Math.sin(o + i))})`);
            if (linea.cielo !== 'pioggia') { const [lx, ly] = [186, riva * 0.36]; luce(lx, ly, 70, linea.cielo === 'notte' ? '220,230,255' : '255,240,180', 0.7); c.fillStyle = linea.cielo === 'notte' ? '#eef2ff' : '#fff6d0'; c.beginPath(); c.arc(lx, ly, 11, 0, 6.3); c.fill(); }
            for (let i = 0; i < 4; i++) { const x = ((i * 83 - cx * 0.03 - o * 2) % 320 + 320) % 320 - 50, y = 34 + i * 23; c.fillStyle = linea.cielo === 'notte' ? '#ffffff18' : '#ffffffa8'; for (const [a, b, r] of [[0, 0, 9], [11, -4, 12], [24, 0, 9]]) { c.beginPath(); c.arc(x + a, y + b, r, 0, 6.3); c.fill(); } }
            rett(0, riva, L0, H, K.mare[1]); c.fillStyle = sfuma(riva, H, ...K.mare); c.fillRect(0, riva, L0, H - riva);
            for (let i = 0; i < 26; i++) rett((sasso(i) * 300 + o * 5 - cx * 0.05) % 260 + (cx * 0.05 > 9e9 ? 1 : 0), riva + 4 + sasso(i + 9) * (H - riva), 6 + i % 5 * 2, 1, '#ffffff40');
            if (im) { const x = Math.round(190 - fatta * 190), y = Math.round(riva - 214); for (let i = 26; i-- > 0;) c.drawImage(im, 0, 0, 8, 220, x - 8 * (i + 1), y + 6 * (i + 1), 8, 220); c.drawImage(im, x, y); } // a sinistra la collina scende a gradoni
            // Vigne dietro la rotaia, poi rotaia, trenino, vigne davanti
            fascia(cx, cy, -20, 46, true, 3);
            for (let i = Math.floor(cx / 170); i <= (cx + L0) / 170 + 1; i++) if (pronta(albero) && sasso(i + 400) > 0.45) { const X = i * 170 + 60, y = leggi_(p.T.ys, trova(X)) * Z - 18; c.drawImage(albero, Math.round(X - cx - albero.width / 2), Math.round(y - cy - albero.height + 4)); }
            fascia(cx, cy, 13, 38, false, 11);
            const s0 = Math.max(0, trova(cx - 10)), s1 = trova(cx + L0 + 20);
            for (let k = Math.floor(s0 / 4) * 4; k <= s1; k += 4) { const [x, y] = punto(k); rett(x - cx - 1, y - cy, 3, 17, SCURO); rett(x - cx, y - cy, 1, 17, '#8a8a9c'); }
            for (const [spesso, colore, giu] of [[5, SCURO, 1], [2.6, '#c9ccd8', 0.6]]) { c.strokeStyle = colore; c.lineWidth = spesso; c.lineJoin = 'round'; c.beginPath(); for (let k = s0; k <= s1; k += 0.5) { const [x, y] = punto(k); if (k === s0) c.moveTo(x - cx, y - cy + giu); else c.lineTo(x - cx, y - cy + giu); } c.stroke(); }
            c.fillStyle = SCURO; for (let k = Math.floor(s0); k <= s1; k += 0.5) { const [x, y] = punto(k); c.fillRect(x - cx, y - cy + 2.6, 1.4, 2); } // la cremagliera
            // Dove si salta: la rotaia si accende di arancio, di rosso se ora si va troppo forte
            for (let k = Math.max(s0, p.s); k <= s1; k += 0.5) { const g = piega(p.T, k); if (g < 0.028) continue; const [x, y] = punto(k), max = Math.sqrt(SCOSSA / g); rett(x - cx - 1, y - cy - 1, 4, 2, p.v > max ? '#ff4a3a' : '#ffb52e'); }
            for (const z of p.T.piazzole) if (z.a > s0 && z.da < s1) {
                const [x0, y0] = punto(z.da), [x1, y1] = punto(z.a), m = punto((z.da + z.a) / 2); c.strokeStyle = z.prese < z.ceste ? '#8fe07a' : '#ffffff60'; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x0 - cx, y0 - cy + 6); c.lineTo(x1 - cx, y1 - cy + 6); c.stroke(); c.setLineDash([]);
                const X = m[0] - cx, Y = m[1] - cy - 24; rett(X - 28, Y, 56, 3, '#8f5a28'); rett(X - 26, Y + 3, 3, 14, '#6b4a33'); rett(X + 23, Y + 3, 3, 14, '#6b4a33'); for (let k = z.prese; k < z.ceste; k++) cesta(X - 21 + k * 8.4, Y);
                if (z.prese < z.ceste) scritta('Carica: piano!', X, Y - 44, 11, '#c9f07a');
            }
            const [fx, fy] = punto(p.L.lungo + 2); if (fx - cx < L0 + 120) { const X = fx - cx, Y = fy - cy; rett(X - 6, Y - 58, 82, 60, SCURO); rett(X - 4, Y - 56, 78, 58, '#e9c48a'); rett(X - 10, Y - 66, 90, 11, SCURO); rett(X - 9, Y - 65, 88, 9, '#c9583f'); rett(X + 22, Y - 32, 28, 34, SCURO); rett(X + 24, Y - 30, 24, 32, '#7a4a2c'); for (const k of [6, 62]) { c.fillStyle = SCURO; c.beginPath(); c.arc(X + k, Y - 7, 10, 0, 6.3); c.fill(); c.fillStyle = '#b8743a'; c.beginPath(); c.arc(X + k, Y - 7, 8, 0, 6.3); c.fill(); } scritta('Cantina', X + 35, Y - 45, 11, '#ffe9b0'); }
            for (const b of p.T.bestie) {
                const [x, y] = punto(b.s); if (b.stato === 'attesa' || (b.stato === 'via' && b.t > 2)) continue;
                if (b.che === 'cinghiale') { if (b.stato === 'via') { c.save(); c.translate((x - cx) * 2 + b.t * 70, 0); c.scale(-1, 1); cinghiale(x - cx, y - cy - Math.sin(b.t * 5) * 12 - b.t * 10, o, true); c.restore(); } else { cinghiale(x - cx, y - cy, o); scritta('!', x - cx, y - cy - 25 + Math.sin(o * 8) * 2, 18, '#ffe15a'); } }
                else for (let i = 0; i < 4; i++) { const v = b.stato === 'via' ? b.t * 80 : 0, gx = (b.stato === 'arriva' ? tx - 20 + (1 - stringi(b.t / 2.5)) * 170 : tx - 34) + i * 13 + Math.sin(o * 3 + i * 2) * 7 + v, gy = (b.stato === 'arriva' ? ty - 90 + stringi(b.t / 2.5) * 50 : ty - 34) - i % 2 * 9 + Math.cos(o * 4 + i) * 5 - v; gabbiano(gx - cx, gy - cy, o + i); }
            }
            for (let i = CARROZZE; i >= 0; i--) carrozza(i, cx, cy);
            for (let i = ceste.length - 1; i >= 0; i--) { const k = ceste[i]; k.t += s * 3.2; if (k.t >= 1) { ceste.splice(i, 1); chicchi(k.a[0], k.a[1], 3); continue; } cesta(k.da[0] + (tx - 20 - k.da[0]) * k.t - cx, k.da[1] + (ty - 14 - k.da[1]) * k.t - Math.sin(k.t * Math.PI) * 24 - cy); }
            for (let i = parti.length - 1; i >= 0; i--) { const k = parti[i]; k.vita -= s; if (k.vita <= 0) { parti.splice(i, 1); continue; } k.vy += k.g * s; k.x += k.vx * s; k.y += k.vy * s; rett(k.x - cx, k.y - cy, k.r, k.r, k.colore); }
            for (let giu = 78, n = 0; ty - cy + giu - 150 < H; giu += 62, n++) fascia(cx, cy, giu, 52 + n % 2 * 8, n % 2 === 0, 29 + n * 7); // le terrazze sotto
            if (linea.cielo === 'pioggia') { c.strokeStyle = '#dce8f07a'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 70; i++) { const x = ((i * 37 - o * 90 - cx * 0.6) % 270 + 270) % 270 - 10, y = (i * 53 + o * 340) % (H + 20) - 10; c.moveTo(x, y); c.lineTo(x - 3, y + 10); } c.stroke(); }
            if (p.t > p.L.tempo && fase === 'gioca') { c.fillStyle = `rgba(255,110,40,${0.14 + 0.06 * Math.sin(o * 5)})`; c.fillRect(0, 0, L0, H); }
            if (fase === 'gioca' || fase === 'arrivo') cruscotto(fatta);
            if (frase) { frase.t += s; if (frase.t > frase.dura) frase = null; else { c.globalAlpha = stringi((frase.dura - frase.t) * 4); scritta(frase.testo, L0 / 2, 74, Math.min(17, 330 / frase.testo.length), frase.tono); c.globalAlpha = 1; } }
        };
        const cruscotto = (fatta) => {
            // Uva a bordo, tempo, strada fatta
            c.fillStyle = '#26313bd0'; c.beginPath(); c.roundRect(8, 8, 224, 40, 10); c.fill();
            const manca = p.L.tempo - p.t, n = stelle(p.kg); c.imageSmoothingEnabled = true; if (pronta(chicco)) c.drawImage(chicco, 13, 11, 21, 20); c.imageSmoothingEnabled = false;
            scritta(`${Math.round(p.kg)} kg`, 37, 21, 14, '#fff', 'left'); scritta(manca > 0 ? `${Math.floor(manca / 60)}:${String(Math.floor(manca % 60)).padStart(2, '0')}` : 'Tardi!', 226, 21, 14, manca > 12 ? '#fff' : '#ff9a7a', 'right');
            for (let i = 0; i < 3; i++) scritta('★', 106 + i * 15, 21, 14, i < n ? '#ffe15a' : '#7a8590');
            rett(15, 37, 210, 5, '#0006'); rett(15, 37, 210 * stringi(fatta), 5, '#8fe07a'); for (const z of p.T.piazzole) rett(15 + 210 * z.da / p.L.lungo, 36, 3, 7, z.prese < z.ceste ? '#ffe15a' : '#ffffff80');
            // Tachimetro: la parte verde è quanto si può andare adesso
            const max = 20, lim = Math.min(max, limite(p, p.v * 1.1 + 4)), x = 77, y = H - 26, w = 76, troppo = p.v > lim; c.fillStyle = '#26313bd0'; c.beginPath(); c.roundRect(x - 6, y - 21, w + 12, 40, 9); c.fill();
            rett(x, y - 1, w, 9, '#c9483c'); rett(x, y - 1, w * lim / max, 9, '#5fc05a'); rett(x, y - 1, w, 2, '#ffffff40'); rett(x + w * stringi(p.v / max) - 2, y - 5, 5, 17, SCURO); rett(x + w * stringi(p.v / max) - 1, y - 4, 3, 15, '#fff');
            scritta(troppo ? 'Frena!' : `${Math.round(p.v * 3.6)} km/h`, x + w / 2, y - 12, 10.5, troppo ? '#ff9a7a' : '#fff');
        };
        const passoTela = (ora) => {
            if (!aperto) return;
            giro = requestAnimationFrame(passoTela);
            const s = Math.min(0.05, (ora - prima) / 1000 || 0); prima = ora; orologio += s;
            if (fase === 'gioca') {
                resto += s; for (; resto >= 1 / 60 && fase === 'gioca'; resto -= 1 / 60) { avanza(p, 1 / 60, frena); for (const v of p.eventi.splice(0)) FATTI[v.che]?.(v); }
                if ((clac += p.v * s) > 5) { clac = 0; suoni.nota(95, 0.04, { a: 60, forma: 'triangle', volume: 0.03 }); }
                const b = q('[data-fischia]'), si = p.T.bestie.some((x) => ['fermo', 'ruba', 'arriva'].includes(x.stato)); b.classList.toggle('ora', si && !p.fischio); b.classList.toggle('scarico', p.fischio > 0);
            } else if (fase === 'arrivo') { p.v *= 1 - Math.min(1, s * 2.4); p.s += p.v * s * 0.25; if (orologio - finita > 1.8) conto(); }
            c.setTransform(tela.width / L0, 0, 0, tela.width / L0, 0, 0); c.imageSmoothingEnabled = false;
            if (scossa > 0) { scossa = Math.max(0, scossa - s * 3); if (!fermo) c.translate(caso(-2.5, 2.5) * scossa, caso(-2.5, 2.5) * scossa); }
            disegna(s);
        };
        const bf = q('[data-frena]'), premi = (ev) => { ev.preventDefault(); suoni.sveglia(); if (fase !== 'gioca') return; frena = true; bf.classList.add('giu'); };
        bf.onpointerdown = (ev) => { try { bf.setPointerCapture(ev.pointerId); } catch { /* dito già alzato */ } premi(ev); }; bf.onpointerup = bf.onpointercancel = bf.onlostpointercapture = molla;
        q('[data-fischia]').onpointerdown = (ev) => { ev.preventDefault(); suoni.sveglia(); fischia(p); };
        el.addEventListener('contextmenu', (ev) => ev.preventDefault());
        el.onclick = ({ target }) => { const b = target.closest('button'); if (!b) return; suoni.sveglia(); const d = b.dataset; if (b.matches('.p-chiudi') || 'esci' in d) chiudi(); else if ('audio' in d) { suoni.cambia(); audio(); } else if ('via' in d) via(); else if ('riprendi' in d) { sopra.hidden = true; q('.v-tasti').hidden = false; fase = 'gioca'; } };
        // Una telefonata, un messaggio: il trenino aspetta
        pausa = () => { if (fase !== 'gioca') return; fase = 'pausa'; molla(); q('.v-tasti').hidden = true; sopra.innerHTML = '<div class="s-cartello"><h3>In pausa</h3><p>Il trenino ti aspetta.</p><button class="btn" data-riprendi>Riprendi</button><button class="btn alt" data-esci>Torna al borgo</button></div>'; sopra.hidden = false; };
        // Da tastiera: spazio o freccia giù per frenare, F o freccia su per fischiare
        el.onkeydown = (ev) => { if (fase !== 'gioca' || ev.target.closest('.p-testa')) return; if ([' ', 'ArrowDown'].includes(ev.key)) premi(ev); else if (['f', 'F', 'ArrowUp'].includes(ev.key) || (ev.key === 'Enter' && ev.target.matches('[data-fischia]'))) { ev.preventDefault(); if (!ev.repeat) fischia(p); } };
        el.onkeyup = (ev) => { if ([' ', 'ArrowDown'].includes(ev.key)) { ev.preventDefault(); molla(); } };
        occhio = new ResizeObserver(misura); occhio.observe(vetro); audio(); misura(); presenta(); giro = requestAnimationFrame(passoTela); raccontaVillaggio(linea.nome);
        partita = { get p() { return p; }, get fase() { return fase; }, get frena() { return frena; } };
    }

    return { apri, get aperto() { return aperto; }, get partita() { return partita; }, motore: { LINEE, PIENO, LENTO, nuova, avanza, limite, fischia, stelle, consegna } };
})();
