// ═══════════════════════════════════════════════════════════════════════════
//  ui-renderers.js — TEMPLATE DELLE CARD (PRIMARIO)
//
//  Contiene tutti i "renderer": funzioni che prendono un oggetto dal database
//  e restituiscono l'HTML di una card per quella categoria.
//
//  Ogni renderer è una funzione che riceve un item e restituisce una stringa HTML.
//  Ristoranti, attrazioni e spiagge usano tutti renderPlaceCard().
//
//  RENDERER DISPONIBILI (ognuno esposto su window):
//    ristoranteRenderer  → Card ristorante con foto, paese, bottoni mappa/tel
//    attrazioniRenderer  → Card attrazione con foto, paese, categoria
//    spiaggiaRenderer    → Card spiaggia con foto, paese, bottone mappa
//    prodottoRenderer    → Card prodotto (griglia compatta: foto, tipologia, ideale per)
//    vinoRenderer        → Card vino (tipologia, nome, produttore, vitigni)
//    sentieroRenderer    → Card sentiero con mini-mappa GPX Leaflet
//    farmacieRenderer    → Card farmacia (layout compatto con telefono)
//    numeriUtiliRenderer → Card numero utile (layout compatto con telefono)
//
//  TEMPLATE BASE:
//    renderPlaceCard()   → Foto con borgo e cuore, info, titolo, descrizione, bottoni
//    renderWineCard()    → Card per vini
//    renderUtilityCard() → Card compatta per farmacie e numeri utili
//    _cardBtn()          → Bottone a pillola delle card (Mappa, Chiama, GPS)
//    borgoPillHtml()     → Etichetta del borgo con il suo colore
//
//  DIPENDENZE:
//    data-logic.js  → window.dbCol(), window.valIT(), window.t(),
//                     window.getSmartUrl(), window.escapeHtml()
//    features.js    → window.renderHeartBtnOverlay() per il cuoricino wishlist
//    ui-modal.js    → openModal() chiamata dall'onclick delle card
//    app.js         → window.pendingMaps[] per le mini-mappe GPX dei sentieri
//
//  USATO DA:
//    app.js Sezione 9 → loadTableData() passa i dati a questi renderer
//    app.js Sezione 11 → la ricerca globale usa getName/getSub per i risultati
// ═══════════════════════════════════════════════════════════════════════════

// ───────────────────────────────────────────────────────────────────────
//  COMPONENTI COMUNI v14 — intestazione di pagina e card fotografica
//  Usati da: app.js (Cibo, Outdoor, liste, Servizi) e alloggi.js
// ───────────────────────────────────────────────────────────────────────
window.pageHeaderHtml = ({ back, kicker, title }) => `
    <header class="flex items-center gap-3 sm:gap-4 pt-2 pb-5 animate-fade">
        ${back ? `<button onclick="${back}" aria-label="${window.t('map_back')}"
            class="w-11 h-11 shrink-0 flex items-center justify-center bg-white rounded-full shadow-card active:scale-95 transition-transform touch-manipulation">
            <span class="material-icons text-ink text-xl">arrow_back</span>
        </button>` : ''}
        <div class="min-w-0 flex-1">
            ${kicker ? `<p class="text-xs font-semibold uppercase tracking-[0.2em] text-terra">${kicker}</p>` : ''}
            <h1 class="font-serif text-[clamp(1.25rem,calc(15vw-28px),1.875rem)] leading-tight md:text-4xl font-semibold tracking-tight text-ink">${title}</h1>
        </div>
        <div id="page-action" class="shrink-0 empty:hidden"></div>
    </header>`;

// Foto con titolo sovrapposto (Trasporti, nella pagina Servizi). "classi": altezza e posto nella griglia
window.photoCardHtml = ({ onclick, img, icon, title, classi }) => `
    <button onclick="${onclick}" class="card card-link group relative block w-full bg-olive ${classi}">
        <img src="${img}" alt="" onerror="this.remove()" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105">
        <span class="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/30 to-transparent"></span>
        <span class="absolute inset-x-0 bottom-0 p-3.5 md:p-4 text-sand">
            <span class="material-icons block text-xl leading-none mb-1" aria-hidden="true">${icon}</span>
            <span class="block font-serif text-xl font-semibold leading-tight">${title}</span>
        </span>
    </button>`;

