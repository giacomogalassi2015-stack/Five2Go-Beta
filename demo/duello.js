'use strict';
/* Duello fra pesci: solo regole, niente schermo (si prova anche da node). La finestra è in lotta.js.
   È in tempo reale: si chiama Duello.avanza(d, secondi) a ogni passo e si leggono i fatti da d.eventi.
   Tre idee: la quota (0 a galla, 1 mezz'acqua, 2 sul fondo), il fiato che ogni mossa consuma e il mare che cambia.
   Un colpo si carica (e si vede), scatta alla quota di chi attacca e prende solo chi si trova lì:
   ci si sposta, oppure si fa la contro-onda all'ultimo momento. Due colpi insieme alla stessa quota = tiro alla fune.
   Quello che si impara giocando: l'affondo (ritoccare quando il cerchio si chiude), la finta (cambiare quota mentre si carica),
   la catena (colpi diversi di fila), l'Onda grande (una per tipo di pesce), gli oggetti portati dal mare e i talenti di ogni pesce.
   Fra amici (rete.js) `lui` è una persona: d.umano spegne l'allenatore, il gioco gira sul telefono dell'Host e l'altro riceve `scatta(d)`,
   lo stato visto dalla sua parte, e lo rimette nel suo duello con `ricevi`.
   Durante il duello non si salva nulla: XP, evoluzioni e cura si scrivono in pesciStore.js alla fine. */
