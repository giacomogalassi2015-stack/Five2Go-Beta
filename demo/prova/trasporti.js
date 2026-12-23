'use strict';
/* Motore di ricerca trasporti: solo dati e date, nessun HTML. Usa D (data/five2go.json), caricato da app.js. */

const inIso = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const oggi = () => inIso(new Date());
const dataIt = (iso) => iso.split('-').reverse().join('/');
const isData = (iso) => /^\d{4}-\d\d-\d\d$/.test(iso ?? '') && inIso(new Date(`${iso}T12:00`)) === iso;
const slug = (nome) => nome.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

const FESTE = ['01-01', '01-06', '04-25', '05-01', '06-02', '08-15', '11-01', '12-08', '12-25', '12-26'];
function isFestivo(iso) {
    const d = new Date(`${iso}T12:00`);
    if (d.getDay() === 0 || FESTE.includes(iso.slice(5))) return true;
    // Lunedì dell'Angelo: il giorno dopo la Pasqua gregoriana.
    const y = d.getFullYear(), a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
    return inIso(new Date(y, Math.floor(n / 31) - 1, (n % 31) + 2)) === iso;
}

/**
 * Cerca le corse di un giorno.
 * - mezzo 'battello': partenza e destinazione sono id di borghi o destinazioni esterne.
 * - mezzo 'bus': con la destinazione, corse dirette tra due borghi; senza, partenza è una zona di bus_lista (es. 'biassa').
 * Risponde { stato, messaggio, corse, archivio, avviso }:
 *   stato 'attivo'          corse del giorno, in ordine di partenza
 *   stato 'fermo'           fuori periodo o orari non caricati: corse vuote, `archivio` con gli ultimi orari
 *   stato 'nessuna_corsa'   servizio attivo, ma niente su questa tratta in quel giorno
 *   stato 'non_disponibile' tratta non servita
 */
function cercaTrasporti(partenza, destinazione, mezzo, data = oggi()) {
    const esito = (stato, messaggio, altro) => ({ partenza, destinazione, mezzo, data, stato, messaggio, corse: [], archivio: [], avviso: '', ...altro });
    if (mezzo === 'battello') return cercaBattelli(partenza, destinazione, data, esito);
    if (mezzo === 'bus') return cercaBus(partenza, destinazione, data, esito);
    throw new Error(`Mezzo non previsto: ${mezzo}`);
}

function cercaBattelli(da, a, data, esito) {
    if (da === 'corniglia' || a === 'corniglia') return esito('non_disponibile', 'Corniglia non ha un molo: il battello non ferma. I borghi più vicini sono Vernazza e Manarola.');
    const chiave = `${da}->${a}`;
    const tutte = [...(D.trasporti_mappa[chiave]?.battello.orari ?? D.destinazioni_esterne.map((e) => e.battelli[chiave]).find(Boolean) ?? [])].sort((x, y) => x.parte.localeCompare(y.parte));
    if (!tutte.length) return esito('non_disponibile', da === a ? 'Scegli due luoghi diversi.' : 'Nessuna corsa diretta su questa tratta. Per La Spezia e Lerici si cambia a Porto Venere.');

    const periodi = D.periodi_battello;
    const attivo = (p) => (data >= periodi[p].dal && data <= periodi[p].al) || periodi[p].date_extra.includes(data);
    const corse = tutte.filter((c) => c.periodi.every(attivo));
    if (corse.length) return esito('attivo', `Orari del ${dataIt(data)}`, { corse });

    const archivio = Object.values(tutte.reduce((gruppi, c) => {
        const k = c.periodi.join();
        (gruppi[k] ??= { titolo: c.periodi.map((p) => periodi[p].nota).join(' · '), corse: [] }).corse.push(c);
        return gruppi;
    }, {}));
    if (Object.keys(periodi).some(attivo)) return esito('nessuna_corsa', `Nessuna corsa su questa tratta il ${dataIt(data)}. Corse in altri giorni della stagione:`, { archivio });

    const date = Object.values(periodi);
    const dal = date.map((p) => p.dal).sort()[0];
    const al = date.map((p) => p.al).sort().at(-1);
    const anno = data.slice(0, 4);
    const caricato = date.some((p) => p.dal.startsWith(anno) || p.al.startsWith(anno));
    const motivo = caricato ? 'Servizio fermo / stagione non attiva' : `Servizio non confermato / stagione ${anno} non ancora caricata`;
    return esito('fermo', `${motivo} — ultimi orari di riferimento: stagione dal ${dataIt(dal)} al ${dataIt(al)}`, { archivio });
}

function cercaBus(da, a, data, esito) {
    const { zone, periodi } = D.bus_lista;
    const zona = a ? null : zone.find((z) => slug(z.zona) === da);
    if (!a && !zona) return esito('non_disponibile', 'Zona non trovata.');
    const ora = (c) => (a ? c.partenze[0][1] : c.fermate.find(([f]) => zona.fermate.includes(f))[1]);
    const corseDi = (p) => (a
        ? (D.trasporti_mappa[`${da}->${a}`]?.bus[p.id] ?? []).map((c) => ({ ...c, nome_linea: p.linee[c.linea].nome }))
        : Object.values(p.linee).flatMap((l) => l.corse.filter((c) => c.fermate.some(([f]) => zona.fermate.includes(f))).map((c) => ({ ...c, nome_linea: l.nome })))
    ).sort((x, y) => ora(x).localeCompare(ora(y)));

    const attuale = periodi.find((p) => (!p.valido_dal || data >= p.valido_dal) && (!p.valido_al || data <= p.valido_al));
    const festivo = isFestivo(data);
    const delPeriodo = attuale ? corseDi(attuale) : [];
    const corse = delPeriodo.filter((c) => (festivo ? c.festivo : c.feriale));
    // Un orario senza data di fine non resta buono per sempre: ne esce uno nuovo più volte l'anno.
    const limite = new Date(`${D.aggiornato_al}T12:00`);
    limite.setDate(limite.getDate() + 60);
    const avviso = attuale && !attuale.valido_al && data > inIso(limite) ? `Orario in uso dal ${dataIt(attuale.valido_dal)}: per questa data potrebbe uscirne uno nuovo, da verificare con ATC.` : '';
    const comune = { zona, avviso };
    if (corse.length) return esito('attivo', `Orario ${attuale.id}, ${festivo ? 'festivo' : 'feriale'}: corse del ${dataIt(data)}`, { ...comune, corse });
    if (delPeriodo.length) return esito('nessuna_corsa', `Nessuna corsa nei giorni ${festivo ? 'festivi' : 'feriali'} con l'orario ${attuale.id}. Corse negli altri giorni:`, { ...comune, archivio: [{ titolo: `Orario ${attuale.id}`, corse: delPeriodo }] });

    const altri = periodi.filter((p) => p !== attuale).map((p) => ({ p, corse: corseDi(p) })).filter((x) => x.corse.length);
    if (!altri.length) return esito('non_disponibile', 'Nessun bus diretto nei dati.', comune);
    const nomi = altri.map(({ p }) => (p.valido_al && p.valido_al < data ? `orario ${p.id} scaduto il ${dataIt(p.valido_al)}` : `orario ${p.id} valido dal ${dataIt(p.valido_dal)}`));
    return esito('fermo', `Servizio fermo / stagione non attiva — ultimi orari di riferimento: ${nomi.join(', ')}`, { ...comune, archivio: altri.map(({ corse: cc }, i) => ({ titolo: nomi[i][0].toUpperCase() + nomi[i].slice(1), corse: cc })) });
}
