'use strict';
/* Sala slot, alla Stazione: Slot.apri(). Solo monete di gioco: non si comprano e non valgono soldi veri.
   Prima macchinetta, "La Pescata d'Oro": 5 rulli, 3 righe, 10 linee da sinistra a destra. La perla vale qualsiasi pesce.
   Tre ami d'oro (o la pescata sicura, dopo GARANZIA giri) aprono il bonus, "La Grande Pescata": si guida l'amo col dito,
   giù fra le meduse fino al forziere e poi su, a prendere più pesci possibile. Lì conta la bravura.
   Il risultato di un giro è deciso e pagato subito, prima che i rulli si fermino: chi chiude a metà non perde niente.
   In alto le regole (si provano da node con Slot.motore), sotto lo schermo. */
const Slot = (() => {
    /* ── Regole dei rulli ── */
    // Premi per 3, 4 e 5 uguali, in volte la puntata. Sono tutti multipli di 0,2: con puntate da 5 in su le monete restano intere.
    const PREMI = { acciuga: [0.2, 1, 3], triglia: [0.4, 1, 4], tordo: [0.4, 1.2, 5], orata: [0.6, 2, 8], murena: [1, 3, 12], scorfano: [1.6, 6, 25], 'luna-piena': [3, 15, 60] };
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
    const controlla = (griglia) => LINEE.flatMap((righe, linea) => {
        const fila = righe.map((y, r) => griglia[r][y]), primo = fila[0];
        if (!PREMI[primo]) return [];
        let quanti = 1;
        while (quanti < 5 && (fila[quanti] === primo || fila[quanti] === JOLLY)) quanti++;
        return quanti < 3 ? [] : [{ linea, simbolo: primo, quanti, volte: PREMI[primo][quanti - 3] }];
    });
    const estrai = (rnd = Math.random) => {
        const fermi = RULLI.map((x) => Math.floor(rnd() * x.length)), griglia = fermi.map((f, r) => [0, 1, 2].map((y) => simbolo(r, f + y)));
        const vincite = controlla(griglia);
        return { fermi, griglia, vincite, volte: vincite.reduce((n, v) => n + Math.round(v.volte * 5), 0) / 5, ami: griglia.flat().filter((s) => s === AMO).length };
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
    let aperto = false, partita = null; // partita: per le prove

    /** Puntata, giri omaggio del giorno, attesa del bonus e una pescata eventualmente rimasta da giocare. */
    const leggi = () => {
        let x = {};
        try { x = JSON.parse(localStorage.getItem(MEMORIA)) ?? {}; } catch { /* memoria vuota o rovinata: si riparte */ }
        const n = (v, max) => stringi(Math.floor(Number(v)) || 0, 0, max), oggi = Tornei.motore.oggiQui();
        return { puntata: PUNTATE.includes(x.puntata) ? x.puntata : PUNTATE[0], giorno: oggi, omaggi: x.giorno === oggi ? n(x.omaggi, OMAGGI) : OMAGGI, attesa: n(x.attesa, GARANZIA - 1), somma: n(x.somma, GARANZIA * PUNTATE.at(-1)), bonus: PUNTATE.includes(x.bonus) ? x.bonus : 0, record: n(x.record, 999999) };
    };
    const salva = (x) => { try { localStorage.setItem(MEMORIA, JSON.stringify(x)); } catch { /* vale solo per ora */ } };

    /** Paga e incassa il giro in un colpo solo. */
    const gioca = (rnd = Math.random) => {
        const s = leggi(), omaggio = s.omaggi > 0, puntata = omaggio ? PUNTATE[0] : s.puntata, g = estrai(rnd);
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
        salva(s);
        return { ok: true, ...g, omaggio, puntata, vinte, bonus, naturale };
    };
    /** Fine della pescata: le monete entrano una volta sola, anche se si chiude a metà. */
    const incassa = (p) => {
        const s = leggi();
        if (!s.bonus) return 0;
        const monete = Math.round(p.volte * s.bonus);
        s.bonus = 0; s.record = Math.max(s.record, monete);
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
            <div class="s-vetro"><canvas class="s-tela" role="img" aria-label="La Pescata d'Oro"></canvas><div class="s-sopra" hidden></div></div>
            <div class="s-plancia"><p class="s-msg" role="status"></p><div class="s-comandi"><div class="s-puntata" role="group" aria-label="Puntata"><button data-punta="-1" aria-label="Punta di meno">−</button><p></p><button data-punta="1" aria-label="Punta di più">+</button></div><button class="s-gira" data-gira></button></div><p class="s-sicura"></p></div>`;
        const q = (x) => el.querySelector(x), tela = q('.s-tela'), c = tela.getContext('2d'), msg = q('.s-msg'), sopra = q('.s-sopra');
        const racconta = (cosa) => document.dispatchEvent(new CustomEvent('villaggio', { detail: ['slot', cosa] }));
        let H = 260, orologio = 0, prima = 0, fermi = [3, 9, 14, 20, 27], corsa = null, esito = null, mostrate = null, scossa = 0;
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
            q('.s-sicura').innerHTML = `<i style="--v:${s.attesa / GARANZIA * 100}%"></i><span>${resta === 1 ? 'Al prossimo giro: Grande Pescata!' : `Grande Pescata sicura entro ${resta} giri`}</span>`;
        };
        const dici = (testo, tono = '') => { msg.textContent = testo; msg.dataset.tono = tono; };

        /* ── Un giro ── */
        const gira = () => {
            if (scena) return;
            if (corsa) { corsa.fretta = true; plancia(); return; }
            const saldo = PesciStore.leggi().monete, r = gioca();
            if (!r.ok) { dici(r.motivo, 'rosso'); return; }
            mostrate = null; esito = r;
            testata(saldo - (r.omaggio ? 0 : r.puntata));
            dici('');
            let durata = fermo ? 0.25 : 0.85, ami = 0;
            const rulli = r.fermi.map((f, i) => {
                const attesa = ami >= 2 && !fermo; // due ami già usciti: questo rullo si fa aspettare
                durata += fermo ? 0.05 : attesa ? 1.15 : 0.27;
                ami += r.griglia[i].filter((s) => s === AMO).length;
                const n = RULLI[i].length, da = fermi[i];
                return { da, strada: ((da - f) % n + n) % n + n * (attesa ? 2 : 1), durata, attesa, fermo: false };
            });
            corsa = { t: 0, rulli, fretta: false };
            suoni.nota(150, 0.12, { a: 320, forma: 'triangle', volume: 0.06 }); vibra(15);
            plancia();
        };
        const muovi = (s) => {
            corsa.t += s;
            corsa.rulli.forEach((r, i) => {
                if (r.fermo) return;
                if (corsa.fretta) r.durata = Math.min(r.durata, corsa.t + 0.12 + i * 0.03);
                const k = stringi(corsa.t / r.durata);
                fermi[i] = r.da - r.strada * (k < 1 ? 1 - (1 - k) ** 2.4 : 1);
                if (k < 1) return;
                r.fermo = true; r.colpo = corsa.t; fermi[i] = esito.fermi[i];
                const amo = esito.griglia[i].includes(AMO);
                if (amo) { const n = esito.griglia.slice(0, i + 1).flat().filter((x) => x === AMO).length; suoni.campanella(660 * 2 ** (n * 4 / 12), 0.6, 0.05); vibra(30); scintille(i, esito.griglia[i].indexOf(AMO), 14); } else suoni.nota(130, 0.07, { a: 80, forma: 'triangle', volume: 0.08 });
            });
            if (corsa.rulli.every((r) => r.fermo) && corsa.t > corsa.rulli.at(-1).colpo + 0.18) arrivo();
        };
        const arrivo = () => {
            const r = esito;
            corsa = null;
            testata();
            if (r.vinte) {
                mostrate = { t: 0, vincite: r.vincite, celle: new Set(r.vincite.flatMap((v) => LINEE[v.linea].slice(0, v.quanti).map((y, x) => `${x},${y}`))) };
                const grande = r.volte >= 10, bella = r.volte > 1;
                dici(grande ? `Che pescata! +${r.vinte} 🪙` : `+${r.vinte} 🪙`, bella ? 'buono' : '');
                // Se torna meno di quanto si è puntato non si fa festa.
                if (bella) { [0, 4, 7, 12, 16, 19].slice(0, grande ? 6 : 3).forEach((n, i) => suoni.campanella(523 * 2 ** (n / 12), 0.5, 0.045, i * 0.09)); vibra(grande ? [40, 40, 40, 40, 120] : 30); } else suoni.campanella(660, 0.2, 0.025);
                if (grande && !fermo) for (let i = 0; i < 70; i++) parti.push({ che: 'moneta', x: caso(0, LARGO), y: caso(-160, -10), vx: caso(-10, 10), vy: caso(60, 140), g: 160, vita: 3.5, giro: caso(0, 6) });
            } else if (!r.bonus) dici('');
            if (r.bonus) {
                dici(r.naturale ? 'Tre ami d\'oro!' : 'Pescata sicura!', 'buono');
                [0, 7, 12, 19, 24].forEach((n, i) => suoni.campanella(392 * 2 ** (n / 12), 0.8, 0.05, i * 0.1)); vibra([60, 40, 60, 40, 160]);
                scena = { fase: 'attesa' };
                setTimeout(() => { if (el.isConnected) preparaPescata(); }, r.vinte ? 1900 : 1300);
            }
            plancia();
        };

        /* ── La Grande Pescata ── */
        const preparaPescata = () => {
            const s = leggi();
            scena = { p: nuovaPescata(), puntata: s.bonus, fase: 'pronto', t: 0, cam: 0, scia: [], volo: [], conto: 0, lampo: 0 };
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
        const tornaRulli = () => { scena = null; parti.length = 0; el.classList.remove('pescata'); sopra.hidden = true; q('.p-testa h2').textContent = 'Sala slot'; dici(''); misura(); plancia(); q('[data-gira]').focus({ preventScroll: true }); };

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
        const banco = [['boga', 0.32, 13, 0], ['orata', 0.6, 9, 2], ['triglia', 0.82, 17, 4]]; // pesci che passano nell'insegna: specie, altezza, velocità, sfasamento
        const disegnaMacchina = () => {
            const { ch, alto, y } = quadro(), o = orologio, cima = y - 9;
            // Insegna: un pezzo di mare con i pesci veri che nuotano
            c.fillStyle = sfuma(0, cima, '#1b6f9c', '#0d3b66'); c.fillRect(0, 0, LARGO, H);
            for (let i = 0; i < 5; i++) { c.fillStyle = '#9fe8ff14'; c.beginPath(); const x = 20 + i * 50 + Math.sin(o * 0.4 + i) * 8; c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x - 18, cima); c.lineTo(x - 48, cima); c.fill(); }
            for (const [id, dove, v, via] of banco) { const im = immagine(id), largo = LARGO + 120, x = LARGO + 50 - ((o * v + via * 60) % largo); c.globalAlpha = 0.75; c.drawImage(im, Math.round(x), Math.round(cima * dove - 14 + Math.sin(o * 1.3 + via) * 3)); c.globalAlpha = 1; }
            for (let i = 0; i < 9; i++) { const by = cima - ((o * (9 + i % 4 * 3) + i * 37) % (cima + 10)), bx = (i * 53) % LARGO + Math.sin(o * 2 + i) * 3; c.fillStyle = '#d8fbff99'; c.fillRect(bx, by, 2, 2); }
            const righe = cima > 105 ? ['La Pescata', 'd\'Oro'] : ['La Pescata d\'Oro'], g = righe.length > 1 ? Math.min(41, cima * 0.3) : Math.min(24, cima * 0.4);
            luce(LARGO / 2, cima / 2, 115, '255,190,70', 0.24 + 0.06 * Math.sin(o * 3));
            c.font = `700 ${g}px Fraunces, Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
            righe.forEach((testo, i) => { const yy = cima / 2 + 1 + (i - (righe.length - 1) / 2) * g * 1.08 + Math.sin(o * 1.6 + i) * 1.2; c.lineWidth = g * 0.3; c.strokeStyle = SCURO; c.strokeText(testo, LARGO / 2, yy + g * 0.05); c.fillStyle = sfuma(yy - g / 2, yy + g / 2, '#fff6c0', '#ffcf3f', '#e08a1a'); c.fillText(testo, LARGO / 2, yy); });
            // Mobile rosso con le lampadine che si rincorrono
            c.fillStyle = SCURO; c.fillRect(0, cima - 2, LARGO, H); c.fillStyle = sfuma(cima, H, '#d8463c', '#8f2430'); c.fillRect(0, cima, LARGO, H - cima);
            const passo = 12, veloce = corsa ? 9 : mostrate ? 7 : 2.5, lampade = [];
            for (let x = 6; x < LARGO; x += passo) lampade.push([x, cima + 4.5], [LARGO - x, H - 5]);
            lampade.forEach(([x, yy], i) => { const su = (Math.floor(i / 2) + Math.floor(o * veloce)) % 3 === 0; if (su) luce(x, yy, 8, '255,220,110', 0.55); c.fillStyle = su ? '#fff6c0' : '#b5651d'; c.fillRect(x - 1.5, yy - 1.5, 3, 3); });
            // Rulli
            c.fillStyle = SCURO; c.fillRect(CX - 2, y - 2, CW * 5 + 4, alto + 4);
            c.save(); c.beginPath(); c.rect(CX, y, CW * 5, alto); c.clip();
            for (let i = 0; i < 5; i++) {
                const x = CX + CW * i, r = corsa?.rulli[i], corre = r && !r.fermo, veloci = corre && corsa.t / r.durata < 0.72, base = Math.floor(fermi[i]), resto = fermi[i] - base;
                const colpo = r?.fermo ? Math.sin(stringi((corsa.t - r.colpo) / 0.18) * Math.PI) * 4 : 0; // il rullo si assesta
                for (let k = 0; k < 4; k++) {
                    const s = simbolo(i, base + k), yy = y + (k - resto) * ch + colpo, vince = !corsa && mostrate?.celle.has(`${i},${k}`), spento = !corsa && mostrate && !vince, [su, giu] = CASELLE[s];
                    c.fillStyle = sfuma(yy, yy + ch, su, giu); c.fillRect(x + 0.6, yy + 0.6, CW - 1.2, ch - 1.2);
                    if (s === AMO) luce(x + CW / 2, yy + ch / 2, 22, '255,214,90', 0.4 + 0.15 * Math.sin(o * 5 + i));
                    const im = immagine(s), z = vince ? 1.06 + 0.07 * Math.sin(o * 9 + i) : 1, w = im.width * z, h = im.height * z, dx = x + (CW - w) / 2, dy = yy + (ch - h) / 2;
                    if (veloci) { c.globalAlpha = 0.35; c.drawImage(im, dx, dy - 7, w, h + 14); c.globalAlpha = 0.7; }
                    c.drawImage(im, dx, dy, w, h); c.globalAlpha = 1;
                    if (spento) { c.fillStyle = '#1b1430a0'; c.fillRect(x, yy, CW, ch); }
                    if (vince) { c.lineWidth = 2; c.strokeStyle = Math.sin(o * 9) > 0 ? '#fff6c0' : '#ffb52e'; c.strokeRect(x + 2, yy + 2, CW - 4, ch - 4); }
                }
                if (corre && r.attesa && corsa.rulli[i - 1].fermo) { c.lineWidth = 3; c.strokeStyle = `rgba(255,225,90,${0.6 + 0.4 * Math.sin(o * 14)})`; c.strokeRect(x + 1.5, y + 1.5, CW - 3, alto - 3); }
                c.fillStyle = '#2b1f3355'; c.fillRect(x + CW - 0.6, y, 1.2, alto);
            }
            c.fillStyle = sfuma(y, y + alto, '#1b143099', '#1b143000', '#1b143000', '#1b143000', '#1b143099'); c.fillRect(CX, y, CW * 5, alto); // il vetro è curvo
            if (!corsa && mostrate) { // una linea vincente alla volta
                const v = mostrate.vincite[Math.floor(mostrate.t / 0.9) % mostrate.vincite.length], punti = LINEE[v.linea].slice(0, v.quanti).map((r, i) => [CX + CW * (i + 0.5), y + ch * (r + 0.5)]);
                for (const [l, k] of [[5, SCURO], [2.5, '#ffe15a']]) { c.lineWidth = l; c.strokeStyle = k; c.lineJoin = 'round'; c.beginPath(); punti.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); }
                const [a, b] = punti.at(-1); scritta(`+${Math.round(v.volte * esito.puntata)}`, a, b, 15, '#fff');
            }
            c.restore();
        };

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
        const chicco = new Image(); chicco.src = 'assets/chicco.png?v=f4cf9786';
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
        const forziere = (x, y, quanto) => {
            if (quanto > 0) { const raggio = c.createRadialGradient(x, y - 14, 10, x, y - 14, 255); raggio.addColorStop(0, `rgba(255,214,90,${0.4 * quanto})`); raggio.addColorStop(1, 'rgba(255,214,90,0)'); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.3 + Math.sin(orologio + i) * 0.06; c.fillStyle = raggio; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + Math.cos(a - 0.07) * 260, y + Math.sin(a - 0.07) * 260); c.lineTo(x + Math.cos(a + 0.07) * 260, y + Math.sin(a + 0.07) * 260); c.fill(); } c.restore(); luce(x, y - 14, 80, '255,220,110', 0.8 * quanto); }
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

        /* ── Ciclo ── */
        const passo = (ora) => {
            if (!aperto) return;
            giro = requestAnimationFrame(passo);
            const s = Math.min(0.05, (ora - prima) / 1000 || 0); prima = ora; orologio += s;
            c.setTransform(tela.width / LARGO, 0, 0, tela.width / LARGO, 0, 0); c.imageSmoothingEnabled = false;
            muoviParti(s);
            if (scossa > 0) { scossa = Math.max(0, scossa - s * 2.5); if (!fermo) c.translate(caso(-4, 4) * scossa, caso(-4, 4) * scossa); }
            if (scena?.p) {
                scena.t += s;
                if (scena.fase === 'gioca') { for (let r = s; r > 0; r -= 1 / 60) avanza(scena.p, Math.min(r, 1 / 60)); fatti(); }
                disegnaPescata(s);
                if (scena.fase === 'aria' && scena.t > scena.durata) finePescata();
            } else { if (corsa) muovi(s); if (mostrate) mostrate.t += s; disegnaMacchina(); disegnaParti(); }
        };
        misura = () => { const r = q('.s-vetro').getBoundingClientRect(); if (!r.width) return; const largo = Math.round(Math.min(960, r.width * Math.min(2, devicePixelRatio || 1))); tela.width = largo; tela.height = Math.round(largo * r.height / r.width); H = LARGO * r.height / r.width; };

        /* ── Premi e regole ── */
        const mostraPremi = () => {
            const s = leggi(), riga = (id, testo) => `<tr><th><canvas data-s="${id}"></canvas></th>${testo}</tr>`, puntata = s.omaggi ? PUNTATE[0] : s.puntata;
            sopra.hidden = false;
            sopra.innerHTML = `<div class="s-cartello s-premi"><h3>Premi con puntata ${puntata}</h3><table><tr><td></td><td>3</td><td>4</td><td>5</td></tr>${Object.entries(PREMI).reverse().map(([id, v]) => riga(id, v.map((x) => `<td>${Math.round(x * puntata)}</td>`).join(''))).join('')}${riga(JOLLY, '<td colspan="3">Vale qualsiasi pesce</td>')}${riga(AMO, '<td colspan="3">Tre: Grande Pescata</td>')}</table>
                <p>Contano ${LINEE.length} linee, da sinistra a destra. Se ne vinci più d'una, si sommano.</p><p>Nella Grande Pescata vinci fino a ${MASSIMO} volte la puntata: dipende da quanto sei bravo.</p><p>Ogni giorno ${OMAGGI} giri gratis. Si gioca solo con le monete del gioco: non si comprano e non valgono soldi veri. I rulli da soli ne restituiscono circa 40 ogni 100: il resto è nella pescata.</p><button class="btn" data-ok>Ho capito</button></div>`;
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
            else if ('premi' in d) { if (!scena && !corsa) mostraPremi(); }
            else if ('ok' in d) { sopra.hidden = true; q('[data-gira]').focus({ preventScroll: true }); }
            else if ('gira' in d) gira();
            else if (d.punta) { const s = leggi(); s.puntata = PUNTATE[stringi(PUNTATE.indexOf(s.puntata) + Number(d.punta), 0, PUNTATE.length - 1)]; salva(s); suoni.nota(500, 0.04, { volume: 0.02 }); plancia(); }
            else if ('lancia' in d) lancia();
            else if ('rulli' in d) tornaRulli();
        };
        // Il dito guida l'amo ovunque tocchi: conta quanto si sposta, così la mano non copre la scena.
        let dito = null;
        const gioco = () => scena?.fase === 'gioca';
        const vetro = q('.s-vetro');
        vetro.onpointerdown = (ev) => { if (!gioco()) return; vetro.setPointerCapture(ev.pointerId); dito = { x: ev.clientX, da: scena.p.mira }; };
        vetro.onpointermove = (ev) => { if (!gioco()) return; const z = LARGO / vetro.clientWidth; if (dito) scena.p.mira = stringi(dito.da + (ev.clientX - dito.x) * z * 1.35, 28, LARGO - 28); else if (ev.pointerType === 'mouse') scena.p.mira = stringi((ev.clientX - vetro.getBoundingClientRect().left) * z, 28, LARGO - 28); };
        vetro.onpointerup = vetro.onpointercancel = () => { dito = null; };
        el.onkeydown = (ev) => { const v = { ArrowLeft: -26, ArrowRight: 26 }[ev.key]; if (v && gioco()) { ev.preventDefault(); scena.p.mira = stringi(scena.p.mira + v, 28, LARGO - 28); } };

        occhio.observe(vetro);
        testata(); plancia(); misura();
        document.fonts?.load?.('700 20px Fraunces').catch(() => {});
        giro = requestAnimationFrame(passo);
        if (leggi().bonus) { preparaPescata(); } else { dici('Tre ami d\'oro: Grande Pescata!'); q('[data-gira]').focus({ preventScroll: true }); }
        racconta('sala');
        partita = { get scena() { return scena; }, get corsa() { return corsa; }, get esito() { return esito; } };
    }

    return { apri, gioca, get aperto() { return aperto; }, get partita() { return partita; }, motore: { PREMI, QUANTI, LINEE, RULLI, PUNTATE, GARANZIA, OMAGGI, JOLLY, AMO, MASSIMO, controlla, estrai, nuovaPescata, avanza, doveNuota, FONDO, LARGO } };
})();