const Duello = (() => {
    const caso = (lista) => lista[Math.floor(Math.random() * lista.length)];
    const fra = (a, b) => a + Math.random() * (b - a);
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

    let dati = null;

    const FIATO = 100, RECUPERO = 13; // fiato al secondo
    const VOLO = 0.26; // dallo scatto al colpo
    const PARATA = 0.42, PERFETTA = 0.2, RIPARA = 0.8, COSTO_PARATA = 8; // la contro-onda: quanto dura, quando è perfetta, quando si può rifare
    const AFFONDO = 0.22, FINTA = 10; // ultimi secondi di carica in cui ritoccare; fiato che costa una finta
    const CATENA = 5, MEMORIA = 7; // anelli al massimo, e secondi prima che la catena si spezzi
    const POSTO = { io: 0.233, lui: 0.767 }; // dove stanno i pesci, da 0 a 1: serve agli oggetti che passano
    const STILI = [['S', 18, 0.3], ['A', 12, 0.2], ['B', 7, 0.1], ['C', 3, 0.05], ['D', 0, 0]]; // voto, punti per pesce rivale, XP in più
    const DANNI = 0.62; // più è basso, più il duello è lungo
    const XP_DIVISORE = 4, XP_SCONFITTA = 0.35;
    const PRINCIPIANTE = 7; // sotto questo livello l'allenatore è più lento e schiera i pesci più deboli
    const DA_LIVELLO = { comune: 1, 'non comune': 8, raro: 16, leggendario: 30 }; // livello del caposquadra da cui si incontra ogni rarità
    const ATTESA_CAMBIO = 8;
    const MARI = ['calma', 'forte', 'risacca'];
    const altro = (chi) => (chi === 'io' ? 'lui' : 'io');

    /* ── Pesci ── */
    const libero = { stato: 'libero', resta: 0, mossa: null, parata: 0, ripara: 0 };
    const combattente = ({ uid, specieId, livello, borgoCattura, talenti = [], peso }) => {
        const specie = PesciStore.specie(specieId), { ps, ...forza } = PesciStore.statistiche(specie, livello);
        const casa = specie.casa ?? dati.mare.casa[specie.tipo];
        const taglia = peso ? stringi((peso - specie.pesoMin) / (specie.pesoMax - specie.pesoMin)) : 0.5; // quanto è grosso per la sua specie
        return { uid, specie, livello, talenti, taglia, regione: borgoCattura, ps, psMax: ps, forza, casa, y: casa, vuole: casa, fiato: FIATO, usi: {}, effetti: {}, veleno: null, ...libero };
    };
    /** Pesci dell'allenatore: tipici del borgo, al livello del caposquadra o quasi, mai più di quanti ne ha il giocatore. Se sono cresciuti, sono già evoluti. */
    const squadraRivale = (borgo, livelloCapo, quantiMiei, { rnd = Math.random, esatti = false } = {}) => {
        const caso = (lista) => lista[Math.floor(rnd() * lista.length)]; // nei tornei il caso ha un seme: stessa data, stessi avversari
        const pronte = dati.pesci.filter((p) => !p.leggenda && p.borghiBonus.includes(borgo) && livelloCapo >= DA_LIVELLO[p.rarita]);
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
            // Anche i suoi pesci hanno talenti, ma uno in meno di quanti potrebbero.
            const liberi = Object.keys(dati.talenti), talenti = Array.from({ length: Math.max(0, dati.livelliTalento.filter((x) => x <= livello).length - 1) }, () => liberi.splice(Math.floor(rnd() * liberi.length), 1)[0]);
            return { uid: null, specieId: specie.id, livello, borgoCattura: borgo, talenti };
        });
    };
    const nuovo = (miei, suoi, borgo, giornata = 'serena', umano = false) => {
        const d = {
            umano, cambioLui: false, attesaLui: 0, ritardo: 0, // solo fra amici: chi deve scegliere il prossimo pesce, e il ritardo della linea in secondi
            miei: miei.map(combattente), suoi: suoi.map(combattente), io: 0, lui: 0, borgo, t: 0, scesi: new Set([0]), battuti: [], cambio: false, attesaCambio: 0,
            mare: { tipo: dati.regioni[borgo].mare, verso: caso([-1, 1]), resta: 14, prossimo: null, onda: 3 }, presa: null, eventi: [], esito: null,
            giornata, cose: [], prossimaCosa: 4, marea: { io: 0, lui: 0 }, catena: { io: { n: 0, resta: 0, ultima: null, uguali: 0 }, lui: { n: 0, resta: 0, ultima: null, uguali: 0 } },
            conta: { perfetti: 0, finte: 0, contro: 0, schivate: 0, catena: 0, onde: 0, finale: false }, stile: dati.allenatori[borgo].stile ?? {}, mente: { pausa: 2, visto: null }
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
    const ha = (c, talento) => c.talenti.includes(talento);
    /** Il colpo che `c` sta preparando prende chi è alla quota `y`? L'Onda grande ha le sue corsie, le altre mosse quella di chi attacca. */
    const prende = (c, y) => (c.mossa.corsie ? c.mossa.corsie.some((q) => Math.abs(q - y) < 0.55) : Math.abs((c.mossa.segue ? c.mira : c.y) - y) < raggio(c.mossa));
    /** Riempie la barra dell'Onda grande. */
    const gonfia = (d, chi, quanto) => {
        const c = attivo(d, chi), prima = d.marea[chi];
        d.marea[chi] = Math.min(100, prima + quanto * (ha(c, 'maroso') ? 1.3 : 1) * (d.umano ? 1 : chi === 'io' ? 1.1 : c.livello < PRINCIPIANTE ? 0.45 : 0.8));
        if (prima < 100 && d.marea[chi] === 100) d.eventi.push({ che: 'piena', chi });
    };
    const raggio = (m) => (m.larga ? 1.4 : 0.55);

    /* ── Danni ── */
    /** Il mare: nella corrente forte conta da che parte si attacca, ma sul fondo si è al riparo. Chi è di casa in quel mare non è mai sfavorito. */
    const diCasa = (d, c) => dati.regioni[c.regione]?.mare === d.mare.tipo;
    const spinta = (d, chi) => {
        const c = attivo(d, chi);
        if (d.mare.tipo !== 'forte' || (quota(c) === 2 && !ha(c, 'marinaio'))) return 1;
        return d.mare.verso === (chi === 'io' ? 1 : -1) ? 1.2 : diCasa(d, c) || ha(c, 'marinaio') ? 1 : 0.85;
    };
    const danno = (d, chi, m, dado = fra(0.88, 1)) => {
        const da = attivo(d, chi), a = attivo(d, altro(chi));
        const tipo = PesciStore.vantaggioTipo(m.tipo, a.specie.tipo), regione = PesciStore.vantaggioRegione(da.regione, a.regione), giusta = !m.onda && m.quota === quota(da), scoperto = ['affanno', 'rientro', 'stordito'].includes(a.stato);
        const base = (2 * da.livello / 5 + 2) * m.potenza * (da.forza.att * effetto(da, 'att')) / (a.forza.dif * effetto(a, 'dif')) / 50 + 2;
        const quanto = base * DANNI * (m.tipo === da.specie.tipo ? dati.efficacia.stessoTipo : 1) * tipo * regione * (giusta ? dati.mare.quotaGiusta : 1) * (scoperto ? 1.4 : 1) * spinta(d, chi) * dado
            * (1 + d.catena[chi].n * (ha(da, 'giocoliere') ? 0.07 : 0.045)) * (da.perfetto ? (ha(da, 'occhio') ? 1.3 : 1.2) : 1) * (da.finta && ha(da, 'attore') ? 1.2 : 1)
            * (ha(da, 'testardo') && da.ps < da.psMax * 0.35 ? 1.25 : 1) * (ha(a, 'scorza') ? 0.9 : 1);
        return { quanto, tipo, regione, giusta, scoperto };
    };
    const ferisci = (d, chi, quanto, piu) => {
        const c = attivo(d, chi);
        quanto = Math.min(c.ps, Math.max(1, Math.round(quanto)));
        if (quanto >= c.ps && c.ps > 1 && ha(c, 'ultima') && !c.salvato) { c.salvato = true; quanto = c.ps - 1; d.eventi.push({ che: 'ultima', chi }); }
        c.ps -= quanto;
        if (!piu.veleno) { gonfia(d, chi, 4); if (!piu.parato && d.catena[chi].n) { d.catena[chi].n = 0; d.eventi.push({ che: 'spezzata', chi }); } }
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
        if (chi === 'lui') { d.battuti.push(c); if (d.umano ? !d.suoi.some((x) => x.ps > 0) : d.lui + 1 >= d.suoi.length) d.esito ??= 'vinta'; else if (d.umano) d.cambioLui = true; else c.resta = 1.3; }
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
    /** Mentre si carica, cambiare quota è una finta: una sola per colpo, e costa fiato. */
    const muovi = (d, chi, dove) => {
        const c = attivo(d, chi), q = stringi(Math.round(dove), 0, 2);
        if (d.presa) return;
        if (c.stato !== 'carica') { c.vuole = q; return; }
        const prezzo = ha(c, 'attore') ? 0 : FINTA;
        if (q === c.vuole || c.finta || c.mossa.onda || !c.mossa.potenza || c.fiato < prezzo) return;
        c.fiato -= prezzo;
        Object.assign(c, { finta: true, vuole: q, resta: Math.max(c.resta, 0.34 * Math.abs(q - c.y)) });
        c.durata = Math.max(c.durata, c.resta);
        d.eventi.push({ che: 'finta', chi });
        if (chi === 'io' && Math.random() < 0.3 + 0.35 * stringi((attivo(d, 'lui').livello - 3) / 35)) d.mente.visto = null; // a volte se ne accorge
    };
    /** Affondo: si ritocca mentre il cerchio si chiude. Una prova sola per colpo. */
    const finestra = (c) => (ha(c, 'occhio') ? AFFONDO * 1.4 : AFFONDO);
    const affonda = (d, chi) => {
        const c = attivo(d, chi);
        if (c.stato !== 'carica' || !c.mossa.potenza || c.provato) return false;
        c.provato = true;
        c.perfetto = c.resta <= finestra(c) + (chi === 'lui' ? d.ritardo : 0); // chi è lontano vede tutto un attimo dopo
        d.eventi.push({ che: c.perfetto ? 'affondo' : 'presto', chi });
        return c.perfetto;
    };
    /** Onda grande: serve la barra piena, non costa fiato. */
    const onda = (d, chi) => {
        const c = attivo(d, chi), x = dati.onde[c.specie.tipo];
        if (d.marea[chi] < 100 || d.presa || d.cambio || d.cambioLui || c.stato !== 'libero') return false;
        d.marea[chi] = 0;
        const m = { ...x, onda: true, tipo: c.specie.tipo, potenza: 78, precisione: 100 };
        Object.assign(c, { stato: 'carica', resta: 1.15, durata: 1.15, mossa: m, vuole: quota(c), parata: 0, provato: false, perfetto: false, finta: false, mira: attivo(d, altro(chi)).y });
        d.eventi.push({ che: 'onda', chi, m });
        return true;
    };
    const puo = (d, chi, m) => { const c = attivo(d, chi); return !d.presa && !d.cambio && !d.cambioLui && c.stato === 'libero' && c.fiato >= costo(m) * 0.5 && usiRimasti(c, m) > 0; };
    const attacca = (d, chi, i) => {
        const c = attivo(d, chi), m = c.specie.mosse[i];
        if (!m || !puo(d, chi, m)) return false;
        c.fiato -= costo(m);
        if (dati.effetti[m.effetto]?.usi) c.usi[m.nome] = (c.usi[m.nome] ?? 0) + 1;
        // Il colpo parte dalla corsia in cui ci si trova.
        const tempo = carica(m) * (chi === 'lui' && !d.umano ? (c.livello < PRINCIPIANTE ? 1.5 : 1.2) : 1);
        Object.assign(c, { stato: 'carica', resta: tempo, durata: tempo, mossa: m, vuole: quota(c), parata: 0, provato: false, perfetto: false, finta: false });
        const k = d.catena[chi];
        k.uguali = k.provata === m.nome ? k.uguali + 1 : 0;
        k.provata = m.nome;
        d.eventi.push({ che: 'carica', chi, m });
        return true;
    };
    const para = (d, chi) => {
        const c = attivo(d, chi);
        if (d.presa) { if (chi === 'io') tira(d); else if (d.umano) d.presa.forza -= 0.1 / d.presa.mio; return true; }
        if (d.cambio || d.cambioLui || c.stato !== 'libero' || c.ripara > 0 || c.fiato < COSTO_PARATA) return false;
        Object.assign(c, { parata: PARATA, ripara: RIPARA, fiato: c.fiato - COSTO_PARATA });
        d.eventi.push({ che: 'parata', chi });
        return true;
    };
    /** Forza nel corpo a corpo: attacco, poi stazza (difesa e grandezza dell'esemplare) e un po' il fiato rimasto. */
    const forza = (c) => (c.forza.att * effetto(c, 'att') + c.forza.dif * effetto(c, 'dif') / 2) * (0.9 + 0.2 * c.taglia) * (0.8 + 0.2 * stringi(c.fiato / 60));
    /** Quante volte il mio è più forte del suo, entro limiti in cui le dita contano ancora. */
    const confronto = (d) => stringi(forza(attivo(d, 'io')) / forza(attivo(d, 'lui')), 0.4, 2.5);
    /** Tiro alla fune: ogni tocco è uno strattone, tanto più lungo quanto più il pesce è forte. */
    const tira = (d) => { if (d.presa) { d.presa.forza += 0.1 * d.presa.mio; d.presa.tocchi += 1; } };
    const cambiaLui = (d, i) => {
        if (i === d.lui || !(d.suoi[i]?.ps > 0) || d.esito || (!d.cambioLui && (d.attesaLui > 0 || d.presa || d.cambio || attivo(d, 'lui').stato !== 'libero'))) return false;
        d.cambioLui = false;
        d.attesaLui = ATTESA_CAMBIO;
        entra(d, 'lui', i);
        return true;
    };
    const cambia = (d, i, chi = 'io') => {
        if (chi === 'lui') return cambiaLui(d, i);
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
    /** Un colpo a segno allunga la catena, ma solo se è diverso dal precedente. */
    const allunga = (d, chi, m) => {
        const k = d.catena[chi], nome = m.nome, nuovo = k.ultima !== nome;
        if (k.resta <= 0) k.n = 0;
        if (nuovo && k.ultima && k.resta > 0) k.n = Math.min(CATENA, k.n + 1);
        Object.assign(k, { ultima: nome, resta: MEMORIA });
        if (k.n && nuovo) d.eventi.push({ che: 'catena', chi, n: k.n + 1 });
        if (chi === 'io') d.conta.catena = Math.max(d.conta.catena, k.n + 1);
        return nuovo;
    };
    const colpisce = (d, chi) => {
        const da = attivo(d, chi), su = altro(chi), a = attivo(d, su), m = da.mossa, lontano = Math.abs(da.y - a.y), preso = prende(da, a.y);
        // Si lanciano tutti e due alla stessa quota: si azzannano.
        if (a.mossa?.potenza && !m.onda && !a.mossa.onda && lontano < 0.55 && (a.stato === 'scatto' || (a.stato === 'carica' && a.resta < 0.2))) {
            const mia = attivo(d, 'io'), sua = attivo(d, 'lui');
            // Chi è più forte parte in vantaggio, tira più lungo e subisce meno: a forze pari decidono le dita.
            const f = confronto(d);
            d.presa = { forza: Math.log2(f) * 0.3, resta: 3.2, tocchi: 0, rapporto: f, mio: Math.sqrt(f), suo: d.umano ? 0 : (0.3 + stringi(sua.livello / 100) * 0.22) / Math.sqrt(f), mosse: { io: mia.mossa, lui: sua.mossa } };
            for (const c of [mia, sua]) Object.assign(c, { stato: 'presa', resta: 0, mossa: null });
            d.eventi.push({ che: 'presa', rapporto: f });
            return;
        }
        rientra(da, 0.4);
        if (a.stato === 'entra' || a.stato === 'ko' || !preso) {
            rientra(da, 0.75); // colpo a vuoto: resta scoperto
            if (!['ko', 'entra'].includes(a.stato)) { const quasi = lontano < raggio(m) + 0.5; gonfia(d, su, quasi ? 9 : 4); if (su === 'io') d.conta.schivate += 1; d.eventi.push({ che: 'schivato', chi: su, quasi }); }
            return;
        }
        const x = danno(d, chi, m);
        if (a.parata > 0) {
            const perfetta = PARATA - a.parata <= PERFETTA;
            d.eventi.push({ che: 'contro', chi: su, perfetta });
            a.parata = 0;
            a.fiato = Math.min(FIATO, a.fiato + (perfetta ? 22 : 6));
            gonfia(d, su, perfetta ? 14 : 5);
            if (perfetta && su === 'io') d.conta.contro += 1;
            if (m.onda) return ferisci(d, su, x.quanto * (perfetta ? 0.35 : 0.6), { parato: true });
            if (perfetta) { Object.assign(da, { stato: 'stordito', resta: 1.1, mossa: null }); if (ha(a, 'specchio')) ferisci(d, chi, x.quanto * 0.35, { specchio: true }); if (x.quanto < 6 || d.esito || da.ps <= 0) return; }
            return ferisci(d, su, x.quanto * (perfetta ? 0.12 : 0.45), { parato: true });
        }
        const nuovo = allunga(d, chi, m);
        gonfia(d, chi, m.onda ? 0 : 11 + (nuovo ? 5 : 0) + (da.perfetto ? 5 : 0));
        if (chi === 'io') { if (da.perfetto) d.conta.perfetti += 1; if (da.finta) d.conta.finte += 1; if (m.onda) d.conta.onde += 1; }
        ferisci(d, su, x.quanto, { ...x, onda: m.onda, perfetto: da.perfetto, finta: da.finta });
        if (chi === 'io' && a.ps <= 0) d.conta.finale = Boolean(m.onda);
        if (a.ps > 0 && !m.onda) applica(d, chi, m);
    };
    const finePresa = (d) => {
        const p = d.presa, vince = p.forza >= 0 ? 'io' : 'lui', perde = altro(vince), x = danno(d, vince, p.mosse[vince]);
        d.presa = null;
        rientra(attivo(d, vince), 0.3);
        Object.assign(attivo(d, perde), { stato: 'stordito', resta: 0.9 });
        gonfia(d, vince, 12);
        if (vince === 'io') d.conta.finale = false;
        d.eventi.push({ che: 'strappo', chi: vince });
        ferisci(d, perde, x.quanto * 1.2 * stringi(Math.sqrt(vince === 'io' ? p.rapporto : 1 / p.rapporto), 0.75, 1.4), x);
    };

    /* ── Il mare ── */
    const mare = (d, s) => {
        const m = d.mare;
        m.resta -= s;
        if (!m.prossimo && m.resta < 2.5) { m.prossimo = caso(MARI.filter((x) => x !== m.tipo)); d.eventi.push({ che: 'mareArriva', tipo: m.prossimo }); }
        if (m.resta <= 0) { Object.assign(m, { tipo: m.prossimo, prossimo: null, resta: fra(11, 16) * (dati.giornate[d.giornata].ritmo ?? 1), verso: caso([-1, 1]), onda: 2.2 }); d.eventi.push({ che: 'mare', tipo: m.tipo }); }
        if (m.tipo !== 'risacca') return;
        m.onda -= s;
        if (m.onda > 0) return;
        m.onda = fra(3, 4);
        // La risacca sposta di una quota chi non è di casa e non sta già attaccando.
        const giu = m.verso > 0 ? 1 : -1;
        for (const chi of ['io', 'lui']) { const c = attivo(d, chi); if (!diCasa(d, c) && !ha(c, 'marinaio') && ['libero', 'affanno', 'stordito'].includes(c.stato)) { c.y = stringi(c.y + giu * 0.6, 0, 2); c.vuole = stringi(quota(c) + (Math.abs(c.vuole - c.y) < 0.7 ? 0 : giu), 0, 2); } }
        d.eventi.push({ che: 'ondata', verso: giu });
        m.verso = -m.verso;
    };

    /* ── Quello che passa in acqua: chi si trova alla sua quota lo prende per primo ── */
    const cose = (d, s) => {
        const g = dati.giornate[d.giornata];
        if ((d.prossimaCosa -= s) <= 0 && d.cose.length < 3) {
            d.prossimaCosa = g.ogni * fra(0.75, 1.25);
            const verso = caso([-1, 1]), tipo = caso(Object.entries(g.cose).flatMap(([k, n]) => Array(n).fill(k)));
            d.cose.push({ tipo, q: caso([0, 1, 2]), x: verso > 0 ? -0.06 : 1.06, v: verso * fra(0.17, 0.24) });
        }
        d.cose = d.cose.filter((o) => {
            o.x += o.v * s;
            for (const chi of ['io', 'lui']) {
                const c = attivo(d, chi);
                if (Math.abs(o.x - POSTO[chi]) > 0.055 || Math.abs(c.y - o.q) > 0.45 || ['ko', 'entra', 'scatto'].includes(c.stato)) continue;
                const doppio = ha(c, 'goloso') ? 2 : 1, prima = c.ps;
                d.eventi.push({ che: 'cosa', chi, tipo: o.tipo });
                if (o.tipo === 'bolla') c.fiato = Math.min(FIATO, c.fiato + 26 * doppio);
                else if (o.tipo === 'plancton') gonfia(d, chi, 16 * doppio);
                else if (o.tipo === 'alga') { c.ps = Math.min(c.psMax, c.ps + Math.ceil(c.psMax * 0.06 * doppio)); if (c.ps > prima) d.eventi.push({ che: 'cura', chi, quanto: c.ps - prima }); }
                else { c.fiato = Math.max(1, c.fiato - 12); if (c.ps > 1) ferisci(d, chi, Math.min(c.ps - 1, c.psMax * 0.06), { medusa: true }); }
                return false;
            }
            return o.x > -0.1 && o.x < 1.1;
        });
    };

    /* ── L'allenatore ── */
    const pensa = (d, s) => {
        const c = attivo(d, 'lui'), a = attivo(d, 'io'), n = d.mente, bravo = stringi((c.livello - 3) / 35), st = d.stile, cieco = c.effetti.precisione?.resta > 0;
        // Finta: se chi gioca si è già spostato, gli va dietro.
        if (c.stato === 'carica' && n.finta && !c.finta && c.resta < c.durata * 0.5 && !prende(c, a.y)) { n.finta = false; muovi(d, 'lui', quota(a)); }
        if (c.stato !== 'libero' || a.stato === 'ko' || d.cambio) return;
        // Il colpo del giocatore: una sola decisione, dopo il tempo di riflesso.
        if (a.mossa?.potenza && (a.stato === 'carica' || (a.stato === 'scatto' && a.mossa.segue))) {
            if (n.visto !== a.mossa) {
                Object.assign(n, { visto: a.mossa, fra: (a.mossa.segue ? a.resta + 0.06 : 0) + (a.mossa.segue ? 0.3 : 1) * (0.5 - 0.24 * bravo) * fra(0.8, 1.3) + (cieco ? 0.3 : 0), para: null });
            }
            if (n.fra > 0 && (n.fra -= s) <= 0 && (prende(a, c.y) || Math.abs(c.y - a.y) < raggio(a.mossa) + 0.3)) {
                const x = Math.random() * (cieco ? 2 : 1), schiva = (c.livello < PRINCIPIANTE ? 0.24 : 0.32) + 0.24 * bravo + (st.schiva ?? 0) + 0.1 * Math.min(2, d.catena.io.uguali), /* la stessa mossa tre volte di fila la conosce già */ parare = 0.08 + 0.27 * bravo + (st.para ?? 0);
                if (x < schiva) { const qui = quota(a), vie = [0, 1, 2].filter((q) => (a.mossa.onda ? !prende(a, q) : Math.abs(q - qui) >= raggio(a.mossa))); if (vie.length) { c.vuole = vie.sort((p, q) => Math.abs(p - c.y) - Math.abs(q - c.y))[0]; n.pausa = 0.3; } }
                else if (x < schiva + parare) n.para = fra(0.02, 0.34); // non sempre a tempo
            }
        } else if (a.stato !== 'scatto') n.visto = null;
        if (n.para && a.stato === 'scatto' && a.resta <= n.para) { n.para = null; para(d, 'lui'); return; }

        n.pausa -= s;
        const punibile = ['affanno', 'rientro', 'stordito'].includes(a.stato) && a.resta > 0.35;
        if (n.pausa > 0 && !(punibile && n.pausa < 0.8)) return;
        if (a.stato === 'carica' && n.visto && Math.random() < 0.7) { n.pausa = 0.2; return; }
        if (d.marea.lui >= 100 && (punibile || Math.random() < 0.35) && onda(d, 'lui')) return riposa(d, bravo);
        // Ogni tanto approfitta di quello che passa, e prova a evitare le meduse.
        const passa = d.cose.find((o) => (POSTO.lui - o.x) * o.v > 0 && Math.abs(o.x - POSTO.lui) < 0.22);
        if (passa && !punibile && n.cosa !== passa) {
            n.cosa = passa;
            if (Math.random() < 0.25 + 0.4 * bravo) {
                if (passa.tipo !== 'medusa') { c.vuole = passa.q; n.pausa = 0.35; return; }
                if (quota(c) === passa.q) { c.vuole = passa.q === 1 ? caso([0, 2]) : 1; n.pausa = 0.35; return; }
            }
        }
        const mosse = c.specie.mosse.map((m, i) => ({ m, i })).filter(({ m }) => usiRimasti(c, m) > 0);
        const pronti = mosse.filter(({ m }) => m.potenza && c.fiato >= costo(m) * (bravo > 0.4 || !punibile ? 1 : 0.7));
        if (!pronti.length) { c.vuole = c.casa; n.pausa = 0.5; return; } // torna a casa a riprendere fiato
        const cura = mosse.find(({ m }) => dati.effetti[m.effetto]?.quota);
        if (cura && c.ps < c.psMax * 0.4 && Math.random() < 0.5 && attacca(d, 'lui', cura.i)) return riposa(d, bravo);
        const furbe = mosse.filter(({ m }) => { const f = dati.effetti[m.effetto]; return !m.potenza && f?.stat && !((f.su === 'se' ? c : a).effetti[f.stat]?.resta > 0) && c.fiato > 55; });
        if (furbe.length && !punibile && Math.random() < 0.2 && attacca(d, 'lui', caso(furbe).i)) return riposa(d, bravo);
        const arriva = pronti.filter(({ m }) => Math.abs(c.y - a.y) < raggio(m) - 0.1);
        if (!arriva.length) { c.vuole = quota(a); n.pausa = 0.12; return; } // si porta alla quota giusta
        const peso = ({ m }) => danno(d, 'lui', m, 1).quanto * (d.catena.lui.ultima === m.nome ? 1 - 0.3 * bravo : 1) * (punibile ? 1 / carica(m) : 1) * fra(0.5, 1.2);
        const scelta = arriva.map((x) => [peso(x), x]).sort((p, q) => q[0] - p[0])[0][1];
        if (attacca(d, 'lui', scelta.i)) { n.finta = c.livello >= PRINCIPIANTE && Math.random() < 0.05 + 0.25 * bravo; if (Math.random() < 0.18 * bravo) c.perfetto = true; riposa(d, bravo); }
    };
    const riposa = (d, bravo) => { const c = attivo(d, 'lui'); d.mente.pausa = ((c.livello < PRINCIPIANTE ? 1.5 : 1.15) - 0.55 * bravo) * fra(0.7, 1.3) * (d.stile.calma ?? 1); };

    /* ── Un passo ── */
    const passo = (d, chi, s) => {
        const c = attivo(d, chi), a = attivo(d, altro(chi));
        for (const k in c.effetti) c.effetti[k].resta -= s;
        c.parata = Math.max(0, c.parata - s);
        const k = d.catena[chi];
        if (k.resta > 0 && (k.resta -= s) <= 0) { if (k.n) d.eventi.push({ che: 'spezzata', chi }); k.n = 0; }
        if (c.mossa?.segue && c.stato === 'carica') c.mira = a.y;
        c.ripara = Math.max(0, c.ripara - s);
        if (c.stato === 'ko') { if (chi === 'lui' && !d.umano && !d.esito && (c.resta -= s) <= 0) entra(d, 'lui', d.lui + 1); return; }
        if (c.veleno && (c.veleno.tic -= s) <= 0) {
            c.veleno.tic = 2; c.veleno.resta -= 2;
            if (c.veleno.resta <= 0) c.veleno = null;
            if (c.ps > 1) ferisci(d, chi, Math.min(c.ps - 1, c.psMax / 28), { veleno: true }); // il veleno da solo non manda mai KO
        }
        // Quota: chi è più veloce si sposta prima.
        if (['libero', 'entra'].includes(c.stato) || (c.stato === 'carica' && c.finta)) {
            const v = 3.3 * (ha(c, 'pinna') ? 1.25 : 1) * stringi(Math.sqrt(c.forza.vel / a.forza.vel), 0.75, 1.3) * effetto(c, 'vel') * s;
            c.y += stringi(c.vuole - c.y, -v, v);
        }
        if (['libero', 'rientro', 'stordito', 'entra'].includes(c.stato)) {
            const aCasa = quota(c) === c.casa;
            c.fiato = Math.min(FIATO, c.fiato + s * RECUPERO * (aCasa ? 1.5 : 0.85) * (d.mare.tipo === 'calma' ? 1.25 : 1) * (diCasa(d, c) ? 1.2 : 1) * (ha(c, 'respiro') ? 1.2 : 1));
        }
        if (c.stato === 'libero') { if (c.fiato <= 0) affanna(d, chi); return; }
        if ((c.resta -= s) > 0) return;
        if (c.stato === 'carica') {
            if (c.mossa.potenza) { const volo = (c.mossa.onda ? 0.42 : VOLO) + (chi === 'io' ? d.ritardo : 0); /* il tempo che l'amico lontano veda il colpo e risponda */ Object.assign(c, { stato: 'scatto', resta: volo, durata: volo }); d.eventi.push({ che: 'scatto', chi }); } else { const m = c.mossa; Object.assign(c, { stato: 'libero', mossa: null }); applica(d, chi, m); }
        } else if (c.stato === 'scatto') colpisce(d, chi);
        else if (c.stato === 'affanno') Object.assign(c, { stato: 'libero', fiato: 38 });
        else if (['rientro', 'stordito', 'entra'].includes(c.stato)) { Object.assign(c, { stato: 'libero', mossa: null }); if (c.fiato <= 0) affanna(d, chi); }
    };
    const affanna = (d, chi) => { Object.assign(attivo(d, chi), { stato: 'affanno', resta: 2.3, durata: 2.3, fiato: 0 }); d.eventi.push({ che: 'affanno', chi }); };
    /** Avanza di `s` secondi. Si ferma da solo quando tocca scegliere il prossimo pesce (d.cambio) o a fine duello (d.esito). */
    const avanza = (d, s) => {
        if (d.esito || d.cambio || d.cambioLui) return d;
        d.t += s;
        d.attesaCambio = Math.max(0, d.attesaCambio - s);
        d.attesaLui = Math.max(0, d.attesaLui - s);
        if (d.presa) {
            const p = d.presa;
            p.resta -= s;
            p.forza -= s * p.suo * (1 + 0.5 * Math.sin(d.t * 5));
            if (Math.abs(p.forza) >= 1 || p.resta <= 0) finePresa(d);
            return d;
        }
        mare(d, s);
        cose(d, s);
        if (!d.umano) pensa(d, s);
        for (const chi of ['io', 'lui']) if (!d.presa && !d.esito && !d.cambio) passo(d, chi, s);
        return d;
    };
    /** XP a testa: quella dei pesci battuti, divisa fra chi è sceso in acqua. */
    const premio = (d) => {
        const vale = (c) => c.specie.xp_base * c.livello / XP_DIVISORE;
        const tutta = d.battuti.reduce((n, c) => n + vale(c), d.esito === 'persa' ? vale(attivo(d, 'lui')) * XP_SCONFITTA : 0);
        return Math.floor(tutta * (d.esito === 'vinta' ? 1 + stile(d).bonus : 1) / d.scesi.size);
    };
    /** Il voto: premia chi usa tutto quello che sa fare, non chi finisce prima. */
    const stile = (d) => {
        const c = d.conta, punti = 2 * c.perfetti + 3 * c.finte + 3 * c.contro + 0.5 * c.schivate + 2 * Math.max(0, c.catena - 1) + 3 * c.onde;
        const [voto, , bonus] = STILI.find(([, serve]) => punti / d.suoi.length >= serve);
        return { voto, bonus };
    };
    /** Medaglie meritate con questa vittoria. */
    const medaglie = (d) => {
        const c = d.conta, fatte = { specchio: c.contro >= 3, finta: c.finte >= 2, catena: c.catena >= 4, onda: c.finale, pulita: d.miei.every((x) => x.ps > 0) };
        return d.esito === 'vinta' ? Object.keys(fatte).filter((k) => fatte[k]) : [];
    };

    /* ── Fra amici: lo stato per l'altro telefono, già girato (il suo pesce è `io`) ── */
    const CAMPI = ['ps', 'y', 'vuole', 'fiato', 'stato', 'resta', 'durata', 'parata', 'ripara', 'effetti', 'veleno', 'provato', 'perfetto', 'finta', 'mira', 'usi'];
    const corto = (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
    const quale = (c, m) => (!m ? null : m.onda ? 'onda' : c.specie.mosse.indexOf(m));
    const scatta = (d, eventi = []) => {
        const pesce = (c, mio) => ({ ...Object.fromEntries(CAMPI.map((k) => [k, c[k]])), m: quale(c, c.mossa), ...(mio && c.stato === 'scatto' ? { resta: Math.max(0.01, c.resta - d.ritardo), durata: c.durata - d.ritardo } : {}) });
        const gira = (x) => ({ io: x.lui, lui: x.io }), p = d.presa, catena = ({ n, resta }) => ({ n, resta });
        return JSON.stringify({
            io: d.lui, lui: d.io, a: pesce(attivo(d, 'lui')), b: pesce(attivo(d, 'io'), true), miei: d.suoi.map((c) => c.ps), suoi: d.miei.map((c) => c.ps), t: d.t,
            cambio: d.cambioLui, cambioLui: d.cambio, attesaCambio: d.attesaLui, marea: gira(d.marea), catena: { io: catena(d.catena.lui), lui: catena(d.catena.io) },
            mare: d.mare.tipo === 'risacca' ? d.mare : { ...d.mare, verso: -d.mare.verso }, cose: d.cose.map((o) => ({ ...o, x: 1 - o.x, v: -o.v })),
            presa: p && { forza: -p.forza, resta: p.resta, rapporto: 1 / p.rapporto }, esito: d.esito && (d.esito === 'vinta' ? 'persa' : 'vinta'),
            eventi: eventi.map((v) => { const { m, ...x } = v; if (v.chi) x.chi = altro(v.chi); if (v.rapporto) x.rapporto = 1 / v.rapporto; if (m) x.m = { nome: m.nome, potenza: m.potenza, segue: m.segue, onda: m.onda }; return x; })
        }, corto);
    };
    /** Mette nel duello di qui lo stato arrivato. `mia`: la quota appena scelta col dito, che l'Host forse non ha ancora saputo. */
    const ricevi = (d, testo, mia = null) => {
        const x = JSON.parse(testo), mossa = (c, m) => (m === 'onda' ? { ...dati.onde[c.specie.tipo], onda: true, tipo: c.specie.tipo, potenza: 78, precisione: 100 } : c.specie.mosse[m] ?? null);
        for (const [lista, k, i, p] of [[d.miei, 'miei', x.io, x.a], [d.suoi, 'suoi', x.lui, x.b]]) {
            if (!lista[i] || x[k].length !== lista.length) throw Error('stato non valido');
            lista.forEach((c, n) => { c.ps = x[k][n]; });
            const c = lista[i], y = c.y, stesso = d[k === 'miei' ? 'io' : 'lui'] === i;
            for (const n of CAMPI) c[n] = p[n];
            const prima = c.mossa, nuova = mossa(c, p.m);
            c.mossa = prima && nuova && prima.nome === nuova.nome ? prima : nuova;
            if (stesso && Math.abs(y - c.y) < 0.3) c.y = y + (c.y - y) * 0.3; // piccoli scarti della linea: si recuperano piano
            if (k === 'miei' && mia !== null && c.stato !== 'carica') c.vuole = mia;
        }
        for (const k of ['io', 'lui', 't', 'cambio', 'cambioLui', 'attesaCambio', 'marea', 'mare', 'cose', 'presa', 'esito']) d[k] = x[k];
        Object.assign(d.catena.io, x.catena.io); Object.assign(d.catena.lui, x.catena.lui);
        d.eventi.push(...x.eventi);
    };
    /** Fra uno stato e l'altro il telefono ospite fa solo scorrere quello che si vede: niente colpi, niente decisioni. */
    const scorri = (d, s) => {
        if (d.esito || d.cambio || d.cambioLui) return;
        for (const chi of ['io', 'lui']) {
            const c = attivo(d, chi), a = attivo(d, altro(chi));
            c.resta = Math.max(0, c.resta - s);
            c.parata = Math.max(0, c.parata - s);
            if (['libero', 'entra'].includes(c.stato) || (c.stato === 'carica' && c.finta)) { const v = 3.3 * (ha(c, 'pinna') ? 1.25 : 1) * stringi(Math.sqrt(c.forza.vel / a.forza.vel), 0.75, 1.3) * effetto(c, 'vel') * s; c.y += stringi(c.vuole - c.y, -v, v); }
        }
        for (const o of d.cose) o.x += o.v * s;
    };

    return { scatta, ricevi, scorri, usaDati(x) { dati = x; }, squadraRivale, nuovo, avanza, attivo, quota, muovi, puo, attacca, para, cambia, costo, carica, raggio, usiRimasti, danno, premio, stile, medaglie, diCasa, prende, affonda, finestra, onda, VOLO, PERFETTA };
})();
