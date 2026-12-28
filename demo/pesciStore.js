'use strict';
/* Archivio dei pesci catturati: squadra (massimo 5, il primo è il caposquadra) e deposito (massimo 100).
   Solo dati e regole, niente schermo. Tutto resta su questo dispositivo, in localStorage.
   Un pesce: { uid, specieId, livello, xp, psAttuali, psMax, peso, borgoCattura, talenti }. xp è il totale guadagnato,
   borgoCattura è anche la regione del pesce: decide colori e vantaggi in lotta.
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
        const r = await fetch('data/pesci.json?v=b082eb5a');
        if (!r.ok) throw Error(r.status);
        return (dati = await r.json());
    };
    const specie = (id) => dati.pesci.find((p) => p.id === id);

    /* ── Crescita: i numeri stanno in pesci.json, alla voce "crescita" ── */
    const statistiche = (s, livello) => {
        const c = dati.crescita, base = (k) => Math.floor(s.stats_base[k] * c.moltiplicatore * livello / 100);
        return { ps: base('ps') + livello + c.fissoPs, att: base('att') + c.fissoAltre, dif: base('dif') + c.fissoAltre, vel: base('vel') + c.fissoAltre };
    };
    /** Esperienza totale che serve per arrivare a un livello. */
    const xpPerLivello = (s, livello) => (livello <= 1 ? 0 : Math.floor(dati.crescita.curvaXp[s.rarita] * livello ** dati.crescita.esponenteXp));
    /** Un esemplare più grosso (taglia 0-1) è anche più esperto. */
    const livelloCattura = (s, taglia) => { const [a, b] = s.livelli ?? dati.crescita.livelliCattura[s.rarita]; return Math.round(a + (b - a) * stringi(taglia, 0, 1)); };

    const crea = ({ specieId, livello, peso, borgoCattura }) => {
        const s = specie(specieId), { ps } = statistiche(s, livello);
        return { uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 10), specieId, livello, xp: xpPerLivello(s, livello), psAttuali: ps, psMax: ps, peso, borgoCattura, talenti: [] };
    };

    /* ── Talenti: a certi livelli un pesce ne impara uno, scelto fra tre. È quello che rende diversi due pesci uguali ── */
    const posti = (livello) => dati.livelliTalento.filter((l) => l <= livello).length;
    /** I tre fra cui scegliere adesso, sempre gli stessi per quel pesce e quel livello; null se non c'è niente da imparare. */
    const offertaTalenti = (p) => {
        const n = p.talenti.length;
        if (n >= posti(p.livello)) return null;
        let h = 2166136261;
        for (const x of `${p.uid}|${n}`) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0;
        const liberi = Object.keys(dati.talenti).filter((x) => !p.talenti.includes(x)), tre = [];
        while (tre.length < 3 && liberi.length) { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0; tre.push(...liberi.splice(h % liberi.length, 1)); }
        return tre;
    };
    const impara = (uid, talento) => {
        const a = leggi(), p = [...a.squadra, ...a.deposito].find((x) => x.uid === uid);
        if (!p || !offertaTalenti(p)?.includes(talento)) return no('Questo talento non si può imparare adesso.');
        p.talenti.push(talento);
        salva(a);
        return { ok: true, pesce: p };
    };
    /** Medaglie vinte contro l'allenatore di un borgo: segna le nuove, dà le monete e risponde con quelle. Con tutte arriva una Caramella rara. */
    const medaglie = (borgo, ids) => {
        const a = leggi(), nuove = ids.filter((x) => dati.medaglie[x] && !a.medaglie[borgo].includes(x));
        if (!nuove.length) return { nuove, tutte: false };
        a.medaglie[borgo].push(...nuove);
        const tutte = a.medaglie[borgo].length === Object.keys(dati.medaglie).length;
        a.monete = Math.min(999999, a.monete + nuove.length * dati.premioMedaglia);
        if (tutte) a.tesori.caramella = Math.min(99, a.tesori.caramella + 1);
        salva(a);
        return { nuove, tutte };
    };

    /* ── Memoria: si rilegge ogni volta, così due schede aperte non si cancellano i pesci a vicenda ── */
    /** Rimette in regola un pesce salvato; null se non è recuperabile. */
    const ripara = (p) => {
        const s = p && typeof p.uid === 'string' && specie(p.specieId);
        if (!s) return null;
        const max = dati.crescita.livelloMax, livello = stringi(Math.floor(Number(p.livello)) || 1, 1, max), psMax = statistiche(s, livello).ps;
        const daQui = xpPerLivello(s, livello), fin = livello < max ? xpPerLivello(s, livello + 1) - 1 : daQui;
        return {
            uid: p.uid, specieId: s.id, livello, xp: stringi(Math.floor(Number(p.xp)) || 0, daQui, fin),
            psAttuali: stringi(Number.isFinite(p.psAttuali) ? Math.floor(p.psAttuali) : psMax, 0, psMax), psMax,
            peso: Number(p.peso) > 0 ? Number(p.peso) : s.pesoMin, borgoCattura: Object.hasOwn(dati.borghi, p.borgoCattura) ? p.borgoCattura : null,
            talenti: [...new Set(Array.isArray(p.talenti) ? p.talenti : [])].filter((x) => typeof x === 'string' && Object.hasOwn(dati.talenti, x)).slice(0, posti(livello))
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
        const vinte = Object.fromEntries(Object.keys(dati.regioni).map((b) => [b, Object.keys(dati.medaglie).filter((x) => Array.isArray(salvato?.medaglie?.[b]) && salvato.medaglie[b].includes(x))]));
        // Carte (carte.js): { mie: { chiave: quante }, scaglie, gratis: data dell'ultima bustina gratis, attesa: bustine senza speciali, bustine: vinte e ancora chiuse, resa: scaglie date per le vecchie Secret e non ancora annunciate }.
        const k = salvato?.carte, mie = {}; let secret = 0;
        for (const [c, n] of Object.entries(k?.mie && typeof k.mie === 'object' ? k.mie : {})) { const [id, v] = c.split('*'), s = specie(id); if (s && !(v && s.leggenda) && intero(n, 999) && (v === undefined || (['s', 'a', 'm'].includes(v) && ['raro', 'leggendario'].includes(s.rarita)))) { if (v === 's') secret += dati.carte.scambio.speciale + (intero(n, 999) - 1) * dati.carte.doppione.speciale; else mie[v ? `${id}*${v}` : id] = intero(n, 999); } } // le Secret non ci sono più: la prima copia vale una carta speciale a scelta
        const carte = { mie, scaglie: Math.min(99999, intero(k?.scaglie, 99999) + secret), resa: intero(k?.resa, 99999) + secret, gratis: /^\d{4}-\d\d-\d\d$/.test(k?.gratis) ? k.gratis : null, attesa: intero(k?.attesa, 99), bustine: intero(k?.bustine, 99) };
        // Leggende e pesce del giorno (leggende.js): storia sentita, lanci giusti a vuoto; data dell'ultima consegna.
        const leggende = Object.fromEntries(Object.keys(dati.regioni).map((b) => { const x = salvato?.leggende?.[b]; return [b, { sentita: x?.sentita === true, prove: intero(x?.prove, 99) }]; }));
        const richiesta = /^\d{4}-\d\d-\d\d$/.test(salvato?.richiesta) ? salvato.richiesta : null;
        return { leggende, richiesta, carte, medaglie: vinte, squadra, deposito, monete: Math.min(999999, intero(salvato?.monete, 999999) + resto), borsa, attrezzi, tesori, canne, canna };
    };
    const salva = ({ leggende, richiesta, carte, medaglie: vinte, squadra, deposito, monete, borsa, attrezzi, tesori, canne, canna }) => {
        const tutto = { versione: 2, leggende, richiesta, carte, medaglie: vinte, squadra, deposito, monete, borsa, attrezzi, tesori, canne, canna };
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
    /** Sposta un pesce della squadra in un'altra posizione; 0 = caposquadra. */
    const riordina = (uid, nuovoPosto = 0) => {
        const a = leggi(), i = posto(a.squadra, uid);
        if (i < 0) return no('Questo pesce non è in squadra.');
        const [p] = a.squadra.splice(i, 1);
        a.squadra.splice(stringi(nuovoPosto, 0, a.squadra.length), 0, p);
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
        return Math.round(dati.mercato.valore[s.rarita] * (0.8 + 0.6 * taglia) * (1 + p.livello / 25));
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
    /** Premio di un torneo o di un obiettivo: monete, aiutini e tesori. */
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

    /* ── Dopo una lotta (lotta.js) ── */
    /** Dà esperienza e fa salire di livello. `da` e `a` servono a raccontarlo sullo schermo. */
    const aggiungiXp = (uid, quanta) => {
        const a = leggi(), p = [...a.squadra, ...a.deposito].find((x) => x.uid === uid);
        if (!p) return no('Questo pesce non c\'è più.');
        const s = specie(p.specieId), max = dati.crescita.livelloMax, da = { livello: p.livello, stat: statistiche(s, p.livello) };
        p.xp = Math.min(p.xp + Math.max(0, Math.floor(quanta)), xpPerLivello(s, max));
        while (p.livello < max && p.xp >= xpPerLivello(s, p.livello + 1)) {
            p.livello += 1;
            p.peso = Math.max(p.peso, Math.min(s.pesoMax, Math.round(p.peso * (1 + dati.crescita.pesoPerLivello) * 10000) / 10000)); // crescendo ingrassa
        }
        const stat = statistiche(s, p.livello);
        p.psAttuali += stat.ps - p.psMax;
        p.psMax = stat.ps;
        salva(a);
        return { ok: true, pesce: p, da, a: { livello: p.livello, stat } };
    };
    /** Caramella rara: un livello in più, subito. */
    const caramella = (uid) => {
        const a = leggi(), p = [...a.squadra, ...a.deposito].find((x) => x.uid === uid);
        if (!p) return no('Questo pesce non c\'è più.');
        if (!a.tesori.caramella) return no('Non hai caramelle rare.');
        if (p.livello >= dati.crescita.livelloMax) return no('È già al livello massimo.');
        a.tesori.caramella -= 1;
        salva(a);
        return aggiungiXp(uid, xpPerLivello(specie(p.specieId), p.livello + 1) - p.xp);
    };
    /** Rimette al massimo i PS di tutta la squadra. */
    const cura = () => {
        const a = leggi();
        for (const p of a.squadra) p.psAttuali = p.psMax;
        salva(a);
    };

    /* ── Evoluzioni: le strade di ogni specie stanno in pesci.json ("evoluzioni"). Contano livello, peso e il borgo dove si vince la sfida ── */
    /** Cosa serve per una strada, e se c'è già. Con `borgo` controlla anche il posto. */
    const requisiti = (p, strada, borgo) => {
        const v = [{ che: 'livello', valore: strada.livello, ok: p.livello >= strada.livello }];
        if (strada.pesoMin) v.push({ che: 'pesoMin', valore: strada.pesoMin, ok: p.peso >= strada.pesoMin });
        if (strada.pesoMax) v.push({ che: 'pesoMax', valore: strada.pesoMax, ok: p.peso <= strada.pesoMax });
        v.push({ che: 'vittoria', valore: strada.borghi ?? null, ok: Boolean(borgo) && (!strada.borghi || strada.borghi.includes(borgo)) });
        return v;
    };
    /** La strada aperta dopo una sfida vinta in `borgo`, se c'è. */
    const evoluzionePronta = (uid, borgo) => {
        const { squadra, deposito } = leggi(), p = [...squadra, ...deposito].find((x) => x.uid === uid);
        return p && specie(p.specieId).evoluzioni?.find((v) => requisiti(p, v, borgo).every((x) => x.ok));
    };
    /** Strade che la Pietra evolutiva apre a un pesce: basta il livello. */
    const stradePietra = (p) => (specie(p.specieId).evoluzioni ?? []).filter((v) => p.livello >= v.livello);
    /** Con `pietra` (la specie scelta) si consuma una Pietra e non serve la sfida. */
    const evolvi = (uid, borgo, pietra) => {
        const a = leggi(), p = [...a.squadra, ...a.deposito].find((x) => x.uid === uid);
        const strada = pietra ? p && a.tesori.pietra && stradePietra(p).find((v) => v.in === pietra) : evoluzionePronta(uid, borgo);
        if (!strada) return no('Non è ancora il momento.');
        if (pietra) a.tesori.pietra -= 1;
        const prima = specie(p.specieId), dopo = specie(strada.in), max = dati.crescita.livelloMax;
        const da = xpPerLivello(prima, p.livello), quota = p.livello < max ? (p.xp - da) / (xpPerLivello(prima, p.livello + 1) - da) : 0;
        const xp = xpPerLivello(dopo, p.livello), stat = statistiche(dopo, p.livello);
        Object.assign(p, { specieId: dopo.id, xp: xp + (p.livello < max ? Math.floor((xpPerLivello(dopo, p.livello + 1) - xp) * quota) : 0), psAttuali: stat.ps, psMax: stat.ps });
        salva(a);
        return { ok: true, pesce: p, prima, dopo, da: statistiche(prima, p.livello), a: stat };
    };

    /* ── Vantaggi: numeri e cicli stanno in pesci.json ("efficacia" e "regioni") ── */
    /** Moltiplicatore dei danni fra due regioni (borghi di cattura). */
    const vantaggioRegione = (da, a) => { const r = dati.regioni[da], x = dati.efficacia; return !r ? 1 : r.forteContro === a ? x.regioneForte : r.deboleContro === a ? x.regioneDebole : 1; };
    /** Moltiplicatore fra il tipo della mossa e il tipo di chi la riceve. */
    const vantaggioTipo = (da, a) => { const x = dati.efficacia; return x.tipi[da] === a ? x.tipoForte : x.tipi[a] === da ? x.tipoDebole : 1; };

    return { MAX_SQUADRA, MAX_DEPOSITO, carica, specie, statistiche, xpPerLivello, livelloCattura, offertaTalenti, impara, medaglie, tutte: () => dati.pesci, daDare, consegna, crea, leggi, cambia, aggiungi, inDeposito, inSquadra, riordina, libera, prezzo, vendi, compra, potenzia, compraCanna, impugna, effettiAttrezzi, usaAttrezzi, premia, consuma, aggiungiXp, cura, caramella, requisiti, evoluzionePronta, stradePietra, evolvi, vantaggioRegione, vantaggioTipo };
})();
