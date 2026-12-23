'use strict';
/* Duello fra pesci: solo regole, niente schermo (si prova anche da node). La finestra è in lotta.js.
   È in tempo reale: si chiama Duello.avanza(d, secondi) a ogni passo e si leggono i fatti da d.eventi.
   Tre idee: la quota (0 a galla, 1 mezz'acqua, 2 sul fondo), il fiato che ogni mossa consuma e il mare che cambia.
   Un colpo si carica (e si vede), scatta alla quota di chi attacca e prende solo chi si trova lì:
   ci si sposta, oppure si fa la contro-onda all'ultimo momento. Due colpi insieme alla stessa quota = tiro alla fune.
   Durante il duello non si salva nulla: XP, evoluzioni e cura si scrivono in pesciStore.js alla fine. */
const Duello = (() => {
    const caso = (lista) => lista[Math.floor(Math.random() * lista.length)];
    const fra = (a, b) => a + Math.random() * (b - a);
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

    let dati = null;

    const FIATO = 100, RECUPERO = 13; // fiato al secondo
    const VOLO = 0.26; // dallo scatto al colpo
    const PARATA = 0.42, PERFETTA = 0.2, RIPARA = 0.8, COSTO_PARATA = 8; // la contro-onda: quanto dura, quando è perfetta, quando si può rifare
    const DANNI = 0.62; // più è basso, più il duello è lungo
    const XP_DIVISORE = 4, XP_SCONFITTA = 0.35;
    const PRINCIPIANTE = 7; // sotto questo livello l'allenatore è più lento e schiera i pesci più deboli
    const DA_LIVELLO = { comune: 1, 'non comune': 8, raro: 16, leggendario: 30 }; // livello del caposquadra da cui si incontra ogni rarità
    const ATTESA_CAMBIO = 8;
    const MARI = ['calma', 'forte', 'risacca'];
    const altro = (chi) => (chi === 'io' ? 'lui' : 'io');

    /* ── Pesci ── */
    const libero = { stato: 'libero', resta: 0, mossa: null, parata: 0, ripara: 0 };
    const combattente = ({ uid, specieId, livello, borgoCattura }) => {
        const specie = PesciStore.specie(specieId), { ps, ...forza } = PesciStore.statistiche(specie, livello);
        const casa = specie.casa ?? dati.mare.casa[specie.tipo];
        return { uid, specie, livello, regione: borgoCattura, ps, psMax: ps, forza, casa, y: casa, vuole: casa, fiato: FIATO, usi: {}, effetti: {}, veleno: null, ...libero };
    };
    /** Pesci dell'allenatore: tipici del borgo, al livello del caposquadra o quasi, mai più di quanti ne ha il giocatore. Se sono cresciuti, sono già evoluti. */
    const squadraRivale = (borgo, livelloCapo, quantiMiei, { rnd = Math.random, esatti = false } = {}) => {
        const caso = (lista) => lista[Math.floor(rnd() * lista.length)]; // nei tornei il caso ha un seme: stessa data, stessi avversari
        const pronte = dati.pesci.filter((p) => p.borghiBonus.includes(borgo) && livelloCapo >= DA_LIVELLO[p.rarita]);
        const facile = livelloCapo < PRINCIPIANTE;
        if (facile) pronte.sort((a, b) => a.xp_base - b.xp_base).splice(3);
        const quanti = esatti ? quantiMiei : facile ? 1 + Math.floor(rnd() * Math.min(3, quantiMiei)) : Math.min(quantiMiei, caso([2, 3, 3]));
        return Array.from({ length: Math.min(quanti, pronte.length) }, () => {
            let [specie] = pronte.splice(Math.floor(rnd() * pronte.length), 1);
            const livello = stringi(livelloCapo + (esatti ? 0 : caso(facile ? [-1, 0] : [-1, 0, 1])), 1, dati.crescita.livelloMax);
            for (;;) {
                const strade = (specie.evoluzioni ?? []).filter((v) => livello >= v.livello + 2 && (!v.borghi || v.borghi.includes(borgo)));
                if (!strade.length) break;
                specie = PesciStore.specie(caso(strade).in);
            }
            return { uid: null, specieId: specie.id, livello, borgoCattura: borgo };
        });
    };
    const nuovo = (miei, suoi, borgo) => {
        const d = {
            miei: miei.map(combattente), suoi: suoi.map(combattente), io: 0, lui: 0, borgo, t: 0, scesi: new Set([0]), battuti: [], cambio: false, attesaCambio: 0,
            mare: { tipo: dati.regioni[borgo].mare, verso: caso([-1, 1]), resta: 14, prossimo: null, onda: 3 }, presa: null, eventi: [], esito: null, stile: dati.allenatori[borgo].stile ?? {}, mente: { pausa: 2, visto: null }
        };
        for (const chi of ['io', 'lui']) Object.assign(attivo(d, chi), { stato: 'entra', resta: 1.2 });
        return d;
    };
    const attivo = (d, chi) => (chi === 'io' ? d.miei[d.io] : d.suoi[d.lui]);
    const quota = (c) => Math.round(c.y);
    const effetto = (c, k) => (c.effetti[k]?.resta > 0 ? c.effetti[k].valore : 1);
    const usiRimasti = (c, m) => { const max = dati.effetti[m.effetto]?.usi; return max ? max - (c.usi[m.nome] ?? 0) : Infinity; };
    const costo = (m) => (m.potenza ? Math.round(14 + m.potenza * 0.42) : 20);
    /** Secondi di carica: i colpi pesanti e imprecisi si vedono arrivare meglio. */
    const carica = (m) => (m.effetto === 'priorita' ? 0.3 : !m.potenza ? (dati.effetti[m.effetto].quota ? 0.9 : 0.35) : 0.4 + (100 - m.precisione) * 0.012 + m.potenza * 0.0022);
    const raggio = (m) => (m.larga ? 1.4 : 0.55);

    /* ── Danni ── */
    /** Il mare: nella corrente forte conta da che parte si attacca, ma sul fondo si è al riparo. Chi è di casa in quel mare non è mai sfavorito. */
    const diCasa = (d, c) => dati.regioni[c.regione]?.mare === d.mare.tipo;
    const spinta = (d, chi) => {
        const c = attivo(d, chi);
        if (d.mare.tipo !== 'forte' || quota(c) === 2) return 1;
        return d.mare.verso === (chi === 'io' ? 1 : -1) ? 1.2 : diCasa(d, c) ? 1 : 0.85;
    };
    const danno = (d, chi, m, dado = fra(0.88, 1)) => {
        const da = attivo(d, chi), a = attivo(d, altro(chi));
        const tipo = PesciStore.vantaggioTipo(m.tipo, a.specie.tipo), regione = PesciStore.vantaggioRegione(da.regione, a.regione), giusta = m.quota === quota(da), scoperto = ['affanno', 'rientro', 'stordito'].includes(a.stato);
        const base = (2 * da.livello / 5 + 2) * m.potenza * (da.forza.att * effetto(da, 'att')) / (a.forza.dif * effetto(a, 'dif')) / 50 + 2;
        const quanto = base * DANNI * (m.tipo === da.specie.tipo ? dati.efficacia.stessoTipo : 1) * tipo * regione * (giusta ? dati.mare.quotaGiusta : 1) * (scoperto ? 1.4 : 1) * spinta(d, chi) * dado;
        return { quanto, tipo, regione, giusta, scoperto };
    };
    const ferisci = (d, chi, quanto, piu) => {
        const c = attivo(d, chi);
        quanto = Math.min(c.ps, Math.max(1, Math.round(quanto)));
        c.ps -= quanto;
        d.eventi.push({ ...piu, che: 'colpo', chi, quanto });
        if (c.stato === 'carica' && c.mossa.effetto === 'cura') { Object.assign(c, { stato: 'libero', mossa: null }); d.eventi.push({ che: 'interrotto', chi }); }
        if (c.ps <= 0) cade(d, chi);
    };
    const cade = (d, chi) => {
        const c = attivo(d, chi);
        d.eventi.push({ che: 'ko', chi });
        d.presa = null;
        Object.assign(c, { stato: 'ko', resta: 0, mossa: null });
        const l = attivo(d, altro(chi));
        if (l.stato !== 'ko') Object.assign(l, libero);
        if (chi === 'lui') { d.battuti.push(c); if (d.lui + 1 >= d.suoi.length) d.esito ??= 'vinta'; else c.resta = 1.3; }
        else if (d.miei.some((x) => x.ps > 0)) d.cambio = true;
        else d.esito ??= 'persa';
    };
    const entra = (d, chi, i) => {
        d[chi] = i;
        if (chi === 'io') d.scesi.add(i);
        const c = attivo(d, chi);
        Object.assign(c, libero, { stato: 'entra', resta: 0.9, y: c.casa, vuole: c.casa, fiato: Math.max(c.fiato, 70), effetti: {} });
        d.mente.visto = null;
        d.eventi.push({ che: 'entra', chi });
    };

    /* ── Comandi: valgono per tutti e due ── */
    const muovi = (d, chi, dove) => { const c = attivo(d, chi); if (!d.presa) c.vuole = stringi(Math.round(dove), 0, 2); };
    const puo = (d, chi, m) => { const c = attivo(d, chi); return !d.presa && !d.cambio && c.stato === 'libero' && c.fiato >= costo(m) * 0.5 && usiRimasti(c, m) > 0; };
    const attacca = (d, chi, i) => {
        const c = attivo(d, chi), m = c.specie.mosse[i];
        if (!m || !puo(d, chi, m)) return false;
        c.fiato -= costo(m);
        if (dati.effetti[m.effetto]?.usi) c.usi[m.nome] = (c.usi[m.nome] ?? 0) + 1;
        // Il colpo parte dalla corsia in cui ci si trova.
        const tempo = carica(m) * (chi === 'lui' ? (c.livello < PRINCIPIANTE ? 1.5 : 1.2) : 1);
        Object.assign(c, { stato: 'carica', resta: tempo, durata: tempo, mossa: m, vuole: quota(c), parata: 0 });
        d.eventi.push({ che: 'carica', chi, m });
        return true;
    };
    const para = (d, chi) => {
        const c = attivo(d, chi);
        if (d.presa) { if (chi === 'io') tira(d); return true; }
        if (d.cambio || c.stato !== 'libero' || c.ripara > 0 || c.fiato < COSTO_PARATA) return false;
        Object.assign(c, { parata: PARATA, ripara: RIPARA, fiato: c.fiato - COSTO_PARATA });
        d.eventi.push({ che: 'parata', chi });
        return true;
    };
    /** Tiro alla fune: ogni tocco è uno strattone. */
    const tira = (d) => { if (d.presa) { d.presa.forza += 0.1 * d.presa.mio; d.presa.tocchi += 1; } };
    const cambia = (d, i) => {
        if (i === d.io || !(d.miei[i]?.ps > 0) || d.esito || (!d.cambio && (d.attesaCambio > 0 || d.presa || attivo(d, 'io').stato !== 'libero'))) return false;
        d.cambio = false;
        d.attesaCambio = ATTESA_CAMBIO;
        entra(d, 'io', i);
        return true;
    };

    /* ── Il colpo arriva ── */
    const DURATE = { att: 10, dif: 10, vel: 8, precisione: 5 };
    const applica = (d, chi, m) => {
        const eff = dati.effetti[m.effetto], da = attivo(d, chi), a = attivo(d, altro(chi));
        if (!eff || (eff.probabilita && Math.random() * 100 >= eff.probabilita)) return;
        const dici = (su) => d.eventi.push({ che: 'effetto', chi: su, effetto: m.effetto });
        if (eff.quota) {
            const prima = da.ps;
            da.ps = Math.min(da.psMax, da.ps + Math.ceil(da.psMax * eff.quota));
            d.eventi.push({ che: 'cura', chi, quanto: da.ps - prima });
        } else if (eff.stat) {
            const su = eff.su === 'se' ? chi : altro(chi), c = attivo(d, su);
            if (c.ps <= 0) return;
            c.effetti[eff.stat] = { valore: eff.gradi > 0 ? 1.35 : 0.72, resta: DURATE[eff.stat] };
            dici(su);
        } else if (a.ps > 0 && m.effetto === 'veleno') { a.veleno = { resta: 8, tic: 2 }; dici(altro(chi)); }
        else if (a.ps > 0 && m.effetto === 'stordisce') { Object.assign(a, { stato: 'stordito', resta: 1.1, mossa: null }); dici(altro(chi)); }
    };
    const rientra = (c, quanto) => Object.assign(c, { stato: 'rientro', resta: quanto, durata: quanto });
    const colpisce = (d, chi) => {
        const da = attivo(d, chi), su = altro(chi), a = attivo(d, su), m = da.mossa, lontano = Math.abs(da.y - a.y);
        // Si lanciano tutti e due alla stessa quota: si azzannano.
        if (a.mossa?.potenza && lontano < 0.55 && (a.stato === 'scatto' || (a.stato === 'carica' && a.resta < 0.2))) {
            const mia = attivo(d, 'io'), sua = attivo(d, 'lui');
            d.presa = { forza: 0, resta: 3.2, tocchi: 0, mio: stringi(Math.sqrt(mia.forza.att / sua.forza.att) * (0.8 + 0.2 * stringi(mia.fiato / 60)), 0.75, 1.35), suo: 0.3 + stringi(sua.livello / 100) * 0.22, mosse: { io: mia.mossa, lui: sua.mossa } };
            for (const c of [mia, sua]) Object.assign(c, { stato: 'presa', resta: 0, mossa: null });
            d.eventi.push({ che: 'presa' });
            return;
        }
        rientra(da, 0.4);
        if (a.stato === 'entra' || a.stato === 'ko' || lontano >= raggio(m)) {
            rientra(da, 0.75); // colpo a vuoto: resta scoperto
            if (a.stato !== 'ko') d.eventi.push({ che: 'schivato', chi: su, quasi: lontano < raggio(m) + 0.5 });
            return;
        }
        const x = danno(d, chi, m);
        if (a.parata > 0) {
            const perfetta = PARATA - a.parata <= PERFETTA;
            d.eventi.push({ che: 'contro', chi: su, perfetta });
            a.parata = 0;
            a.fiato = Math.min(FIATO, a.fiato + (perfetta ? 22 : 6));
            if (perfetta) { Object.assign(da, { stato: 'stordito', resta: 1.1, mossa: null }); if (x.quanto < 6) return; }
            return ferisci(d, su, x.quanto * (perfetta ? 0.12 : 0.45), { parato: true });
        }
        ferisci(d, su, x.quanto, x);
        if (a.ps > 0) applica(d, chi, m);
    };
    const finePresa = (d) => {
        const p = d.presa, vince = p.forza >= 0 ? 'io' : 'lui', perde = altro(vince), x = danno(d, vince, p.mosse[vince]);
        d.presa = null;
        rientra(attivo(d, vince), 0.3);
        Object.assign(attivo(d, perde), { stato: 'stordito', resta: 0.9 });
        d.eventi.push({ che: 'strappo', chi: vince });
        ferisci(d, perde, x.quanto * 1.2, x);
    };

    /* ── Il mare ── */
    const mare = (d, s) => {
        const m = d.mare;
        m.resta -= s;
        if (!m.prossimo && m.resta < 2.5) { m.prossimo = caso(MARI.filter((x) => x !== m.tipo)); d.eventi.push({ che: 'mareArriva', tipo: m.prossimo }); }
        if (m.resta <= 0) { Object.assign(m, { tipo: m.prossimo, prossimo: null, resta: fra(11, 16), verso: caso([-1, 1]), onda: 2.2 }); d.eventi.push({ che: 'mare', tipo: m.tipo }); }
        if (m.tipo !== 'risacca') return;
        m.onda -= s;
        if (m.onda > 0) return;
        m.onda = fra(3, 4);
        // La risacca sposta di una quota chi non è di casa e non sta già attaccando.
        const giu = m.verso > 0 ? 1 : -1;
        for (const chi of ['io', 'lui']) { const c = attivo(d, chi); if (!diCasa(d, c) && ['libero', 'affanno', 'stordito'].includes(c.stato)) { c.y = stringi(c.y + giu * 0.6, 0, 2); c.vuole = stringi(quota(c) + (Math.abs(c.vuole - c.y) < 0.7 ? 0 : giu), 0, 2); } }
        d.eventi.push({ che: 'ondata', verso: giu });
        m.verso = -m.verso;
    };

    /* ── L'allenatore ── */
    const pensa = (d, s) => {
        const c = attivo(d, 'lui'), a = attivo(d, 'io'), n = d.mente, bravo = stringi((c.livello - 3) / 35), st = d.stile, cieco = c.effetti.precisione?.resta > 0;
        if (c.stato !== 'libero' || a.stato === 'ko' || d.cambio) return;
        // Il colpo del giocatore: una sola decisione, dopo il tempo di riflesso.
        if (a.stato === 'carica' && a.mossa.potenza) {
            if (n.visto !== a.mossa) {
                Object.assign(n, { visto: a.mossa, fra: (0.5 - 0.24 * bravo) * fra(0.8, 1.3) + (cieco ? 0.3 : 0), para: null });
            }
            if (n.fra > 0 && (n.fra -= s) <= 0 && Math.abs(c.y - a.y) < raggio(a.mossa) + 0.3) {
                const x = Math.random() * (cieco ? 2 : 1), schiva = (c.livello < PRINCIPIANTE ? 0.24 : 0.32) + 0.24 * bravo + (st.schiva ?? 0), parare = 0.08 + 0.27 * bravo + (st.para ?? 0);
                if (x < schiva) { const qui = quota(a), vie = [0, 1, 2].filter((q) => Math.abs(q - qui) >= raggio(a.mossa)); if (vie.length) { c.vuole = vie.sort((p, q) => Math.abs(p - c.y) - Math.abs(q - c.y))[0]; n.pausa = 0.3; } }
                else if (x < schiva + parare) n.para = fra(0.02, 0.34); // non sempre a tempo
            }
        } else if (a.stato !== 'scatto') n.visto = null;
        if (n.para && a.stato === 'scatto' && a.resta <= n.para) { n.para = null; para(d, 'lui'); return; }

        n.pausa -= s;
        const punibile = ['affanno', 'rientro', 'stordito'].includes(a.stato) && a.resta > 0.35;
        if (n.pausa > 0 && !(punibile && n.pausa < 0.8)) return;
        if (a.stato === 'carica' && n.visto && Math.random() < 0.7) { n.pausa = 0.2; return; }
        const mosse = c.specie.mosse.map((m, i) => ({ m, i })).filter(({ m }) => usiRimasti(c, m) > 0);
        const pronti = mosse.filter(({ m }) => m.potenza && c.fiato >= costo(m) * (bravo > 0.4 || !punibile ? 1 : 0.7));
        if (!pronti.length) { c.vuole = c.casa; n.pausa = 0.5; return; } // torna a casa a riprendere fiato
        const cura = mosse.find(({ m }) => dati.effetti[m.effetto]?.quota);
        if (cura && c.ps < c.psMax * 0.4 && Math.random() < 0.5 && attacca(d, 'lui', cura.i)) return riposa(d, bravo);
        const furbe = mosse.filter(({ m }) => { const f = dati.effetti[m.effetto]; return !m.potenza && f?.stat && !((f.su === 'se' ? c : a).effetti[f.stat]?.resta > 0) && c.fiato > 55; });
        if (furbe.length && !punibile && Math.random() < 0.2 && attacca(d, 'lui', caso(furbe).i)) return riposa(d, bravo);
        const arriva = pronti.filter(({ m }) => Math.abs(c.y - a.y) < raggio(m) - 0.1);
        if (!arriva.length) { c.vuole = quota(a); n.pausa = 0.12; return; } // si porta alla quota giusta
        const peso = ({ m }) => danno(d, 'lui', m, 1).quanto * (punibile ? 1 / carica(m) : 1) * fra(0.5, 1.2);
        const scelta = arriva.map((x) => [peso(x), x]).sort((p, q) => q[0] - p[0])[0][1];
        if (attacca(d, 'lui', scelta.i)) riposa(d, bravo);
    };
    const riposa = (d, bravo) => { const c = attivo(d, 'lui'); d.mente.pausa = ((c.livello < PRINCIPIANTE ? 1.5 : 1.15) - 0.55 * bravo) * fra(0.7, 1.3) * (d.stile.calma ?? 1); };

    /* ── Un passo ── */
    const passo = (d, chi, s) => {
        const c = attivo(d, chi), a = attivo(d, altro(chi));
        for (const k in c.effetti) c.effetti[k].resta -= s;
        c.parata = Math.max(0, c.parata - s);
        c.ripara = Math.max(0, c.ripara - s);
        if (c.stato === 'ko') { if (chi === 'lui' && !d.esito && (c.resta -= s) <= 0) entra(d, 'lui', d.lui + 1); return; }
        if (c.veleno && (c.veleno.tic -= s) <= 0) {
            c.veleno.tic = 2; c.veleno.resta -= 2;
            if (c.veleno.resta <= 0) c.veleno = null;
            if (c.ps > 1) ferisci(d, chi, Math.min(c.ps - 1, c.psMax / 28), { veleno: true }); // il veleno da solo non manda mai KO
        }
        // Quota: chi è più veloce si sposta prima.
        if (['libero', 'entra'].includes(c.stato)) {
            const v = 3.3 * stringi(Math.sqrt(c.forza.vel / a.forza.vel), 0.75, 1.3) * effetto(c, 'vel') * s;
            c.y += stringi(c.vuole - c.y, -v, v);
        }
        if (['libero', 'rientro', 'stordito', 'entra'].includes(c.stato)) {
            const aCasa = quota(c) === c.casa;
            c.fiato = Math.min(FIATO, c.fiato + s * RECUPERO * (aCasa ? 1.5 : 0.85) * (d.mare.tipo === 'calma' ? 1.25 : 1) * (diCasa(d, c) ? 1.2 : 1));
        }
        if (c.stato === 'libero') { if (c.fiato <= 0) affanna(d, chi); return; }
        if ((c.resta -= s) > 0) return;
        if (c.stato === 'carica') {
            if (c.mossa.potenza) { Object.assign(c, { stato: 'scatto', resta: VOLO, durata: VOLO }); d.eventi.push({ che: 'scatto', chi }); } else { const m = c.mossa; Object.assign(c, { stato: 'libero', mossa: null }); applica(d, chi, m); }
        } else if (c.stato === 'scatto') colpisce(d, chi);
        else if (c.stato === 'affanno') Object.assign(c, { stato: 'libero', fiato: 38 });
        else if (['rientro', 'stordito', 'entra'].includes(c.stato)) { Object.assign(c, { stato: 'libero', mossa: null }); if (c.fiato <= 0) affanna(d, chi); }
    };
    const affanna = (d, chi) => { Object.assign(attivo(d, chi), { stato: 'affanno', resta: 2.3, durata: 2.3, fiato: 0 }); d.eventi.push({ che: 'affanno', chi }); };
    /** Avanza di `s` secondi. Si ferma da solo quando tocca scegliere il prossimo pesce (d.cambio) o a fine duello (d.esito). */
    const avanza = (d, s) => {
        if (d.esito || d.cambio) return d;
        d.t += s;
        d.attesaCambio = Math.max(0, d.attesaCambio - s);
        if (d.presa) {
            const p = d.presa;
            p.resta -= s;
            p.forza -= s * p.suo * (1 + 0.5 * Math.sin(d.t * 5));
            if (Math.abs(p.forza) >= 1 || p.resta <= 0) finePresa(d);
            return d;
        }
        mare(d, s);
        pensa(d, s);
        for (const chi of ['io', 'lui']) if (!d.presa && !d.esito && !d.cambio) passo(d, chi, s);
        return d;
    };
    /** XP a testa: quella dei pesci battuti, divisa fra chi è sceso in acqua. */
    const premio = (d) => {
        const vale = (c) => c.specie.xp_base * c.livello / XP_DIVISORE;
        const tutta = d.battuti.reduce((n, c) => n + vale(c), d.esito === 'persa' ? vale(attivo(d, 'lui')) * XP_SCONFITTA : 0);
        return Math.floor(tutta / d.scesi.size);
    };

    return { usaDati(x) { dati = x; }, squadraRivale, nuovo, avanza, attivo, quota, muovi, puo, attacca, para, cambia, costo, carica, raggio, usiRimasti, danno, premio, diCasa, VOLO, PERFETTA };
})();
