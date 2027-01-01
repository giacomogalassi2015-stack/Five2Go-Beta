'use strict';
/* Archivio dei pesci catturati: squadra (massimo 5: cresce a ogni pesce preso) e deposito (massimo 100).
   Solo dati e regole, niente schermo. Tutto resta su questo dispositivo, in localStorage.
   Un pesce: { uid, specieId, livello, xp, peso, borgoCattura }. xp è il totale guadagnato, borgoCattura decide anche i colori.
   Le funzioni che cambiano qualcosa rispondono { ok: true, ... } oppure { ok: false, motivo }.
   Regola: finché c'è almeno un pesce, la squadra non resta mai vuota. */
const PesciStore = (() => {
    const CHIAVE = 'five2go-squadra', MAX_SQUADRA = 5, MAX_DEPOSITO = 100;
    const stringi = (v, a, b) => Math.min(b, Math.max(a, v));
    const no = (motivo) => ({ ok: false, motivo });

    let dati = null;
    let riserva = null; // se il browser non salva, vale fino alla chiusura della pagina
    const carica = async () => {
        if (dati) return dati;
        const r = await fetch('data/pesci.json?v=1d566ebb');
        if (!r.ok) throw Error(r.status);
        return (dati = await r.json());
    };
    const specie = (id) => dati.pesci.find((p) => p.id === id);

    /* ── Crescita: i numeri stanno in pesci.json, alla voce "crescita" ── */
    /** Esperienza totale che serve per arrivare a un livello. */
    const xpPerLivello = (s, livello) => (livello <= 1 ? 0 : Math.floor(dati.crescita.curvaXp[s.rarita] * livello ** dati.crescita.esponenteXp));
    /** Un esemplare più grosso (taglia 0-1) è anche più esperto. */
    const livelloCattura = (s, taglia) => { const [a, b] = s.livelli ?? dati.crescita.livelliCattura[s.rarita]; return Math.round(a + (b - a) * stringi(taglia, 0, 1)); };

    const crea = ({ specieId, livello, peso, borgoCattura }) => {
        const s = specie(specieId);
        return { uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 10), specieId, livello, xp: xpPerLivello(s, livello), peso, borgoCattura };
    };

    /* ── Memoria: si rilegge ogni volta, così due schede aperte non si cancellano i pesci a vicenda ── */
    /** Rimette in regola un pesce salvato; null se non è recuperabile. */
    const ripara = (p) => {
        const s = p && typeof p.uid === 'string' && specie(p.specieId);
        if (!s) return null;
        const max = dati.crescita.livelloMax, livello = stringi(Math.floor(Number(p.livello)) || 1, 1, max);
        const daQui = xpPerLivello(s, livello), fin = livello < max ? xpPerLivello(s, livello + 1) - 1 : daQui;
        return {
            uid: p.uid, specieId: s.id, livello, xp: stringi(Math.floor(Number(p.xp)) || 0, daQui, fin),
            peso: Number(p.peso) > 0 ? Number(p.peso) : s.pesoMin, borgoCattura: Object.hasOwn(dati.borghi, p.borgoCattura) ? p.borgoCattura : null
        };
    };
    /** I due pesci regalati dalla prima versione (riconoscibili dall'xp a metà livello): ora si parte da zero. */
    const eraDiProva = (p) => [['sarago', 9, 0.7], ['triglia', 7, 0.3]].some(([id, l, kg]) => p.specieId === id && p.livello === l && p.peso === kg
        && p.xp === Math.floor((xpPerLivello(specie(id), l) + xpPerLivello(specie(id), l + 1)) / 2));
    const leggi = () => {
        let salvato = riserva;
        if (!salvato) try { salvato = JSON.parse(localStorage.getItem(CHIAVE)); } catch { /* illeggibile: si riparte da zero */ }
        const visti = new Set();
        const lista = (v) => (Array.isArray(v) ? v : []).map(ripara).filter((p) => p && !visti.has(p.uid) && visti.add(p.uid) && !(salvato.versione === 1 && eraDiProva(p)));
        const squadra = lista(salvato?.squadra), deposito = lista(salvato?.deposito);
        deposito.unshift(...squadra.splice(MAX_SQUADRA));
        if (!squadra.length && deposito.length) squadra.push(deposito.shift());
        const intero = (v, max) => stringi(Math.floor(Number(v)) || 0, 0, max);
        const borsa = Object.fromEntries(Object.keys(dati.mercato.aiuti).map((k) => [k, intero(salvato?.borsa?.[k], dati.mercato.maxAiuti)]));
        // Gli aiutini tolti dal negozio tornano monete.
        const resto = Object.entries(dati.mercato.rimborsi).reduce((n, [k, prezzo]) => n + prezzo * intero(salvato?.borsa?.[k], dati.mercato.maxAiuti), 0);
        // Attrezzi: { livello, resta } con resta = pesci che reggono ancora; livello 0 = quello di partenza, che non si consuma.
        const attrezzi = Object.fromEntries(Object.entries(dati.mercato.attrezzi).map(([k, x]) => {
            const livello = intero(salvato?.attrezzi?.[k]?.livello, x.livelli.length), resta = livello ? intero(salvato.attrezzi[k].resta, x.livelli[livello - 1].durata) : 0;
            return [k, resta ? { livello, resta } : { livello: 0, resta: 0 }];
        }));
        // Canne comprate (la prima è di tutti) e quella in mano.
        const canne = Object.keys(dati.canne).filter((k) => !dati.canne[k].prezzo || (Array.isArray(salvato?.canne) && salvato.canne.includes(k)));
        const canna = canne.includes(salvato?.canna) ? salvato.canna : canne[0];
        const tesori = { caramella: intero(salvato?.tesori?.caramella, 99), pietra: intero(salvato?.tesori?.pietra, 99) }; // premi del pass (obiettivi.js)
        // Carte (carte.js): { mie: { chiave: quante }, gratis: data dell'ultima bustina gratis, attesa: bustine senza speciali, bustine: vinte e ancora chiuse, resa: monete date per le vecchie scaglie e non ancora annunciate }.
        const k = salvato?.carte, mie = {}; let scaglie = intero(k?.scaglie, 99999);
        for (const [c, n] of Object.entries(k?.mie && typeof k.mie === 'object' ? k.mie : {})) { const [id, v] = c.split('*'), s = specie(id); if (s && !(v && s.leggenda) && intero(n, 999) && (v === undefined || (['s', 'a', 'm'].includes(v) && ['raro', 'leggendario'].includes(s.rarita)))) { if (v === 's') scaglie += 50 * intero(n, 999); else mie[v ? `${id}*${v}` : id] = intero(n, 999); } } // le Secret non ci sono più: 50 monete l'una
        const carte = { mie, resa: scaglie || intero(k?.resa, 99999), gratis: /^\d{4}-\d\d-\d\d$/.test(k?.gratis) ? k.gratis : null, attesa: intero(k?.attesa, 99), bustine: intero(k?.bustine, 99) };
        // Leggende e pesce del giorno (leggende.js): storia sentita, lanci giusti a vuoto; data dell'ultima consegna.
        const leggende = Object.fromEntries(Object.keys(dati.regioni).map((b) => { const x = salvato?.leggende?.[b]; return [b, { sentita: x?.sentita === true, prove: intero(x?.prove, 99) }]; }));
        const richiesta = /^\d{4}-\d\d-\d\d$/.test(salvato?.richiesta) ? salvato.richiesta : null;
        return { leggende, richiesta, carte, squadra, deposito, monete: Math.min(999999, intero(salvato?.monete, 999999) + resto + scaglie), borsa, attrezzi, tesori, canne, canna };
    };
    const salva = ({ leggende, richiesta, carte, squadra, deposito, monete, borsa, attrezzi, tesori, canne, canna }) => {
        const tutto = { versione: 2, leggende, richiesta, carte, squadra, deposito, monete, borsa, attrezzi, tesori, canne, canna };
        try { localStorage.setItem(CHIAVE, JSON.stringify(tutto)); riserva = null; } catch { riserva = tutto; }
    };
    /** Legge, lascia cambiare a `f` e salva solo se risponde ok. */
    const cambia = (f) => { const a = leggi(), r = f(a); if (r.ok) salva(a); return r; };
    const posto = (lista, uid) => lista.findIndex((p) => p.uid === uid);

    /** In squadra se c'è posto, altrimenti nel deposito. */
    const aggiungi = (pesce) => {
        const a = leggi();
        const dove = a.squadra.length < MAX_SQUADRA ? 'squadra' : a.deposito.length < MAX_DEPOSITO ? 'deposito' : null;
        if (!dove) return no('Squadra e deposito sono pieni: vendi qualche pesce al Mercato.');
        a[dove].push(pesce);
        salva(a);
        return { ok: true, dove, pesce };
    };
    const inDeposito = (uid) => {
        const a = leggi(), i = posto(a.squadra, uid);
        if (i < 0) return no('Questo pesce non è in squadra.');
        if (a.squadra.length === 1) return no('In squadra deve restare almeno un pesce.');
        if (a.deposito.length >= MAX_DEPOSITO) return no('Il deposito è pieno.');
        a.deposito.unshift(...a.squadra.splice(i, 1));
        salva(a);
        return { ok: true };
    };
    /** Con la squadra piena serve `alPostoDi`: i due pesci si scambiano. */
    const inSquadra = (uid, alPostoDi) => {
        const a = leggi(), i = posto(a.deposito, uid);
        if (i < 0) return no('Questo pesce non è nel deposito.');
        if (alPostoDi !== undefined) {
            const k = posto(a.squadra, alPostoDi);
            if (k < 0) return no('Il pesce da sostituire non è in squadra.');
            [a.squadra[k], a.deposito[i]] = [a.deposito[i], a.squadra[k]];
        } else if (a.squadra.length >= MAX_SQUADRA) return no('La squadra è piena: scegli chi sostituire.');
        else a.squadra.push(...a.deposito.splice(i, 1));
        salva(a);
        return { ok: true };
    };
    const libera = (uid) => {
        const a = leggi(), lista = posto(a.squadra, uid) >= 0 ? a.squadra : a.deposito, i = posto(lista, uid);
        if (i < 0) return no('Questo pesce non c\'è più.');
        if (lista === a.squadra && lista.length === 1) return no('In squadra deve restare almeno un pesce.');
        const [pesce] = lista.splice(i, 1);
        salva(a);
        return { ok: true, pesce };
    };

    /** Il pesce di una specie da cedere: il meno allenato, prima dal deposito; null se non c'è o se è l'unico rimasto. */
    const daDare = (id) => { const a = leggi(), meno = (l) => l.filter((p) => p.specieId === id).sort((x, y) => x.livello - y.livello)[0]; return a.squadra.length + a.deposito.length < 2 ? null : meno(a.deposito) ?? (a.squadra.length > 1 ? meno(a.squadra) : null) ?? null; };
    /** Pesce del giorno: si dà il pesce e si riceve una bustina, una volta al giorno. */
    const consegna = (uid, oggi) => {
        const a = leggi();
        if (!oggi || a.richiesta === oggi) return no('Per oggi basta così. Torna domani!');
        const r = libera(uid);
        if (!r.ok) return r;
        return cambia((x) => { x.richiesta = oggi; x.carte.bustine = Math.min(99, x.carte.bustine + 1); return { ok: true }; });
    };

    /* ── Mercato (mercato.js): monete di gioco e aiutini per la pesca ── */
    /** Vale di più un pesce raro, grosso e allenato. */
    const prezzo = (p) => {
        const s = specie(p.specieId), taglia = stringi((p.peso - s.pesoMin) / (s.pesoMax - s.pesoMin), 0, 1);
        return Math.round(dati.mercato.valore[s.rarita] * (0.8 + 0.6 * taglia) * (1 + p.livello / 50));
    };
    const vendi = (uids) => {
        const a = leggi(), via = (p) => uids.includes(p.uid), venduti = [...a.squadra, ...a.deposito].filter(via);
        if (!venduti.length) return no('Scegli almeno un pesce da vendere.');
        if (venduti.length === a.squadra.length + a.deposito.length) return no('Tieniti almeno un pesce!');
        const incasso = venduti.reduce((n, p) => n + prezzo(p), 0);
        salva({ ...a, squadra: a.squadra.filter((p) => !via(p)), deposito: a.deposito.filter((p) => !via(p)), monete: a.monete + incasso });
        return { ok: true, quanti: venduti.length, incasso };
    };
    const compra = (id) => {
        const a = leggi(), x = dati.mercato.aiuti[id];
        if (!x) return no('Questo non ce l\'ho.');
        if (a.borsa[id] >= dati.mercato.maxAiuti) return no('Ne hai già tantissimi!');
        if (a.monete < x.prezzo) return no(`Ti mancano ${x.prezzo - a.monete} monete: vendi qualche pesce.`);
        a.monete -= x.prezzo;
        a.borsa[id] += 1;
        salva(a);
        return { ok: true };
    };
    /* Attrezzatura: migliora l'oggetto, non chi pesca. Si compra un livello alla volta, sempre nuovo; quando è consumata si riparte dal primo. */
    const potenzia = (id) => {
        const a = leggi(), x = dati.mercato.attrezzi[id], nuovo = x?.livelli[a.attrezzi[id].livello];
        if (!x) return no('Questo non ce l\'ho.');
        if (!nuovo) return no('Hai già il migliore: usalo finché regge!');
        if (a.monete < nuovo.prezzo) return no(`Ti mancano ${nuovo.prezzo - a.monete} monete: vendi qualche pesce.`);
        a.monete -= nuovo.prezzo;
        a.attrezzi[id] = { livello: a.attrezzi[id].livello + 1, resta: nuovo.durata };
        salva(a);
        return { ok: true, nome: nuovo.nome };
    };
    /** Una canna nuova è per sempre. `scoperte`: quante specie conosce chi compra. */
    const compraCanna = (id, scoperte) => {
        const a = leggi(), x = dati.canne[id];
        if (!x || a.canne.includes(id)) return no('Ce l\'hai già.');
        if (scoperte < x.specie) return no(`Prima scopri ${x.specie} specie: sei a ${scoperte}.`);
        if (a.monete < x.prezzo) return no(`Ti mancano ${x.prezzo - a.monete} monete: vendi qualche pesce.`);
        a.monete -= x.prezzo;
        a.canne.push(id);
        a.canna = id;
        salva(a);
        return { ok: true, nome: x.nome };
    };
    const impugna = (id) => { const a = leggi(); if (a.canne.includes(id)) { a.canna = id; salva(a); } return a.canna; };
    /** Effetti dell'attrezzatura di adesso, da passare alla pesca: { zona, recupero, tensione, finestra }. */
    const effettiAttrezzi = () => {
        const { attrezzi } = leggi();
        return Object.fromEntries(Object.entries(dati.mercato.attrezzi).filter(([k]) => attrezzi[k].livello).map(([k, x]) => [x.effetto, x.livelli[attrezzi[k].livello - 1].valore]));
    };
    /** Un pesce agganciato consuma di uno tutto quello che si ha. Risponde con i nomi degli attrezzi finiti. */
    const usaAttrezzi = () => {
        const a = leggi(), finiti = [];
        for (const [k, x] of Object.entries(dati.mercato.attrezzi)) {
            const mio = a.attrezzi[k];
            if (!mio.livello || (mio.resta -= 1) > 0) continue;
            finiti.push(x.livelli[mio.livello - 1].nome);
            a.attrezzi[k] = { livello: 0, resta: 0 };
        }
        salva(a);
        return finiti;
    };
    /** Premio di un obiettivo o della cirulla: monete, aiutini e tesori. */
    const premia = ({ monete = 0, aiuti = {}, tesori = {} }) => {
        const a = leggi();
        a.monete = Math.min(999999, a.monete + monete);
        for (const [id, n] of Object.entries(aiuti)) a.borsa[id] = Math.min(dati.mercato.maxAiuti, a.borsa[id] + n);
        for (const [id, n] of Object.entries(tesori)) a.tesori[id] = Math.min(99, a.tesori[id] + n);
        salva(a);
    };
    /** Toglie dalla borsa un aiutino per tipo e dice quali c'erano davvero. */
    const consuma = (ids) => {
        const a = leggi(), usati = ids.filter((id) => a.borsa[id] > 0);
        if (!usati.length) return usati;
        for (const id of usati) a.borsa[id] -= 1;
        salva(a);
        return usati;
    };

    /* ── Crescita: la squadra cresce a ogni pesce preso ── */
    /** Dà esperienza a un pesce già letto e lo fa salire di livello. */
    const sali = (p, quanta) => {
        const s = specie(p.specieId), max = dati.crescita.livelloMax;
        p.xp = Math.min(p.xp + Math.max(0, Math.floor(quanta)), xpPerLivello(s, max));
        while (p.livello < max && p.xp >= xpPerLivello(s, p.livello + 1)) {
            p.livello += 1;
            p.peso = Math.max(p.peso, Math.min(s.pesoMax, Math.round(p.peso * (1 + dati.crescita.pesoPerLivello) * 10000) / 10000)); // crescendo ingrassa
        }
    };
    /** Preso un pesce di questa rarità: tutta la squadra impara. Risponde con chi è salito di livello. */
    const cresci = (rarita) => {
        const a = leggi(), saliti = [];
        for (const p of a.squadra) {
            const s = specie(p.specieId), prima = p.livello;
            sali(p, dati.crescita.perPesce[rarita] * (xpPerLivello(s, prima + 1) - xpPerLivello(s, prima)));
            if (p.livello > prima) saliti.push(p);
        }
        salva(a);
        return saliti;
    };
    /** Caramella rara: un livello in più, subito. */
    const caramella = (uid) => {
        const a = leggi(), p = [...a.squadra, ...a.deposito].find((x) => x.uid === uid);
        if (!p) return no('Questo pesce non c\'è più.');
        if (!a.tesori.caramella) return no('Non hai caramelle rare.');
        if (p.livello >= dati.crescita.livelloMax) return no('È già al livello massimo.');
        a.tesori.caramella -= 1;
        sali(p, xpPerLivello(specie(p.specieId), p.livello + 1) - p.xp);
        salva(a);
        return { ok: true, pesce: p };
    };
    /* ── Evoluzioni: le strade di ogni specie stanno in pesci.json ("evoluzioni"). Contano livello, peso e, per alcune, il borgo dove ci si trova ── */
    /** Cosa serve per una strada, e se c'è già. `borgo`: dove si è adesso. */
    const requisiti = (p, strada, borgo) => {
        const v = [{ che: 'livello', valore: strada.livello, ok: p.livello >= strada.livello }];
        if (strada.pesoMin) v.push({ che: 'pesoMin', valore: strada.pesoMin, ok: p.peso >= strada.pesoMin });
        if (strada.pesoMax) v.push({ che: 'pesoMax', valore: strada.pesoMax, ok: p.peso <= strada.pesoMax });
        if (strada.borghi) v.push({ che: 'borgo', valore: strada.borghi, ok: strada.borghi.includes(borgo) });
        return v;
    };
    /** La strada già aperta per un pesce nel borgo dove ci si trova, se c'è. */
    const evoluzionePronta = (p, borgo) => specie(p.specieId).evoluzioni?.find((v) => requisiti(p, v, borgo).every((x) => x.ok));
    /** Strade che la Pietra evolutiva apre a un pesce: basta il livello. */
    const stradePietra = (p) => (specie(p.specieId).evoluzioni ?? []).filter((v) => p.livello >= v.livello);
    /** Con `pietra` (la specie scelta) si consuma una Pietra e basta il livello. */
    const evolvi = (uid, borgo, pietra) => {
        const a = leggi(), p = [...a.squadra, ...a.deposito].find((x) => x.uid === uid);
        const strada = pietra ? p && a.tesori.pietra && stradePietra(p).find((v) => v.in === pietra) : p && evoluzionePronta(p, borgo);
        if (!strada) return no('Non è ancora il momento.');
        if (pietra) a.tesori.pietra -= 1;
        const prima = specie(p.specieId), dopo = specie(strada.in), max = dati.crescita.livelloMax;
        const da = xpPerLivello(prima, p.livello), quota = p.livello < max ? (p.xp - da) / (xpPerLivello(prima, p.livello + 1) - da) : 0;
        const xp = xpPerLivello(dopo, p.livello);
        Object.assign(p, { specieId: dopo.id, xp: xp + (p.livello < max ? Math.floor((xpPerLivello(dopo, p.livello + 1) - xp) * quota) : 0) });
        salva(a);
        return { ok: true, pesce: p, prima, dopo };
    };

    return { MAX_SQUADRA, MAX_DEPOSITO, carica, specie, xpPerLivello, livelloCattura, tutte: () => dati.pesci, daDare, consegna, crea, leggi, cambia, aggiungi, inDeposito, inSquadra, libera, prezzo, vendi, compra, potenzia, compraCanna, impugna, effettiAttrezzi, usaAttrezzi, premia, consuma, cresci, caramella, requisiti, evoluzionePronta, stradePietra, evolvi };
})();
