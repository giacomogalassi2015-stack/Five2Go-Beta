'use strict';
/* Dati in diretta dal database di five2go.it (Supabase), in sola lettura con la stessa chiave pubblica del sito.
   data/five2go.json resta la riserva: se una tabella non risponde o è vuota, si tiene la copia.
   Stesse trasformazioni di tools/genera_dati.py. Orari di bus e battelli restano nella copia. */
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
    Trasporti: (righe) => { for (const r of righe) { const m = { Treno: 'treno', Bus: 'bus', Traghetto: 'battello' }[r.Mezzo]; if (m) D.trasporti_info[m] = { info: lingue(r.Info), biglietti: lingue(r.biglietti) }; } }
};

async function leggiTabella(nome) {
    const r = await fetch(`${DATABASE}${nome}?select=*`, { headers: { apikey: CHIAVE_PUBBLICA, Authorization: `Bearer ${CHIAVE_PUBBLICA}` }, signal: AbortSignal.timeout(8000) });
    const righe = r.ok ? await r.json() : null;
    if (!Array.isArray(righe) || !righe.length) throw Error(`${nome}: ${r.status}`);
    return righe;
}

/** Aggiorna D sul posto. Risponde con le tabelle arrivate dal database. */
async function aggiornaDati() {
    const esiti = await Promise.allSettled([...Object.keys(TABELLE), ...Object.keys(COMUNI)].map(async (nome) => {
        const righe = await leggiTabella(nome);
        if (COMUNI[nome]) { COMUNI[nome](righe); return nome; }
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
