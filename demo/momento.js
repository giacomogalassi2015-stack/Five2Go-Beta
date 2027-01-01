'use strict';
/* Giorno e notte veri: altezza del sole sulle Cinque Terre in questo istante (vale anche se il telefono è su un altro fuso).
   Serve a pesca.js (quali pesci ci sono) e a villaggio.js (luce e lampioni). */
const Momento = (() => {
    const LAT = 44.1, LON = 9.7, G = Math.PI / 180;
    /** Gradi del sole sopra l'orizzonte; sotto zero è tramontato. Formula approssimata, sbaglia di un paio di minuti. */
    const altezza = (quando = new Date()) => {
        const n = quando.getTime() / 864e5 - 10957.5, media = (357.528 + 0.9856003 * n) * G;
        const lungo = (280.46 + 0.9856474 * n + 1.915 * Math.sin(media) + 0.02 * Math.sin(2 * media)) * G, asse = 23.439 * G;
        const ascensione = Math.atan2(Math.cos(asse) * Math.sin(lungo), Math.cos(lungo)), declino = Math.asin(Math.sin(asse) * Math.sin(lungo));
        const ora = (280.46062 + 360.98564737 * n + LON) * G - ascensione;
        return Math.asin(Math.sin(LAT * G) * Math.sin(declino) + Math.cos(LAT * G) * Math.cos(declino) * Math.cos(ora)) / G;
    };
    const notte = (quando) => altezza(quando) < -0.8;
    /** 0 = pieno giorno, 1 = notte fonda; in mezzo alba e tramonto. */
    const buio = (quando) => Math.min(1, Math.max(0, (4 - altezza(quando)) / 12));
    /** Colore da stendere sulla scena: aranciato al tramonto, blu di notte. `forza` = opacità di notte fonda. */
    const velo = (b, forza) => { const k = Math.min(1, b * 1.6), m = (a, z) => Math.round(a + (z - a) * k); return `rgba(${m(224, 14)},${m(110, 22)},${m(60, 66)},${(forza * b ** 0.7).toFixed(3)})`; };
    /** Fase della luna: { luce: da 0 (nuova) a 1 (piena), icona }. Contata dalla luna nuova del 6 gennaio 2000, sbaglia di qualche ora. */
    const luna = (quando = new Date()) => { const f = ((quando.getTime() - 947182440000) / 864e5 / 29.530588853 % 1 + 1) % 1; return { luce: (1 - Math.cos(2 * Math.PI * f)) / 2, icona: ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'][Math.round(f * 8) % 8] }; };
    return { altezza, luna, buio, velo, get notte() { return notte(); }, /** Alba o tramonto: il sole è basso, i pesci mangiano. */ get crepuscolo() { return Math.abs(altezza()) < 6; }, get icona() { return notte() ? luna().icona : '☀️'; }, get nome() { return notte() ? 'Notte' : 'Giorno'; } };
})();