// ───────────────────────────────────────────────────────────────────────
//  SKELETON LOADERS (TERZIARIO)
//  Animazioni di caricamento "pulsanti" che appaiono mentre i dati
//  vengono scaricati dal database. Ogni tabella ha il suo layout skeleton.
// ───────────────────────────────────────────────────────────────────────
window.renderSkeletonList = function(tableName) {
    if (tableName === 'Vini') {
        return '<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">' + Array(6).fill(0).map(() => `
        <div class="card p-5 space-y-4 animate-pulse">
            <div class="h-6 bg-slate-200 rounded-full w-20"></div>
            <div class="h-7 bg-slate-200 rounded-full w-3/4"></div>
            <div class="h-4 bg-slate-200 rounded-full w-1/2"></div>
            <div class="h-6 bg-slate-200 rounded-full w-2/3"></div>
        </div>`).join('') + '</div>';
    }
    if (tableName === 'Farmacie' || tableName === 'Numeri_utili') {
        return '<div class="flex flex-col gap-2">' + Array(6).fill(0).map(() => `
        <div class="flex items-center p-4 bg-white rounded-2xl border border-slate-100 animate-pulse">
            <div class="w-12 h-12 rounded-xl bg-slate-200 shrink-0 mr-4"></div>
            <div class="flex-1 space-y-2">
                <div class="h-4 bg-slate-200 rounded-full w-2/3"></div>
                <div class="h-3 bg-slate-200 rounded-full w-1/3"></div>
            </div>
            <div class="w-11 h-11 rounded-full bg-slate-100 ml-3 shrink-0"></div>
        </div>`).join('') + '</div>';
    }
    if (tableName === 'Prodotti') {
        return '<div class="grid grid-cols-2 gap-3">' + Array(6).fill(0).map(() => `
        <div class="bg-white rounded-2xl overflow-hidden animate-pulse">
            <div class="h-28 sm:h-36 bg-slate-200"></div>
            <div class="p-3 space-y-2">
                <div class="h-4 bg-slate-200 rounded-full w-3/4"></div>
                <div class="h-3 bg-slate-200 rounded-full w-1/2"></div>
            </div>
        </div>`).join('') + '</div>';
    }
    return '<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">' + Array(3).fill(0).map(() => `
    <div class="card animate-pulse">
        <div class="h-36 sm:h-40 bg-slate-200"></div>
        <div class="p-4 space-y-3">
            <div class="h-3 bg-slate-200 rounded-full w-1/3"></div>
            <div class="h-5 bg-slate-200 rounded-full w-3/4"></div>
            <div class="h-3 bg-slate-200 rounded-full w-full"></div>
        </div>
    </div>`).join('') + '</div>';
};

// ───────────────────────────────────────────────────────────────────────
//  PEZZI COMUNI DELLE CARD di Cibo e Outdoor
// ───────────────────────────────────────────────────────────────────────

// Bottone a pillola (Mappa, Chiama, GPS). 44px di altezza per il dito.
const _cardBtn = (icon, label, onclick) => `
    <button class="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-full bg-sand text-ink text-[13px] font-semibold active:scale-95 transition-transform touch-manipulation" onclick="${onclick}">
        <span class="material-icons text-base" aria-hidden="true">${icon}</span>${label}
    </button>`;

// "Dettagli →" in fondo alla card: il tocco risale alla card, che apre la scheda
const _cardMore = () => `<button class="ml-auto flex items-center gap-1 h-11 text-sm font-semibold text-ink/80">${window.t('btn_details')}<span class="material-icons text-base" aria-hidden="true">arrow_forward</span></button>`;

// Borgo con il pallino del suo colore (gli stessi della mappa). Usata anche dalle schede.
window.borgoPillHtml = (borgo) => borgo ? `
    <span class="inline-flex items-center gap-1.5 rounded-full bg-sand/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink">
        <span class="w-2 h-2 rounded-full shrink-0" style="background:${BORGHI_COLORS[borgo] || '#26313B'}"></span>${window.escapeHtml(borgo)}
    </span>` : '';

// Foto che, se manca, lascia vedere l'icona sotto (o l'illustrazione di riserva)
const _cardPhoto = (src, alt, icon, riserva) => `
    <span class="material-icons text-5xl text-olive/40" aria-hidden="true">${icon}</span>
    ${src || riserva ? `<img src="${src || riserva}" alt="${alt}" loading="lazy" onerror="${src && riserva ? `this.onerror=function(){this.remove()};this.src='${riserva}'` : 'this.remove()'}"
        class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105">` : ''}`;

