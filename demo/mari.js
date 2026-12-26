'use strict';
/* La rotta della sala slot: cinque mari, uno per borgo, che si aprono facendo miglia (un giro, un miglio).
   Qui ci sono solo le regole dei mari e dei loro bonus, senza schermo: si provano da node. Le usa slot.js, le disegna mari-scene.js.
   I premi sono in volte la puntata, sempre multipli di 0,2: con puntate da 5 in su le monete restano intere.
   Tutti i mari rendono circa uguale: andando avanti si trova gioco nuovo, non più guadagno. */
const Mari = (() => {
    const MARI = [
        { id: 'riomaggiore', borgo: 'Riomaggiore', insegna: ['La Pescata', "d'Oro"], soglia: 0, bonus: 'pescata', regola: 'La perla vale qualsiasi pesce.', premio: "Guidi l'amo fra le meduse fino al forziere, poi su a riempire la rete." },
        { id: 'manarola', borgo: 'Manarola', insegna: ['Notte', 'di Luci'], soglia: 30, bonus: 'forzieri', regola: 'Le vincite con una perla valgono doppio.', premio: 'Dodici forzieri sul fondo. Apri finché non trovi le murene.' },
        { id: 'corniglia', borgo: 'Corniglia', insegna: ['Onda', 'su Onda'], soglia: 80, bonus: 'scalinata', regola: 'I pesci vincenti spariscono e ne cadono altri: ogni onda di fila vale di più, fino a ×5.', premio: 'Sali la Lardarina a tempo. Più sali, più vale: decidi tu quando fermarti.' },
        { id: 'vernazza', borgo: 'Vernazza', insegna: ['Mare', 'Grosso'], soglia: 150, bonus: 'burrasca', regola: 'La perla nel rullo di mezzo si allarga su tutto il rullo.', premio: 'Sei giri nella tempesta: le prime tre perle restano ferme e il moltiplicatore sale.' },
        { id: 'monterosso', borgo: 'Monterosso', insegna: ['Il Gigante'], soglia: 250, bonus: 'rete', regola: 'Ogni tanto il Gigante batte il tridente e trasforma i pesci in perle.', premio: 'La rete tiene le monete che pesca. Riempila tutta e il Gigante ti premia.' }
    ];
    const BONUS = { pescata: 'La Grande Pescata', forzieri: 'I Forzieri', scalinata: 'La Lardarina', burrasca: 'Burrasca', rete: 'La Rete del Gigante' };
    const MIGLIA = { giro: 1, quattro: 2, cinque: 5, bonus: 10 };
    const MINIMO = 3;
    const quinti = (v) => Math.round(v * 5) / 5;
    const quanti = (miglia) => MARI.filter((m) => miglia >= m.soglia).length; // mari aperti
    const mescola = (v, rnd) => { const a = [...v]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const pesca = (tavola, rnd) => { let n = rnd() * tavola.reduce((s, [, p]) => s + p, 0); for (const [v, p] of tavola) if ((n -= p) < 0) return v; return tavola[0][0]; };

    /* ── I Forzieri: due vite, tre murene ── */
    const PREMI_FORZIERI = [0.4, 0.6, 0.6, 1, 1.4, 2, 2.4], TUTTI = 10;
    const forzieri = (rnd = Math.random) => ({
        tipo: 'forzieri', fase: 'gioca', vite: 2, volte: MINIMO, eventi: [],
        casse: mescola([...PREMI_FORZIERI.map((vale) => ({ che: 'monete', vale })), { che: 'doppio' }, { che: 'vita' }, { che: 'murena' }, { che: 'murena' }, { che: 'murena' }], rnd).map((x) => ({ ...x, aperta: false }))
    });
    const apriCassa = (p, i) => {
        const x = p.casse[i];
        if (p.fase !== 'gioca' || !x || x.aperta) return null;
        x.aperta = true;
        const prima = p.volte;
        if (x.che === 'monete') p.volte = quinti(p.volte + x.vale);
        else if (x.che === 'doppio') p.volte = quinti(p.volte * 2);
        else if (x.che === 'vita') p.vite += 1;
        else if (!(p.vite -= 1)) p.fase = 'fine';
        if (p.fase === 'gioca' && p.casse.every((y) => y.aperta || y.che === 'murena')) { p.volte = quinti(p.volte + TUTTI); p.tutti = true; p.fase = 'fine'; }
        return { ...x, i, piu: quinti(p.volte - prima) };
    };

    /* ── La Lardarina: otto rampe, un tocco a rampa. Il segno va avanti e indietro, si tocca quando è nel verde ── */
    const RAMPE = [4, 6, 8, 11, 14, 18, 23, 30];
    const nuovaRampa = (p, rnd) => { p.t = 0; p.largo = 0.44 - p.salite * 0.035; p.passo = 2.5 - p.salite * 0.13; p.centro = 0.22 + rnd() * 0.56; p.via = rnd(); };
    const scalinata = (rnd = Math.random) => { const p = { tipo: 'scalinata', fase: 'gioca', salite: 0, volte: MINIMO }; nuovaRampa(p, rnd); return p; };
    /** Dove si trova il segno, da 0 a 1. */
    const segno = (p, t = p.t) => 0.5 - 0.5 * Math.cos(((t / p.passo) + p.via) * Math.PI * 2);
    const sali = (p, rnd = Math.random) => {
        if (p.fase !== 'gioca') return null;
        const dentro = Math.abs(segno(p) - p.centro) <= p.largo / 2;
        if (dentro) { p.volte = RAMPE[p.salite]; p.salite += 1; if (p.salite === RAMPE.length) { p.fase = 'fine'; p.cima = true; } else nuovaRampa(p, rnd); }
        else { p.volte = Math.max(MINIMO, quinti(p.volte / 2)); p.caduta = true; p.fase = 'fine'; }
        return dentro;
    };
    const fermati = (p) => { if (p.fase === 'gioca') p.fase = 'fine'; };

    /* ── Burrasca: sei giri già estratti; le prime tre perle restano dove sono, ogni due giri il moltiplicatore sale ── */
    const GIRI = 6, TETTO = 60;
    const burrasca = (rnd = Math.random, { RULLI, simbolo, controlla, premiDi, JOLLY, AMO }) => {
        const ferme = new Set(), giri = [];
        let totale = 0;
        for (let n = 0; n < GIRI; n++) {
            const fermi = RULLI.map((x) => Math.floor(rnd() * x.length)), nuove = [];
            const griglia = fermi.map((f, r) => [0, 1, 2].map((y) => { const s = simbolo(r, f + y), qui = `${r},${y}`; if (s === JOLLY && !ferme.has(qui) && ferme.size < 3) { ferme.add(qui); nuove.push(qui); } return ferme.has(qui) ? JOLLY : s === JOLLY ? 'tordo' : s === AMO ? 'acciuga' : s; }));
            const per = 1 + Math.floor(n / 2), vincite = controlla(griglia, premiDi('vernazza')), volte = quinti(vincite.reduce((s, v) => s + v.volte, 0) * per);
            totale = Math.min(TETTO, quinti(totale + volte));
            giri.push({ fermi, griglia, vincite, per, volte, totale, nuove, ferme: [...ferme] });
        }
        return { tipo: 'burrasca', fase: 'gioca', giri, volte: Math.max(MINIMO, totale) };
    };

    /* ── La Rete del Gigante: cinque monete e tre tiri; ogni moneta nuova riporta i tiri a tre ── */
    const VALORI = [[0.6, 34], [1, 30], [1.6, 18], [3, 10], [6, 4], [12, 1], ['tridente', 3]], PIENA = 60, PRESA = 0.06;
    const rete = (rnd = Math.random) => {
        const celle = Array(15).fill(null), passi = [];
        const somma = () => quinti(celle.reduce((s, v) => s + (v ?? 0), 0));
        // Il tridente vale 1 e raddoppia le monete che trova già nella rete.
        const metti = (i) => { const v = pesca(VALORI, rnd), t = v === 'tridente'; if (t) celle.forEach((x, k) => { if (x) celle[k] = quinti(x * 2); }); celle[i] = t ? 1 : v; return { i, tridente: t }; };
        const inizio = mescola([...celle.keys()], rnd).slice(0, 5);
        for (const i of inizio) celle[i] = pesca(VALORI.slice(0, 5), rnd);
        passi.push({ nuove: inizio.map((i) => ({ i })), celle: [...celle], tiri: 3, somma: somma() });
        for (let tiri = 3; tiri > 0 && celle.includes(null);) {
            const nuove = [...celle.keys()].filter((i) => celle[i] === null && rnd() < PRESA).map(metti);
            tiri = nuove.length ? 3 : tiri - 1;
            passi.push({ nuove, celle: [...celle], tiri, somma: somma() });
        }
        const piena = !celle.includes(null);
        return { tipo: 'rete', fase: 'gioca', passi, piena, volte: quinti(somma() + (piena ? PIENA : 0)) };
    };

    return { MARI, BONUS, MIGLIA, MINIMO, RAMPE, TUTTI, PIENA, GIRI, TETTO, quinti, quanti, forzieri, apriCassa, scalinata, segno, sali, fermati, burrasca, rete };
})();
