'use strict';
/* Adatta i testi lunghi del database ai fumetti del gioco: nessuna parola inventata, solo tagli tra una frase e l'altra. */

const MASSIMO = 150; // caratteri in un fumetto: circa quattro righe sul telefono

const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Divide in frasi, senza spezzare i numeri (13.5) né le abbreviazioni come "S. Giovanni". */
const frasi = (testo) => testo.match(/.+?(?:[.!?…]+["»)]*(?=\s+[A-ZÀ-Ý0-9«"]|$)|$)/gs)?.map((f) => f.trim()).filter(Boolean)
    .reduce((r, f) => { if (/(?:^|\s)[A-Z]{1,2}\.$/.test(r.at(-1) ?? '')) r[r.length - 1] += ` ${f}`; else r.push(f); return r; }, []) ?? [];

/** Una frase troppo lunga si divide in parti simili, dove c'è una pausa. */
function spezza(frase, massimo = MASSIMO) {
    const parti = [];
    let resto = frase;
    while (resto.length > massimo) {
        const meta = resto.length / Math.ceil(resto.length / massimo);
        const vicino = (segni) => [...resto.slice(0, massimo).matchAll(segni)].map((m) => m.index + m[0].length)
            .filter((k) => resto.lastIndexOf('(', k - 1) <= resto.lastIndexOf(')', k - 1)) // mai dentro una parentesi
            .sort((a, b) => Math.abs(a - meta) - Math.abs(b - meta))[0];
        const pausa = vicino(/[;:,](?=\s)/g);
        const taglio = pausa > massimo * 0.3 ? pausa : vicino(/\s/g) ?? massimo;
        parti.push(`${resto.slice(0, taglio).trim().replace(/[,;:]$/, '')}…`);
        resto = resto.slice(taglio).trim();
    }
    return [...parti, resto];
}

/** Testo intero in fumetti da leggere uno alla volta. */
function pagine(testo, massimo = MASSIMO) {
    return frasi(String(testo ?? '').trim()).flatMap((f) => spezza(f, massimo)).reduce((r, f) => {
        if (r.length && !r.at(-1).endsWith('…') && r.at(-1).length + f.length < massimo) r[r.length - 1] += ` ${f}`; else r.push(f);
        return r;
    }, []);
}

/* Vini: le descrizioni hanno parti con un titolo ("Al Naso: …"). Diventano azioni: guarda, annusa, assaggia. */
const SENSI = [['guarda', /^(?:esame visivo|colore|alla vista)$/i], ['annusa', /^(?:al naso|profumo|profilo aromatico|esame olfattivo)$/i], ['assaggia', /^(?:al palato|gusto|in bocca|esame gustativo)$/i]];
const TITOLO = /(?:^|(?<=[.!?:]\s))([A-ZÀ-Ý][\wà-ý']*(?:\s[\wà-ý']+){0,3}):\s/g;

/** { intro, guarda, annusa, assaggia, resto }: solo le parti che la descrizione contiene davvero. */
function degusta(testo) {
    const pulito = String(testo ?? '').replace(/(?:^|\s)Profilo Sensoriale\.(?=\s)/, '').replace(/[^.!?]*(?:caratteristiche (?:distintive|principali) sono):\s*/i, ' ').replace(/\s+/g, ' ').trim();
    const titoli = [...pulito.matchAll(TITOLO)];
    const esito = { intro: pulito.slice(0, titoli[0]?.index ?? pulito.length).trim(), resto: [] };
    titoli.forEach((m, i) => {
        const corpo = maiuscola(pulito.slice(m.index + m[0].length, titoli[i + 1]?.index ?? pulito.length).trim());
        const senso = SENSI.find(([, r]) => r.test(m[1]))?.[0];
        if (senso) esito[senso] = corpo; else esito.resto.push(`${m[1]}: ${corpo}`);
    });
    esito.resto = esito.resto.join(' ');
    return esito;
}