// CARD DI UN LUOGO — ristoranti, attrazioni, spiagge
function renderPlaceCard({ id, onClick, borgo, meta, title, desc, image, imageFallback, icon, buttonsHtml, heartOverlayHtml }) {
    const esc = window.escapeHtml;
    return `
    <article class="card card-link group flex flex-col" data-card-id="${id}" onclick="${onClick}">
        <div class="relative h-36 sm:h-40 shrink-0 overflow-hidden bg-olive/10 flex items-center justify-center">
            ${_cardPhoto(image, esc(title), icon, imageFallback)}
            <div class="absolute left-3 top-3 z-10">${window.borgoPillHtml(borgo)}</div>
            ${heartOverlayHtml}
        </div>
        <div class="flex flex-1 flex-col p-4">
            ${meta ? `<p class="text-xs font-semibold text-ink/60 mb-1">${esc(meta)}</p>` : ''}
            <h3 class="font-serif text-xl font-semibold leading-tight text-ink">${esc(title)}</h3>
            ${desc ? `<p class="mt-1 text-sm leading-relaxed text-ink/70 line-clamp-2">${esc(desc)}</p>` : ''}
            <div class="mt-auto pt-3 flex items-center gap-2">${buttonsHtml}${_cardMore()}</div>
        </div>
    </article>`;
}

// WINE CARD — tipologia, nome, produttore, vitigni; in basso denominazione (o gradazione) e Dettagli
function renderWineCard({ id, onClick, typeLabel, title, producer, grapes, footer, themeColor, heartOverlayHtml }) {
    const esc = window.escapeHtml || (s => s);
    const pill = { gold: 'bg-ct-yellow/20 text-[#7A5A10]', terra: 'bg-terra/10 text-terra', red: 'bg-ct-wine/10 text-ct-wine' }[themeColor];
    return `
    <article class="card card-link relative flex flex-col p-4 md:p-5" data-card-id="${id}" onclick="${onClick}">
        ${heartOverlayHtml || ''}
        <span class="self-start inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 mr-12 text-[11px] font-bold uppercase tracking-[0.16em] ${pill}">
            <span class="w-1.5 h-1.5 rounded-full bg-current"></span>${esc(typeLabel)}
        </span>
        <h3 class="mt-2 font-serif text-[22px] md:text-2xl font-semibold leading-tight tracking-tight text-ink">${esc(title)}</h3>
        <p class="text-sm font-semibold text-ink/70">${esc(producer)}</p>
        <ul class="mt-2.5 mb-3 flex flex-wrap gap-1">
            ${grapes.map(g => `<li class="rounded-full border border-ink/10 px-2 py-0.5 text-xs font-medium text-ink/75">${esc(g)}</li>`).join('')}
        </ul>
        <div class="mt-auto flex items-center justify-between gap-3 border-t border-ink/10 pt-2.5">
            <span class="font-serif text-base font-semibold text-ink">${esc(footer)}</span>
            <button class="flex items-center gap-1.5 min-h-[44px] -my-3 text-sm font-semibold text-ink">${window.t('btn_details')}<span class="material-icons text-base" aria-hidden="true">arrow_forward</span></button>
        </div>
    </article>`;
}

// UTILITY CARD — Layout compatto per farmacie e numeri utili (icona + nome + telefono)
function renderUtilityCard({ id, icon, title, subtitle, phone, color, note }) {
    const esc = window.escapeHtml || (s => s);
    title = esc(title); subtitle = esc(subtitle); note = esc(note || '');
    const iconColors = {
        'green':  'bg-ct-health-light text-ct-health',
        'blue':   'bg-ct-service-light text-ct-service',
        'purple': 'bg-ct-service-light text-ct-service',
        'red':    'bg-ct-terracotta-light text-ct-terracotta'
    };
    const iconTheme = iconColors[color] || iconColors['blue'];
    
    return `
    <div class="flex items-center p-4 bg-white rounded-2xl border border-slate-100/60 shadow-soft mb-2 animate-pop active:scale-[0.98] active:shadow-none transition-all duration-300 touch-manipulation cursor-pointer" data-card-id="${id || ''}">
        <div class="w-12 h-12 rounded-2xl ${iconTheme} flex items-center justify-center shrink-0 mr-4">
            <span class="material-icons text-2xl">${icon}</span>
        </div>
        <div class="flex-1 min-w-0">
            <h3 class="font-bold text-primary text-sm truncate">${title}</h3>
            <p class="text-[11px] font-bold uppercase text-slate-400 tracking-wide truncate">${subtitle}</p>
            ${note ? `<p class="text-xs text-slate-500 leading-snug mt-1">${note}</p>` : ''}
        </div>
        ${phone ? `<button onclick="window.location.href='tel:${phone}'" class="ml-3 w-11 h-11 rounded-2xl border border-ct-sage/40 flex items-center justify-center text-ct-sage active:bg-ct-sage active:text-white active:scale-95 transition-all duration-300 touch-manipulation cursor-pointer"><span class="material-icons text-xl">call</span></button>` : ''}
    </div>`;
}

