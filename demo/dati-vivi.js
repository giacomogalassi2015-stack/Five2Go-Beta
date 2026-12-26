'use strict';
/* Dati in diretta dal database di five2go.it (Supabase), in sola lettura con la stessa chiave pubblica del sito.
   data/five2go.json resta la riserva: se una tabella non risponde o è vuota, si tiene la copia.
   Stesse trasformazioni di tools/genera_dati.py. */
const DATABASE = 'https://ydrpicezcwtfwdqpihsb.supabase.co/rest/v1/';
const CHIAVE_PUBBLICA = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlkcnBpY2V6Y3d0ZndkcXBpaHNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgwNTQzMDAsImV4cCI6MjA4MzYzMDMwMH0.c89-gAZ8Pgp5Seq89BYRraTG-qqmP03LUCl1KqG9bOg';

const pulisci = (v) => String(v ?? '').split(/\s+/).filter(Boolean).join(' ');
/** Testo nelle lingue disponibili: a volte il database lo tiene come JSON dentro una stringa. */
const lingue = (v) => {
    const o = typeof v === 'string' && v.trim().startsWith('{') ? JSON.parse(v) : v !== null && typeof v === 'object' ? v : { it: v };
    return Object.fromEntries(Object.entries(o).map(([l, x]) => [l, pulisci(x)]).filter(([, x]) => x));
};
const telefonoPulito = (v) => { const n = String(v ?? '').replace(/[^+\d]/g, ''); return n === '+39112' ? '112' : n; };
const cifra = (v) => (pulisci(v) ? Number(pulisci(v)) : null);
const indirizzoWeb = (v) => (/^https:\/\//.test(pulisci(v)) ? pulisci(v) : '');

/** Tabella -> [chiave nei borghi, borghi della riga, scheda]. */
const TABELLE = {
    Attrazioni: ['attrazioni', (r) => [r.Paese], (r) => ({ id: `attrazione-${pulisci(r.POI_ID)}`, nome: lingue(r.Attrazioni), categoria: pulisci(r.Label).replace('Relgioso', 'Religioso'), descrizione: lingue(r.Descrizione), curiosita: lingue(r.Curiosita), tempo_visita: lingue(r.Tempo_visita), difficolta: lingue(r['Difficoltà accesso']), lat: cifra(r.lat_at), lon: cifra(r.long_at) })],
    Spiagge: ['spiagge', (r) => [r.Paesi], (r) => ({ id: `spiaggia-${pulisci(r.POI_ID)}`, nome: lingue(r.Nome), categoria: lingue(r.tipo), descrizione: lingue(r.Descrizione), lat: cifra(r.lat_sp), lon: cifra(r.long_sp) })],
    Ristoranti: ['ristoranti', (r) => [r.Paesi], (r) => ({ id: `ristorante-${pulisci(r.POI_ID)}`, nome: lingue(r.Nome), descrizione: lingue(r.Descrizioni), indirizzo: pulisci(r.Indirizzo), telefono: telefonoPulito(r.Telefono), lat: cifra(r.lat_ri), lon: cifra(r.long_ri) })],
    Farmacie: ['farmacie', (r) => [r.Paesi], (r) => ({ id: `farmacia-${pulisci(r.POI_ID)}`, nome: lingue(r.Nome), indirizzo: pulisci(r.Indirizzo), telefono: telefonoPulito(r.Numero) })],
    Numeri_utili: ['servizi', (r) => (pulisci(r.Paesi).toLowerCase() === 'tutti' ? D.borghi.map((b) => b.id) : pulisci(r.Paesi).split(' - ')), (r) => ({ id: `servizio-${pulisci(r.POI_ID)}`, nome: lingue(r.Nome), descrizione: lingue(r.Utile_per), telefono: telefonoPulito(r.Numero) })],
    Sentieri: ['sentieri', (r) => [r.nome_partenza, r.nome_arrivo], (r) => ({ id: `sentiero-${pulisci(r.POI_ID)}`, nome: lingue(r.nome), partenza: pulisci(r.nome_partenza), arrivo: pulisci(r.nome_arrivo), km: cifra(r.distanza_km), minuti: cifra(r.durata_minuti), difficolta_cai: pulisci(r.difficolta_cai), dislivello: cifra(r.dislivello_positivo), accesso: pulisci(r.tag_aiuto), gpx: indirizzoWeb(r.gpx_url) })]
};
const COMUNI = {
    Prodotti: (righe) => { D.prodotti = righe.map((r) => ({ id: `prodotto-${r.POI_ID}`, nome: lingue(r.Prodotti), descrizione: lingue(r.Descrizione), ideale_per: lingue(r['Ideale per']) })); },
    Vini: (righe) => { D.vini = righe.sort((a, b) => a.ID - b.ID).map((r) => ({ id: `vino-${r.ID}`, nome: lingue(r.Nome), tipo: lingue(r.Tipo), produttore: pulisci(r.Produttore), uve: lingue(r.Uve), gradi: pulisci(r.Gradi), abbinamenti: lingue(r.Abbinamenti), descrizione: lingue(r.Descrizione) })); },
    Trasporti: (righe) => { for (const r of righe) { const m = { Treno: 'treno', Bus: 'bus', Traghetto: 'battello' }[r.Mezzo]; if (m) D.trasporti_info[m] = { info: lingue(r.Info), biglietti: lingue(r.biglietti) }; } },
    Carte: caricaCarte,
    Alloggi: (righe) => { ALLOGGI.splice(0, ALLOGGI.length, ...righe.map((r) => ({ borgo: pulisci(r.Paese).toLowerCase(), nome: pulisci(r.Nome), foto: indirizzoWeb(r.Foto), indirizzo: pulisci(r.Indirizzo), lat: r.lat, lon: r.lon, whatsapp: String(r.Whatsapp ?? '').replace(/\D/g, ''), sito: indirizzoWeb(t(r.Sito)), cin: pulisci(r.CIN), testo: t(r.Testo) }))); },
    Corse_bus: async (righe) => caricaBus(righe, await leggiTabella('Fermate_bus')),
    ferry_trips: caricaBattelli
};
/** Richieste diverse da "tutta la tabella": righe collegate già unite, corse scadute escluse. */
const FILTRI = {
    // Sospesi in attesa di foto migliori: Fuori Rotta, Il Grottino, La Cantina del Macellaio (anche in genera_dati.py e nel sito, js/data-logic.js)
    Ristoranti: () => 'select=*&POI_ID=not.in.(P13,P14,P15)',
    Carte: () => 'select=*,Carte_prezzi(*)&order=Ordine',
    Alloggi: () => 'select=*&Attivo=is.true&order=Ordine',
    Corse_bus: () => `select=*,Orari_bus(ORARIO,FERMATA,ID_FERMATA)&or=(VALIDO_AL.is.null,VALIDO_AL.gte.${oggi()})&order=ID_CORSA`,
    ferry_trips: () => 'select=id,ferry_validity_periods(*),ferry_stop_times(stop_sequence,arrival_time,is_feeder,ferry_stops(name),ferry_validity_periods(id))'
};

/* ── Card: ogni tariffa ha le sue date, così in inverno non esce il prezzo estivo ── */
const euro = (n) => `€ ${Number(n).toFixed(2).replace('.', ',')}`;
function caricaCarte(righe) {
    D.carte = righe.map((c) => {
        const prezzi = c.Carte_prezzi.sort((a, b) => a.VALIDO_DAL.localeCompare(b.VALIDO_DAL) || a.Ordine - b.Ordine);
        const ultime = (stagione) => { const p = prezzi.filter((x) => x.Stagione === stagione); return p.filter((x) => x.VALIDO_DAL === p.at(-1).VALIDO_DAL); };
        const colonne = (x) => (c.ID === 'treno' ? { low: euro(x.Prezzo_base), med: euro(x.Prezzo_medio), high: euro(x.Prezzo_alto) } : { standard: euro(x.Prezzo_base), peak: euro(x.Prezzo_alto) });
        const testi = Object.fromEntries(Object.entries(c.Testi).map(([l, v]) => [l, { ...v,
            prices: ultime('normale').map((x) => ({ label: x.Nome[l] ?? x.Nome.it, ...colonne(x) })),
            winter_prices: ultime('inverno').map((x) => `${x.Nome[l] ?? x.Nome.it}: ${euro(x.Prezzo_base)}`).join('<br>') }]));
        if (!testi.it.prices.length) throw Error(`Carta ${c.ID} senza prezzi`);
        return { id: c.ID, link: indirizzoWeb(c.Link), testi, prezzi };
    });
}

/* ── Bus ── */
/** Orari_bus.FERMATA -> borgo in cui si trova, per le corse dirette tra due borghi. */
const FERMATE_BORGO = { RIOMAGGIORE: 'riomaggiore', LAVACCIO: 'riomaggiore', CASTELLO: 'riomaggiore', CIMITERO: 'riomaggiore', 'BV.RIOMAGGIORE': 'riomaggiore', MANAROLA: 'manarola', 'MANAROLA ROTONDA': 'manarola',
    CORNIGLIA: 'corniglia', 'CORNIGLIA STAZIONE': 'corniglia', VERNAZZA: 'vernazza', 'PARK VERNAZZA': 'vernazza', FEGINA: 'monterosso', 'PIAZZA GARIBALDI': 'monterosso' };

function caricaBus(righe, fermate) {
    const nomeFermata = new Map(fermate.map((f) => [f.ID, pulisci(f.NOME_FERMATA)]));
    const corse = righe.filter((c) => c.Orari_bus.length).map((c) => ({ dal: c.VALIDO_DAL, al: c.VALIDO_AL, nome: c.NOME_LINEA, linea: c.NOME_LINEA.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''), stagione: c.STAGIONE,
        feriale: c.ATTIVO_FERIALE, festivo: c.ATTIVO_FESTIVO,
        soste: c.Orari_bus.map((o) => ({ f: o.FERMATA, nome: nomeFermata.get(o.ID_FERMATA) || o.FERMATA, ora: o.ORARIO.slice(0, 5) })).sort((a, b) => a.ora.localeCompare(b.ora)) }))
        .sort((a, b) => a.soste[0].ora.localeCompare(b.soste[0].ora));
    if (!corse.length) throw Error('Nessuna corsa');
    // Orari che si accavallano (ponti, feste): il calendario si taglia dove qualcosa cambia, e ogni pezzo ha le sue corse.
    const giornoDopo = (iso, n) => { const d = new Date(`${iso}T12:00`); d.setDate(d.getDate() + n); return inIso(d); };
    const inizi = [...new Set(corse.flatMap((c) => [c.dal ?? '', c.al ? giornoDopo(c.al, 1) : null]).filter((x) => x !== null))].sort();
    const periodi = inizi.map((dal, i) => {
        const al = inizi[i + 1] ? giornoDopo(inizi[i + 1], -1) : null;
        const sue = corse.filter((c) => (c.dal ?? '') <= dal && (!c.al || c.al >= (dal || '0')));
        return { dal: dal || null, al, sue };
    }).filter((p) => p.sue.length);
    const nomi = periodi.map((p) => pulisci(p.sue[0].stagione).toLowerCase());
    const nuovi = periodi.map(({ dal, al, sue }, i) => {
        const linee = {};
        for (const c of sue) (linee[c.linea] ??= { nome: c.nome, corse: [] }).corse.push({ feriale: c.feriale, festivo: c.festivo, fermate: c.soste.map((s) => [s.nome, s.ora]) });
        return { id: nomi.indexOf(nomi[i]) === i ? nomi[i] : `${nomi[i]} dal ${dataIt(dal)}`, valido_dal: dal, valido_al: al, linee, sue };
    });
    for (const [chiave, tratta] of Object.entries(D.trasporti_mappa)) {
        const [da, a] = chiave.split('->');
        for (const p of nuovi) tratta.bus[p.id] = p.sue.map((c) => busDiretto(c, da, a)).filter(Boolean).sort((x, y) => x.partenze[0][1].localeCompare(y.partenze[0][1]));
    }
    // Della copia restano solo gli orari finiti prima, come archivio.
    const vecchi = D.bus_lista.periodi.filter((p) => p.valido_al && p.valido_al < (nuovi[0].valido_dal ?? '') && !nuovi.some((n) => n.id === p.id));
    D.bus_lista.periodi = [...nuovi.map(({ sue, ...p }) => p), ...vecchi];
    D.aggiornato_al = oggi();
}
function busDiretto(c, da, a) {
    const partenze = [];
    for (const s of c.soste) {
        if (FERMATE_BORGO[s.f] === da) {
            if (partenze.at(-1)?.[0] === s.nome) partenze.pop(); // sosta: conta l'ora in cui riparte
            partenze.push([s.nome, s.ora]);
        } else if (FERMATE_BORGO[s.f] === a && partenze.length) return { linea: c.linea, feriale: c.feriale, festivo: c.festivo, partenze, arrivo: [s.nome, s.ora] };
    }
    return null;
}

