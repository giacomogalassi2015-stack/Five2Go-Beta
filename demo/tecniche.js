'use strict';
/* Le altre canne: ognuna ha un modo suo di lanciare e di tirare. Qui solo regole, senza schermo; i disegni sono in pesca.js, nomi e prezzi in pesci.json ("canne").
   La canna col galleggiante, quella di partenza, resta in pesca.js.
   Ogni tecnica ha:
     carica, muovi, premi, lascia   il lancio. premi e lascia rispondono null (si continua), { via, ...} oppure { manca: 'perché' }
     nuova, avanza                  la lotta: `avanza(d, { giu, colpo }, secondi)`, dove colpo è un tocco appena dato. Riempie gli stessi campi della sfida
                                    di pesca.js (dist, tensione, vigore, x, dir, fase, zona, esito…), così schermo e suoni sono gli stessi
     frase(d)                       cosa dire a chi pesca. */
const Tecniche = (() => {
    const fra = (a, b) => a + Math.random() * (b - a);
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    /** Va e viene fra 0 e 1. */
    const altalena = (t) => 1 - Math.abs(1 - t % 2);

    const sfida = (p, taglia, aiuti, piu) => {
        const r = Pesca.RARITA[p.rarita];
        return { p, aiuti, r, forza: (0.75 + p.stats_base.att / 300) * (0.86 + 0.3 * taglia), duro: r.stelle - 1, t: 0, fase: 'nuota', resta: 1.2, durata: 1.2, inizio: 0, x: 0, dir: Math.random() < 0.5 ? -1 : 1, dist: 0.8, vigore: 1,
            canna: 0, contro: 0, tensione: 0.35, tira: 0.3, molle: 0, rotta: 0, zona: [0.2, 0.8], buona: true, avviso: null, esito: null, ...piu };
    };
    const passa = (d, fase, durata) => Object.assign(d, { fase, durata, resta: durata, inizio: d.t });
    /** Fine della lotta, uguale per tutte: lenza spezzata, molle, finita, oppure preso. */
    const verdetto = (d, s, molle = 0.1, quanto = 1.5) => {
        d.tensione = stringi(d.tensione, 0, 1.02);
        d.dist = Math.max(0, d.dist);
        d.vigore = stringi(d.vigore);
        d.molle = d.tensione < molle ? d.molle + s : Math.max(0, d.molle - 2 * s);
        d.rotta = d.tensione > 0.97 ? d.rotta + s : 0;
        d.buona = d.tensione > d.zona[0] && d.tensione < d.zona[1];
        d.esito = d.dist <= 0 ? 'preso' : d.rotta > 0.12 ? 'spezzata' : d.molle > quanto ? 'slamato' : d.dist > 1.25 ? 'fuggito' : null;
        return d;
    };

    /* ── Spinning: si mira a un'ombra, si muove l'esca a tempo, si recupera a piccoli tocchi ── */
    const spinning = {
        /** `ombre`: [{ p, taglia, gradito }] già scelte. Ognuna nuota piano nel suo tratto di mare. */
        carica: (ombre) => ({ x: 0, d: 0, t: 0, ombre: ombre.map((o, i) => ({ ...o, x: fra(-0.75, 0.75), d: 0.25 + i * 0.27 + fra(-0.06, 0.06), v: fra(0.08, 0.16) * (Math.random() < 0.5 ? -1 : 1) })) }),
        muovi(l, s, piega) {
            l.t += s;
            l.d = altalena(l.t * 0.55);
            l.x = stringi(piega, -1, 1);
            for (const o of l.ombre) { o.x += o.v * s; if (Math.abs(o.x) > 0.85) { o.x = Math.sign(o.x) * 0.85; o.v = -o.v; } }
        },
        lascia(l) {
            const lontano = (o) => Math.hypot((o.x - l.x) * 0.9, o.d - l.d), o = [...l.ombre].sort((a, b) => lontano(a) - lontano(b))[0];
            return lontano(o) < 0.17 ? { via: true, ombra: o, potenza: l.d, perfetto: lontano(o) < 0.06 } : { manca: 'Lì non c\'è nessuno: mira a un\'ombra!' };
        },
        /* L'esca torna a riva: a ogni cerchio che si chiude un tocco. */
        esca: (o, aiuti, perfetto) => ({ t: 0, giro: 0, durata: 1.05 - 0.07 * (Pesca.RARITA[o.p.rarita].stelle - 1), interesse: perfetto ? 0.5 : 0.34, margine: 0.17 * (aiuti.finestra ?? 1), passo: aiuti.attesa ? 0.32 : 0.24, toccato: false, colpi: 0, ultimo: 0 }),
        /** Avanza l'esca; `colpo`: un tocco. Risponde 'morde', 'via' o null; m.ultimo dice com'è andato l'ultimo colpo (1 bene, -1 male). */
        seduci(m, colpo, s) {
            m.t += s; m.giro += s / m.durata;
            if (colpo && !m.toccato) { m.toccato = true; m.ultimo = Math.abs(1 - m.giro) < m.margine ? 1 : -1; m.interesse += m.ultimo > 0 ? m.passo : -0.2; m.colpi += 1; }
            if (m.giro > 1 + m.margine) { if (!m.toccato) { m.ultimo = -1; m.interesse -= 0.16; } m.giro -= 1; m.toccato = false; }
            return m.interesse >= 1 ? 'morde' : m.interesse <= 0 || m.t > 12 ? 'via' : null;
        },
        nuova: (p, taglia, luogo, aiuti = {}) => sfida(p, taglia, aiuti, { dist: 0.75, zona: [0.12, 0.84], salto: false, corrente: luogo.corrente ?? 0 }),
        avanza(d, { colpo }, s) {
            if (d.esito) return d;
            d.t += s; d.resta -= s;
            if (d.resta <= 0) {
                if (d.fase === 'finta') { d.dir *= -1; passa(d, 'scatto', fra(0.6, 0.9) + 0.09 * d.duro); d.tensione += (0.07 + 0.03 * d.duro) * d.forza * (d.aiuti.tensione ?? 1); }
                else if (d.fase === 'risale') { d.salto = false; passa(d, 'salto', 0.95 - 0.05 * d.duro); }
                else if (['scatto', 'salto'].includes(d.fase)) passa(d, 'riposo', fra(1.1, 1.8) - 0.12 * d.duro);
                else if (Math.random() < 0.3) passa(d, 'risale', 0.5);
                else passa(d, 'finta', 0.5 - 0.03 * d.duro);
            }
            const corre = d.fase === 'scatto', q = 1 - d.resta / d.durata, tenuta = d.aiuti.tensione ?? 1;
            d.tira = corre ? d.forza : 0.25;
            if (colpo) {
                if (d.fase === 'salto') { // un solo tocco, nel punto più alto
                    if (!d.salto) { d.salto = true; if (Math.abs(q - 0.5) < 0.2 * (d.aiuti.zona ?? 1)) { d.vigore -= 0.22; d.dist -= 0.09; d.avviso = 'bravo'; } else d.tensione += 0.22 * tenuta; }
                } else if (corre) d.tensione += (0.2 + 0.03 * d.duro) * d.forza * tenuta;
                else { d.dist -= 0.036 * (d.aiuti.recupero ?? 1) * (1.3 - 0.45 * d.vigore); d.tensione += 0.105 * tenuta; d.vigore -= 0.012; }
            }
            if (d.fase !== 'salto') d.avviso = null;
            d.tensione -= s * (corre ? 0.12 : ['riposo', 'nuota'].includes(d.fase) ? 0.38 : 0.2);
            if (corre) d.dist += s * 0.1 * d.forza;
            else if (d.fase === 'riposo') d.vigore -= s * 0.02;
            d.x += (d.dir * (corre ? 1.3 : 0.3) + d.corrente * Math.sin(d.t) * 0.4) * s;
            if (Math.abs(d.x) > 1) { d.x = Math.sign(d.x); d.dir = -d.dir; }
            d.canna = stringi(d.canna + stringi(-d.dir * 0.6 - d.canna, -4 * s, 4 * s), -1, 1);
            return verdetto(d, s, ['riposo', 'nuota'].includes(d.fase) ? 0.06 : -1, 1.3 - 0.1 * d.duro);
        },
        frase: (d) => (d.avviso === 'bravo' ? 'Perfetto! È stordito.' : { scatto: 'Scatta! Fermo, non toccare!', finta: 'Occhio, sta per scattare…', risale: 'Sta per saltare…', salto: 'Tocca quando è in cima!' }[d.fase] ?? 'Tocca, tocca, tocca!')
    };

    /* ── Surfcasting: due tocchi per lanciare (forza e mira), poi si recupera insieme alle onde ── */
    const surf = {
        carica: () => ({ t: 0, forza: null, v: 0 }),
        muovi(l, s) { l.t += s; l.v = l.forza === null ? altalena(l.t * 1.05) : altalena(0.5 + l.t * 1.5); },
        /** Primo tocco: la forza. Secondo: la mira, il centro è 0,5. */
        premi(l) {
            if (l.forza === null) { l.forza = l.v; l.t = 0; return null; }
            const fuori = Math.abs(l.v - 0.5) * 2;
            return fuori > 0.75 ? { manca: 'Lancio storto: è finito negli scogli!' } : { via: true, potenza: stringi(l.forza * (1 - fuori * 0.45)), perfetto: l.forza > 0.88 && fuori < 0.22 };
        },
        nuova: (p, taglia, luogo, aiuti = {}) => passa(sfida(p, taglia, aiuti, { dist: 0.95, zona: [0.26, 0.8], onda: 'riva', mosso: (luogo.corrente ?? 0) * 0.12 + (luogo.risacca ?? 0) * 0.3 }), 'nuota', 1.9),
        avanza(d, { giu }, s) {
            if (d.esito) return d;
            d.t += s; d.resta -= s;
            if (d.resta <= 0) {
                if (d.onda === 'riva' && d.fase === 'nuota' && Math.random() < 0.12 + 0.1 * d.duro) { d.dir *= -1; passa(d, 'scatto', 0.75); } // un guizzo rovina i piani
                else { d.onda = d.onda === 'riva' ? 'largo' : 'riva'; if (Math.random() < 0.5) d.dir *= -1; passa(d, d.onda === 'riva' ? 'nuota' : 'affonda', d.onda === 'riva' ? fra(1.5, 2.6) : fra(1, 1.6) + 0.1 * d.duro); }
            }
            const contro = d.fase !== 'nuota'; // l'acqua torna al largo, o il pesce scatta
            d.tira = contro ? d.forza : 0.35;
            d.avviso = !contro && d.resta < 0.45 ? 'cambia' : null;
            const verso = giu ? (contro ? 0.92 + 0.2 * d.forza + 0.03 * d.duro + d.mosso : 0.52 + 0.08 * d.forza) : contro ? 0.4 + 0.08 * d.forza : 0.04;
            d.tensione += (verso - d.tensione) * (1 - Math.exp(-s * (verso > d.tensione ? (contro ? 2.7 + 0.22 * d.duro : 2.3) * (d.aiuti.tensione ?? 1) : contro ? 3.4 : 1.5)));
            if (giu && !contro) d.dist -= s * 0.17 * (d.aiuti.recupero ?? 1) * (1.15 - 0.4 * d.vigore);
            else if (contro) d.dist += s * (giu ? 0.02 : 0.07) * d.forza;
            if (d.buona) d.vigore -= s * 0.07;
            d.x += d.dir * (contro ? 0.7 : 0.25) * s;
            if (Math.abs(d.x) > 0.9) { d.x = Math.sign(d.x) * 0.9; d.dir = -d.dir; }
            d.canna = stringi(d.canna + stringi(-d.dir * 0.4 - d.canna, -3 * s, 3 * s), -1, 1);
            const larga = 1 + ((d.aiuti.zona ?? 1) - 1) * 0.5; // la canna migliore perdona di più in alto
            d.zona = [0.26 / larga, Math.min(0.92, 0.8 * larga)];
            return verdetto(d, s, 0.14, 0.7 - 0.08 * d.duro);
        },
        frase: (d) => (d.fase === 'scatto' ? 'Guizza via! Lascia!' : d.onda === 'largo' ? 'L\'acqua torna al largo: lascia!' : d.avviso === 'cambia' ? 'L\'onda finisce…' : 'L\'onda lo spinge a riva: tieni premuto!')
    };

    /* ── Bolentino: si cala il piombo fino al banco, poi si alza la canna a tempo ── */
    const bolentino = {
        carica: () => ({ t: 0, prof: 0, banco: fra(0.42, 0.84), v: fra(0.05, 0.1) * (Math.random() < 0.5 ? -1 : 1), alto: 0.085 }),
        muovi(l, s) {
            l.t += s;
            l.prof = Math.min(1, l.prof + s * (0.24 + 0.2 * l.prof)); // scende sempre più in fretta
            l.banco += l.v * s;
            if (l.banco < 0.38 || l.banco > 0.88) { l.banco = stringi(l.banco, 0.38, 0.88); l.v = -l.v; }
            return l.prof >= 1 ? { manca: 'Il piombo si è incagliato sul fondo!' } : null;
        },
        lascia(l) {
            const fuori = Math.abs(l.prof - l.banco);
            return fuori < l.alto ? { via: true, potenza: 0.4 + 0.6 * l.prof, perfetto: fuori < 0.03 } : { manca: l.prof < l.banco ? 'Troppo in alto: i pesci sono più giù.' : 'Troppo giù: il banco era più in alto.' };
        },
        nuova: (p, taglia, luogo, aiuti = {}) => sfida(p, taglia, aiuti, { dist: 0.85, tensione: 0.1, ago: 0, fretta: 0.98 + 0.04 * (Pesca.RARITA[p.rarita].stelle - 1), centro: 0.6, largo: (0.32 - 0.035 * (Pesca.RARITA[p.rarita].stelle - 1)) * (aiuti.zona ?? 1), resta: 3, durata: 3, corrente: luogo.corrente ?? 0 }),
        avanza(d, { giu, colpo }, s) {
            if (d.esito) return d;
            d.t += s; d.resta -= s;
            if (d.resta <= 0) {
                if (d.fase === 'nuota') passa(d, 'finta', 0.55);
                else if (d.fase === 'finta') passa(d, 'affonda', fra(0.9, 1.4) + 0.12 * d.duro);
                else passa(d, 'nuota', fra(2.6, 4) - 0.25 * d.duro);
            }
            const giuPesce = d.fase === 'affonda', tenuta = d.aiuti.tensione ?? 1;
            d.tira = giuPesce ? d.forza : 0.3;
            if (!giuPesce) d.ago = altalena(d.fretta * (d.corsa = (d.corsa ?? 0) + s * 2) * 0.62);
            d.zona = [d.centro - d.largo / 2, d.centro + d.largo / 2];
            d.avviso = null;
            if (giuPesce) { // si tiene duro: la lenza soffre un po', ma il pesce non scende
                if (giu) d.tensione += s * 0.1 * d.forza * tenuta; else d.dist += s * 0.2 * d.forza;
            } else {
                if (colpo) {
                    const fuori = Math.abs(d.ago - d.centro) / (d.largo / 2);
                    if (fuori < 1) { d.dist -= (fuori < 0.4 ? 0.135 : 0.1) * (d.aiuti.recupero ?? 1); d.vigore -= 0.1; d.tensione -= 0.03; d.centro = fra(0.28, 0.72); d.ultimo = 1; d.quando = d.t; }
                    else { d.tensione += (0.2 + 0.025 * d.duro) * tenuta; d.dist += 0.03; d.ultimo = -1; d.quando = d.t; }
                }
                d.dist += s * 0.012 * d.forza;
            }
            if (d.quando !== undefined && d.t - d.quando < 0.6) d.avviso = d.ultimo > 0 ? 'su' : 'tardi';
            d.tensione = Math.max(0.05, d.tensione - s * 0.025);
            d.x = Math.sin(d.t * 1.7) * 0.3 + Math.sin(d.t * 0.6) * d.corrente * 0.3;
            d.dir = Math.cos(d.t * 1.7) < 0 ? -1 : 1;
            return verdetto(d, s, 0, 9);
        },
        frase: (d) => (d.fase === 'affonda' ? 'Si butta giù: tieni premuto!' : d.fase === 'finta' ? 'Sta per scendere: preparati a tenere…' : d.avviso === 'su' ? 'Su! Bravo!' : d.avviso === 'tardi' ? 'Fuori tempo: la lenza soffre!' : 'Tocca quando la lancetta è nel verde!')
    };

    return { spinning, surf, bolentino, stringi };
})();
