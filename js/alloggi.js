// ═══════════════════════════════════════════════════════════════════════════
//  alloggi.js — "I NOSTRI ALLOGGI" (sezione dentro Servizi)
//
//  Due strutture collegate al progetto. Dati e testi stanno tutti qui:
//  niente database, niente preferiti, niente mappa interna, niente ricerca.
//
//  FOTO: stanno in foto-alloggi/ (copertina = "foto", una per camera = "camere").
//  Per cambiarne una senza che i telefoni tengano la vecchia in cache, alzare
//  APP_VERSION in sw.js. Se una foto manca compare il segnaposto icons/alloggio-*.svg.
//
//  TRASPARENZA: qui solo il richiamo breve; il testo completo è in legal-render.js.
//
//  CIN: obbligatorio per legge ovunque si pubblicizzi l'alloggio. Non toglierlo.
//
//  Usato da: app.js (griglia Servizi), ui-modal-contents.js (tipo 'alloggio'),
//            analytics.js (visite e tocchi su WhatsApp / Sito / Indicazioni)
// ═══════════════════════════════════════════════════════════════════════════
(function () {
    const ALLOGGI = [
        {
            id: 'ca-della-valletta',
            nome: "Ca' della Valletta",
            foto: './foto-alloggi/ca-della-valletta.webp',
            camere: [['King', './foto-alloggi/ca-della-valletta-king.webp'], ['Deluxe', './foto-alloggi/ca-della-valletta-deluxe.webp']],
            segnaposto: './icons/alloggio-ca-della-valletta.svg',
            indirizzo: 'Via della Valletta 13, Riomaggiore',
            lat: 44.09932, lon: 9.73868,
            whatsapp: '393489617894',
            sito: { it: 'https://cadellavalletta.it/ITA/index-ita', en: 'https://cadellavalletta.it/', fr: 'https://cadellavalletta.it/FR/index-fr', de: 'https://cadellavalletta.it/DE/index-de', es: 'https://cadellavalletta.it/ES/index-es' },
            cin: 'IT011024B4MTWJF09S',
            servizi: ['bagno', 'aria', 'wifi'],
            testo: {
                it: 'Due camere doppie a Riomaggiore, King e Deluxe, curate nei dettagli e con letto king size.',
                en: 'Two double rooms in Riomaggiore, King and Deluxe, carefully furnished and with king-size beds.',
                fr: 'Deux chambres doubles à Riomaggiore, King et Deluxe, aménagées avec soin et dotées d’un lit king size.',
                de: 'Zwei Doppelzimmer in Riomaggiore, King und Deluxe, sorgfältig eingerichtet und mit Kingsize-Bett.',
                es: 'Dos habitaciones dobles en Riomaggiore, King y Deluxe, cuidadas al detalle y con cama king size.',
                zh: '位于里奥马焦雷的两间双人房：King 房和 Deluxe 房，布置精心，均配有特大号床。',
            },
        },
        {
            id: 'ca-de-carme',
            nome: 'Cà de Carmè',
            foto: './foto-alloggi/ca-de-carme.webp',
            camere: [['SAMP – G. Vialli', './foto-alloggi/ca-de-carme-samp.webp'], ['Doria – R. Mancini', './foto-alloggi/ca-de-carme-doria.webp']],
            segnaposto: './icons/alloggio-ca-de-carme.svg',
            indirizzo: 'Via Colombo 128, Riomaggiore',
            lat: 44.1001495, lon: 9.7393206,
            whatsapp: '393201114856',
            sito: { it: 'https://cadecarme5terre.com/', en: 'https://cadecarme5terre.com/en/' },
            cin: 'IT011024B45WVNBRQL',
            servizi: ['bagno', 'aria', 'wifi', 'cucina'],
            testo: {
                it: 'Due camere in una tipica casa a torre ligure, sulla via principale di Riomaggiore. La SAMP – G. Vialli ha un poggiolo con scorci sul mare, la Doria – R. Mancini si affaccia su Via Colombo.',
                en: 'Two rooms in a typical Ligurian tower house on the main street of Riomaggiore. SAMP – G. Vialli has a small balcony with glimpses of the sea, Doria – R. Mancini overlooks Via Colombo.',
                fr: 'Deux chambres dans une maison-tour ligure typique, dans la rue principale de Riomaggiore. La SAMP – G. Vialli dispose d’un petit balcon avec échappées sur la mer, la Doria – R. Mancini donne sur la Via Colombo.',
                de: 'Zwei Zimmer in einem typischen ligurischen Turmhaus an der Hauptstraße von Riomaggiore. Das Zimmer SAMP – G. Vialli hat einen kleinen Balkon mit Blick aufs Meer zwischen den Dächern, das Zimmer Doria – R. Mancini geht auf die Via Colombo.',
                es: 'Dos habitaciones en una típica casa torre ligur, en la calle principal de Riomaggiore. La SAMP – G. Vialli tiene un pequeño balcón con vistas parciales al mar; la Doria – R. Mancini da a Via Colombo.',
                zh: '两间客房位于里奥马焦雷主街上一栋典型的利古里亚塔楼式房屋内。SAMP – G. Vialli 房带小阳台，可望见部分海景；Doria – R. Mancini 房面向科伦坡街（Via Colombo）。',
            },
            avviso: {
                it: 'Le camere sono su piani diversi e si raggiungono con scale interne.',
                en: 'The rooms are on different floors and are reached by internal stairs.',
                fr: 'Les chambres sont situées à des étages différents, accessibles par un escalier intérieur.',
                de: 'Die Zimmer liegen auf verschiedenen Etagen und sind über Innentreppen erreichbar.',
                es: 'Las habitaciones están en plantas distintas y se accede a ellas por escaleras interiores.',
                zh: '客房位于不同楼层，需经室内楼梯到达。',
            },
        },
    ];

    const TESTI = {
        it: { titolo: 'I nostri alloggi', sito: 'Sito', indicazioni: 'Indicazioni', bagno: 'Bagno privato', aria: 'Aria condizionata', wifi: 'WiFi', cucina: 'Cucina in una delle due camere',
            richiamo: 'Alloggi gestiti in autonomia dai titolari, collegati a Five2Go: pagina a carattere promozionale. Five2Go non gestisce prenotazioni né pagamenti.', richiamo_link: 'Leggi le Note legali' },
        en: { titolo: 'Our places to stay', sito: 'Website', indicazioni: 'Directions', bagno: 'Private bathroom', aria: 'Air conditioning', wifi: 'WiFi', cucina: 'Kitchen in one of the two rooms',
            richiamo: 'Run independently by their owners, who are connected with Five2Go: this page is promotional. Five2Go does not handle bookings or payments.', richiamo_link: 'Read the Legal Notice' },
        fr: { titolo: 'Nos hébergements', sito: 'Site', indicazioni: 'Itinéraire', bagno: 'Salle de bain privée', aria: 'Climatisation', wifi: 'WiFi', cucina: 'Cuisine dans l’une des deux chambres',
            richiamo: 'Hébergements gérés en autonomie par leurs propriétaires, liés à Five2Go : page promotionnelle. Five2Go ne gère ni réservations ni paiements.', richiamo_link: 'Lire les mentions légales' },
        de: { titolo: 'Unsere Unterkünfte', sito: 'Website', indicazioni: 'Route', bagno: 'Eigenes Bad', aria: 'Klimaanlage', wifi: 'WLAN', cucina: 'Küche in einem der beiden Zimmer',
            richiamo: 'Eigenständig geführt von den Inhabern, die mit Five2Go verbunden sind: Seite mit Werbecharakter. Keine Buchungen oder Zahlungen über Five2Go.', richiamo_link: 'Rechtliche Hinweise lesen' },
        es: { titolo: 'Nuestros alojamientos', sito: 'Web', indicazioni: 'Cómo llegar', bagno: 'Baño privado', aria: 'Aire acondicionado', wifi: 'WiFi', cucina: 'Cocina en una de las dos habitaciones',
            richiamo: 'Alojamientos gestionados de forma autónoma por sus titulares, vinculados a Five2Go: página promocional. Five2Go no gestiona reservas ni pagos.', richiamo_link: 'Leer el aviso legal' },
        zh: { titolo: '我们的住宿', sito: '网站', indicazioni: '路线', bagno: '独立卫浴', aria: '空调', wifi: 'WiFi', cucina: '两间客房中的一间配有厨房',
            richiamo: '各住宿由其业主独立经营，业主与 Five2Go 项目有关联：本页内容属于推广性质。Five2Go 不处理预订或付款。', richiamo_link: '查看法律声明' },
    };

    const ICONE = { bagno: 'shower', aria: 'ac_unit', wifi: 'wifi', cucina: 'countertops' };
    const T   = () => TESTI[window.currentLang] || TESTI.en;
    const loc = (o) => o[window.currentLang] || o.en;
    const esc = (s) => window.escapeHtml(s);

    window.alloggioDi = (id) => ALLOGGI.find(a => a.id === id);
    window.alloggiTitolo = () => T().titolo;
    window.alloggiElenco = () => ALLOGGI;

    // Link-bottone. data-alloggio e data-nome servono ad analytics.js
    const BTN = 'min-w-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-1.5 text-xs sm:text-sm font-semibold active:scale-95 transition-transform touch-manipulation';
    const link = (a, tipo, classi) => {
        const [icona, testo, url] = {
            whatsapp:    ['chat', 'WhatsApp', 'https://wa.me/' + a.whatsapp],
            sito:        ['language', T().sito, loc(a.sito)],
            indicazioni: ['directions', T().indicazioni, `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lon}&travelmode=walking`],
        }[tipo];
        return `<a href="${esc(url)}" target="_blank" rel="noopener" data-alloggio="${tipo}" data-nome="${esc(a.nome)}" class="${classi}">
            <span class="material-icons text-base" aria-hidden="true">${icona}</span>${testo}</a>`;
    };

    const notaHtml = () => `
        <aside class="mt-6 rounded-2xl border border-ink/10 bg-white/60 px-4 py-3 text-xs text-ink/75 leading-relaxed">
            <p>${T().richiamo}</p>
            <button onclick="renderLegalPage('trasparenza')" class="min-h-[44px] inline-flex items-center gap-1 font-bold text-ct-terracotta underline touch-manipulation">${T().richiamo_link}<span class="material-icons text-sm">chevron_right</span></button>
        </aside>`;

    // Card della lista: foto, indirizzo e CIN, tre pulsanti uguali
    const cardHtml = (a) => {
        const apri = `openModal('alloggio', '${a.id}')`;
        return `
        <article class="card flex flex-col" data-card-id="${a.id}">
            <div class="relative aspect-[16/10] cursor-pointer bg-slate-200" onclick="${apri}">
                <img src="${a.foto}" onerror="this.onerror=null;this.src='${a.segnaposto}'" class="w-full h-full object-cover" alt="${esc(a.nome)}">
                <div class="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent"></div>
                <h3 class="absolute bottom-4 left-5 right-5 font-serif text-2xl font-semibold text-sand">${esc(a.nome)}</h3>
            </div>
            <div class="p-4 sm:p-5">
                <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <p class="flex items-center gap-1.5 text-sm text-ink/75"><span class="material-icons text-base text-terra" aria-hidden="true">place</span>${esc(a.indirizzo)}</p>
                    <span class="rounded-md bg-sand px-2 py-1 text-[11px] tracking-wide text-ink/75">CIN ${a.cin}</span>
                </div>
                <div class="mt-4 grid grid-cols-3 gap-2 border-t border-ink/10 pt-4">
                    ${link(a, 'whatsapp', BTN + ' bg-olive/10 text-olive')}
                    ${link(a, 'sito', BTN + ' border border-ink/15 text-ink')}
                    <button onclick="${apri}" class="${BTN} bg-ink text-sand">${window.t('btn_details')}</button>
                </div>
            </div>
        </article>`;
    };

    // Lista: due schede + richiamo alle Note legali
    window.renderAlloggi = function () {
        const content = document.getElementById('app-content');
        if (!content) return;
        // Non è una tabella del database: "tira per aggiornare" deve ignorare la lista precedente
        window.currentActiveTable = null;
        content.scrollTop = 0;
        content.innerHTML = `
        <div class="layout-wide pb-32 animate-fade">
            ${window.pageHeaderHtml({ back: 'renderServicesGrid()', kicker: window.t('nav_services') + ' · Riomaggiore', title: T().titolo })}
            <div class="grid gap-5 md:grid-cols-2 lg:gap-6">
                ${ALLOGGI.map(cardHtml).join('')}
            </div>
            ${notaHtml()}
        </div>`;
    };

    // Scheda di dettaglio (chiamata da getModalContent)
    window.alloggioSheetHtml = function (id) {
        const a = window.alloggioDi(id);
        if (!a) return '';
        return `
        <div class="relative h-72 w-full bg-slate-200">
            <img src="${a.foto}" onerror="this.onerror=null;this.src='${a.segnaposto}'" class="w-full h-full object-cover" alt="${esc(a.nome)}">
            <div class="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent pointer-events-none"></div>
            <div class="absolute bottom-0 left-0 p-6 w-full">
                <h2 class="text-3xl font-serif font-bold text-white mb-2 leading-tight drop-shadow-md">${esc(a.nome)}</h2>
                <span class="inline-block bg-white/20 backdrop-blur-md border border-white/30 text-white text-xs font-bold px-3 py-1 rounded-full">📍 ${esc(a.indirizzo)}</span>
            </div>
        </div>
        <div class="p-6">
            <p class="text-slate-600 leading-relaxed text-lg">${loc(a.testo)}</p>
            <div class="mt-4 grid grid-cols-2 gap-2">
                ${a.camere.map(([nome, src]) => `<figure>
                    <img src="${src}" onerror="this.onerror=null;this.src='${a.segnaposto}'" loading="lazy" class="w-full aspect-[3/2] object-cover rounded-xl bg-slate-200" alt="${esc(a.nome)}, ${esc(nome)}">
                    <figcaption class="mt-1 text-xs font-semibold text-slate-600">${esc(nome)}</figcaption>
                </figure>`).join('')}
            </div>
            <ul class="mt-4 flex flex-wrap gap-2">
                ${a.servizi.map(s => `<li class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold px-3 py-1.5"><span class="material-icons text-sm">${ICONE[s]}</span>${T()[s]}</li>`).join('')}
            </ul>
            ${a.avviso ? `<p class="mt-4 flex gap-2 text-sm text-slate-600"><span class="material-icons text-base text-ct-terracotta">stairs</span>${loc(a.avviso)}</p>` : ''}
            <div class="grid grid-cols-2 gap-2 mt-6">
                ${link(a, 'whatsapp', BTN + ' bg-olive/10 text-olive')}
                ${link(a, 'sito', BTN + ' border border-ink/15 text-ink')}
                ${link(a, 'indicazioni', BTN + ' col-span-2 bg-ink text-sand')}
            </div>
            <p class="mt-4 text-xs text-slate-500">CIN ${a.cin}</p>
        </div>`;
    };
})();