// --- RENDERERS ---

// Illustrazioni usate finché su Cloudinary non c'è la foto vera del locale:
// appena la foto viene caricata (stesso nome del ristorante) prende il loro posto.
const RESTAURANT_COVERS = {
    'Fuori Rotta':             './icons/cover-fuori-rotta.svg',
    'Il Grottino':             './icons/cover-il-grottino.svg',
    'La Cantina del Macellaio': './icons/cover-cantina-macellaio.svg',
};
window._restaurantCover = (nomeIT) => RESTAURANT_COVERS[String(nomeIT || '').trim()] || '';

// RISTORANTE — Card con foto, paese, bottoni Mappa e Tel
// Apre il modale 'ristorante' al tap. Usata da: loadTableData('Ristoranti')
window.ristoranteRenderer = (r) => {
    const nome = window.dbCol(r, 'Nome') || 'Ristorante';
    const nomeIT = window.valIT(r, 'Nome'); 
    const paesi = window.dbCol(r, 'Paesi');
    const safeObj = encodeURIComponent(JSON.stringify(r)).replace(/'/g, "%27");
    const lat = r.lat_ri; const lon = r.long_ri;
    const numero = r.Numero || r.Telefono;
    const imgUrl = nomeIT ? window.getSmartUrl(nomeIT, '', 600) : null;

    const wlItem = window.WL.crea('ristorante', r);

    return renderPlaceCard({
        id: r.POI_ID || r.id,
        onClick: `openModal('ristorante', '${safeObj}')`,
        borgo: paesi,
        meta: String(r.Indirizzo || '').split(',')[0].trim(),
        title: nome,
        desc: window.dbCol(r, 'Descrizioni'),
        image: imgUrl,
        imageFallback: window._restaurantCover(nomeIT),
        icon: 'restaurant',
        heartOverlayHtml: window.renderHeartBtnOverlay(wlItem),
        buttonsHtml: `
            ${(lat && lon) ? _cardBtn('map', window.t('btn_map'), `window.openMapBtn(event, ${lat}, ${lon}, 'ristorante')`) : ''}
            ${numero ? _cardBtn('call', window.t('btn_call'), `event.stopPropagation(); window.location.href='tel:${numero}'`) : ''}`
    });
};

// ATTRAZIONE — Card con foto, paese, categoria (es. Cultura, Sacro, Panorama)
// Apre il modale 'attrazione' al tap. Usata da: loadTableData('Attrazioni')
window.attrazioniRenderer = function(item) {
    const safeId = item.POI_ID || item.id;
    const titolo = window.dbCol(item, 'Attrazioni') || window.dbCol(item, 'Titolo');
    const titoloIT = window.valIT(item, 'Attrazioni') || window.valIT(item, 'Titolo'); 
    const paese = window.dbCol(item, 'Paese');
    const imgUrl = titoloIT ? window.getSmartUrl(titoloIT, '', 600) : null;
    const lat = item.lat_at; const lon = item.long_at;
    const cat = window._attrazioneCat(item);
    const wlItem = window.WL.crea('attrazione', item);

    return renderPlaceCard({
        id: safeId,
        onClick: `openModal('attrazione', '${safeId}')`,
        borgo: paese,
        meta: window._attrazioneMeta(item),
        title: titolo,
        desc: window.dbCol(item, 'Descrizione'),
        image: imgUrl,
        icon: cat.icon,
        heartOverlayHtml: window.renderHeartBtnOverlay(wlItem),
        buttonsHtml: (lat && lon) ? _cardBtn('map', window.t('btn_map'), `window.openMapBtn(event, ${lat}, ${lon}, 'attrazione')`) : ''
    });
};

// Categoria di un'attrazione e riga "Sacro · Tempo visita 20 minuti" (card e scheda)
window._attrazioneCat = (item) => {
    const label = String(window.valIT(item, 'Label')).toLowerCase();
    if (label.includes('religi') || label.includes('chies'))    return { testo: window.t('cat_sacred'),   icon: 'church' };
    if (label.includes('panoram') || label.includes('natur'))   return { testo: window.t('cat_panorama'), icon: 'landscape' };
    if (label.includes('stori') || label.includes('castell'))   return { testo: window.t('cat_history'),  icon: 'castle' };
    return { testo: window.t('cat_culture'), icon: 'account_balance' };
};
window._attrazioneMeta = (item) => {
    const cat = window._attrazioneCat(item).testo;
    return [cat.charAt(0) + cat.slice(1).toLowerCase(), window.dbCol(item, 'Tempo_visita')].filter(Boolean).join(' · ');
};

// SPIAGGIA — Card con foto e bottone Mappa che vola alla posizione GPS
// Apre il modale 'Spiagge' al tap. Usata da: loadTableData('Spiagge')
window.spiaggiaRenderer = function(item) {
    const safeObj = encodeURIComponent(JSON.stringify(item)).replace(/'/g, "%27");
    const nome = window.dbCol(item, 'Nome');
    const nomeIT = window.valIT(item, 'Nome'); 
    const paesi = window.dbCol(item, 'Paesi');
    const lat = item.lat_sp; const lon = item.long_sp;
    const imgUrl = nomeIT ? window.getSmartUrl(nomeIT, '', 600) : null;

    const wlItem = window.WL.crea('spiaggia', item);

    return renderPlaceCard({
        id: item.POI_ID || item.id,
        onClick: `openModal('Spiagge', '${safeObj}')`,
        borgo: paesi,
        meta: window._spiaggiaTipo(item),
        title: nome,
        desc: window.dbCol(item, 'Descrizione'),
        image: imgUrl,
        icon: 'beach_access',
        heartOverlayHtml: window.renderHeartBtnOverlay(wlItem),
        buttonsHtml: (lat && lon) ? _cardBtn('map', window.t('btn_map'), `window.openMapBtn(event, ${lat}, ${lon}, 'spiaggia')`) : ''
    });
};
// Nel database la colonna è "tipo", minuscola
window._spiaggiaTipo = (item) => window.dbCol(item, 'tipo') || window.dbCol(item, 'Tipo');

// Tipologia dei prodotti. Nella tabella Prodotti non c'è una colonna per questo: la chiave è il
// nome italiano. Se un giorno si aggiunge la colonna "Tipologia", vale quella.
const PRODOTTI_TIPO = {
    'Olio di oliva': 'prod_tag_oil', 'Sciacchetrà': 'prod_tag_passito', 'Muscoli': 'prod_tag_sea',
    'Acciughe': 'prod_tag_sea', 'Limoncino': 'prod_tag_liqueur', 'Miele': 'prod_tag_honey',
};
window._prodottoTipo = (p) => {
    const chiave = PRODOTTI_TIPO[String(window.valIT(p, 'Prodotti')).trim()];
    return window.dbCol(p, 'Tipologia') || (chiave ? window.t(chiave) : '');
};

// PRODOTTO — Card della griglia compatta: foto, tipologia, nome, "Ideale per"
// Apre il modale 'product' al tap. Usata da: loadTableData('Prodotti')
window.prodottoRenderer = (p) => {
    const titolo   = window.dbCol(p, 'Prodotti') || window.dbCol(p, 'Nome');
    const titoloIT = window.valIT(p, 'Prodotti')  || window.valIT(p, 'Nome');
    const fotoKey  = p.Prodotti_foto || titoloIT;
    const imgUrl   = window.getSmartUrl(fotoKey, '', 600);
    const safeObj  = encodeURIComponent(JSON.stringify(p)).replace(/'/g, "%27");
    const tipo     = window._prodottoTipo(p);
    const ideale   = window.dbCol(p, 'Ideale per');
    const esc      = window.escapeHtml;

    return `
    <article class="card card-link group flex flex-col" data-card-id="${p.POI_ID || ''}" onclick="openModal('product', '${safeObj}')">
        <div class="relative h-28 sm:h-36 shrink-0 overflow-hidden bg-olive/10 flex items-center justify-center">
            ${_cardPhoto(imgUrl, esc(titolo), 'lunch_dining')}
            ${window.renderHeartBtnOverlay(window.WL.crea('prodotto', p))}
        </div>
        <div class="flex flex-1 flex-col items-start p-3.5 md:p-4">
            ${tipo ? `<span class="rounded-full bg-terra/10 px-2.5 py-0.5 mb-1.5 text-[11px] font-semibold text-terra">${esc(tipo)}</span>` : ''}
            <h3 class="font-serif text-lg font-semibold leading-tight text-ink">${esc(titolo)}</h3>
            ${ideale ? `<p class="mt-1 text-xs md:text-sm leading-relaxed text-ink/70 line-clamp-3"><strong class="font-semibold text-ink">${window.t('ideal_for')}:</strong> ${esc(ideale)}</p>` : ''}
        </div>
    </article>`;
};

// VINO — Solo dati del database. L'etichetta è il campo Tipo (Bianco, Orange…) già tradotto.
// "Denominazione" oggi non esiste nella tabella: se verrà aggiunta comparirà da sola al posto dei gradi.
// Apre il modale 'Vini' al tap. Usata da: loadTableData('Vini')
window.vinoRenderer = function(item) {
    const safeId = item.id || item.ID;
    const tipoIT = String(window.valIT(item, 'Tipo')).toLowerCase();
    const gradi  = window.dbCol(item, 'Gradi');

    return renderWineCard({
        id: safeId,
        onClick: `openModal('Vini', '${safeId}')`,
        typeLabel: window.dbCol(item, 'Tipo'),
        title: item.Nome || 'Vino',
        producer: item.Produttore || '',
        grapes: String(window.dbCol(item, 'Uve')).split(/[,、，]/).map(u => u.trim()).filter(Boolean),
        footer: window.dbCol(item, 'Denominazione') || (gradi ? `${gradi} vol` : ''),
        themeColor: tipoIT.includes('bianco') ? 'gold' : tipoIT.includes('rosso') ? 'red' : 'terra',
        heartOverlayHtml: window.renderHeartBtnOverlay(window.WL.crea('vino', item), 'light'),
    });
};

// Dati di un sentiero già pronti da mostrare (card e scheda)
window._trailFacts = (s) => {
    const min = Number(s.durata_minuti) || 0;
    const h = Math.floor(min / 60), m = min % 60;
    const lvl = String(s.difficolta_cai || '').trim();
    return {
        durata: !min ? '--' : !h ? `${m} min` : m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`,
        dist:   s.distanza_km ? `${Number(s.distanza_km).toLocaleString(window.currentLang)} km` : '--',
        salita: s.dislivello_positivo ? `+${s.dislivello_positivo} m` : '--',
        livello: window._trailLevel(lvl),
    };
};
// Sigla CAI (T, E, EE) -> parola comprensibile nella lingua scelta
window._trailLevel = (code) => ['T', 'E', 'EE'].includes(code) ? window.t('trail_level_' + code) : (code || '--');

// "Riomaggiore - Manarola (via Beccara)" → nome e variante, da mostrare su due righe
window._trailNome = (s) => {
    const nome = String(window.dbCol(s, 'nome') || s.Titolo || 'Sentiero');
    const m = nome.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    return m ? { nome: m[1], via: m[2] } : { nome, via: '' };
};
// Difficoltà nella scala CAI. Il numero del sentiero non è nel database.
window._trailCai = (s) => s.difficolta_cai ? `CAI ${s.difficolta_cai}` : '';

// SENTIERO — In alto la mini-mappa con il tracciato GPX vero. I 4 dati chiave sono nella scheda.
// La mini-mappa viene caricata lazy tramite window.pendingMaps + initPendingMaps()
// Tap sulla card: openModal('sentieroInfo'). Bottoni: mappa interattiva e traccia GPS (openTechMap)
// Usata da: loadTableData('Sentieri')
window.sentieroRenderer = (s) => {
    const esc = window.escapeHtml;
    const uniqueId = 'k-map-' + (s.POI_ID || Math.floor(Math.random() * 99999));
    const { nome, via } = window._trailNome(s);
    const safeObj = encodeURIComponent(JSON.stringify(s)).replace(/'/g, "%27");

    if (s.gpx_url) {
        if (!window.pendingMaps) window.pendingMaps = [];
        window.pendingMaps.push({ id: uniqueId, gpx: s.gpx_url });
    }

    return `
    <article class="card card-link group flex flex-col" data-card-id="${s.POI_ID || ''}" onclick="openModal('sentieroInfo', '${safeObj}')">
        <div class="relative h-48 sm:h-52 shrink-0 overflow-hidden bg-olive/10">
            <div id="${uniqueId}" class="absolute inset-0 z-0"><div class="absolute inset-0 z-[700]"></div></div>
            <div class="absolute left-3 top-3 z-10 pointer-events-none">${window.borgoPillHtml((s.nome_partenza || '').trim())}</div>
            ${window.renderHeartBtnOverlay(window.WL.crea('sentiero', s))}
        </div>
        <div class="flex flex-1 flex-col p-4">
            <h3 class="font-serif text-xl font-semibold leading-tight text-ink">${esc(nome)}</h3>
            <p class="mb-3 text-sm text-ink/60">${esc([via, window._trailCai(s)].filter(Boolean).join(' · '))}</p>
            ${window._trailAccessLineHtml(s)}
            <div class="mt-auto flex items-center gap-2">
                ${s.gpx_url && s.POI_ID ? _cardBtn('map', window.t('btn_map'), `event.stopPropagation(); window.openTrailOnMap('${s.POI_ID}')`) : ''}
                ${s.gpx_url ? _cardBtn('route', 'GPS', `event.stopPropagation(); window.openTechMap('${safeObj}')`) : ''}
                ${_cardMore()}
            </div>
        </div>
    </article>`;
};

// Durata, Lunghezza, Salita, Livello: i 4 dati chiave della scheda
window._trailFactsHtml = (s) => {
    const f = window._trailFacts(s);
    return `<dl class="grid grid-cols-4 divide-x divide-ink/10 text-center">${[
        ['schedule', f.durata, 'trail_duration_label'], ['straighten', f.dist, 'trail_length_label'],
        ['trending_up', f.salita, 'ascent'], ['hiking', f.livello, 'trail_level_label'],
    ].map(([icon, valore, label]) => `
        <div class="flex flex-col items-center px-1 min-w-0">
            <span class="material-icons text-lg text-olive" aria-hidden="true">${icon}</span>
            <dd class="order-2 max-w-full text-[13px] font-semibold leading-tight text-ink break-words">${window.escapeHtml(valore)}</dd>
            <dt class="order-3 mt-0.5 max-w-full text-[11px] leading-tight text-ink/60 break-words">${window.t(label)}</dt>
        </div>`).join('')}</dl>`;
};

const _CARD_URL = 'https://card.parconazionale5terre.it';

// Versione breve per la card: cosa serve + link. Il testo completo è nella scheda.
window._trailAccessLineHtml = (s) => {
    const booking = s.accesso === 'card_prenotazione';
    if (!booking && s.accesso !== 'card') return '';
    // Con la prenotazione la strada cambia se si ha già la Card: si sceglie nella scheda (tap sulla card)
    const tag = booking ? 'div' : 'a';
    return `<${tag} ${booking ? '' : `href="${_CARD_URL}" target="_blank" rel="noopener" onclick="event.stopPropagation()"`}
        class="mb-3 min-h-[44px] flex items-center gap-2 rounded-xl bg-ct-sage-light px-3 py-2 text-xs font-bold text-[#4a5d42] active:scale-[0.98] transition-transform">
        <span class="material-icons text-lg shrink-0">confirmation_number</span>
        <span class="flex-1 min-w-0">${window.t(booking ? 'trail_short_booking' : 'trail_short_card')}</span>
        <span class="shrink-0 underline underline-offset-2">${window.t(booking ? 'book_how' : 'trail_btn_buy')}</span>
        <span class="material-icons text-sm shrink-0">${booking ? 'arrow_forward' : 'open_in_new'}</span>
    </${tag}>`;
};

// Regole di accesso a un sentiero (colonna Sentieri.accesso: 'card' | 'card_prenotazione').
// Usata da: scheda sentiero (ui-modal-contents.js) e, in versione breve, mappa (ui-map.js)
window._trailAccessHtml = (s, breve) => {
    const booking = s.accesso === 'card_prenotazione';
    if (!booking && s.accesso !== 'card') return '';
    const BTN = 'shrink-0 max-w-[104px] min-h-[44px] flex items-center justify-center text-center rounded-xl bg-[#5a7050] px-3 py-2 font-bold text-white active:scale-95 transition-transform';
    const link = (url, testo) => `<a href="${url}" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="${BTN}">${testo}</a>`;
    const riga = `<div class="flex items-center gap-2.5">
        <span class="material-icons text-lg shrink-0">confirmation_number</span>
        <span class="flex-1 min-w-0">${window.t(booking ? 'trail_access_booking' : 'trail_access_card')}</span>
        ${!booking ? link(_CARD_URL, window.t('trail_btn_card'))
          : breve ? `<button onclick="window.openModal('sentieroInfo', '${encodeURIComponent(JSON.stringify(s)).replace(/'/g, '%27')}')" class="${BTN}">${window.t('book_how')}</button>` : ''}
    </div>`;
    // Due strade, per non comprare la Card due volte:
    //  - senza Card: ingresso e Card (Trekking o Treno) si comprano insieme
    //  - con la Card: codice voucher online, oppure supplemento agli Info Point del Parco
    const it = window.currentLang === 'it';
    const strada = (icona, titolo, testo, url, bottone) => `<div class="flex items-center gap-2.5 rounded-xl bg-white p-3 mt-2">
        <span class="flex-1 min-w-0"><strong class="flex items-center gap-1.5 text-sm text-slate-800 mb-0.5"><span class="material-icons text-base text-ct-sage">${icona}</span>${window.t(titolo)}</strong>${window.t(testo)}</span>
        ${link(url, window.t(bottone))}
    </div>`;
    return `<div class="rounded-xl border border-ct-sage/30 bg-ct-sage-light px-3 py-2 text-xs leading-snug text-[#4a5d42]">${riga}${booking && !breve ?
        strada('add_card', 'book_new_title', 'book_new_text', it ? 'https://www.viadellamore.info/biglietti' : 'https://www.viadellamore.info/en/tickets', 'trail_btn_buy')
        + strada('credit_score', 'book_has_title', 'book_has_text', `${_CARD_URL}/${it ? 'it' : 'en'}/usavaucher`, 'book_has_btn') : ''}</div>`;
};

// Apre la mappa interattiva sul tracciato di un sentiero
window.openTrailOnMap = function(poiId) {
    window._mapFlyToTarget = { cat: 'sentiero', id: 'se-' + poiId };
    window.switchView('mappa');
};

// FARMACIA — Card compatta con icona verde, nome, indirizzo, bottone telefono
// Usata da: loadTableData('Farmacie')
window.farmacieRenderer = (f) => {
    // Estrazione sicura per il Nome (previene l'effetto [object Object])
    let nome = f.Nome; 
    try { 
        if (typeof nome === 'string' && nome.startsWith('{')) {
            const parsed = JSON.parse(nome);
            nome = parsed[window.currentLang] || parsed['it'] || parsed['en'];
        } else if (typeof nome === 'object' && nome !== null) {
            nome = nome[window.currentLang] || nome['it'] || nome['en'];
        }
    } catch(e) {}
    
    // Estrazione sicura per il Paese/Indirizzo
    let paesi = f.Paesi;
    try { 
        if (typeof paesi === 'string' && paesi.startsWith('{')) {
            const parsed = JSON.parse(paesi);
            paesi = parsed[window.currentLang] || parsed['it'] || parsed['en'];
        } else if (typeof paesi === 'object' && paesi !== null) {
            paesi = paesi[window.currentLang] || paesi['it'] || paesi['en'];
        }
    } catch(e) {}

    // Fallback finali se i campi sono comunque vuoti
    const fallbackNome = typeof nome === 'string' ? nome : 'Farmacia';
    const fallbackPaesi = typeof paesi === 'string' ? paesi : (f.Indirizzo || 'Servizio');

    return renderUtilityCard({
        id: f.id,
        icon: 'local_pharmacy',
        title: fallbackNome,
        subtitle: fallbackPaesi,
        phone: f.Numero,
        color: 'green'
    });
};

// NUMERO UTILE — Card compatta con icona contestuale (polizia, emergenza, ecc.)
// L'icona e il colore cambiano in base al nome (es. "Carabinieri" → icona polizia)
// Usata da: loadTableData('Numeri_utili')
window.numeriUtiliRenderer = (n) => {
    let nome = n.Nome; 
    try { 
        if(typeof nome === 'string' && nome.startsWith('{')) {
            const parsed = JSON.parse(nome);
            nome = parsed[window.currentLang] || parsed['it'] || parsed['en'];
        } else if (typeof nome === 'object') {
            nome = nome[window.currentLang] || nome['it'];
        }
    } catch(e){}
    
    let icon = 'help'; let color = 'blue';
    const nomeCheck = String(nome).toLowerCase();
    if(nomeCheck.includes('carabinieri') || nomeCheck.includes('polizia')) { icon = 'local_police'; color = 'purple'; }
    if(nomeCheck.includes('emergenza') || String(n.Numero).includes('112')) { icon = 'emergency'; color = 'red'; }
    
    return renderUtilityCard({
        id: n.id,
        icon: icon,
        title: nome,
        subtitle: n.Paesi || 'Info',
        phone: n.Numero,
        color: color,
        note: window.dbCol(n, 'Utile_per')
    });
};

// Bottone "Mappa" nelle card: apre la mappa interattiva e vola alla posizione GPS.
// Passa le coordinate e la categoria per pre-filtrare i marker.
// Chiamata da: onclick dei bottoni Mappa nelle card ristoranti, spiagge, attrazioni
// Dipendenze: app.js → switchView('mappa'), ui-map.js legge window._mapFlyToTarget
window.openMapBtn = function(e, lat, lon, cat) {
    if (!e) return;
    e.stopPropagation(); e.preventDefault();
    // Apre la mappa proprietaria Five2Go, vola alla posizione e pre-filtra la categoria
    window._mapFlyToTarget = { lat, lon, cat: cat || null };
    window.switchView('mappa');
}; 