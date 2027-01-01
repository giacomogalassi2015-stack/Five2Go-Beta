'use strict';
/* Cielo e mare veri delle Cinque Terre: li usano Chicco (villaggio.js) e la pesca (pesca.js). Fonte gratuita Open-Meteo, la stessa di five2go.it,
   chiesta solo quando serve e tenuta 15 minuti. Senza rete il tempo si inventa, ma resta lo stesso per tutta l'ora.
   Quanto pesa ogni condizione sulla pesca sta in data/pesci.json, alla voce "clima". */
const Cielo = (() => {
    const POSTO = 'latitude=44.099&longitude=', DURA = 9e5;
    let ultimo = null, inCorso = null;
    const chiedi = async (indirizzo) => {
        const r = await fetch(indirizzo, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw Error(r.status);
        return (await r.json()).current;
    };
    /** Misure di adesso: { temperature_2m, relative_humidity_2m, wind_speed_10m, weather_code, wave_height?, sea_surface_temperature? }. */
    const misure = () => {
        if (ultimo && Date.now() - ultimo.ora < DURA) return Promise.resolve(ultimo);
        return (inCorso ??= Promise.all([
            chiedi(`https://api.open-meteo.com/v1/forecast?${POSTO}9.738&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`),
            chiedi(`https://marine-api.open-meteo.com/v1/marine?${POSTO}9.6&current=wave_height,sea_surface_temperature&timezone=auto`).catch(() => ({})) // senza onde si guarda il vento
        ]).then(([aria, acqua]) => (ultimo = { ...aria, ...acqua, ora: Date.now() })).finally(() => { inCorso = null; }));
    };
    const cieloDi = (codice) => (codice <= 1 ? 'sereno' : codice <= 3 ? 'nuvoloso' : codice <= 48 ? 'nebbia' : codice <= 67 || (codice >= 80 && codice <= 82) ? 'pioggia' : codice <= 77 || codice <= 86 ? 'neve' : 'temporale');
    const mareDi = ({ wave_height: onda, wind_speed_10m: vento }) => (Number.isFinite(onda) ? (onda < 0.5 ? 'calmo' : onda < 1.25 ? 'mosso' : 'agitato') : vento < 15 ? 'calmo' : vento < 35 ? 'mosso' : 'agitato');
    const stagione = (quando = new Date()) => ['inverno', 'primavera', 'estate', 'autunno'][Math.floor((quando.getMonth() + 1) % 12 / 3)];
    /** Il tempo per la pesca, subito: quello vero se è già arrivato, altrimenti uno inventato che cambia ogni ora. */
    const adesso = () => {
        if (ultimo && Date.now() - ultimo.ora < DURA * 4) return { cielo: cieloDi(ultimo.weather_code), mare: mareDi(ultimo), stagione: stagione(), vero: true };
        const n = Math.imul(Math.floor(Date.now() / 36e5), 2654435761) >>> 0;
        return { cielo: ['sereno', 'nuvoloso', 'sereno', 'pioggia'][n % 4], mare: ['calmo', 'mosso', 'calmo'][(n >>> 5) % 3], stagione: stagione(), vero: false };
    };
    /** Effetti sulla pesca, messi insieme: { corrente, risacca, schivi, rari, attesa, tipi }. */
    const effetti = (tempo, clima) => {
        const parti = [clima.cielo[tempo.cielo], clima.mare[tempo.mare], Momento.crepuscolo ? clima.crepuscolo : {}];
        const somma = (k) => parti.reduce((n, x) => n + (x[k] ?? 0), 0), per = (k) => parti.reduce((n, x) => n * (x[k] ?? 1), 1);
        return { corrente: somma('corrente'), risacca: somma('risacca'), schivi: per('schivi'), rari: per('rari'), attesa: per('attesa'),
            tipi: Object.fromEntries(['Acqua', 'Scoglio', 'Sabbia', 'Profondo'].map((t) => [t, parti.reduce((n, x) => n * (x.tipi?.[t] ?? 1), 1)])) };
    };
    /** Quante cose di adesso piacciono a una specie (0-3): cielo, mare, stagione. */
    const gradito = (p, tempo) => (p.ama ?? []).filter((x) => [tempo.cielo, tempo.mare, tempo.stagione].includes(x)).length;
    return { misure, adesso, effetti, gradito, cieloDi };
})();
