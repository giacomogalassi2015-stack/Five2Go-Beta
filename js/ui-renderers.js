// ═══════════════════════════════════════════════════════════════════════════
//  ui-renderers.js — TEMPLATE DELLE CARD (PRIMARIO)
//
//  Contiene tutti i "renderer": funzioni che prendono un oggetto dal database
//  e restituiscono l'HTML di una card per quella categoria.
//
//  Ogni renderer è una funzione che riceve un item e restituisce una stringa HTML.
//  Le card usano tutte il template renderMasterCard() come base comune.
//
//  RENDERER DISPONIBILI (ognuno esposto su window):
//    ristoranteRenderer  → Card ristorante con foto, paese, bottoni mappa/tel
//    attrazioniRenderer  → Card attrazione con foto, paese, categoria
//    spiaggiaRenderer    → Card spiaggia con foto, paese, bottone mappa
//    prodottoRenderer    → Card prodotto (griglia 2 colonne, senza foto grande)
//    vinoRenderer        → Card vino (layout orizzontale speciale)
//    sentieroRenderer    → Card sentiero con mini-mappa GPX Leaflet
//    farmacieRenderer    → Card farmacia (layout compatto con telefono)
//    numeriUtiliRenderer → Card numero utile (layout compatto con telefono)
//
//  TEMPLATE BASE:
//    renderMasterCard()  → Card con foto hero, titolo, bottoni azione
//    renderWineCard()    → Card orizzontale per vini
//    renderUtilityCard() → Card compatta per farmacie e numeri utili
//    getCandyBtn()       → Bottone ghost con bordo colorato (Mappa, Tel, Info)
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
//  SKELETON LOADERS (TERZIARIO)
//  Animazioni di caricamento "pulsanti" che appaiono mentre i dati
//  vengono scaricati dal database. Ogni tabella ha il suo layout skeleton.
// ───────────────────────────────────────────────────────────────────────
window.renderSkeletonList = function(tableName) {
    if (tableName === 'Vini') {
        return Array(4).fill(0).map(() => `
        <div class="flex bg-white rounded-2xl border border-slate-100 overflow-hidden min-h-[140px] mb-3 animate-pulse">
            <div class="w-24 bg-slate-200 shrink-0"></div>
            <div class="flex-1 p-4 flex flex-col gap-3 justify-center">
                <div class="h-3 bg-slate-200 rounded-full w-1/4"></div>
                <div class="h-5 bg-slate-200 rounded-full w-3/4"></div>
                <div class="h-3 bg-slate-200 rounded-full w-1/2"></div>
                <div class="mt-auto pt-3 border-t border-slate-100 flex justify-end">
                    <div class="h-7 w-24 bg-slate-200 rounded-xl"></div>
                </div>
            </div>
        </div>`).join('');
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
            <div class="h-40 bg-slate-200"></div>
            <div class="p-3 space-y-2">
                <div class="h-4 bg-slate-200 rounded-full w-3/4"></div>
                <div class="h-3 bg-slate-200 rounded-full w-1/2"></div>
            </div>
        </div>`).join('') + '</div>';
    }
    return Array(3).fill(0).map(() => `
    <div class="bg-white rounded-2xl overflow-hidden mb-4 animate-pulse">
        <div class="h-52 bg-slate-200 w-full relative">
            <div class="absolute bottom-0 left-0 right-0 p-4 space-y-2">
                <div class="h-3 bg-slate-300/60 rounded-full w-1/4"></div>
                <div class="h-5 bg-slate-300/60 rounded-full w-3/5"></div>
            </div>
        </div>
        <div class="px-4 py-3 flex gap-2 justify-end">
            <div class="h-10 w-24 bg-slate-100 rounded-xl"></div>
            <div class="h-10 w-20 bg-slate-100 rounded-xl"></div>
        </div>
    </div>`).join('');
};

// ───────────────────────────────────────────────────────────────────────
//  BOTTONE "CANDY" — bottone trasparente con bordo colorato e icona.
//  Usato nella barra azioni di ogni card (Mappa, Tel, Info).
//  Al tocco si riempie brevemente del colore (feedback tattile).
//  Min 44px touch target per accessibilità mobile (WCAG).
// ───────────────────────────────────────────────────────────────────────
function getCandyBtn(icon, label, color, onclick) {
    const colors = {
        'map':     'text-ct-shore border-ct-shore/40 active:bg-ct-shore active:text-white',
        'phone':   'text-ct-sage border-ct-sage/40 active:bg-ct-sage active:text-white',
        'info':    'text-ct-cream-dark border-ct-cream-dark/60 active:bg-ct-cream-dark active:text-primary',
        'orange':  'text-ct-terracotta border-ct-terracotta/40 active:bg-ct-terracotta active:text-white',
        'blue':    'text-ct-shore border-ct-shore/40 active:bg-ct-shore active:text-white',
        'green':   'text-ct-sage border-ct-sage/40 active:bg-ct-sage active:text-white',
        'red':     'text-ct-wine border-ct-wine/40 active:bg-ct-wine active:text-white',
        'purple':  'text-ct-service border-ct-service/40 active:bg-ct-service active:text-white',
        'yellow':  'text-ct-yellow border-ct-yellow/50 active:bg-ct-yellow active:text-primary',
    };
    const theme = colors[color] || colors['blue'];

    return `
    <button class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-transparent ${theme} border shadow-none active:scale-95 transition-all duration-300 cursor-pointer touch-manipulation" onclick="${onclick}">
        <span class="material-icons text-sm">${icon}</span>
        ${label ? `<span class="text-[11px] font-bold uppercase tracking-wide">${label}</span>` : ''}
    </button>`;
}
// ───────────────────────────────────────────────────────────────────────
//  MASTER CARD — Template base per ristoranti, attrazioni, spiagge.
//  Due varianti:
//    - CON immagine: foto hero + titolo sovrapposto + barra azioni
//    - SENZA immagine: sfondo gradiente con icona grande + titolo sotto
//  La barra azioni in basso ha: chip paese (sinistra) + bottoni (destra)
// ───────────────────────────────────────────────────────────────────────
function renderMasterCard({ id, onClick, label, title, subText, image, imageFallback, iconFallback, themeColor, buttonsHtml, heartOverlayHtml }) {
    const esc = window.escapeHtml || (s => s);
    title = esc(title); subText = esc(subText); label = esc(label);

    if (image) {
        return `
        <div class="bg-white rounded-2xl shadow-soft overflow-hidden flex flex-col relative group cursor-pointer hover:shadow-lg transition-all duration-300 active:scale-[0.98] active:shadow-sm touch-manipulation border border-slate-100/30 master-card"
            data-card-id="${id}" onclick="${onClick}">
            <div class="master-card-img w-full relative overflow-hidden shrink-0 bg-ct-service-light">
                <img src="${image}" onerror="${imageFallback ? `this.onerror=null;this.src='${imageFallback}'` : 'this.remove()'}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" alt="${title}">
                <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"></div>
                ${heartOverlayHtml || ''}
                <div class="absolute bottom-0 left-0 right-0 p-4 z-10">
                    <h3 class="font-serif text-lg font-bold text-white leading-tight drop-shadow-sm line-clamp-2">${title}</h3>
                </div>
            </div>
            <div class="px-3 py-2 flex items-center justify-between bg-white shrink-0 border-t border-slate-100">
                <div class="flex items-center gap-2 shrink-0">
                    ${buttonsHtml || ''}
                </div>
                <div class="flex items-center gap-1 text-slate-400 group-hover:text-slate-700 transition-colors ml-auto pl-2">
                    <span class="text-[11px] font-bold uppercase tracking-widest">${window.t('btn_details')}</span>
                    <span class="material-icons text-[14px]">arrow_forward</span>
                </div>
            </div>
        </div>`;
    } else {
        const bgMap = {
            'orange': 'from-ct-terracotta-light to-orange-50/50 text-ct-terracotta',
            'blue':   'from-ct-shore-light to-sky-50/50 text-ct-shore',
            'green':  'from-ct-sage-light to-emerald-50/50 text-ct-sage',
            'yellow': 'from-ct-yellow-light to-amber-50/50 text-ct-yellow',
            'purple': 'from-ct-service-light to-slate-50/50 text-ct-service',
            'red':    'from-ct-wine-light to-rose-50/50 text-ct-wine'
        };
        const themeClass = bgMap[themeColor] || bgMap['blue'];
        return `
        <div class="bg-white rounded-2xl shadow-soft overflow-hidden flex flex-col relative group cursor-pointer hover:shadow-lg transition-all duration-300 active:scale-[0.98] active:shadow-sm touch-manipulation border border-slate-100/30 master-card"
            data-card-id="${id}" onclick="${onClick}">
            <div class="h-36 w-full bg-gradient-to-br ${themeClass} relative overflow-hidden shrink-0">
                <span class="material-icons absolute text-[8rem] opacity-10 -bottom-4 -right-4 transform rotate-[-10deg] select-none">${iconFallback}</span>
                <span class="material-icons text-5xl absolute bottom-4 left-4 drop-shadow-sm opacity-90 z-10">${iconFallback}</span>
                ${label ? `<div class="absolute top-3 left-3 z-10">
                    <span class="inline-flex items-center gap-1 bg-white/60 backdrop-blur-sm text-slate-700 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg">${label}</span>
                </div>` : ''}
                ${heartOverlayHtml || ''}
            </div>
            <div class="px-4 pt-3 pb-2 min-w-0">
                <h3 class="font-serif text-lg font-bold text-slate-800 leading-tight group-hover:text-primary transition-colors line-clamp-2">${title}</h3>
                ${subText ? `<p class="text-xs text-slate-500 font-medium leading-relaxed mt-1 line-clamp-2">${subText}</p>` : ''}
            </div>
            <div class="px-3 py-2 flex items-center justify-between bg-white shrink-0 border-t border-slate-100">
                <div class="flex items-center gap-2 shrink-0">
                    ${buttonsHtml || ''}
                </div>
                <div class="flex items-center gap-1 text-slate-400 group-hover:text-slate-700 transition-colors ml-auto pl-2">
                    <span class="text-[11px] font-bold uppercase tracking-widest">${window.t('btn_details')}</span>
                    <span class="material-icons text-[14px]">arrow_forward</span>
                </div>
            </div>
        </div>`;
    }
}

// WINE CARD — Layout orizzontale speciale per i vini (miniatura + info a destra)
function renderWineCard({ id, onClick, typeLabel, title, producer, grapes, themeColor, buttonsHtml, heartOverlayHtml }) {
    const esc = window.escapeHtml || (s => s);
    title = esc(title); typeLabel = esc(typeLabel); producer = esc(producer); grapes = esc(grapes);
    const colors = {
        'yellow': 'bg-ct-yellow text-yellow-900',     /* Bianco → ocra */
        'red':    'bg-ct-wine text-rose-100',          /* Rosso → borgogna spento */
        'orange': 'bg-ct-terracotta text-orange-50'    /* Passito → terracotta polveroso */
    };
    const themeClass = colors[themeColor] || colors['red'];
    const iconColor = themeColor === 'yellow' ? 'text-yellow-800' : 'text-white';

    return `
    <div class="flex bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden min-h-[140px] cursor-pointer touch-manipulation active:scale-[0.98] active:shadow-sm transition-all duration-300 mb-3 group relative" data-card-id="${id}" onclick="${onClick}">
        <div class="w-24 ${themeClass} flex items-center justify-center relative overflow-hidden shrink-0">
            <span class="material-icons text-4xl ${iconColor} drop-shadow-sm opacity-90 relative z-10">wine_bar</span>
        </div>
        ${heartOverlayHtml || ''}
        <div class="flex-1 p-4 flex flex-col relative bg-white min-w-0">
            <div class="mb-2 pr-8">
                <span class="inline-block px-2 py-0.5 rounded border border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-widest text-slate-500 font-sans">
                    ${typeLabel}
                </span>
            </div>
            <h3 class="font-serif text-lg font-bold text-slate-800 leading-snug mb-1 pr-2 group-hover:text-ct-wine transition-colors line-clamp-2">${title}</h3>
            <div class="flex items-center gap-1.5 mb-3 min-w-0">
                <span class="material-icons text-[14px] text-slate-300 shrink-0">storefront</span>
                <span class="text-xs font-bold text-slate-500 uppercase tracking-wide truncate">${producer}</span>
            </div>
           <div class="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 shrink-0">
                    ${buttonsHtml || ''}
                </div>
                <div class="flex items-center gap-1 text-slate-400 group-hover:text-slate-700 transition-colors ml-auto pl-2">
                    <span class="text-[11px] font-bold uppercase tracking-widest">${window.t('btn_details')}</span>
                    <span class="material-icons text-[14px]">arrow_forward</span>
                </div>
            </div>
        </div>
    </div>`;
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
    const paesi = window.dbCol(r, 'Paesi') || '5 Terre';
    const safeObj = encodeURIComponent(JSON.stringify(r)).replace(/'/g, "%27");
    const lat = r.lat_ri; const lon = r.long_ri;
    const numero = r.Numero || r.Telefono;
    const imgUrl = nomeIT ? window.getSmartUrl(nomeIT, '', 600) : null;

    const wlItem = window.WL.crea('ristorante', r);

    return renderMasterCard({
        id: r.id,
        onClick: `openModal('ristorante', '${safeObj}')`,
        label: `📍 ${paesi}`,
        title: nome,
        subText: '',
        image: imgUrl,
        imageFallback: window._restaurantCover(nomeIT),
        iconFallback: 'restaurant',
        themeColor: 'yellow',
        heartOverlayHtml: window.renderHeartBtnOverlay ? window.renderHeartBtnOverlay(wlItem) : '',
        buttonsHtml: `
            ${(lat && lon) ? getCandyBtn('map', window.t('btn_map'), 'map', `window.openMapBtn(event, ${lat}, ${lon}, 'ristorante')`) : ''}
            ${numero ? getCandyBtn('call', 'Tel', 'phone', `event.stopPropagation(); window.location.href='tel:${numero}'`) : ''}
        `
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
    const labelRaw = String(window.valIT(item, 'Label')).toLowerCase();
    const lat = item.lat_at; const lon = item.long_at;

    let catLabel = window.t('cat_culture'); let themeColor = 'blue'; let iconFallback = 'landmark';
    if (labelRaw.includes('religi') || labelRaw.includes('chies')) { catLabel = window.t('cat_sacred'); themeColor = 'yellow'; iconFallback = 'church'; }
    else if (labelRaw.includes('panoram') || labelRaw.includes('natur')) { catLabel = window.t('cat_panorama'); themeColor = 'green'; iconFallback = 'landscape'; }
    else if (labelRaw.includes('stori') || labelRaw.includes('castell')) { catLabel = window.t('cat_history'); themeColor = 'orange'; iconFallback = 'castle'; }

    const wlItem = window.WL.crea('attrazione', item);

    return renderMasterCard({
        id: safeId,
        onClick: `openModal('attrazione', '${safeId}')`,
        label: `${catLabel} • ${paese}`,
        title: titolo,
        subText: '',
        image: imgUrl,
        iconFallback: iconFallback,
        themeColor: themeColor,
        heartOverlayHtml: window.renderHeartBtnOverlay ? window.renderHeartBtnOverlay(wlItem) : '',
        buttonsHtml: `
            ${(lat && lon) ? getCandyBtn('map', window.t('btn_map'), 'map', `window.openMapBtn(event, ${lat}, ${lon}, 'attrazione')`) : ''}
        `
    });
};

// SPIAGGIA — Card con foto e bottone Mappa che vola alla posizione GPS
// Apre il modale 'Spiagge' al tap. Usata da: loadTableData('Spiagge')
window.spiaggiaRenderer = function(item) {
    const safeObj = encodeURIComponent(JSON.stringify(item)).replace(/'/g, "%27");
    const nome = window.dbCol(item, 'Nome');
    const nomeIT = window.valIT(item, 'Nome'); 
    const paesi = window.dbCol(item, 'Paesi');
    const tipo = window.dbCol(item, 'Tipo') || 'Mare';
    const lat = item.lat_sp; const lon = item.long_sp;
    const imgUrl = nomeIT ? window.getSmartUrl(nomeIT, '', 600) : null;

    const wlItem = window.WL.crea('spiaggia', item);

    return renderMasterCard({
        id: item.POI_ID || item.id,
        onClick: `openModal('Spiagge', '${safeObj}')`,
        label: `${tipo} • ${paesi}`,
        title: nome,
        subText: '',
        image: imgUrl,
        iconFallback: 'waves',
        themeColor: 'blue',
        heartOverlayHtml: window.renderHeartBtnOverlay ? window.renderHeartBtnOverlay(wlItem) : '',
        buttonsHtml: `
            ${(lat && lon) ? getCandyBtn('map', window.t('btn_map'), 'map', `window.openMapBtn(event, ${lat}, ${lon}, 'spiaggia')`) : ''}
        `
    });
};

// PRODOTTO — Card nella griglia 2 colonne (foto + nome, nessun bottone azione)
// Apre il modale 'product' al tap. Usata da: loadTableData('Prodotti')
window.prodottoRenderer = (p) => {
    const titolo   = window.dbCol(p, 'Prodotti') || window.dbCol(p, 'Nome');
    const titoloIT = window.valIT(p, 'Prodotti')  || window.valIT(p, 'Nome');
    const fotoKey  = p.Prodotti_foto || titoloIT;
    const imgUrl   = window.getSmartUrl(fotoKey, '', 600);
    const safeObj  = encodeURIComponent(JSON.stringify(p)).replace(/'/g, "%27");
    const itemId   = String(p.id != null ? p.id : (titoloIT || fotoKey || titolo || Math.random()));

    const wlItem = window.WL.crea('prodotto', p);

    return renderMasterCard({
        id: p.id,
        onClick: `openModal('product', '${safeObj}')`,
        label: null, 
        title: titolo,
        subText: '', 
        image: imgUrl,
        iconFallback: 'restaurant',
        themeColor: 'orange',
        heartOverlayHtml: window.renderHeartBtnOverlay ? window.renderHeartBtnOverlay(wlItem) : '',
        buttonsHtml: `` // Lasciato vuoto: renderMasterCard aggiungerà "Dettagli" a destra
    });
};

// VINO — Card orizzontale con tipologia (Rosso/Bianco/Passito), uve, produttore
// Apre il modale 'Vini' al tap. Usata da: loadTableData('Vini')
window.vinoRenderer = function(item) {
    const safeId = item.id || item.ID; 
    const nome = item.Nome || 'Vino';
    const cantina = item.Produttore || 'Cantina Locale'; 
    const uve = window.dbCol(item, 'Uve');
    let tipoIT = String(window.valIT(item, 'Tipo')).toLowerCase();
    
    let themeColor = 'red';
    let tipoLabel = window.t('wine_red'); 
    if (tipoIT.includes('bianco')) { 
        themeColor = 'yellow'; 
        tipoLabel = window.t('wine_white'); 
    } else if (tipoIT.includes('sciacchetr') || tipoIT.includes('dolce') || tipoIT.includes('passito')) { 
        themeColor = 'orange'; 
        tipoLabel = window.t('wine_passito'); 
    }

    const wlItem = window.WL.crea('vino', item);
    
    return renderWineCard({
        id: safeId,
        onClick: `openModal('Vini', '${safeId}')`,
        typeLabel: tipoLabel, 
        title: nome,
        producer: cantina,
        grapes: uve,
        themeColor: themeColor,
        heartOverlayHtml: window.renderHeartBtnOverlay ? window.renderHeartBtnOverlay(wlItem, 'light') : '',
        buttonsHtml: `` // WineCard ora gestisce "Dettagli" internamente a destra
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

// SENTIERO — Stessa card di ristoranti e attrazioni, con la mappa del percorso al posto della foto.
// La mini-mappa viene caricata lazy tramite window.pendingMaps + initPendingMaps()
// Tap sulla card: openModal('sentieroInfo'). Bottoni: mappa interattiva e traccia GPS (openTechMap)
// Usata da: loadTableData('Sentieri')
window.sentieroRenderer = (s) => {
    const esc = window.escapeHtml || (x => x);
    const uniqueId = 'k-map-' + (s.POI_ID || Math.floor(Math.random() * 99999));
    const nome = s.nome || s.Titolo || 'Sentiero';
    const safeObj = encodeURIComponent(JSON.stringify(s)).replace(/'/g, "%27");
    const f = window._trailFacts(s);

    if (s.gpx_url) {
        if (!window.pendingMaps) window.pendingMaps = [];
        window.pendingMaps.push({ id: uniqueId, gpx: s.gpx_url });
    }

    const wlItem = window.WL.crea('sentiero', s);
    const fact = (icon, text) => `<span class="inline-flex items-center gap-1 whitespace-nowrap"><span class="material-icons text-[16px] text-ct-sage">${icon}</span>${esc(text)}</span>`;

    return `
    <div class="bg-white rounded-2xl shadow-soft overflow-hidden flex flex-col relative group cursor-pointer hover:shadow-lg transition-all duration-300 active:scale-[0.98] active:shadow-sm touch-manipulation border border-slate-100/30 master-card"
        data-card-id="${s.POI_ID || ''}" onclick="openModal('sentieroInfo', '${safeObj}')">
        <div class="master-card-img w-full relative overflow-hidden shrink-0 bg-ct-sage-light">
            <div id="${uniqueId}" class="absolute inset-0 z-0"><div class="absolute inset-0 z-[700]"></div></div>
            <div class="absolute inset-x-0 bottom-0 h-28 z-10 bg-gradient-to-t from-black/80 via-black/40 to-transparent pointer-events-none"></div>
            ${window.renderHeartBtnOverlay ? window.renderHeartBtnOverlay(wlItem) : ''}
            <div class="absolute bottom-0 left-0 right-0 p-4 z-10 pointer-events-none">
                <h3 class="font-serif text-lg font-bold text-white leading-tight drop-shadow-sm line-clamp-2">${esc(nome)}</h3>
            </div>
        </div>
        <div class="px-4 py-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs font-bold text-slate-600">
            ${fact('schedule', f.durata)}${fact('straighten', f.dist)}${fact('trending_up', f.salita)}${fact('hiking', f.livello)}
        </div>
        ${window._trailAccessLineHtml(s)}
        <div class="px-3 py-2 flex items-center justify-between bg-white shrink-0 border-t border-slate-100">
            <div class="flex items-center gap-2 shrink-0">
                ${s.gpx_url && s.POI_ID ? getCandyBtn('map', window.t('btn_map'), 'map', `event.stopPropagation(); window.openTrailOnMap('${s.POI_ID}')`) : ''}
                ${s.gpx_url ? getCandyBtn('route', 'GPS', 'green', `event.stopPropagation(); window.openTechMap('${safeObj}')`) : ''}
            </div>
            <div class="flex items-center gap-1 text-slate-400 group-hover:text-slate-700 transition-colors ml-auto pl-2">
                <span class="text-[11px] font-bold uppercase tracking-widest">${window.t('btn_details')}</span>
                <span class="material-icons text-[14px]">arrow_forward</span>
            </div>
        </div>
    </div>`;
};

const _CARD_URL = 'https://card.parconazionale5terre.it';

// Versione breve per la card: cosa serve + link. Il testo completo è nella scheda.
window._trailAccessLineHtml = (s) => {
    const booking = s.accesso === 'card_prenotazione';
    if (!booking && s.accesso !== 'card') return '';
    // Con la prenotazione la strada cambia se si ha già la Card: si sceglie nella scheda (tap sulla card)
    const tag = booking ? 'div' : 'a';
    return `<${tag} ${booking ? '' : `href="${_CARD_URL}" target="_blank" rel="noopener" onclick="event.stopPropagation()"`}
        class="mx-4 mb-3 min-h-[44px] flex items-center gap-2 rounded-xl bg-ct-sage-light px-3 py-2 text-xs font-bold text-[#4a5d42] active:scale-[0.98] transition-transform">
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