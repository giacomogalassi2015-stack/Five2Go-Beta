'use strict';
/* Cirulla, al Casinò della Stazione: solo regole e avversario, niente schermo (si prova da node). Il tavolo si vede in tavolo.js.
   Carta: { id, v }. id = seme * 10 + valore - 1, semi 0 quadri (denari), 1 cuori (coppe), 2 fiori, 3 picche; v = quanto vale adesso
   (cambia solo per la matta, il 7 di cuori, quando serve a bussare o a fare 15 o 30 in tavola).
   Chi gioca sceglie solo fra le mosse di `mosse(s)`; l'avversario e gli amici in rete vedono solo `vista(s, g)`: mai le carte coperte degli altri. */
const Cirulla = (() => {
    /* ── Le due regole che cambiano da tavolo a tavolo: si cambiano qui ── */
    const VARIANTI = {
        assoPrendeSempre: false, // true: l'asso prende tutto anche con un altro asso in tavola
        trisBasso: 10 // punti di tre assi, tre 2 o tre 3 in mano (c'è chi conta 13)
    };
    const TRAGUARDO = 51, MATTA = 16, SETTEBELLO = 6;
    const PRIMIERA = { 7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10 };
    const seme = (id) => Math.floor(id / 10), valore = (id) => id % 10 + 1;
    const nuovaCarta = (id) => ({ id, v: valore(id) });
    const somma = (carte) => carte.reduce((n, c) => n + c.v, 0);

    /* ── Prese ── */
    /** Tutti i gruppi di carte che sommano `quanto`. */
    const gruppi = (carte, quanto) => {
        const trovati = [], ordine = [...carte].sort((a, b) => b.v - a.v);
        const cerca = (i, resta, presi) => {
            if (!resta) return void trovati.push(presi);
            for (let k = i; k < ordine.length; k++) if (ordine[k].v <= resta) cerca(k + 1, resta - ordine[k].v, [...presi, ordine[k].id]);
        };
        cerca(0, quanto, []);
        return trovati;
    };
    /** I modi di giocare una carta: [{ prese: [id], tipo }]. Se si può prendere, posarla non è fra le scelte. */
    const modi = (carta, tavola) => {
        const uguali = tavola.filter((c) => c.v === carta.v).map((c) => ({ prese: [c.id], tipo: 'uguale' }));
        const quindici = gruppi(tavola, 15 - carta.v).map((prese) => ({ prese, tipo: 'quindici' }));
        if (carta.v === 1 && tavola.length && (!uguali.length || VARIANTI.assoPrendeSempre)) return [{ prese: tavola.map((c) => c.id), tipo: 'asso' }];
        // Con una carta uguale in tavola non si può prendere la somma.
        const tutti = [...(uguali.length ? uguali : gruppi(tavola, carta.v).map((prese) => ({ prese, tipo: 'somma' }))), ...quindici];
        const viste = new Set(), chiave = (m) => [...m.prese].sort((a, b) => a - b).join();
        const buone = tutti.filter((m) => !viste.has(chiave(m)) && viste.add(chiave(m)));
        return buone.length ? buone : [{ prese: [], tipo: 'posa' }];
    };

    /* ── Bussate: [{ punti, v }], v = quanto far valere la matta (null se non c'è). Vuoto se non si può bussare ── */
    const bussate = (mano) => {
        if (mano.length !== 3) return [];
        const matta = mano.some((c) => c.id === MATTA), altre = mano.filter((c) => c.id !== MATTA).map((c) => valore(c.id));
        const punti = (v) => (v.every((x) => x === v[0]) ? (v[0] <= 3 ? VARIANTI.trisBasso : 10) : v[0] + v[1] + v[2] < 10 ? 3 : 0);
        const prove = matta ? Array.from({ length: 10 }, (_, i) => ({ punti: punti([...altre, i + 1]), v: i + 1 })) : [{ punti: punti(altre), v: null }];
        const migliore = Math.max(...prove.map((x) => x.punti));
        return migliore ? prove.filter((x) => x.punti === migliore) : [];
    };

    /* ── Partita ── */
    const mescola = (rnd) => { const m = Array.from({ length: 40 }, (_, i) => i); for (let i = 39; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [m[i], m[k]] = [m[k], m[i]]; } return m; };
    const lato = (s, g) => (s.n === 4 ? g % 2 : g); // in quattro si gioca a coppie, uno di fronte all'altro
    const quantiLati = (n) => (n === 4 ? 2 : n);
    const distribuisci = (s) => { s.mani = s.mani.map(() => s.mazzo.splice(0, 3).map(nuovaCarta)); s.bussato = s.mani.map(() => 0); };
    /** Nuova smazzata. Quello che è successo finisce in s.fatto. */
    const smazza = (s, rnd = Math.random) => {
        do { s.mazzo = mescola(rnd); s.tavola = s.mazzo.splice(0, 4).map(nuovaCarta); } while (s.tavola.filter((c) => c.v === 1).length > 1); // due assi: si rifà
        const q = quantiLati(s.n);
        Object.assign(s, { fase: 'gioca', turno: (s.mazziere + 1) % s.n, prese: Array.from({ length: q }, () => []), scope: Array(q).fill(0), ultimo: null, conto: null, mani: Array(s.n).fill([]) });
        distribuisci(s);
        s.fatto = { che: 'smazza', tavola: s.tavola.map((c) => ({ ...c })), scope: 0 };
        // Quindici o trenta in tavola: prende il mazziere. La matta può valere quello che manca.
        const matta = s.tavola.find((c) => c.id === MATTA), altre = somma(s.tavola.filter((c) => c !== matta));
        const totale = !matta ? somma(s.tavola) : [30, 15].find((x) => x - altre >= 1 && x - altre <= 10) ?? 0;
        if (totale === 15 || totale === 30) {
            const l = lato(s, s.mazziere);
            s.fatto.scope = totale / 15; s.fatto.chi = s.mazziere;
            s.scope[l] += totale / 15;
            s.prese[l].push(...s.tavola.map((c) => c.id));
            s.tavola = []; s.ultimo = l;
        }
        return s;
    };
    /** modo: 'veloce' (una smazzata) o 'classica' (a 51). */
    const nuova = ({ n = 2, modo = 'classica', rnd = Math.random } = {}) => smazza({ n, modo, punti: Array(quantiLati(n)).fill(0), mazziere: Math.floor(rnd() * n), giro: 1, vince: null }, rnd);

    const bussa = (s, g, v = null) => {
        if (s.fase !== 'gioca' || s.turno !== g || s.bussato[g]) return false;
        const b = bussate(s.mani[g]).find((x) => x.v === v);
        if (!b) return false;
        s.bussato[g] = b.punti;
        s.scope[lato(s, g)] += b.punti;
        const matta = s.mani[g].find((c) => c.id === MATTA);
        if (matta) matta.v = b.v;
        s.fatto = { che: 'bussa', chi: g, punti: b.punti, carte: s.mani[g].map((c) => ({ ...c })) };
        return true;
    };
    const gioca = (s, g, id, prese) => {
        if (s.fase !== 'gioca' || s.turno !== g || !Array.isArray(prese)) return false;
        const carta = s.mani[g].find((c) => c.id === id);
        const m = carta && modi(carta, s.tavola).find((x) => x.prese.length === prese.length && x.prese.every((p) => prese.includes(p)));
        if (!m) return false;
        const l = lato(s, g);
        s.mani[g] = s.mani[g].filter((c) => c !== carta);
        const finite = s.mani.every((x) => !x.length), ultima = finite && !s.mazzo.some((_, i) => i >= s.n * 3 - 1); // non bastano le carte per un altro giro
        s.fatto = { che: 'gioca', chi: g, carta: { ...carta }, prese: m.prese, tipo: m.tipo, scopa: false };
        if (m.prese.length) {
            s.tavola = s.tavola.filter((c) => !m.prese.includes(c.id));
            s.prese[l].push(id, ...m.prese);
            s.ultimo = l;
            if (!s.tavola.length && !ultima) { s.scope[l] += 1; s.fatto.scopa = true; }
        } else s.tavola.push(carta);
        s.turno = (g + 1) % s.n;
        if (ultima) conta(s); else if (finite) { distribuisci(s); s.fatto.nuove = true; }
        return true;
    };

    /* ── Conto di fine smazzata ── */
    const primiera = (ids) => { const per = [0, 1, 2, 3].map((k) => Math.max(0, ...ids.filter((id) => seme(id) === k).map((id) => PRIMIERA[valore(id)]))); return per.every(Boolean) ? per.reduce((a, b) => a + b) : 0; };
    /** A chi ha di più, se arriva almeno a `minimo`; null se sono pari. */
    const aChi = (valori, minimo = 1) => { const m = Math.max(...valori); return m >= minimo && valori.filter((v) => v === m).length === 1 ? valori.indexOf(m) : null; };
    const conta = (s) => {
        if (s.ultimo !== null) { s.prese[s.ultimo].push(...s.tavola.map((c) => c.id)); s.fatto.resto = { lato: s.ultimo, quante: s.tavola.length }; } // quello che resta è di chi ha preso per ultimo
        s.tavola = [];
        const carte = s.prese.map((p) => p.length), denari = s.prese.map((p) => p.filter((id) => seme(id) === 0).length), prim = s.prese.map(primiera), voci = [];
        const uno = (nome, l, dettagli) => voci.push({ nome, punti: s.prese.map((_, i) => (i === l ? 1 : 0)), dettagli });
        voci.push({ nome: 'Scope e bussate', punti: [...s.scope] });
        uno('Carte', aChi(carte, 21), carte);
        uno('Denari', aChi(denari, 6), denari);
        uno('Settebello', s.prese.findIndex((p) => p.includes(SETTEBELLO)));
        uno('Primiera', aChi(prim), prim);
        voci.push({ nome: 'Grande', punti: s.prese.map((p) => ([7, 8, 9].every((id) => p.includes(id)) ? 5 : 0)) });
        voci.push({ nome: 'Piccola', punti: s.prese.map((p) => { let n = 0; while (n < 7 && p.includes(n)) n++; return n >= 3 ? n : 0; }) });
        const totale = s.prese.map((_, i) => voci.reduce((n, x) => n + x.punti[i], 0)), cappotto = denari.indexOf(10);
        s.punti = s.punti.map((p, i) => p + totale[i]);
        if (cappotto >= 0) s.vince = cappotto;
        else if (s.modo === 'veloce') s.vince = aChi(s.punti, 0) ?? -1; // -1: pari
        else { const primo = aChi(s.punti, TRAGUARDO); if (primo !== null) s.vince = primo; }
        s.conto = { voci, totale, cappotto: cappotto >= 0 };
        s.fase = s.vince === null ? 'conto' : 'fine';
    };
    const prossima = (s, rnd = Math.random) => { if (s.fase !== 'conto') return false; s.mazziere = (s.mazziere + 1) % s.n; s.giro += 1; smazza(s, rnd); return true; };

    /** Quello che può sapere il giocatore `g`: le carte coperte degli altri e il mazzo sono solo numeri. */
    const vista = (s, g) => ({
        io: g, n: s.n, modo: s.modo, punti: [...s.punti], mazziere: s.mazziere, giro: s.giro, vince: s.vince, fase: s.fase, turno: s.turno, mazzo: s.mazzo.length,
        tavola: s.tavola.map((c) => ({ ...c })), mano: s.mani[g].map((c) => ({ ...c })), bussate: s.turno === g && s.fase === 'gioca' && !s.bussato[g] ? bussate(s.mani[g]) : [],
        altri: s.mani.map((m, i) => (i === g ? null : { quante: m.length, scoperte: s.bussato[i] ? m.map((c) => ({ ...c })) : null })),
        prese: s.prese.map((p) => p.length), scope: [...s.scope], conto: s.conto, fatto: s.fatto
    });

    /* ── L'avversario: legge solo la sua vista e le carte già uscite ── */
    const peso = (id) => { const v = valore(id), d = seme(id) === 0; return 0.07 + (id === SETTEBELLO ? 1.3 : 0) + (d ? 0.22 + (v >= 8 ? 0.6 : v <= 3 ? 0.55 : 0.1) : 0) + (v === 7 ? 0.32 : v === 6 ? 0.14 : v === 1 ? 0.1 : 0); };
    const vale = (carta, m, tavola) => (m.prese.length ? peso(carta.id) + m.prese.reduce((n, id) => n + peso(id), 0) + (m.prese.length === tavola.length ? 1.1 : 0) : 0);
    /** bravura: 0 gioca quasi a caso, 1 guarda cosa prende, 2 pensa anche a cosa lascia. `uscite`: carte già viste. */
    const pensa = (v, bravura, uscite = [], rnd = Math.random) => {
        if (v.bussate.length) return { che: 'bussa', v: v.bussate[0].v };
        const note = new Set([...uscite, ...v.tavola.map((c) => c.id), ...v.mano.map((c) => c.id)]);
        const scoperte = v.altri.flatMap((x) => x?.scoperte ?? []);
        const ignote = Array.from({ length: 40 }, (_, i) => i).filter((id) => !note.has(id)).map(nuovaCarta);
        const tutte = v.mano.flatMap((carta) => modi(carta, v.tavola).map((m) => {
            let voto = vale(carta, m, v.tavola);
            if (!m.prese.length) voto -= peso(carta.id) * 0.8 + (carta.v === 1 ? 0.6 : 0);
            else if (carta.v === 1 && m.tipo === 'asso' && v.tavola.length < 2 && bravura === 2) voto -= 0.25;
            if (bravura === 2 && ignote.length) {
                const resta = m.prese.length ? v.tavola.filter((c) => !m.prese.includes(c.id)) : [...v.tavola, carta];
                const meglio = (c) => Math.max(...modi(c, resta).map((x) => vale(c, x, resta)));
                const prossimo = v.altri[(v.io + 1) % v.n], sue = prossimo?.scoperte;
                if (resta.length && sue?.length) voto -= 0.9 * Math.max(...sue.map(meglio));
                else if (resta.length) { // la migliore fra le carte che può avere in mano, in media
                    const g = ignote.filter((c) => !scoperte.some((x) => x.id === c.id)).map(meglio).sort((a, b) => b - a), k = prossimo?.quante ?? 3;
                    let atteso = 0, prob = 1;
                    for (const x of g) { const p = Math.min(1, k / Math.max(k, g.length)); atteso += prob * p * x; prob *= 1 - p; }
                    voto -= 0.85 * atteso;
                }
            }
            return { che: 'gioca', id: carta.id, prese: m.prese, voto: voto + rnd() * [1.6, 0.35, 0.02][bravura] };
        }));
        return tutte.sort((a, b) => b.voto - a.voto)[0];
    };

    return { VARIANTI, TRAGUARDO, MATTA, seme, valore, modi, bussate, nuova, bussa, gioca, prossima, vista, pensa, primiera, lato, quantiLati, conta };
})();