/* ── Battelli ── */
function caricaBattelli(righe) {
    const periodi = new Map(righe.flatMap((r) => (r.ferry_validity_periods ? [[r.ferry_validity_periods.id, r.ferry_validity_periods]] : [])));
    const codici = [...periodi.values()].map((p) => p.code);
    // Lo stesso codice in anni diversi non deve confondersi.
    const nome = (id) => { const p = periodi.get(id); return p && (codici.filter((x) => x === p.code).length > 1 ? `${p.code}-${id}` : p.code); };
    const corse = righe.filter((r) => r.ferry_stop_times.length && r.ferry_validity_periods).map((r) => ({ periodo: nome(r.ferry_validity_periods.id),
        moli: r.ferry_stop_times.sort((a, b) => a.stop_sequence - b.stop_sequence).map((s) => ({ molo: s.ferry_stops.name, ora: s.arrival_time.slice(0, 5), solo: nome(s.ferry_validity_periods?.id), raccordo: s.is_feeder })) }));
    if (!corse.length) throw Error('Nessun battello');
    /** Le corse di raccordo (La Spezia, Lerici) valgono solo fino a Porto Venere. */
    const tra = (da, a) => corse.flatMap(({ periodo, moli }) => {
        const i = moli.findIndex((m) => m.molo === da), j = moli.findIndex((m) => m.molo === a);
        if (i < 0 || j <= i || moli[j].raccordo || (moli[i].raccordo && a !== 'portovenere')) return [];
        return [{ parte: moli[i].ora, arriva: moli[j].ora, periodi: [...new Set([periodo, moli[i].solo, moli[j].solo].filter(Boolean))].sort() }];
    }).sort((x, y) => x.parte.localeCompare(y.parte));
    D.periodi_battello = Object.fromEntries([...periodi.values()].sort((a, b) => a.id - b.id).map((p) => [nome(p.id), { dal: p.start_date, al: p.end_date, date_extra: p.extra_dates ?? [], nota: p.note_it }]));
    for (const [chiave, x] of Object.entries(D.trasporti_mappa)) x.battello.orari = tra(...chiave.split('->'));
    for (const e of D.destinazioni_esterne) e.battelli = Object.fromEntries([...D.borghi.map((b) => b.id), 'portovenere'].filter((b) => b !== e.id).flatMap((b) => [[b, e.id], [e.id, b]]).map(([da, a]) => [`${da}->${a}`, tra(da, a)]).filter(([, c]) => c.length));
}

