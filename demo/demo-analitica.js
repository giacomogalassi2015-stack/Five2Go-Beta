'use strict';
/* Google Analytics della demo dentro five2go.it. Lo carica solo tools/pubblica_demo.py, non l'app.
   Stesse regole del sito: parte solo se il visitatore ha accettato le statistiche nel banner LegalBlink.
   Eventi: demo_luogo, demo_scheda, demo_limone, demo_pesca, demo_zaino, demo_sfida, demo_mercato, demo_carte, demo_leggenda, demo_richiesta, demo_cirulla, demo_amici, demo_vendemmia, demo_completata, demo_tempo, link_esterno (content_id = quale). */
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', wait_for_update: 500 });
gtag('js', new Date());

(() => {
    const pagina = (nome) => ({ page_location: `${location.origin}/demo/${nome.toLowerCase()}`, page_title: `Demo ${nome}` });
    let PAGINA = pagina('Riomaggiore');
    let consenso = false, avviato = false;
    let coda = []; // in attesa della risposta del banner; senza consenso si butta via
    const invia = (nome, quale) => {
        const dati = { ...PAGINA, content_type: 'demo', content_id: String(quale).slice(0, 100) };
        if (consenso) gtag('event', nome, dati);
        else if (coda && coda.length < 50) coda.push([nome, dati]);
    };

    addEventListener('legalblink_consent_update', ({ detail }) => {
        consenso = Array.isArray(detail) && detail.includes('third_party_stats_cookies');
        if (consenso && !avviato) { avviato = true; gtag('config', 'G-0L8KBD0G5W', PAGINA); }
        if (consenso) (coda ?? []).forEach(([nome, dati]) => gtag('event', nome, dati));
        coda = null;
    });

    document.addEventListener('villaggio', ({ detail: [nome, quale] }) => {
        if (nome !== 'borgo') return invia(`demo_${nome}`, quale);
        const nuova = pagina(quale); // ogni borgo è una pagina
        if (nuova.page_location === PAGINA.page_location) return;
        PAGINA = nuova;
        if (avviato && consenso) { gtag('set', PAGINA); gtag('event', 'page_view', PAGINA); }
    });
    document.addEventListener('click', ({ target }) => {
        const a = target.closest?.('a[href^="http"], a[href^="tel:"]');
        if (a) invia(a.protocol === 'tel:' ? 'chiama' : 'link_esterno', a.protocol === 'tel:' ? a.href.slice(4) : a.hostname);
    }, true);

    // Quanto restano: un evento a ogni traguardo, contando solo i secondi con la pagina visibile.
    const TRAGUARDI = { 30: '00:30', 60: '01:00', 120: '02:00', 300: '05:00', 600: '10:00', 1200: '20:00' };
    let secondi = 0;
    setInterval(() => {
        if (document.hidden) return;
        secondi += 1;
        if (TRAGUARDI[secondi]) invia('demo_tempo', `almeno ${TRAGUARDI[secondi]}`);
    }, 1000);
})();
