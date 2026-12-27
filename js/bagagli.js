// ═══════════════════════════════════════════════════════════════════════════
//  bagagli.js — "DEPOSITO BAGAGLI" (sezione dentro Servizi)
//
//  Per ora un solo posto, scelto da Giacomo: il Bar O'Netto. Si prenota con Bounce.
//  Indirizzo verificato sulla scheda Bounce il 27/12/2026. Orari e prezzi NON si
//  scrivono: cambiano ogni giorno e si leggono al momento della prenotazione.
//
//  Usato da: app.js (griglia Servizi), ricerca.js, analytics.js (visite)
// ═══════════════════════════════════════════════════════════════════════════
(function () {
    const DEPOSITI = [{
        id: 'bar-onetto',
        nome: "Bar O'Netto",
        borgo: 'Riomaggiore',
        indirizzo: 'Via Malborghetto 4',
        prenota: 'https://bounce.com/stores/riomaggiore/itqbwd',
        mappa: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent("Bar O'Netto, Via Malborghetto 4, Riomaggiore"),
    }];
    const APP = { ios: 'https://apps.apple.com/it/app/bounce-deposito-bagagli/id1444570755', android: 'https://play.google.com/store/apps/details?id=com.bounce.bounceapp' };

    const TESTI = {
        it: { titolo: 'Deposito bagagli', testo: 'Lascia qui le valigie e gira il borgo a mani libere. Si prenota con Bounce, dal sito o dall’app: lì trovi orari e prezzi del giorno. Su Bounce si chiama «Near Cinque Terre dal Mare».', app: 'Scarica l’app Bounce', prenota: 'Prenota online', mappa: 'Mappa' },
        en: { titolo: 'Luggage storage', testo: 'Leave your bags here and explore hands-free. Book with Bounce, online or in the app, where you’ll find the day’s opening hours and prices. On Bounce it is listed as “Near Cinque Terre dal Mare”.', app: 'Get the Bounce app', prenota: 'Book online', mappa: 'Map' },
        fr: { titolo: 'Consigne à bagages', testo: 'Laissez vos valises ici et visitez les mains libres. Réservation avec Bounce, en ligne ou dans l’application : vous y trouverez les horaires et les prix du jour. Sur Bounce, il s’appelle « Near Cinque Terre dal Mare ».', app: 'Télécharger l’application Bounce', prenota: 'Réserver en ligne', mappa: 'Carte' },
        de: { titolo: 'Gepäckaufbewahrung', testo: 'Lass dein Gepäck hier und erkunde den Ort mit freien Händen. Buchung über Bounce, online oder in der App: Dort stehen die Öffnungszeiten und Preise des Tages. Bei Bounce heißt der Ort „Near Cinque Terre dal Mare“.', app: 'Bounce-App laden', prenota: 'Online buchen', mappa: 'Karte' },
        es: { titolo: 'Consigna de equipaje', testo: 'Deja aquí las maletas y recorre el pueblo con las manos libres. Se reserva con Bounce, en la web o en la app, donde verás los horarios y precios del día. En Bounce aparece como «Near Cinque Terre dal Mare».', app: 'Descarga la app de Bounce', prenota: 'Reservar en línea', mappa: 'Mapa' },
        zh: { titolo: '行李寄存', testo: '把行李寄存在这里，轻松游览小镇。可通过 Bounce 网站或应用预订，并查看当天的营业时间和价格。在 Bounce 上的名称为“Near Cinque Terre dal Mare”。', app: '下载 Bounce 应用', prenota: '在线预订', mappa: '地图' },
    };
    const T = () => TESTI[window.currentLang] || TESTI.en;
    const esc = (s) => window.escapeHtml(s);

    window.bagagliTitolo = () => T().titolo;
    window.bagagliElenco = () => DEPOSITI;

    const link = (url, icona, testo, classi) => `
        <a href="${esc(url)}" target="_blank" rel="noopener" class="min-w-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold active:scale-95 transition-transform touch-manipulation ${classi}">
            <span class="material-icons text-base" aria-hidden="true">${icona}</span>${testo}</a>`;
    const CHIARO = 'border border-ink/15 text-ink';

    window.renderBagagli = function () {
        const content = document.getElementById('app-content');
        if (!content) return;
        window.currentActiveTable = null; // non è una tabella del database
        content.scrollTop = 0;
        content.innerHTML = `
        <div class="layout-wide pb-32 animate-fade">
            ${window.pageHeaderHtml({ back: 'renderServicesGrid()', kicker: window.t('nav_services'), title: T().titolo })}
            <div class="grid gap-4 md:grid-cols-2 lg:gap-6">
                ${DEPOSITI.map(d => `
                <article class="card flex flex-col p-4 sm:p-5" data-card-id="${d.id}">
                    <div>${window.borgoPillHtml(d.borgo)}</div>
                    <h3 class="mt-2 font-serif text-2xl font-semibold leading-tight text-ink">${esc(d.nome)}</h3>
                    <p class="mt-1 flex items-center gap-1.5 text-sm text-ink/70"><span class="material-icons text-base text-terra" aria-hidden="true">place</span>${esc(d.indirizzo)}</p>
                    <p class="mt-3 mb-4 text-sm leading-relaxed text-ink/80">${T().testo}</p>
                    <div class="mt-auto grid grid-cols-2 gap-2 border-t border-ink/10 pt-4">
                        ${link(d.prenota, 'luggage', T().prenota, 'bg-ink text-sand')}
                        ${link(d.mappa, 'map', T().mappa, CHIARO)}
                        <p class="col-span-2 mt-2 text-xs font-semibold text-ink/70">${T().app}</p>
                        ${link(APP.ios, 'phone_iphone', 'iPhone', CHIARO)}
                        ${link(APP.android, 'android', 'Android', CHIARO)}
                    </div>
                </article>`).join('')}
            </div>
        </div>`;
    };
})();