async function leggiTabella(nome) {
    const r = await fetch(`${DATABASE}${nome}?${FILTRI[nome]?.() ?? 'select=*'}`, { headers: { apikey: CHIAVE_PUBBLICA, Authorization: `Bearer ${CHIAVE_PUBBLICA}` }, signal: AbortSignal.timeout(8000) });
    const righe = r.ok ? await r.json() : null;
    if (!Array.isArray(righe) || !righe.length) throw Error(`${nome}: ${r.status}`);
    return righe;
}

/** Aggiorna D sul posto. Risponde con le tabelle arrivate dal database. */
async function aggiornaDati() {
    const esiti = await Promise.allSettled([...Object.keys(TABELLE), ...Object.keys(COMUNI)].map(async (nome) => {
        const righe = await leggiTabella(nome);
        if (COMUNI[nome]) { await COMUNI[nome](righe); return nome; }
        const [chiave, dove, crea] = TABELLE[nome];
        const nuovi = Object.fromEntries(D.borghi.map((b) => [b.id, []]));
        for (const r of righe) {
            const x = crea(r);
            for (const id of new Set(dove(r).map((p) => pulisci(p).toLowerCase()))) if (t(x.nome)) nuovi[id]?.push(x);
        }
        for (const b of D.borghi) if (nuovi[b.id].length || !b[chiave].length) b[chiave] = nuovi[b.id];
        return nome;
    }));
    return esiti.filter((e) => e.status === 'fulfilled').map((e) => e.value);
}
