// ═══════════════════════════════════════════════════════════════════════════
//  noleggi.js — "NOLEGGI" (sezione dentro Outdoor)
//
//  Kayak, gite in barca ed e-bike. Dati e testi stanno tutti qui: niente database.
//  I dati vengono dai siti ufficiali delle attività, letti il 27/12/2026.
//  Prezzi, orari e date di apertura NON si scrivono: cambiano ogni stagione.
//  Niente foto né loghi delle attività senza il loro permesso scritto.
//  Se con un'attività c'è un accordo, uno sconto o una commissione, va dichiarato
//  nella sua scheda: aggiungere accordo: true.
//
//  Usato da: app.js (menu Outdoor, loadTableData, ricerca), features.js (preferiti),
//             data-logic.js (leggiTabella), ui-modal-contents.js (tipo 'noleggio'), analytics.js (tocchi)
// ═══════════════════════════════════════════════════════════════════════════
(function () {
    const NOLEGGI = [
        {
            id: 'cinque-terre-dal-mare',
            nome: 'Cinque Terre dal Mare',
            borgo: 'Riomaggiore',
            indirizzo: 'Via San Giacomo, Marina di Riomaggiore',
            cid: '273562066568398587', // codice della scheda Google Maps: con il nome si apre un elenco di concorrenti
            telefono: '393347914639',
            sito: { it: 'https://cinqueterredalmare.com/it/', en: 'https://cinqueterredalmare.com/en/' },
            testo: {
                it: 'Kayak a noleggio o con la guida, SUP a noleggio e giri in barca, privati o di gruppo.',
                en: 'Kayaks to rent or with a guide, SUP rental, and private or group boat trips.',
                fr: 'Kayaks en location ou avec guide, location de paddles et sorties en bateau, privées ou en groupe.',
                de: 'Kajaks zum Mieten oder mit Guide, SUP-Verleih und Bootstouren, privat oder in der Gruppe.',
                es: 'Kayaks de alquiler o con guía, alquiler de paddle surf y paseos en barco, privados o en grupo.',
                zh: '皮划艇可自行租用或由向导带领，桨板可租用；另有私人或拼团乘船游。',
            },
        },
        {
            id: 'cinque-terre-adventure',
            nome: 'Cinque Terre Adventure',
            borgo: 'Riomaggiore',
            indirizzo: 'Via San Giacomo 106, Marina di Riomaggiore',
            cid: '8416905553902866798',
            telefono: '393338937173',
            sito: { it: 'https://www.cinqueterreadventure.com/it/', en: 'https://www.cinqueterreadventure.com/' },
            testo: {
                it: 'Tour in barca con skipper, privati o di gruppo, anche al tramonto. Ha anche kayak e SUP.',
                en: 'Private or group boat tours with a skipper, also at sunset. Kayaks and SUPs too.',
                fr: 'Excursions en bateau avec skipper, privées ou en groupe, aussi au coucher du soleil. Kayaks et paddles également.',
                de: 'Bootstouren mit Skipper, privat oder in der Gruppe, auch bei Sonnenuntergang. Außerdem Kajaks und SUPs.',
                es: 'Paseos en barco con patrón, privados o en grupo, también al atardecer. También kayaks y paddle surf.',
                zh: '配船长的私人或拼团乘船游，也有日落行程；另有皮划艇和桨板。',
            },
        },
        {
            // Servizio ufficiale del Parco, gestito con l'app Weelo (weelo.it e parconazionale5terre.it)
            id: 'bike-sharing-weelo',
            nome: 'Cinque Terre Bike Sharing',
            borgo: 'Cinque Terre',
            indirizzo: { it: 'Stazioni in più borghi: la mappa è nell’app', en: 'Stations in several villages: map in the app', fr: 'Stations dans plusieurs villages : carte dans l’application', de: 'Stationen in mehreren Orten: Karte in der App', es: 'Estaciones en varios pueblos: mapa en la app', zh: '多个村镇设有站点：地图见应用' },
            telefono: '390110142691',
            sito: { it: 'https://weelo.it/cinque-terre/', en: 'https://weelo.it/cinque-terre/' },
            app: { ios: 'https://apps.apple.com/it/app/weelo/id1628752001', android: 'https://play.google.com/store/apps/details?id=it.weelo.weelo' },
            testo: {
                it: 'E-bike e bici classiche del Parco, a ore. Con l’app Weelo trovi le bici libere, le sblocchi e paghi. Dai 16 anni in su.',
                en: 'The National Park’s e-bikes and classic bikes, by the hour. Use the Weelo app to find a free bike, unlock it and pay. Minimum age 16.',
                fr: 'Vélos électriques et classiques du Parc, à l’heure. Avec l’application Weelo, trouvez un vélo libre, déverrouillez-le et payez. À partir de 16 ans.',
                de: 'E-Bikes und klassische Räder des Nationalparks, stundenweise. Mit der Weelo-App freie Räder finden, entsperren und bezahlen. Ab 16 Jahren.',
                es: 'E-bikes y bicicletas clásicas del Parque, por horas. Con la app Weelo encuentras las bicis libres, las desbloqueas y pagas. A partir de 16 años.',
                zh: '国家公园的电动自行车和普通自行车，按小时租用。通过 Weelo 应用查找空闲车辆、解锁并付款。须年满16岁。',
            },
        },
    ];

    const TESTI = {
        it: { titolo: 'Noleggi', hub: 'Kayak, giri in barca ed e-bike.', app: 'Scarica l’app Weelo', assistenza: 'Assistenza', chiama: 'Chiama', sito: 'Sito', mappa: 'Mappa',
            accordo: 'In collaborazione con Five2Go' },
        en: { titolo: 'Rentals', hub: 'Kayaks, boat trips and e-bikes.', app: 'Get the Weelo app', assistenza: 'Support', chiama: 'Call', sito: 'Website', mappa: 'Map',
            accordo: 'In partnership with Five2Go' },
        fr: { titolo: 'Locations', hub: 'Kayaks, sorties en bateau et vélos électriques.', app: 'Télécharger l’application Weelo', assistenza: 'Assistance', chiama: 'Appeler', sito: 'Site', mappa: 'Carte',
            accordo: 'En partenariat avec Five2Go' },
        de: { titolo: 'Verleih', hub: 'Kajaks, Bootstouren und E-Bikes.', app: 'Weelo-App laden', assistenza: 'Hilfe', chiama: 'Anrufen', sito: 'Website', mappa: 'Karte',
            accordo: 'In Zusammenarbeit mit Five2Go' },
        es: { titolo: 'Alquileres', hub: 'Kayaks, paseos en barco y e-bikes.', app: 'Descarga la app Weelo', assistenza: 'Ayuda', chiama: 'Llamar', sito: 'Web', mappa: 'Mapa',
            accordo: 'En colaboración con Five2Go' },
        zh: { titolo: '租赁', hub: '皮划艇、乘船游和电动自行车。', app: '下载 Weelo 应用', assistenza: '客服', chiama: '致电', sito: '网站', mappa: '地图',
            accordo: '与 Five2Go 合作' },
    };

    const T   = () => TESTI[window.currentLang] || TESTI.en;
    const loc = (o) => o[window.currentLang] || o.en;
    const esc = (s) => window.escapeHtml(s);

    window.noleggiTesto = (chiave) => T()[chiave];
    window.noleggiElenco = () => NOLEGGI;

    // data-noleggio e data-nome servono ad analytics.js
    const link = (n, tipo, icona, testo, url, classi) => `
        <a href="${esc(url)}" ${tipo === 'chiama' ? '' : 'target="_blank" rel="noopener"'} data-noleggio="${tipo}" data-nome="${esc(n.nome)}"
            class="min-w-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold active:scale-95 transition-transform touch-manipulation ${classi}">
            <span class="material-icons text-base" aria-hidden="true">${icona}</span>${testo}</a>`;

    const cardHtml = (n) => `
        <article class="card relative flex flex-col p-4 sm:p-5" data-card-id="${n.id}">
            ${window.renderHeartBtnOverlay(window.WL.crea('noleggio', n), 'light')}
            ${corpoHtml(n)}
        </article>`;

    const corpoHtml = (n) => `
            <div class="flex items-center justify-between gap-3 mr-12">
                ${window.borgoPillHtml(n.borgo)}
                ${n.accordo ? `<span class="text-xs font-semibold text-terra">${T().accordo}</span>` : ''}
            </div>
            <h3 class="mt-2 font-serif text-2xl font-semibold leading-tight text-ink">${esc(n.nome)}</h3>
            <p class="mt-1 flex items-center gap-1.5 text-sm text-ink/70"><span class="material-icons text-base text-terra" aria-hidden="true">place</span>${esc(typeof n.indirizzo === 'object' ? loc(n.indirizzo) : n.indirizzo)}</p>
            <p class="mt-3 mb-4 text-sm leading-relaxed text-ink/80">${loc(n.testo)}</p>
            <div class="mt-auto grid grid-cols-2 gap-2 border-t border-ink/10 pt-4">
                ${n.app ? pulsantiApp(n) : pulsantiContatto(n)}
            </div>`;

    const CHIARO = 'border border-ink/15 text-ink';
    // Si prenota per telefono
    const pulsantiContatto = (n) => `
                ${link(n, 'chiama', 'call', T().chiama, 'tel:+' + n.telefono, 'bg-ink text-sand')}
                ${link(n, 'whatsapp', 'chat', 'WhatsApp', 'https://wa.me/' + n.telefono, 'bg-olive/10 text-olive')}
                ${link(n, 'sito', 'language', T().sito, loc(n.sito), CHIARO)}
                ${link(n, 'mappa', 'map', T().mappa, 'https://maps.google.com/?cid=' + n.cid, CHIARO)}`;
    // Si prenota solo con l'app
    const pulsantiApp = (n) => `
                <p class="col-span-2 text-xs font-semibold text-ink/70">${T().app}</p>
                ${link(n, 'ios', 'phone_iphone', 'iPhone', n.app.ios, 'bg-ink text-sand')}
                ${link(n, 'android', 'android', 'Android', n.app.android, 'bg-ink text-sand')}
                ${link(n, 'sito', 'language', T().sito, loc(n.sito), CHIARO)}
                ${link(n, 'chiama', 'support_agent', T().assistenza, 'tel:+' + n.telefono, CHIARO)}`;

    // Scheda aperta dai preferiti (chiamata da getModalContent)
    window.noleggioSheetHtml = (id) => {
        const n = NOLEGGI.find(x => x.id === id);
        return n ? `<div class="flex flex-col p-6 pb-8">${corpoHtml(n)}</div>` : '';
    };

    window.renderNoleggi = function (contenitore) {
        contenitore.innerHTML = `
        <div class="grid gap-4 md:grid-cols-2 lg:gap-6 animate-fade">
            ${NOLEGGI.map(cardHtml).join('')}
        </div>`;
    };
})();
