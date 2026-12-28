// ═══════════════════════════════════════════════════════════════════════════
//  app.js — CUORE DELL'APP (PRIMARIO)
//
//  Questo file gestisce TUTTO il flusso principale dell'applicazione:
//    - Navigazione tra le pagine (home, cibo, outdoor, servizi, mappa, ecc.)
//    - Pulsante indietro del telefono (History API)
//    - Caricamento dati dal database (Supabase)
//    - Ricerca globale
//    - Mascotte Chicco (meteo)
//    - Trasporti (bus, treni, traghetti)
//
//  DIPENDENZE (caricati PRIMA di questo file):
//    data-logic.js  → window.t(), window.dbCol(), window.getSmartUrl(),
//                     window.supabaseClient, window.appCache, window.currentLang
//    ui-renderers.js → tutti i *Renderer (ristoranteRenderer, vinoRenderer, ecc.)
//    ui-modal-contents.js → window.getModalContent()
//    ui-modal.js    → window.openModal(), window._dismissModal()
//    ui-map.js      → window.renderMappaInterattiva()
//    features.js    → window.WL, window.renderWishlist(),
//                     window.renderCinqueTerreCard(), window.renderHeartBtnOverlay(),
//                     window.renderReportBtn()
//
//  CHI USA QUESTO FILE:
//    index.html     → i bottoni della navbar chiamano switchView()
//                   → la search bar chiama window._searchDebounced()
// ═══════════════════════════════════════════════════════════════════════════

// Array globale per le mini-mappe GPX nei sentieri (usato da initPendingMaps)
window.pendingMaps = [];

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 1 — NAVIGAZIONE E HISTORY (PRIMARIO)
//
//  Gestisce il pulsante "indietro" del telefono.
//  Quando l'utente preme indietro, chiude i modali aperti oppure
//  torna alla pagina precedente.
//
//  Come funziona:
//    1. Ogni volta che apri una pagina → pushState aggiunge un "punto" alla storia
//    2. Quando premi indietro → popstate controlla cosa c'era prima e ci torna
//    3. _historyNav evita loop: si disattiva durante la navigazione programmatica
// ═══════════════════════════════════════════════════════════════════════════
window._historyNav = true;

window._pushViewState = function(view) {
    if (!window._historyNav) return;
    history.pushState({ view }, '', '#/' + view);
};

window._pushModalState = function() {
    if (!window._historyNav) return;
    history.pushState({ modal: true }, '');
};

window.addEventListener('popstate', function(e) {
    const state = e.state;

    const techModal    = document.getElementById('tech-modal-overlay');
    const reportModal  = document.getElementById('report-modal-overlay');
    const confirmModal = document.getElementById('f2g-confirm-overlay');
    const geoModal     = document.getElementById('geo-modal-overlay');
    const genericModal = document.querySelector('.fixed.z-\\[100\\]');

    if (techModal)    { window.closeModal ? window.closeModal() : techModal.remove(); return; }
    if (reportModal)  { reportModal.remove(); return; }
    if (confirmModal) { confirmModal.remove(); return; }
    if (geoModal)     { geoModal.remove(); return; }
    if (genericModal) {
        if (window._dismissModal) window._dismissModal(genericModal);
        else { genericModal.classList.add('opacity-0'); setTimeout(() => genericModal.remove(), 200); }
        return;
    }
    if (window.currentViewName === 'mappa' && window._mapRestoreList()) return;

    window._historyNav = false;
    if (state?.view) {
        const navBtn = document.querySelector(`.nav-item[onclick*="${state.view}"]`);
        switchView(state.view, navBtn);

        // Se lo stato ha un subTable, riapri la sottotabella dopo il render del menu
        if (state.subTable && window._openSubTable) {
            // Piccolo delay per lasciare che switchView renderizzi il menu
            setTimeout(() => {
                window._historyNav = false; // Evita di ri-pushare lo stato
                window._openSubTable(state.subTable);
                window._historyNav = true;
            }, 50);
        }
    } else {
        switchView('home', document.querySelector('.nav-item[onclick*="home"]'));
    }
    window._historyNav = true;
});

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 2 — VARIABILI GLOBALI DI STATO
//
//  Queste variabili tengono traccia di dove si trova l'utente nell'app.
//  Sono usate da più file per sapere quale menu/tabella è attiva.
// ═══════════════════════════════════════════════════════════════════════════

// Lista delle opzioni del sottomenu corrente (cibo o outdoor)
// Usata da: _openSubTable() per costruire le tab di navigazione in basso
window.currentMenuOptions = [];

// Nome della tabella Supabase attualmente visualizzata (es. "Ristoranti", "Spiagge")
// Usata da: pull-to-refresh per sapere cosa ricaricare
window.currentActiveTable = null;

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 3 — BARRA DI NAVIGAZIONE E LINGUA (SECONDARIO)
//
//  Funzioni che aggiornano i testi e le icone della navbar in fondo allo schermo.
//
//  Dipendenze:
//    data-logic.js → window.t() per le traduzioni
//    data-logic.js → window.AVAILABLE_LANGS per la lista lingue
//    data-logic.js → window.currentLang per la lingua corrente
// ═══════════════════════════════════════════════════════════════════════════

// Pulisce l'header (era usato per un menu superiore, ora vuoto) e aggiorna la bandierina lingua
function setupHeaderElements() {
    const header = document.querySelector('header');
    if (header) header.innerHTML = '';
    updateLangIconInNavBar();
}

// Traduce le 4 label della navbar nella lingua corrente
function updateNavBar() {
    // L'etichetta si vede solo sulla tab attiva: le altre restano leggibili via aria-label
    const voci = ['nav_villages', 'nav_food', 'nav_outdoor', 'nav_services'];
    document.querySelectorAll('#bottom-nav .nav-item').forEach((btn, n) => {
        btn.querySelector('.nav-label').textContent = window.t(voci[n]);
        btn.setAttribute('aria-label', window.t(voci[n]));
    });
}

// Aggiorna la bandierina emoji nella barra di navigazione (bump button)
function updateLangIconInNavBar() {
    const flagEl = document.getElementById('nav-lang-flag');
    if (flagEl) {
        const curr = window.AVAILABLE_LANGS.find(l => l.code === window.currentLang);
        flagEl.textContent = curr?.flag || '🌍';
    }
}

// Cambia lingua: salva in localStorage, aggiorna navbar, ri-renderizza la pagina corrente
// Chiamata da: bump lang panel (home pill) e nav center bump button
window.changeLanguage = function(langCode) {
    window.currentLang = langCode;
    localStorage.setItem('app_lang', langCode);
    updateNavBar();
    updateLangIconInNavBar();

    const activeNav = document.querySelector('.nav-item.active');
    if (activeNav) {
        const m = activeNav.getAttribute('onclick').match(/switchView\('([^']+)'/);
        switchView(m ? m[1] : 'home', activeNav);
    } else {
        switchView('home');
    }
};

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 4 — SWITCH VIEW (PRIMARIO — il "cervello" della navigazione)
//
//  switchView() è LA funzione principale dell'app. Ogni volta che l'utente
//  preme un bottone della navbar o naviga, passa tutto da qui.
//
//  Flusso:
//    1. Resetta lo scroll in cima
//    2. Pulisce la view precedente (rimuove filtri, FAB, mappa, Chicco)
//    3. Applica lo stile del body (sfondo foto per home, colore sabbia per il resto)
//    4. Evidenzia il bottone attivo nella navbar
//    5. Chiama il renderer giusto dalla mappa _VIEW_RENDERERS
//
//  _VIEW_RENDERERS è una mappa nome→funzione: per aggiungere una nuova pagina
//  basta aggiungere una riga qui.
//
//  Dipendenze:
//    data-logic.js → window.getSmartUrl() per lo sfondo home
//    features.js   → window.renderWishlist(), window.renderCinqueTerreCard()
//    ui-map.js     → window.renderMappaInterattiva()
// ═══════════════════════════════════════════════════════════════════════════

// Applica sfondo e stili del body in base alla pagina.
// Home = foto di Manarola fullscreen. Altre pagine = sfondo sabbia.
// Nasconde la navbar nella vista mappa.
function _applyViewBodyStyle(view) {
    const body          = document.body;
    const centerBtn     = document.getElementById('center-lang-btn-wrapper');
    const nav           = document.getElementById('bottom-nav');

    // ── Navbar: nascosta sulla mappa, visibile altrove ──
    if (nav) {
        if (view === 'mappa') {
            nav.style.transition = 'transform 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.25s ease';
            nav.style.transform  = 'translateY(120%)';
            nav.style.opacity    = '0';
            nav.style.pointerEvents = 'none';
        } else {
            nav.style.transition = 'transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s ease';
            nav.style.transform  = '';
            nav.style.opacity    = '';
            nav.style.pointerEvents = '';
        }
    }

    if (view === 'home') {
        body.style.backgroundColor = '#0d1f18';
        body.classList.add('is-home');
        centerBtn?.classList.remove('hidden-bump');
        if (window.getSmartUrl) {
            const url = window.getSmartUrl('Manarola', '', 900);
            body.style.backgroundImage    = `url('${url}')`;
            body.style.backgroundSize     = 'cover';
            body.style.backgroundPosition = 'center 40%';
        }
    } else {
        body.style.backgroundColor    = '#F6F2E7';
        body.style.backgroundImage    = '';
        body.style.backgroundSize     = '';
        body.style.backgroundPosition = '';
        body.classList.remove('is-home');
        centerBtn?.classList.add('hidden-bump');
    }
}

// Rimuove tutti gli elementi della pagina precedente prima di mostrare quella nuova.
// Senza questo, i filtri, FAB e la mappa resterebbero sovrapposti.
function _cleanupPreviousView() {
    if (!window._mapReturn) document.querySelectorAll('.smart-filter-bar-container').forEach(el => el.remove());
    window._destroyScrollFABs?.();
    window._cleanupOverscrollPeek?.();
    // Cleanup mappa fullscreen: rimuove il contenitore fixed se presente
    const mapRoot = document.getElementById('mappa-root');
    if (mapRoot) mapRoot.remove();
    const chiccoFab = document.getElementById('chicco-fab-wrap');
    if (chiccoFab) chiccoFab.remove();
    _dismissChiccoBubble();
    window._closeChiccoCard();
}

// Rimette la lista da cui si era aperta la mappa: stesso filtro, stesso punto di scorrimento.
window._mapRestoreList = function() {
    const r = window._mapReturn;
    const content = document.getElementById('app-content');
    if (!r?.nodes || !content) return false;
    window._mapReturn = null;
    window._mapReturnView = null;
    window._mapTeardown?.();
    _cleanupPreviousView();
    content.replaceChildren(...r.nodes);
    // Sulla mappa si possono aggiungere o togliere preferiti
    if (r.view === 'wishlist') window.renderWishlist();
    else content.querySelectorAll('.wl-heart-btn').forEach(b => window._paintHeart(b, window.WL.has(b.dataset.wlId)));
    window.currentViewName = r.view;
    _applyViewBodyStyle(r.view);
    _setActiveNav(r.view);
    _showBottomNav();
    content.style.scrollBehavior = 'auto';
    content.scrollTop = r.scroll;
    requestAnimationFrame(() => { content.style.scrollBehavior = ''; });
    history.replaceState(r.table ? { view: r.view, subTable: r.table } : { view: r.view }, '', '#/' + r.view + (r.table ? '/' + r.table : ''));
    return true;
};

// Torna dalla mappa alla pagina precedente. Usata dal bottone "←" nella mappa.
// Chiamata da: ui-map.js (bottone back nella mappa interattiva)
window.mapGoBack = function() {
    // Aperta da una scheda: stesso percorso del tasto indietro del telefono (popstate)
    if (window._mapReturn?.nodes) { history.back(); return; }
    _showBottomNav();

    const returnView = window._mapReturnView || null;
    window._mapReturnView = null;

    if (returnView) {
        const navBtn = document.querySelector(`.nav-item[onclick*="${returnView}"]`);
        switchView(returnView, navBtn);
    } else {
        switchView('home', document.querySelector('.nav-item[onclick*="home"]'));
    }
};

function _showBottomNav() {
    const nav = document.getElementById('bottom-nav');
    if (nav) {
        nav.style.transition = 'transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s ease';
        nav.style.transform  = '';
        nav.style.opacity    = '';
        nav.style.pointerEvents = '';
    }
}

// Evidenzia il bottone corretto nella navbar (aggiunge la classe "active")
function _setActiveNav(view, el) {
    document.querySelectorAll('.nav-item').forEach(i => { i.classList.remove('active'); i.removeAttribute('aria-current'); });
    const target = el ?? document.querySelector(`.nav-item[onclick*="${view}"]`);
    target?.classList.add('active');
    target?.setAttribute('aria-current', 'page');
}

// Nasconde lo schermo bianco iniziale con un fade-out (solo al primo caricamento)
function _fadeSplash() {
    const overlay = document.getElementById('splash-overlay');
    if (overlay && !overlay.classList.contains('fade-out')) {
        requestAnimationFrame(() => {
            overlay.classList.add('fade-out');
            setTimeout(() => overlay.classList.add('gone'), 600);
        });
    }
}

// MAPPA PAGINE: ogni nome di view → la funzione che la renderizza.
// Per aggiungere una nuova pagina, basta aggiungere una riga qui.
const _VIEW_RENDERERS = {
    home: () => { renderHome(); _fadeSplash(); },

    cibo: () => renderSubMenu([
        { label: window.t('menu_prod'), table: 'Prodotti', icon: 'lunch_dining', color: 'orange', testo: window.t('hub_prod') },
        { label: window.t('menu_wine'), table: 'Vini', icon: 'wine_bar',     color: 'red', testo: window.t('hub_wine') },
        { label: window.t('menu_rest'), table: 'Ristoranti', icon: 'restaurant',   color: 'yellow', testo: window.t('hub_rest') },
    ], 'Prodotti'),

    outdoor: () => renderSubMenu([
        { label: window.t('menu_monu'),  table: 'Attrazioni', icon: 'attractions',  color: 'stone', testo: window.t('hub_monu') },
        { label: window.t('menu_beach'), table: 'Spiagge', icon: 'beach_access', color: 'blue', testo: window.t('hub_beach') },
        { label: window.t('menu_trail'), table: 'Sentieri', icon: 'hiking',       color: 'green', testo: window.t('hub_trail'),
          note: window._isTrailWinter() ? window.t('trail_badge_winter') : '' },
        { label: window.noleggiTesto('titolo'), table: 'Noleggi', icon: 'kayaking', color: 'sea', testo: window.noleggiTesto('hub') },
    ], 'Attrazioni'),

   
    servizi:  () => renderServicesGrid(),
    mappa:    () => window.renderMappaInterattiva(),
    wishlist: () => window.renderWishlist(),
    itinerary:() => window.renderWishlist(),   // v1.0 redirect silenzioso
    ct_card:  () => window.renderCinqueTerreCard(),
    treno_card: () => window.renderCinqueTerreTrenoCard(),

};

window.switchView = async function(view, el) {
    const content = document.getElementById('app-content');
    if (!content) return;

    // Salva la view corrente prima di navigare alla mappa, per il ritorno
    if (view === 'mappa' && window.currentViewName && window.currentViewName !== 'mappa') {
        window._mapReturnView = window.currentViewName;
        // Arrivo da una scheda: la lista viene messa da parte (non distrutta) e
        // ripresa tale e quale al ritorno. renderMappaInterattiva() sposta i nodi.
        if (window._mapFlyToTarget) {
            const inList = !!document.getElementById('sub-content');
            window._mapReturn = {
                view:   window.currentViewName,
                table:  inList ? window.currentActiveTable : null,
                label:  inList ? (window.currentMenuOptions || []).find(o => o.table === window.currentActiveTable)?.label : window.currentViewName === 'wishlist' ? window.t('fav_filter') : '',
                scroll: content.scrollTop,
                nodes:  null,
            };
        }
    } else if (view !== 'mappa') {
        window._mapReturn = null;
    }

    // Reset scroll istantaneo
    if (!window._mapReturn) {
        content.style.scrollBehavior = 'auto';
        content.scrollTop = 0;
        requestAnimationFrame(() => { content.style.scrollBehavior = ''; });
    }

    window.currentViewName = view;
    window._pushViewState(view);
    window._closeSearch?.();

    _cleanupPreviousView();
    _applyViewBodyStyle(view);
    _setActiveNav(view, el);

    const renderer = _VIEW_RENDERERS[view];
    if (!renderer) {
        console.warn(`[switchView] Unknown view: "${view}"`);
        return;
    }

    try {
        await renderer();
    } catch (err) {
        console.error('[switchView]', err);
        content.innerHTML = `
            <div class="p-6 text-center text-red-500 bg-red-50 rounded-3xl
                border border-red-200 shadow-sm mx-4 mt-10">
                ${window.t('error')}: ${err.message}
            </div>`;
    }
};

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 5 — HOME PAGE (PRIMARIO)
//
//  Costruisce la landing page: titolo "Five2Go", barra di ricerca,
//  pulsanti Preferiti e Lingua, e inietta la mascotte Chicco.
//
//  Elementi creati:
//    - Hero con titolo e tagline tradotta
//    - Search bar globale (chiama _searchDebounced al digitare)
//    - Pill "Preferiti" con badge contatore (da WL manager in features.js)
//    - Pill cambio lingua (apre _toggleBumpLangPanel)
//    - Backdrop per chiudere la ricerca
//    - Chicco FAB (mascotte meteo, vedi Sezione 12)
//    - Overscroll peek (vedi Sezione 6)
//
//  Dipendenze:
//    features.js   → window.WL.get() per conteggio preferiti
//    data-logic.js → window.currentLang, window.t()
// ═══════════════════════════════════════════════════════════════════════════
function renderHome() {
    const content = document.getElementById('app-content');
    if (!content) return;

    const lang = window.currentLang || 'it';

    const copy = {
        it: { locationLabel: 'Cinque Terre', searchBtn: 'Cerca', tagline: 'Scopri, salva, esplora.',        wishlistLabel: 'Preferiti',  mapLabel: 'Mappa',  searchPlaceholder: 'Cerca ristoranti, spiagge, sentieri…'   },
        en: { locationLabel: 'Cinque Terre', searchBtn: 'Search', tagline: 'Discover, save, explore.<br>',       wishlistLabel: 'Favourites', mapLabel: 'Map',    searchPlaceholder: 'Search restaurants, beaches, trails…'    },
        fr: { locationLabel: 'Cinque Terre', searchBtn: 'Chercher', tagline: 'Découvrez, sauvegardez, explorez.',      wishlistLabel: 'Favoris',    mapLabel: 'Carte',  searchPlaceholder: 'Chercher restaurants, plages, sentiers…'  },
        de: { locationLabel: 'Cinque Terre', searchBtn: 'Suchen', tagline: 'Entdecken, speichern, erkunden.',           wishlistLabel: 'Favoriten',  mapLabel: 'Karte',  searchPlaceholder: 'Restaurants, Strände, Wanderwege suchen…' },
        es: { locationLabel: 'Cinque Terre', searchBtn: 'Buscar', tagline: 'Descubre, guarda, explora.',        wishlistLabel: 'Favoritos',  mapLabel: 'Mapa',   searchPlaceholder: 'Buscar restaurantes, playas, senderos…'   },
        zh: { locationLabel: '五渔村', searchBtn: '搜索',        tagline: '发现、保存、探索。',                        wishlistLabel: '收藏',       mapLabel: '地图',   searchPlaceholder: '搜索餐厅、海滩、步道…'                    },
    };

    // Mappatura per il pulsante lingua
    const langDisplay = {
        it: { flag: '🇮🇹', name: 'Italiano' },
        en: { flag: '🇬🇧', name: 'English' },
        fr: { flag: '🇫🇷', name: 'Français' },
        de: { flag: '🇩🇪', name: 'Deutsch' },
        es: { flag: '🇪🇸', name: 'Español' },
        zh: { flag: '🇨🇳', name: '中文' }
    };

    const C       = copy[lang] || copy.en;
    const currentLangData = langDisplay[lang] || langDisplay.en;
    const wlCount = window.WL ? window.WL.get().length : 0;

    content.innerHTML = `
    <div class="home-v2">
      <div class="home-hero-central">
        <div class="home-location-label">
          <span class="home-location-dot"></span>
          ${C.locationLabel}
        </div>
        <h1 class="home-title">
          <em class="home-title-five">Five</em><span class="home-title-2go">2Go</span>
        </h1>
        <p class="home-tagline">${C.tagline}</p>

        <form class="home-search-wrap" id="global-search-anchor" role="search" onsubmit="event.preventDefault(); window._searchNow()">
          <span class="material-icons home-search-icon">search</span>
          <input id="global-search-input"
                 type="search" inputmode="search" enterkeyhint="search"
                 autocomplete="off" spellcheck="false"
                 placeholder="${C.searchPlaceholder}" aria-label="${C.searchBtn}"
                 oninput="window._searchDebounced(this.value)"
                 onfocus="window._positionResultsSheet && window._positionResultsSheet()"
                 class="home-search-input">
          <button type="button" id="search-clear-btn" class="home-search-clear hidden"
                  onclick="window._closeSearch()" aria-label="X">
            <span class="material-icons" style="font-size:18px;">close</span>
          </button>
          <button type="submit" class="home-search-go">${C.searchBtn}</button>
        </form>
      </div>

      <div class="home-actions">
        <button class="home-pill home-pill--heart" onclick="window.switchView('wishlist')">
          <span class="material-icons" aria-hidden="true">favorite</span>${C.wishlistLabel}
          <span class="home-pill-badge" data-home-badge="wishlist"
                style="${wlCount > 0 ? '' : 'display:none'}">${wlCount}</span>
        </button>
        <button id="bump-lang-trigger" class="home-pill home-pill--lang" onclick="window._toggleBumpLangPanel()">
          <span aria-hidden="true">${currentLangData.flag}</span>${currentLangData.name}
          <span class="material-icons" aria-hidden="true">expand_more</span>
        </button>
      </div>
    </div>`;

    // Search backdrop — guard contro duplicati
    if (!document.getElementById('search-backdrop')) {
        const bd = document.createElement('div');
        bd.id = 'search-backdrop';
        bd.className = 'hidden';
        bd.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,0.25);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);';
        bd.onclick = () => window._closeSearch();
        document.body.appendChild(bd);
    }

    _injectChiccoFAB();
    _initOverscrollPeek();
}

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 6 — OVERSCROLL PEEK (TERZIARIO — effetto visuale)
//
//  Quando l'utente arriva in fondo allo scroll e continua a tirare verso l'alto:
//    1. Il contenuto si sposta leggermente (rubber-band, come iOS nativo)
//    2. La navbar mostra TUTTE le label per invitare a esplorare le altre sezioni
//    3. Dopo 2 secondi, la navbar torna normale
//
//  Funziona su TUTTE le view, non solo la home.
//  Usa eventi touch nativi (touchstart, touchmove, touchend).
//
//  Dipendenze: nessuna (puro DOM/CSS)
//  Usata da: renderHome(), renderSubMenu(), _openSubTable(), renderServicesGrid()
// ═══════════════════════════════════════════════════════════════════════════
function _initOverscrollPeek() {
    const content = document.getElementById('app-content');
    const nav     = document.getElementById('bottom-nav');
    if (!content || !nav) return;

    // Cleanup precedente
    window._cleanupOverscrollPeek?.();

    let startY       = 0;
    let isAtBottom    = false;
    let pulling       = false;
    let pullDistance   = 0;
    let peekTimeout   = null;
    const THRESHOLD   = 40;
    const DAMPING     = 0.3;

    function onTouchStart(e) {
        isAtBottom = (content.scrollHeight - content.scrollTop - content.clientHeight) < 2;
        if (!isAtBottom) return;
        startY   = e.touches[0].clientY;
        pulling  = false;
        pullDistance = 0;
    }

    function onTouchMove(e) {
        if (!isAtBottom) return;
        const currentY = e.touches[0].clientY;
        const delta    = startY - currentY;

        if (delta <= 0) {
            if (pulling) _resetPull();
            return;
        }

        pulling = true;
        pullDistance = delta;

        const pull = Math.round(delta * DAMPING);
        const maxPull = 60;
        const clampedPull = Math.min(pull, maxPull);
        content.style.transform = `translateY(-${clampedPull}px)`;
        content.classList.add('overscroll-active');

        if (delta > THRESHOLD && !nav.classList.contains('nav-peek')) {
            nav.classList.add('nav-peek');
            if (navigator.vibrate) navigator.vibrate(8);
        }
    }

    function onTouchEnd() {
        if (!pulling) return;
        _springBack();

        if (nav.classList.contains('nav-peek')) {
            clearTimeout(peekTimeout);
            peekTimeout = setTimeout(() => {
                nav.classList.remove('nav-peek');
            }, 2000);
        }

        pulling     = false;
        pullDistance = 0;
        isAtBottom   = false;
    }

    function _springBack() {
        content.style.transition = 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)';
        content.style.transform  = '';
        const onEnd = () => {
            content.style.transition = '';
            content.classList.remove('overscroll-active');
            content.removeEventListener('transitionend', onEnd);
        };
        content.addEventListener('transitionend', onEnd, { once: true });
        setTimeout(onEnd, 600);
    }

    function _resetPull() {
        if (!pulling) return;
        _springBack();
        pulling = false;
        pullDistance = 0;
    }

    content.addEventListener('touchstart', onTouchStart, { passive: true });
    content.addEventListener('touchmove',  onTouchMove,  { passive: true });
    content.addEventListener('touchend',   onTouchEnd,   { passive: true });

    window._cleanupOverscrollPeek = function() {
        content.removeEventListener('touchstart', onTouchStart);
        content.removeEventListener('touchmove',  onTouchMove);
        content.removeEventListener('touchend',   onTouchEnd);
        content.style.transform  = '';
        content.style.transition = '';
        content.classList.remove('overscroll-active');
        nav.classList.remove('nav-peek');
        clearTimeout(peekTimeout);
        window._cleanupOverscrollPeek = null;
    };
}



// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 7 — SOTTOMENU E TABELLE (PRIMARIO)
//
//  Quando l'utente preme "Cibo" o "Outdoor", non va direttamente ai dati:
//  vede prima un menu con 3 card (es. Prodotti / Vini / Ristoranti).
//
//  renderSubMenu() → Mostra le card di scelta (primo livello)
//  _openSubTable() → Quando premi una card, carica i dati dal DB (secondo livello)
//                    Mostra un back button + tab di navigazione tra le voci sorelle
//
//  Flusso: Navbar → switchView('cibo') → renderSubMenu() → tap card →
//          _openSubTable('Ristoranti') → loadTableData('Ristoranti')
//
//  Dipendenze:
//    data-logic.js → window.t() per le traduzioni delle etichette
//    Sezione 9     → loadTableData() per caricare i dati dal DB
// ═══════════════════════════════════════════════════════════════════════════
// Colore di ogni voce di Cibo e Outdoor: lo stesso nelle schede del menu
// e nella tab attiva di "Esplora anche" in fondo alle pagine.
const VOCE_COLORI = {
    orange: 'bg-ct-terracotta/10 text-ct-terracotta border-ct-terracotta/20',
    yellow: 'bg-ct-yellow/10 text-ct-yellow border-ct-yellow/20',
    red:    'bg-ct-wine/10 text-ct-wine border-ct-wine/20',
    blue:   'bg-ct-shore/10 text-ct-shore border-ct-shore/20',
    green:  'bg-ct-sage/10 text-ct-sage border-ct-sage/20',
    stone:  'bg-ct-stone/10 text-ct-stone border-ct-stone/20',
    sea:    'bg-sea/[0.14] text-sea border-sea/25',
};

window.renderSubMenu = function(options, defaultTable) {
    window.currentMenuOptions = options;

    document.getElementById('app-content').innerHTML = `
    ${window.pageHeaderHtml({ title: window.t(window.currentViewName === 'cibo' ? 'nav_food' : 'nav_outdoor') })}
    <div class="layout-wide grid gap-3 ${options.length === 4 ? 'md:grid-cols-2' : 'md:grid-cols-3'} md:gap-5 animate-fade">
        ${options.map(o => `
        <button class="card card-link group w-full p-4 md:p-5 flex items-center gap-4 border ${VOCE_COLORI[o.color]}" onclick="window._openSubTable('${o.table}')">
            <span class="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shrink-0">
                <span class="material-icons text-2xl" aria-hidden="true">${o.icon}</span>
            </span>
            <span class="flex-1 min-w-0">
                <span class="block font-serif text-xl font-semibold leading-tight text-ink">${o.label}</span>
                <span class="block mt-0.5 text-sm leading-snug text-ink/70">${o.testo}</span>
                ${o.note ? `<span class="mt-1.5 text-xs font-semibold text-terra flex items-center gap-1"><span class="material-icons text-sm" aria-hidden="true">warning_amber</span>${o.note}</span>` : ''}
            </span>
            <span class="w-9 h-9 rounded-full bg-white text-ink flex items-center justify-center shrink-0 transition-colors group-hover:bg-ink group-hover:text-sand">
                <span class="material-icons text-lg" aria-hidden="true">arrow_forward</span>
            </span>
        </button>`).join('')}
    </div>`;

    _initOverscrollPeek();
};

// Apre una sotto-tabella: mostra back button, contenuto dati, e tab per navigare
// tra le voci sorelle (es. da "Ristoranti" puoi andare a "Vini" o "Prodotti")
window._openSubTable = function(tableName) {
    const options = window.currentMenuOptions;
    if (!options) return;

    // ── History: pusha stato con subTable per il back button ──
    const parentView = window.currentViewName; // 'cibo' o 'outdoor'
    if (window._historyNav) {
        history.pushState({ view: parentView, subTable: tableName }, '', `#/${parentView}/${tableName}`);
    }

    // Trova label e view corrente per il back button
    const currentView = parentView;
    const currentOpt = options.find(o => o.table === tableName);
    const currentLabel = currentOpt ? currentOpt.label : tableName;

    const footerTabsHtml = options.map(opt => {
        const isActive = opt.table === tableName;
        const cls = isActive
            ? VOCE_COLORI[opt.color] + ' shadow-sm pointer-events-none'
            : 'bg-white text-slate-400 border-slate-100 cursor-pointer';
        return `<button class="flex-1 flex flex-col items-center justify-center gap-1 py-3 rounded-xl border transition-all active:scale-95 touch-manipulation ${cls}"
            ${isActive ? 'disabled' : `onclick="window._openSubTable('${opt.table}')"`}>
            <span class="material-icons text-lg">${opt.icon || 'star'}</span>
            <span class="text-[10px] font-bold uppercase tracking-wide">${opt.label}</span>
            ${isActive ? '<span class="w-1 h-1 rounded-full bg-current mt-0.5"></span>' : ''}
        </button>`;
    }).join('');

    const content = document.getElementById('app-content');
    content.innerHTML = `
    <div class="animate-fade layout-wide">
        ${window.pageHeaderHtml({ back: `window.switchView('${currentView}')`, kicker: window.t(currentView === 'cibo' ? 'nav_food' : 'nav_outdoor'), title: currentLabel })}

        <!-- Contenuto lista -->
        <div id="sub-content" class="min-h-[300px] touch-pan-y transition-opacity duration-300 ease-out"></div>

        <!-- Footer: navigazione tra le schede sorelle -->
        <div class="max-w-2xl mx-auto px-2 pt-6 pb-20">
            <p class="text-[11px] font-semibold text-ink/60 uppercase tracking-[0.2em] text-center mb-2">${window.t('explore_also')}</p>
            <div class="flex gap-2">
                ${footerTabsHtml}
            </div>
        </div>
    </div>`;

    // Carica i dati nella sotto-vista
    loadTableData(tableName, null);

    _initOverscrollPeek();
};



// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 8 — FAB FLOTTANTI (TERZIARIO — UX enhancement)
//
//  Due bottoni rotondi che appaiono quando scrolli giù in una lista:
//    - FAB Filtro (scuro): scrolla in cima e apre il pannello filtri
//    - FAB Scroll-to-top (bianco): riporta in cima alla lista
//
//  Appaiono solo dopo che l'utente ha scrollato oltre la filter bar.
//  Pattern ispirato da Google Maps, Zalando, Deliveroo.
//
//  Dipendenze: nessuna (puro DOM)
//  Usata da: NON più attivamente chiamata (era in loadTableData, ora rimossa)
//  Nota: _initScrollFABs viene ancora esposta su window per uso futuro
// ═══════════════════════════════════════════════════════════════════════════
window._initScrollFABs = function() {
    window._destroyScrollFABs();

    const appContent = document.getElementById('app-content');
    const tabBar     = document.getElementById('sub-tab-bar') || document.getElementById('nav-tab-bar');
    if (!appContent || !tabBar) return;

    const fabWrap = document.createElement('div');
    fabWrap.id = 'scroll-fabs';
    fabWrap.className = 'fab-scroll-actions fab-hidden';
    fabWrap.innerHTML = `
        <button class="fab-btn fab-btn--filter" id="fab-filter-btn"
            aria-label="${window.currentLang === 'it' ? 'Apri filtro' : 'Open filter'}">
            <span class="material-icons" style="font-size:20px;">tune</span>
        </button>
        <button class="fab-btn fab-btn--top" id="fab-top-btn"
            aria-label="${window.currentLang === 'it' ? 'Torna su' : 'Back to top'}">
            <span class="material-icons" style="font-size:20px;">keyboard_arrow_up</span>
        </button>`;
    document.body.appendChild(fabWrap);

    document.getElementById('fab-top-btn').addEventListener('click', () => {
        appContent.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.getElementById('fab-filter-btn').addEventListener('click', () => {
        appContent.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => {
            const trigger = document.querySelector('.smart-filter-bar-container button[id^="trigger-"]');
            const panel   = document.querySelector('.smart-filter-bar-container div[id^="panel-"]');
            if (trigger && panel?.classList.contains('hidden')) trigger.click();
        }, 400);
    });

    let fabVisible = false;
    const SCROLL_THRESHOLD = 120;

    window._fabScrollHandler = () => {
        const scrollTop    = appContent.scrollTop;
        const tabBarBottom = tabBar.offsetTop + tabBar.offsetHeight;
        const shouldShow   = scrollTop > (tabBarBottom + SCROLL_THRESHOLD);

        if (shouldShow && !fabVisible) {
            fabVisible = true;
            fabWrap.classList.replace('fab-hidden', 'fab-visible');
        } else if (!shouldShow && fabVisible) {
            fabVisible = false;
            fabWrap.classList.replace('fab-visible', 'fab-hidden');
        }
    };

    appContent.addEventListener('scroll', window._fabScrollHandler, { passive: true });
};

window._destroyScrollFABs = function() {
    document.getElementById('scroll-fabs')?.remove();
    const appContent = document.getElementById('app-content');
    if (appContent && window._fabScrollHandler) {
        appContent.removeEventListener('scroll', window._fabScrollHandler);
        window._fabScrollHandler = null;
    }
};

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 9 — CARICAMENTO DATI E FILTRI (PRIMARIO)
//
//  loadTableData() carica i dati dal database Supabase e li passa
//  al renderer corretto per ogni tabella.
//
//  Flusso:
//    1. Mostra skeleton loader (animazione di caricamento)
//    2. Controlla se i dati sono già in cache (window.appCache)
//    3. Se no, fetch da Supabase e salva in cache
//    4. Passa i dati al renderer appropriato tramite un switch/case
//
//  SISTEMA FILTRI:
//    renderHorizontalFilterView()       → filtro singolo (es. per Paese)
//    renderDoubleHorizontalFilterView() → filtro doppio (es. Paese + Categoria)
//
//    I filtri creano chip cliccabili. Quando l'utente preme un chip:
//    → applySingleSmartFilter() o applyDoubleSmartFilter() filtra la lista
//    → IncrementalRenderer() renderizza solo i primi 10 risultati
//    → Al scroll, un IntersectionObserver carica i successivi (lazy loading)
//
//  INCREMENTAL RENDERER:
//    Renderizza le card a batch di 10 per non bloccare il telefono.
//    Un "sentinel" invisibile in fondo alla lista triggera il caricamento
//    del batch successivo quando diventa visibile (IntersectionObserver).
//
//  Dipendenze:
//    data-logic.js   → window.supabaseClient, window.appCache, window.dbCol()
//    ui-renderers.js → tutti i *Renderer (ristoranteRenderer, vinoRenderer, ecc.)
//    features.js     → window.sortByDistance() per ordinamento Near Me
// ═══════════════════════════════════════════════════════════════════════════
window.loadTableData = async function(tableName, btnEl) {
    const mainContainer = document.getElementById('app-content');
    if (mainContainer) {
        mainContainer.style.scrollBehavior = 'auto';
        mainContainer.scrollTop = 0;
        requestAnimationFrame(() => { mainContainer.style.scrollBehavior = ''; });
    }

    window.currentActiveTable = tableName;
    const subContent = document.getElementById('sub-content');
    if (!subContent) return;

    window._haptic?.(5);

    // Fade content
    subContent.style.opacity = '0.5';
    setTimeout(() => { subContent.style.opacity = '1'; }, 200);

    // Noleggi: dati nel codice (noleggi.js), niente database
    if (tableName === 'Noleggi') { window.renderNoleggi(subContent); return; }

    // Skeleton mentre si carica
    if (!window.appCache[tableName]) {
        subContent.innerHTML = window.renderSkeletonList
            ? window.renderSkeletonList(tableName)
            : `<div class="py-20 flex flex-col items-center justify-center gap-4">
                   <div class="animate-spin rounded-full h-10 w-10 border-b-2 border-ct-terracotta"></div>
               </div>`;
    }

    // Fetch dati (con cache)
    let data;
    if (window.appCache[tableName]) {
        data = window.appCache[tableName];
    } else {
        const response = await window.leggiTabella(tableName);
        if (response.error) {
            subContent.innerHTML = `
                <div class="p-6 text-center text-red-500 bg-red-50 rounded-3xl border border-red-100 font-bold">
                    ${response.error.message}
                </div>`;
            return;
        }
        data = response.data;
        window.appCache[tableName] = data;
        _saveOnlineTimestamp?.();
    }

    window.currentTableData = data;

    // Dispatch rendering per tipo tabella
    const culturaConfig = {
        primary:   { key: 'Paese', title: window.t('filter_village'), customOrder: ['Riomaggiore','Manarola','Corniglia','Vernazza','Monterosso'] },
        secondary: { key: 'Label', title: window.t('filter_cat') },
    };

    switch (tableName) {
        case 'Vini':
            renderChipFilterView(data, 'Tipo', subContent, window.vinoRenderer);
            break;
        case 'Spiagge':
            renderChipFilterView(data, 'Paesi', subContent, window.spiaggiaRenderer, { latKey: 'lat_sp', lonKey: 'long_sp' });
            break;
        case 'Prodotti':
            window._currentFilteredList = data;
            window._currentCardRenderer = window.prodottoRenderer;
            subContent.innerHTML = `<div class="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-5 animate-fade">
                ${data.map(p => window.prodottoRenderer(p)).join('')}
            </div>`;
            break;
        case 'Attrazioni':
            renderDoubleHorizontalFilterView(data, culturaConfig, subContent, window.attrazioniRenderer, 'lat_at', 'long_at');
            break;
        case 'Ristoranti':
            renderChipFilterView(data, 'Paesi', subContent, window.ristoranteRenderer, { latKey: 'lat_ri', lonKey: 'long_ri' });
            break;
        case 'Sentieri':
            renderChipFilterView(data, 'difficolta_cai', subContent, window.sentieroRenderer, { etichetta: window._trailLevel });
            subContent.querySelector('#dynamic-list')?.insertAdjacentHTML('beforebegin', window._trailNoticeHtml());
            break;
        case 'Farmacie':
            subContent.innerHTML = `<div class="flex flex-col gap-3 animate-fade pt-2">
                ${data.map(i => window.farmacieRenderer(i)).join('')}
            </div>`;
            break;
        case 'Numeri_utili':
            renderHorizontalFilterView(data, 'Comune', subContent, window.numeriUtiliRenderer);
            break;
        default:
            console.warn(`[loadTableData] Renderer non definito per: ${tableName}`);
    }
};

// ───────────────────────────────────────────────────────────────────────
//  INCREMENTAL RENDERER (SECONDARIO — performance)
//
//  Renderizza una lista di card in batch da 10 per evitare di bloccare
//  il browser su liste lunghe (+50 elementi). Un elemento invisibile
//  ("sentinel") in fondo alla lista viene osservato: quando l'utente
//  scrolla vicino, carica il batch successivo.
//
//  Salva la lista corrente in window._currentFilteredList per consentire
//  al ModalSwiper (ui-modal.js) di navigare avanti/indietro tra gli item.
//
//  Dipendenze: nessuna (IntersectionObserver nativo)
//  Usata da: applySingleSmartFilter(), applyDoubleSmartFilter(), loadTableData()
// ───────────────────────────────────────────────────────────────────────
window.IncrementalRenderer = function(container, items, cardRenderer, batchSize = 10) {
    // ── Esponi la lista corrente per il modal-swipe ──
    window._currentFilteredList = items || [];
    window._currentCardRenderer = cardRenderer || null;

    // Disconnetti observer precedente salvato sul container
    if (container._incObs) {
        container._incObs.disconnect();
        container._incObs = null;
    }

    if (!items?.length) {
        container.innerHTML = `
            <div class="col-span-full py-12 text-center text-ink/60">
                ${window.t('no_results')}
            </div>`;
        return;
    }

    const firstBatch = items.slice(0, batchSize);
    container.innerHTML = firstBatch.map(cardRenderer).join('');
    window.initPendingMaps?.();

    if (items.length <= batchSize) return;

    let rendered = batchSize;

    const sentinel = document.createElement('div');
    sentinel.className = 'incremental-sentinel';
    sentinel.style.height = '1px';
    container.appendChild(sentinel);

    const obs = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;

        const next = items.slice(rendered, rendered + batchSize);
        rendered += next.length;

        const frag = document.createRange().createContextualFragment(
            next.map(cardRenderer).join('')
        );
        container.insertBefore(frag, sentinel);
        window.initPendingMaps?.();

        if (rendered >= items.length) {
            obs.disconnect();
            container._incObs = null;
            sentinel.remove();
        }
    }, { rootMargin: '300px' });

    obs.observe(sentinel);
    container._incObs = obs;
};

// ───────────────────────────────────────────────────────────────────────
//  CACHE VALORI UNICI PER FILTRI (TERZIARIO — performance)
//  Calcola i valori distinti di una colonna (es. tutti i Paesi) e li memorizza
//  per non ricalcolarli ogni volta che l'utente apre un filtro.
//  La cache si invalida al pull-to-refresh (window._invalidateUniqueValCache).
// ───────────────────────────────────────────────────────────────────────
const _uniqueValCache = new Map();

function getUniqueValues(allData, key, customOrder = []) {
    // Chiave cache: tabella + colonna + lingua (i valori sono tradotti)
    const cacheKey = `${window.currentActiveTable}:${key}:${window.currentLang}`;
    if (_uniqueValCache.has(cacheKey)) return _uniqueValCache.get(cacheKey);

    const raw    = allData.map(item => window.dbCol(item, key)).filter(Boolean).map(x => String(x).trim());
    let   unique = [...new Set(raw)];

    if (customOrder.length) {
        unique.sort((a, b) => {
            const ia = customOrder.indexOf(a);
            const ib = customOrder.indexOf(b);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a.localeCompare(b);
        });
    } else {
        unique.sort();
    }

    if (!unique.includes('__ALL__')) unique.unshift('__ALL__');
    _uniqueValCache.set(cacheKey, unique);
    return unique;
}

// Invalida cache al pull-to-refresh o cambio dati
window._invalidateUniqueValCache = function() { _uniqueValCache.clear(); };

// ───────────────────────────────────────────────────────────────────────
//  FILTRO SINGOLO (SECONDARIO)
//  Filtra per una colonna, con emergenze e taxi sempre in cima.
//  Usato da Numeri utili. Pulsante e chip sono gli stessi di Cibo e Outdoor (sotto).
// ───────────────────────────────────────────────────────────────────────
function renderHorizontalFilterView(allData, filterKey, container, cardRenderer) {
    container.innerHTML = `${_pannelloFiltri(_rigaChip('filter-chips', window.t('filter_village')))}
        <div id="dynamic-list" class="flex flex-col gap-3 animate-fade min-h-[50vh]"></div>`;
    const segnaFiltri = _pulsanteFiltri(container);
    const chips = container.querySelector('#filter-chips');
    const list  = container.querySelector('#dynamic-list');

    window.applySingleSmartFilter = (tag) => {
        // 'Tutti' nel database = vale per ogni borgo: sarebbe un doppione del primo chip
        chips.innerHTML = getUniqueValues(allData, filterKey, _ORDINE_CHIP).filter(v => v !== 'Tutti').map(v =>
            _chip(v === '__ALL__' ? window.t('label_all') : v, `window.applySingleSmartFilter('${v}')`, v === tag, v)).join('');
        segnaFiltri(tag !== '__ALL__');

        // Pinning: emergenza sempre prima, taxi sempre seconda
        const nome = item => String(window.dbCol(item, 'Nome') || item.Nome || '').toLowerCase();
        const emergencyItems = allData.filter(i => nome(i).includes('numero unico') || nome(i).includes('emergenza'));
        const taxiItems = allData.filter(i => nome(i).includes('taxi'));
        const pinnedSet = new Set([...emergencyItems, ...taxiItems]);
        const otherData = allData.filter(i => !pinnedSet.has(i));

        const filtered = tag === '__ALL__'
            ? [...pinnedSet, ...otherData]
            : otherData.filter(item => String(window.dbCol(item, filterKey) || '').trim().includes(tag));

        window.IncrementalRenderer(list, filtered, cardRenderer);
    };
    window.applySingleSmartFilter('__ALL__');
}

// ───────────────────────────────────────────────────────────────────────
//  FILTRI A CHIP — chiusi nel pulsante "Filtra" a destra del titolo, card in griglia.
//  I chip sono i valori reali della colonna: nessuna voce scritta a mano.
//  Con le coordinate compare "Vicino a me", che ordina per distanza.
// ───────────────────────────────────────────────────────────────────────
const _ORDINE_CHIP = ['Riomaggiore', 'Manarola', 'Corniglia', 'Vernazza', 'Monterosso', 'T', 'E', 'EE'];
const _LISTA_GRIGLIA = '<div id="dynamic-list" class="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 content-start min-h-[50vh] animate-fade"></div>';
const _rigaChip = (id, label) => `<div id="${id}" class="flex flex-wrap gap-2" role="group" aria-label="${label}"></div>`;
const _pannelloFiltri = (righe) => `<div id="filter-panel" class="hidden flex-col gap-4 mb-5 p-4 card animate-fade">${righe}</div>`;

// Mette il pulsante "Filtra" nell'intestazione della pagina che contiene la lista.
// Restituisce la funzione che scrive sul pulsante quanti filtri sono attivi.
function _pulsanteFiltri(container) {
    const posto = container.parentElement?.querySelector('#page-action');
    if (!posto) return () => {};
    posto.innerHTML = `
        <button id="filter-toggle" onclick="window.toggleFiltri()" aria-expanded="false" aria-controls="filter-panel"
            class="relative h-11 inline-flex items-center gap-1.5 rounded-full px-3.5 sm:px-5 bg-ink text-sand text-sm font-semibold shadow-card active:scale-95 transition-transform touch-manipulation">
            <span class="material-icons text-lg" aria-hidden="true">tune</span>${window.t('filter_btn')}
            <span id="filter-count" class="hidden absolute -top-1.5 -right-1 min-w-[1.25rem] h-5 px-1 rounded-full bg-terra text-white text-xs leading-5 text-center"></span>
        </button>`;
    const conta = posto.querySelector('#filter-count');
    return (...attivi) => {
        const n = attivi.filter(Boolean).length;
        conta.textContent = n || '';
        conta.classList.toggle('hidden', !n);
    };
}

window.toggleFiltri = function() {
    const pannello = document.getElementById('filter-panel');
    const pulsante = document.getElementById('filter-toggle');
    if (!pannello || !pulsante) return;
    window._haptic?.(5);
    const apri = pannello.classList.contains('hidden');
    pannello.classList.toggle('hidden', !apri);
    pannello.classList.toggle('flex', apri);
    pulsante.setAttribute('aria-expanded', String(apri));
    pulsante.querySelector('.material-icons').textContent = apri ? 'close' : 'tune';
};

const _chip = (testo, onclick, attivo, borgo) => `
    <button onclick="${onclick}" aria-pressed="${attivo}"
        class="h-11 shrink-0 inline-flex items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors touch-manipulation border ${attivo ? 'bg-ink text-sand border-ink' : 'bg-white text-ink/80 border-ink/10'}">${BORGHI_COLORS[borgo] ? `<span class="w-2 h-2 rounded-full" style="background:${BORGHI_COLORS[borgo]}"></span>` : ''}${testo}</button>`;

const _nearMeChip = (callback) => `
    <button id="near-me-chip" class="near-me-btn ${window._nearMeEnabled ? 'active-near-me' : ''}" aria-pressed="${!!window._nearMeEnabled}"
        onclick="window.toggleNearMe('near-me-chip', ${callback})">
        <span class="material-icons" aria-hidden="true">near_me</span>${window.t('near_me')}
    </button>`;

function renderChipFilterView(allData, filterKey, container, cardRenderer, { latKey, lonKey, etichetta } = {}) {
    container.innerHTML = `${_pannelloFiltri(_rigaChip('filter-chips', window.t(filterKey === 'Paesi' ? 'filter_village' : 'filter_cat')))}${_LISTA_GRIGLIA}`;
    const segnaFiltri = _pulsanteFiltri(container);
    const chips = container.querySelector('#filter-chips');
    const list  = container.querySelector('#dynamic-list');
    let attivo  = '__ALL__';

    // Stesso nome del filtro a tendina: analytics.js lo riconosce dall'onclick
    window.applySingleSmartFilter = (tag = attivo) => {
        attivo = tag;
        chips.innerHTML = (latKey ? _nearMeChip('function(){ window.applySingleSmartFilter(); }') : '')
            + getUniqueValues(allData, filterKey, _ORDINE_CHIP).map(v =>
                _chip(v === '__ALL__' ? window.t('label_all') : etichetta ? etichetta(v) : v, `window.applySingleSmartFilter('${v}')`, v === tag, v)).join('');
        segnaFiltri(tag !== '__ALL__', latKey && window._nearMeEnabled);
        const righe = tag === '__ALL__' ? allData : allData.filter(i => String(window.dbCol(i, filterKey)).trim() === tag);
        window.IncrementalRenderer(list, latKey ? window.sortByDistance(righe, latKey, lonKey) : righe, cardRenderer);
    };
    window.applySingleSmartFilter();
}

// Due righe di chip: borgo e categoria (Attrazioni)
function renderDoubleHorizontalFilterView(allData, { primary, secondary }, container, cardRenderer, latKey, lonKey) {
    container.innerHTML = `${_pannelloFiltri(_rigaChip('filter-chips', primary.title) + _rigaChip('filter-chips-2', secondary.title))}${_LISTA_GRIGLIA}`;
    const segnaFiltri = _pulsanteFiltri(container);
    const riga1 = container.querySelector('#filter-chips');
    const riga2 = container.querySelector('#filter-chips-2');
    const list  = container.querySelector('#dynamic-list');
    let borgo = '__ALL__', categoria = '__ALL__';

    window.applyDoubleSmartFilter = (livello, valore) => {
        if (livello === 1) borgo = valore;
        if (livello === 2) categoria = valore;
        const chip = (n, attivo, tutti) => v => _chip(v === '__ALL__' ? tutti : v, `window.applyDoubleSmartFilter(${n},'${v}')`, v === attivo, v);
        riga1.innerHTML = _nearMeChip('function(){ window.applyDoubleSmartFilter(0); }')
            + getUniqueValues(allData, primary.key, primary.customOrder).map(chip(1, borgo, window.t('label_all'))).join('');
        riga2.innerHTML = getUniqueValues(allData, secondary.key).map(chip(2, categoria, window.t('label_all_fem'))).join('');
        segnaFiltri(borgo !== '__ALL__', categoria !== '__ALL__', window._nearMeEnabled);
        const righe = allData.filter(i =>
            (borgo === '__ALL__' || String(window.dbCol(i, primary.key)).trim() === borgo) &&
            (categoria === '__ALL__' || String(window.dbCol(i, secondary.key)).trim() === categoria));
        window.IncrementalRenderer(list, window.sortByDistance(righe, latKey, lonKey), cardRenderer);
    };
    window.applyDoubleSmartFilter(0);
}

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 10 — GRIGLIA SERVIZI (PRIMARIO)
//
//  La pagina "Servizi" non ha sottomenu: mostra direttamente una griglia
//  con card per Bus, Treno, Battello, Numeri Utili, Farmacie, CT Card, CT Treno.
//  Tre gruppi: Trasporti, Biglietti e pass, Informazioni utili.
//
//  renderSimpleList() è usata per Numeri Utili e Farmacie: mostra un back
//  button e carica i dati con loadTableData().
//
//  Dipendenze:
//    data-logic.js   → window.t(), window.getSmartUrl()
//    ui-modal.js     → openModal('transport', 'bus'|'train'|'ferry')
//    Sezione 9       → loadTableData(), renderSimpleList()
// ═══════════════════════════════════════════════════════════════════════════
window.renderServicesGrid = async function() {
    const targetEl = document.getElementById('app-content');
    document.querySelectorAll('.smart-filter-bar-container').forEach(el => el.remove());
    if (!targetEl) return;

    const busImg   = `https://res.cloudinary.com/dkg0jfady/image/upload/w_600,c_fill,g_north,f_auto,q_auto:eco,dpr_1.0,fl_progressive/Bus`;
    const trainImg = window.getSmartUrl('Treno',   '', 600);
    const ferryImg = window.getSmartUrl('Battello','', 600);

    const gruppo = (titolo, griglia, card) => `
        <section class="mb-7 md:mb-10">
            <h2 class="mb-2.5 md:mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-ink/60">${titolo}</h2>
            <div class="grid gap-3 md:gap-5 ${griglia}">${card}</div>
        </section>`;
    // "stretta": due affiancate su telefono, con l'icona sopra il nome
    const riga = (onclick, icona, colori, titolo, stretta) => `
        <button onclick="${onclick}" class="card card-link flex gap-3 px-4 py-3.5 md:p-5 ${stretta ? 'flex-col items-start sm:flex-row sm:items-center' : 'items-center'}">
            <span class="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl ${colori}"><span class="material-icons text-xl" aria-hidden="true">${icona}</span></span>
            <span class="${stretta ? 'sm:flex-1' : 'flex-1'} min-w-0 font-serif text-base md:text-lg font-semibold leading-tight text-ink">${titolo}</span>
            <span class="material-icons text-ink/40 text-lg ${stretta ? '!hidden sm:!inline-block' : ''}" aria-hidden="true">chevron_right</span>
        </button>`;
    const foto = (mezzo, img, icon, etichetta, classi) => window.photoCardHtml({
        onclick: `openModal('transport','${mezzo}')`, img, icon, title: window.t(etichetta), classi: classi + ' md:h-auto md:aspect-[16/9]' });

    targetEl.innerHTML = `
    <div class="layout-wide max-w-5xl mx-auto md:pt-4 animate-fade">
        ${gruppo(window.t('menu_trans'), 'grid-cols-2 md:grid-cols-3',
            foto('bus',   busImg,   'directions_bus',  'label_bus',   'h-36 col-span-2 md:col-span-1')
          + foto('train', trainImg, 'train',           'label_train', 'h-32')
          + foto('ferry', ferryImg, 'directions_boat', 'label_ferry', 'h-32'))}

        ${gruppo(window.t('svc_pass'), 'grid-cols-2',
            riga(`window.switchView('ct_card')`,    'confirmation_number', 'bg-ink text-sand',    'Cinque Terre Card', true)
          + riga(`window.switchView('treno_card')`, 'train',               'bg-terra text-white', 'Cinque Terre Treno', true))}

        ${gruppo(window.t('svc_info'), 'md:grid-cols-2',
            riga(`renderSimpleList('Numeri_utili')`, 'phone',          'bg-ink/10 text-ink',     window.t('menu_num'))
          + riga(`renderSimpleList('Farmacie')`,     'local_pharmacy', 'bg-olive/10 text-olive', window.t('menu_pharm'))
          + riga('renderBagagli()',                  'luggage',        'bg-sea/10 text-sea',     window.bagagliTitolo())
          + riga('renderAlloggi()',                  'bed',            'bg-terra/10 text-terra', window.alloggiTitolo()))}

        <button onclick="renderLegalPage()"
                class="mx-auto my-3 min-h-[44px] flex items-center gap-2 px-4 text-sm font-semibold text-ink/70 touch-manipulation">
            <span class="material-icons text-base" aria-hidden="true">policy</span>${window.t('menu_legal')}
        </button>
    </div>`;

    _initOverscrollPeek();
};

window.renderSimpleList = function(tableName) {
    const targetEl   = document.getElementById('app-content');
    const title      = window.t(tableName === 'Farmacie' ? 'menu_pharm' : 'menu_num');

    targetEl.innerHTML = `
    ${window.pageHeaderHtml({ back: 'renderServicesGrid()', kicker: window.t('nav_services'), title })}
    <div id="sub-content" class="min-h-[300px]">
        <div class="py-10 text-center text-slate-400">${window.t('loading') || 'Caricamento...'}</div>
    </div>`;

    window.loadTableData(tableName, null);
};

window.toggleTicketInfo = function() {
    document.getElementById('ticket-info-box')?.classList.toggle('hidden');
};

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 11 — RICERCA GLOBALE (PRIMARIO)
//
//  La barra di ricerca nella home cerca in TUTTE le tabelle contemporaneamente:
//  Ristoranti, Attrazioni, Spiagge, Prodotti, Vini, Farmacie, Numeri Utili,
//  Sentieri, alloggi, noleggi. Sinonimi, errori di battitura e collegamenti alle
//  sezioni (hotel → alloggi, mangiare → ristoranti…) stanno in ricerca.js.
//
//  Flusso:
//    1. L'utente digita → _searchDebounced() aspetta 280ms (debounce)
//    2. _runSearch() cerca in tutte le tabelle in cache
//    3. I risultati appaiono in un bottom-sheet raggruppati per categoria
//    4. Tap su un risultato → _searchNavigateTo() naviga alla pagina giusta,
//       apre la tabella corretta, scrolla alla card e la evidenzia con un flash
//
//  PREFETCH: al primo caricamento, le tabelle vengono pre-caricate in background
//  (requestIdleCallback) così la ricerca è istantanea.
//
//  _SEARCH_SECTIONS è la configurazione: ogni riga definisce una tabella,
//  come estrarre nome/sottotitolo, e come aprire il modale al tap.
//
//  Dipendenze:
//    data-logic.js → window.supabaseClient, window.appCache, window.dbCol()
//    ui-modal.js   → openModal() per aprire i dettagli dal risultato
// ═══════════════════════════════════════════════════════════════════════════
const _SEARCH_SECTIONS = [
    {
        table: 'Ristoranti', view: 'cibo', label: 'Ristoranti', icon: 'restaurant',
        color: '#C98A5F', bg: '#F5E6D8',
        getId:     item => item.id,
        getName:   item => window.dbCol(item, 'Nome') || 'Ristorante',
        getSub:    item => window.dbCol(item, 'Paesi') || '',
        openModal: item => { const s = encodeURIComponent(JSON.stringify(item)).replace(/'/g,'%27'); openModal('ristorante', s); },
    },
    {
        table: 'Attrazioni', view: 'outdoor', label: 'Attrazioni', icon: 'attractions',
        color: '#768E6B', bg: '#E8EDE5',
        getId:     item => item.POI_ID || item.id,
        getName:   item => window.dbCol(item, 'Attrazioni') || window.dbCol(item, 'Titolo') || 'Attrazione',
        getSub:    item => window.dbCol(item, 'Paese') || '',
        openModal: item => openModal('attrazione', item.POI_ID || item.id),
    },
    {
        table: 'Spiagge', view: 'outdoor', label: 'Spiagge', icon: 'beach_access',
        color: '#7097A8', bg: '#E4EEF2',
        getId:     item => item.id,
        getName:   item => window.dbCol(item, 'Spiagge') || window.dbCol(item, 'Nome') || 'Spiaggia',
        getSub:    item => window.dbCol(item, 'Paesi') || '',
        openModal: item => { const s = encodeURIComponent(JSON.stringify(item)).replace(/'/g,'%27'); openModal('Spiagge', s); },
    },
    {
        table: 'Sentieri', view: 'outdoor', label: 'Sentieri', icon: 'hiking',
        color: '#56786C', bg: '#E8EDE5',
        getId:     item => item.POI_ID,
        getName:   item => item.nome || 'Sentiero',
        getSub:    item => { const f = window._trailFacts(item); return f.durata + ' · ' + f.dist; },
        openModal: item => { const s = encodeURIComponent(JSON.stringify(item)).replace(/'/g,'%27'); openModal('sentieroInfo', s); },
    },
    {
        table: 'Prodotti', view: 'cibo', label: 'Prodotti', icon: 'lunch_dining',
        color: '#C98A5F', bg: '#F5E6D8',
        getId:     item => item.id,
        getName:   item => window.dbCol(item, 'Prodotti') || window.dbCol(item, 'Nome') || 'Prodotto',
        getSub:    () => '',
        openModal: item => { const s = encodeURIComponent(JSON.stringify(item)).replace(/'/g,'%27'); openModal('product', s); },
    },
    {
        table: 'Vini', view: 'cibo', label: 'Vini', icon: 'wine_bar',
        color: '#8B5E5E', bg: '#F2E8E8',
        getId:     item => item.id || item.ID,
        getName:   item => item.Nome || 'Vino',
        getSub:    item => item.Produttore || '',
        openModal: item => openModal('Vini', item.id || item.ID),
    },
    {
        table: 'Farmacie', view: 'servizi', label: 'Farmacie', icon: 'local_pharmacy',
        color: '#8DAA91', bg: '#E6EEE7',
        getId:     item => item.id,
        getName:   item => _safeStr(item.Nome) || 'Farmacia',
        getSub:    item => _safeStr(item.Paesi) || item.Indirizzo || '',
        openModal: () => renderSimpleList('Farmacie'),
    },
    {
        table: 'Numeri_utili', view: 'servizi', label: 'Numeri Utili', icon: 'phonelink_ring',
        color: '#264653', bg: '#F1F5F9',
        getId:     item => item.id,
        getName:   item => _safeStr(item.Nome) || 'Numero Utile',
        getSub:    item => item.Numero || '',
        openModal: () => renderSimpleList('Numeri_utili'),
    },
    {
        table: '_noleggi', view: 'outdoor', virtual: true, meta: 'Noleggi', icon: 'kayaking', color: '#3E7C8C', bg: '#D8E5E8',
        data: window.noleggiElenco(),
        getId: i => i.id, getName: i => i.nome, getSub: i => i.borgo,
        openModal: () => window._openSubTable('Noleggi'),
    },
    {
        table: '_bagagli', view: 'servizi', virtual: true, meta: 'Bagagli', icon: 'luggage', color: '#3E7C8C', bg: '#D8E5E8',
        data: window.bagagliElenco(),
        getId: i => i.id, getName: i => i.nome, getSub: i => i.indirizzo + ', ' + i.borgo,
        openModal: () => window.renderBagagli(),
    },
    {
        table: '_alloggi', view: 'servizi', virtual: true, meta: 'Alloggi', icon: 'bed', color: '#C2694A', bg: '#F5E6D8',
        data: window.alloggiElenco(),
        getId: i => i.id, getName: i => i.nome, getSub: i => i.indirizzo,
        openModal: i => { window.renderAlloggi(); openModal('alloggio', i.id); },
    },
];

function _safeStr(val) {
    if (!val) return '';
    if (typeof val === 'string') {
        if (val.startsWith('{')) {
            try { const p = JSON.parse(val); return p[window.currentLang] || p['it'] || ''; } catch(e) {}
        }
        return val;
    }
    if (typeof val === 'object') return val[window.currentLang] || val['it'] || '';
    return String(val);
}

// Search results sheet — iniettato una volta sola nel body
(function _injectSearchSheet() {
    if (document.getElementById('search-results-sheet')) return;
    const sheet = document.createElement('div');
    sheet.id = 'search-results-sheet';
    sheet.className = 'hidden';
    sheet.style.cssText = [
        'position:fixed','z-index:9999','background:white',
        'border-radius:1.5rem','box-shadow:0 20px 60px rgba(0,0,0,0.18)',
        'border:1px solid #f1f5f9','overflow:hidden',
        'max-height:58vh','overflow-y:auto','scrollbar-width:none',
    ].join(';');
    sheet.innerHTML = '<div id="search-results-content" style="padding:12px;"></div>';
    document.body.appendChild(sheet);
})();

window._positionResultsSheet = function() {
    const anchor = document.getElementById('global-search-anchor');
    const sheet  = document.getElementById('search-results-sheet');
    if (!anchor || !sheet) return;
    const rect  = anchor.getBoundingClientRect();
    const gap   = 8;
    const viewH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    sheet.style.left  = rect.left + 'px';
    sheet.style.width = rect.width + 'px';
    if (rect.top > viewH * 0.4) {
        sheet.style.top       = 'auto';
        sheet.style.bottom    = (window.innerHeight - rect.top + gap) + 'px';
        sheet.style.maxHeight = (rect.top - gap - 20) + 'px';
    } else {
        sheet.style.bottom    = 'auto';
        sheet.style.top       = (rect.bottom + gap) + 'px';
        sheet.style.maxHeight = Math.min(viewH * 0.58, viewH - rect.bottom - gap - 20) + 'px';
    }
};

if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
        if (document.getElementById('search-results-sheet')) window._positionResultsSheet();
    });
}

// Prefetch ricerca — cache unificata con appCache
window._searchPrefetched = false;
window._searchPrefetch = async function() {
    if (window._searchPrefetched) return;
    window._searchPrefetched = true;
    await _caricaTabelleRicerca();
    // Chi ha già scritto mentre i dati arrivavano vede i risultati completi
    const scritto = document.getElementById('global-search-input')?.value.trim() || '';
    if (scritto.length >= 2 && !document.getElementById('search-results-sheet')?.classList.contains('hidden')) _mostraRicerca(scritto);
};
async function _caricaTabelleRicerca() {
    const toLoad = _SEARCH_SECTIONS.filter(s => !s.virtual && !window.appCache[s.table]);
    if (!toLoad.length) return;
    for (let i = 0; i < toLoad.length; i += 2) {
        const batch = toLoad.slice(i, i + 2);
        await Promise.all(batch.map(s =>
            window.leggiTabella(s.table)
                .then(({ data }) => { if (data) window.appCache[s.table] = data; })
                .catch(() => {})
        ));
        if (i + 2 < toLoad.length) await new Promise(r => setTimeout(r, 150));
    }
}

// Prefetch in idle (non blocca il render iniziale)
(function _scheduleSearchPrefetch() {
    if (typeof requestIdleCallback !== 'undefined') {
        requestIdleCallback(() => window._searchPrefetch(), { timeout: 5000 });
    } else {
        setTimeout(() => window._searchPrefetch(), 2000);
    }
})();

let _searchTimer = null;
window._searchDebounced = function(val) {
    clearTimeout(_searchTimer);
    const clearBtn = document.getElementById('search-clear-btn');
    clearBtn?.classList.toggle('hidden', !val);
    if (!val || val.trim().length < 2) { _hideSearchResults(); return; }
    _searchTimer = setTimeout(() => window._runSearch(val.trim()), 280);
};

// Tasto "Cerca" e Invio: risultati subito, senza attendere il debounce
window._searchNow = function() {
    clearTimeout(_searchTimer);
    const input = document.getElementById('global-search-input');
    const q = input?.value.trim() || '';
    if (q.length < 2) { input?.focus(); return; }
    window._runSearch(q);
};

// Punto d'ingresso unico: analytics.js conta da qui le ricerche
window._runSearch = function(query) { _mostraRicerca(query); };

// ricerca.js capisce sinonimi, errori di battitura e borgo; qui si cercano le righe
function _mostraRicerca(query) {
    const { mete, sicura, borgo, parole } = Ricerca.capisci(query);
    const cerca = (ok) => _SEARCH_SECTIONS.map(sec => ({
        sec, hits: (sec.virtual ? sec.data : (window.appCache[sec.table] || [])).filter(r => ok(r, sec)).slice(0, 6),
    })).filter(g => g.hits.length);

    // Parole presenti nei testi, più "ristoranti a Manarola": la meta filtrata per borgo
    const eMeta = (sec) => mete.some(m => m.id === (sec.meta || sec.table));
    let groups = cerca((r, sec) => Ricerca.nelTesto(r, parole) || (borgo && eMeta(sec) && Ricerca.delBorgo(r, borgo)));
    // Niente di esatto: nomi scritti con qualche errore
    if (!groups.length && !sicura) groups = cerca((r, sec) => Ricerca.nomeSimile(sec.getName(r), parole));
    // Testi trovati davvero: la meta indovinata per somiglianza confonderebbe
    _showSearchResults(query, groups, sicura || !groups.length ? mete : [], parole);
}

// Riga che porta a una sezione del sito (es. "I nostri alloggi" per chi cerca un hotel)
const _metaHtml = (m) => `
    <button class="w-full text-left flex items-center gap-3 px-3 py-2.5 mb-1 rounded-2xl active:bg-slate-100 transition-colors" style="background:${m.colore}14;" onclick="Ricerca.vai('${m.id}')">
        <span class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-white"><span class="material-icons text-lg" style="color:${m.colore};" aria-hidden="true">${m.icona}</span></span>
        <span class="flex-1 min-w-0">
            <span class="block text-sm font-bold text-ink truncate leading-snug">${m.nome()}</span>
            ${m.sotto() ? `<span class="block text-[11px] text-ink/60 truncate mt-0.5">${m.sotto()}</span>` : ''}
        </span>
        <span class="material-icons text-base flex-shrink-0 text-ink/40" aria-hidden="true">arrow_forward</span>
    </button>`;

function _showSearchResults(query, groups, mete, parole) {
    const sheet    = document.getElementById('search-results-sheet');
    const content  = document.getElementById('search-results-content');
    const backdrop = document.getElementById('search-backdrop');
    if (!sheet || !content) return;
    const esc = window.escapeHtml;

    if (!groups.length && !mete.length) {
        content.innerHTML = `
        <p class="px-2 pt-2 text-sm font-semibold text-ink/70">${Ricerca.testo('niente')} "${esc(query)}"</p>
        <p class="px-2 pt-3 pb-2 text-xs font-semibold text-ink/60">${Ricerca.testo('prova')}</p>
        ${Ricerca.suggerite().map(_metaHtml).join('')}`;
    } else {
        const re = new RegExp('(' + parole.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
        content.innerHTML = mete.map(_metaHtml).join('') + groups.map(({ sec, hits }) => {
            const safeKey = sec.table.replace(/[^a-z]/gi, '_');
            window[`_searchHits_${safeKey}`] = hits;
            const secIdx = _SEARCH_SECTIONS.indexOf(sec);
            return `
            <div class="mb-2 ${mete.length ? 'mt-3' : ''}">
                <div class="flex items-center gap-2 px-2 py-1 mb-0.5">
                    <div class="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                         style="background:${sec.bg};">
                        <span class="material-icons text-xs" style="color:${sec.color};font-size:13px;">${sec.icon}</span>
                    </div>
                    <span class="text-[10px] font-black uppercase tracking-widest" style="color:${sec.color};">${Ricerca.meta(sec.meta || sec.table)?.nome() || sec.label}</span>
                    <span class="ml-auto text-[10px] font-bold text-slate-300">${hits.length}</span>
                </div>
                ${hits.map((item, i) => {
                    const sub    = sec.getSub(item);
                    const nameHL = esc(sec.getName(item)).replace(re, '<mark class="bg-amber-200/70 rounded px-0.5">$1</mark>');
                    return `
                    <button class="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-2xl active:bg-slate-100 transition-colors group"
                            onclick="window._searchNavigateTo(${secIdx},${i})">
                        <div class="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                             style="background:${sec.bg};">
                            <span class="material-icons text-sm" style="color:${sec.color};">${sec.icon}</span>
                        </div>
                        <div class="flex-1 min-w-0">
                            <p class="text-sm font-semibold text-slate-800 truncate leading-snug">${nameHL}</p>
                            ${sub ? `<p class="text-[11px] text-slate-400 truncate leading-none mt-0.5">${esc(sub)}</p>` : ''}
                        </div>
                        <span class="material-icons text-slate-200 text-base flex-shrink-0">chevron_right</span>
                    </button>`;
                }).join('')}
            </div>`;
        }).join('');
    }

    window._searchSections = _SEARCH_SECTIONS;
    window._positionResultsSheet?.();
    sheet.classList.remove('hidden');
    backdrop?.classList.remove('hidden');
}

function _hideSearchResults() {
    const sheet    = document.getElementById('search-results-sheet');
    const backdrop = document.getElementById('search-backdrop');
    if (sheet)    { sheet.classList.add('hidden'); sheet.style.top = ''; sheet.style.bottom = ''; }
    backdrop?.classList.add('hidden');
}

window._closeSearch = function() {
    const input    = document.getElementById('global-search-input');
    const clearBtn = document.getElementById('search-clear-btn');
    if (input)    { input.value = ''; input.blur(); }
    clearBtn?.classList.add('hidden');
    _hideSearchResults();
    window._resetMobileZoom();
};

window._resetMobileZoom = function() {
    const vp = document.querySelector('meta[name="viewport"]');
    if (!vp) return;
    const orig = vp.getAttribute('content');
    vp.setAttribute('content', orig + ', maximum-scale=1');
    requestAnimationFrame(() => vp.setAttribute('content', orig));
};

window._flashCard = function(id, fallbackName, attempt) {
    attempt = attempt || 0;
    if (attempt > 20) return;

    const card   = id ? document.querySelector(`[data-card-id="${id}"]`) : null;
    const target = card || (fallbackName
        ? Array.from(document.querySelectorAll('[data-card-id]'))
              .find(el => el.textContent.toLowerCase().includes(fallbackName.toLowerCase()))
        : null);

    if (!target) { setTimeout(() => window._flashCard(id, fallbackName, attempt + 1), 80); return; }

    const appContent = document.getElementById('app-content');
    if (appContent) {
        const rect   = target.getBoundingClientRect();
        const offset = (rect.top + rect.height / 2) - window.innerHeight / 2;
        appContent.scrollBy({ top: offset, behavior: 'smooth' });
    } else {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Flash ring — solo outline (nessun boxShadow per evitare artefatti Safari)
    target.style.transition    = 'outline 0.2s';
    target.style.outline       = '3px solid #C2694A';
    target.style.outlineOffset = '3px';
    setTimeout(() => {
        target.style.outline = '3px solid transparent';
        setTimeout(() => { target.style.outline = ''; }, 300);
    }, 2000);
};

window._searchNavigateTo = async function(secIdx, hitIdx) {
    const sec  = _SEARCH_SECTIONS[secIdx];
    const item = (window[`_searchHits_${sec.table.replace(/[^a-z]/gi,'_')}`] || [])[hitIdx];
    if (!sec || !item) return;

    window._closeSearch();
    window._resetMobileZoom();

    const cardId       = sec.getId?.(item) ?? item.id;
    const fallbackName = sec.getName?.(item) ?? '';

    if (sec.virtual) {
        const navBtn = document.querySelector(`.nav-item[onclick*="${sec.view}"]`);
        await switchView(sec.view, navBtn);
        setTimeout(() => sec.openModal(item), 350);
        return;
    }

    if (sec.table === 'Farmacie' || sec.table === 'Numeri_utili') {
        const navBtn = document.querySelector('.nav-item[onclick*="servizi"]');
        await switchView('servizi', navBtn);
        await new Promise(r => setTimeout(r, 150));
        sec.openModal(item);
        setTimeout(() => window._flashCard(cardId, fallbackName), 400);
        return;
    }

    const navBtn = document.querySelector(`.nav-item[onclick*="${sec.view}"]`);
    await switchView(sec.view, navBtn);

    window._openSubTable(sec.table); // la lista sotto la scheda: chiudendola si resta nella sezione giusta
    window._flashCard(cardId, fallbackName);
    setTimeout(() => sec.openModal(item), 300);
};

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 12 — LOADING, OFFLINE E INIT (PRIMARIO)
//
//  Gestisce il primo caricamento dell'app:
//    1. Mostra step di loading ("Connessione...", "Caricamento dati...", "Pronto!")
//    2. Se offline con Service Worker → mostra banner "Offline" e usa la cache
//    3. Se offline senza SW → mostra errore "Connessione assente" con bottone Riprova
//    4. Quando tutto è pronto → renderizza la home e attiva pull-to-refresh
//
//  Il DOMContentLoaded alla fine del file è il PUNTO DI INGRESSO dell'app.
//
//  Dipendenze:
//    data-logic.js → window.t() per i testi di loading tradotti
//    Sezione 4     → switchView('home') per mostrare la prima pagina
// ═══════════════════════════════════════════════════════════════════════════
function setLoadingStep(msg) {
    const el = document.getElementById('loading-step');
    if (el) el.textContent = msg;
}

function showNetworkError() {
    document.getElementById('loading-error')?.classList.remove('hidden');
    const barWrap = document.getElementById('loading-bar-wrap');
    if (barWrap) barWrap.style.display = 'none';
    document.getElementById('loading-step')?.classList.add('hidden');
}

async function checkRealConnectivity() {
    if (!navigator.onLine) return false;
    try {
        const ctrl    = new AbortController();
        const timeout = setTimeout(() => ctrl.abort(), 3000);
        await fetch('https://ydrpicezcwtfwdqpihsb.supabase.co/rest/v1/', { method: 'HEAD', signal: ctrl.signal });
        clearTimeout(timeout);
        return true;
    } catch { return false; }
}

function _showOfflineBanner() {
    if (document.getElementById('offline-banner')) return;
    const lang   = window.currentLang || 'it';
    const labels = { it:'Offline', en:'Offline', fr:'Hors ligne', de:'Offline', es:'Sin conexión', zh:'离线' };
    const dLabels= { it:'dati del', en:'data from', fr:'données du', de:'Daten vom', es:'datos del', zh:'数据来自' };
    let lastDateStr = '';
    try {
        const stored = localStorage.getItem('f2g_last_online');
        if (stored) {
            const d = new Date(stored);
            lastDateStr = d.toLocaleDateString(lang, { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
        }
    } catch(e) {}

    const banner = document.createElement('div');
    banner.id = 'offline-banner';
    banner.className = 'offline-badge';
    banner.innerHTML = `
        <span class="material-icons" style="font-size:14px;">cloud_off</span>
        <span>${labels[lang] || 'Offline'}${lastDateStr ? ` · ${dLabels[lang] || 'data from'} ${lastDateStr}` : ''}</span>`;
    document.body.appendChild(banner);
}

function _hideOfflineBanner() {
    const banner = document.getElementById('offline-banner');
    if (banner) { banner.style.opacity = '0'; setTimeout(() => banner.remove(), 400); }
}

function _saveOnlineTimestamp() {
    try { localStorage.setItem('f2g_last_online', new Date().toISOString()); } catch(e) {}
}

// ═══════════════════════════════════════════════════════════════════════════
//  PUNTO DI INGRESSO — viene eseguito quando la pagina HTML è pronta.
//  Questo è il "main()" dell'app: controlla la connessione, mostra il loading,
//  e poi renderizza la home page.
// ═══════════════════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async () => {
    const netErrorTimer = setTimeout(() => {
        if (document.getElementById('loading-step')) showNetworkError();
    }, 8000);

    const swActive = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
    const isOnline = await checkRealConnectivity();

    if (!isOnline) {
        clearTimeout(netErrorTimer);
        if (swActive) { _showOfflineBanner(); }
        else          { showNetworkError(); return; }
    } else {
        _saveOnlineTimestamp();
    }

    window.addEventListener('offline', _showOfflineBanner);
    window.addEventListener('online',  () => { _hideOfflineBanner(); _saveOnlineTimestamp(); });

    // Loading steps — usa window.t() con fallback hardcoded per il momento pre-i18n
    setLoadingStep(isOnline ? (window.t?.('loading_connected') || 'Connessione stabilita...') : (window.t?.('loading_offline') || 'Modalità offline...'));
    await new Promise(r => setTimeout(r, 300));
    setLoadingStep(window.t?.('loading_data') || 'Caricamento dati...');
    await new Promise(r => setTimeout(r, 300));
    setLoadingStep(window.t?.('loading_ready') || 'Pronto!');
    await new Promise(r => setTimeout(r, 200));

    clearTimeout(netErrorTimer);

    window.currentViewName = 'home';
    const lista = _listaNelLink();
    const pagina = _paginaNelLink();
    history.replaceState({ view: 'home' }, '', '#/home');
    setupHeaderElements?.();
    updateNavBar?.();
    switchView('home');
    window._initPullToRefresh();
    if (lista) _apriLista(lista);
    if (pagina) _apriPagina(pagina);
    // Link con i preferiti aperto mentre il sito è già in questa scheda
    window.addEventListener('hashchange', () => {
        const l = _listaNelLink();
        const p = _paginaNelLink();
        if (!l && !p) return;
        history.replaceState({ view: 'home' }, '', '#/home');
        if (l) _apriLista(l); else _apriPagina(p);
    });
});

// Link #/preferiti/… creato da _shareWishlist() in features.js
function _listaNelLink() { return (location.hash.match(/^#\/preferiti\/([\w-]+)$/) || [])[1] || null; }
// Link #/farmacie, #/numeri e #/alloggi, usati dal gioco: aprono la pagina dentro Servizi
function _paginaNelLink() { return { '#/farmacie': 'Farmacie', '#/numeri': 'Numeri_utili', '#/alloggi': 'Alloggi' }[location.hash] || null; }
async function _apriPagina(tabella) {
    await switchView('servizi');
    if (tabella === 'Alloggi') renderAlloggi(); else renderSimpleList(tabella);
}
async function _apriLista(codici) {
    await window._importWishlist(codici);
    switchView('wishlist');
}

// ───────────────────────────────────────────────────────────────────────
//  PINCH-ZOOM CON AUTO-RESET (TERZIARIO — UX mobile)
//
//  Intercetta il pinch a 2 dita su Safari iOS (che ignora user-scalable=no)
//  e applica uno zoom CSS controllato che torna a scala 1 dopo 350ms.
//  Senza questo, Safari ingrandirebbe la pagina in modo permanente.
//
//  Dipendenze: nessuna (puro DOM/touch events)
// ───────────────────────────────────────────────────────────────────────
(function _initPinchZoom() {
    const target = document.getElementById('app-content');
    if (!target) return;

    let _startDist    = 0;
    let _currentScale = 1;
    let _pinching     = false;
    let _resetTimer   = null;
    const MAX_SCALE   = 2.5;

    function _dist(t1, t2) {
        const dx = t1.clientX - t2.clientX;
        const dy = t1.clientY - t2.clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    function _midpoint(t1, t2) {
        return {
            x: (t1.clientX + t2.clientX) / 2,
            y: (t1.clientY + t2.clientY) / 2
        };
    }

    // ── touchstart: salva stato iniziale ──
    document.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
            _pinching = true;
            _startDist = _dist(e.touches[0], e.touches[1]);
            clearTimeout(_resetTimer);

            target.style.transition = 'none';

            const rect = target.getBoundingClientRect();
            const mid  = _midpoint(e.touches[0], e.touches[1]);
            const ox   = ((mid.x - rect.left) / rect.width)  * 100;
            const oy   = ((mid.y - rect.top)  / rect.height) * 100;
            target.style.transformOrigin = `${ox}% ${oy}%`;
        }
    }, { passive: true });

    // ── touchmove: BLOCCA il pinch nativo + applica il nostro zoom ──
    // DEVE essere { passive: false } per poter chiamare preventDefault()
    document.addEventListener('touchmove', (e) => {
        if (!_pinching || e.touches.length !== 2) return;

        // ★ Questo blocca il pinch-zoom nativo di Safari iOS
        e.preventDefault();

        const newDist = _dist(e.touches[0], e.touches[1]);
        let newScale = newDist / _startDist;

        // Clamp + damping
        newScale = Math.max(1, Math.min(MAX_SCALE, newScale));
        if (newScale > 2) newScale = 2 + (newScale - 2) * 0.3;

        _currentScale = newScale;
        target.style.transform = `scale(${_currentScale})`;
    }, { passive: false });  // ← passive:false è OBBLIGATORIO per preventDefault

    // ── touchend: delay → snapBack elastico ──
    document.addEventListener('touchend', (e) => {
        if (!_pinching) return;
        if (e.touches.length < 2) {
            _pinching = false;

            if (_currentScale < 1.08) {
                _snapBack();
                return;
            }

            clearTimeout(_resetTimer);
            _resetTimer = setTimeout(_snapBack, 350);
        }
    }, { passive: true });

    function _snapBack() {
        target.style.transition = 'transform 0.4s cubic-bezier(0.25, 1, 0.5, 1)';
        target.style.transform  = 'scale(1)';
        _currentScale = 1;

        const _onEnd = () => {
            target.style.transition = '';
            target.style.transformOrigin = '';
            target.removeEventListener('transitionend', _onEnd);
        };
        target.addEventListener('transitionend', _onEnd, { once: true });
        setTimeout(_onEnd, 500);
    }
})();

window.apriTrenitalia = function() { window.open('https://www.trenitalia.com', '_blank'); };

// ─────────────────────────────────────────────────────────────────────────
//  MAPPE — Leaflet GPX
// ─────────────────────────────────────────────────────────────────────────
window.initPendingMaps = function() {
    window.pendingMaps.forEach(item => {
        const container = document.getElementById(item.id);
        if (!container || container._leaflet_id) return;

        const map = L.map(item.id, {
            zoomControl: false, scrollWheelZoom: false, dragging: false,
            touchZoom: false, doubleClickZoom: false, boxZoom: false,
            tap: false, keyboard: false
        });
        map.dragging.disable(); map.touchZoom.disable(); map.doubleClickZoom.disable();
        if (map.tap) map.tap.disable();

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
        map.attributionControl.setPrefix(false);
        map.attributionControl.setPosition('bottomleft'); // in alto ci sono borgo e cuore

        new L.GPX(item.gpx, {
            async: true,
            marker_options:  { startIconUrl: null, endIconUrl: null, shadowUrl: null },
            polyline_options:{ color: '#D32F2F', opacity: 1, weight: 4 },
        }).on('loaded', function(e) {
            const gpxLayer = e.target;
            // spazio in alto per borgo e cuore, in basso per i crediti
            map.fitBounds(gpxLayer.getBounds(), { paddingTopLeft: [24, 48], paddingBottomRight: [24, 24], animate: false });

            const points = gpxLayer.getLayers()
                .filter(l => l instanceof L.Polyline)
                .flatMap(l => {
                    const ll = l.getLatLngs();
                    return Array.isArray(ll[0]) ? ll.flat() : ll;
                });

            if (!points.length) return;

            const dot = (ll, color) => L.circleMarker(ll, { radius: 6, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1, interactive: false }).addTo(map);
            dot(points[0], '#27ae60');
            dot(points[points.length - 1], '#c0392b');
        }).addTo(map);
    });
    window.pendingMaps = [];
};

window.userMarker         = null;
window.userAccuracyCircle = null;

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 13 — GEO MODAL E GPS (SECONDARIO)
//
//  Sistema di permessi e tracciamento GPS, usato da:
//    - Sentieri (bottone GPS nella mappa tecnica)
//    - Bus (auto-localizzazione sulla mappa fermate)
//    - Near Me (ordinamento per distanza nelle liste)
//    - Mappa interattiva (posizione utente su ui-map.js)
//
//  GeoModal è un bottom-sheet generico per chiedere permessi o mostrare errori.
//  GeoTracker (definito più in basso) è un singleton pub/sub che gestisce
//  un solo watchPosition condiviso tra tutti i consumatori.
//
//  Flusso permessi:
//    1. _requestGeoPermission() controlla lo stato (granted/denied/prompt)
//    2. Se "prompt" → mostra GeoModal per chiedere il permesso
//    3. Se "granted" → chiama il callback onGranted
//    4. Se "denied" → mostra modale di errore con istruzioni
//
//  Dipendenze:
//    data-logic.js → window.t() per i testi tradotti dei modali
//  Usata da:
//    toggleGPS() (bottone GPS nei sentieri)
//    initBusMap() (mappa bus)
//    ui-map.js → per il tracking sulla mappa interattiva
//    features.js → toggleNearMe() per ordinamento per distanza
// ═══════════════════════════════════════════════════════════════════════════
window.GeoModal = {
    show(config) {
        this.dismiss();

        const overlay = document.createElement('div');
        overlay.id = 'geo-modal-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:flex-end;justify-content:center;padding-bottom:24px;';

        const actionsHtml = config.actions.map(({ label, isPrimary }, i) => {
            const base = 'width:100%;padding:15px;border:none;border-radius:16px;font-size:0.9rem;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;font-family:inherit;';
            const style = isPrimary
                ? `${base}background:${config.iconBg};color:white;box-shadow:0 4px 14px rgba(0,0,0,0.2);`
                : `${base}background:transparent;border:2px solid #e2e8f0;color:#94a3b8;`;
            return `<button data-geo-action="${i}" style="${style}">${label}</button>`;
        }).join('');

        overlay.innerHTML = `
            <div style="background:#fff;border-radius:28px;padding:28px 24px 24px;max-width:400px;width:calc(100% - 32px);box-shadow:0 -4px 40px rgba(0,0,0,0.18);animation:geoModalIn 0.35s cubic-bezier(0.2,0.8,0.2,1) forwards;">
                <style>@keyframes geoModalIn{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:translateY(0)}}</style>
                <div style="display:flex;justify-content:center;margin-bottom:20px;">
                    <div style="width:64px;height:64px;border-radius:20px;background:${config.iconBg};display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,0.15);">
                        <span class="material-icons" style="color:white;font-size:32px;">${config.iconName}</span>
                    </div>
                </div>
                <h2 style="text-align:center;font-family:Fraunces,Georgia,serif;font-size:1.3rem;font-weight:700;color:#264653;margin:0 0 10px;">${config.title}</h2>
                <p style="text-align:center;font-size:0.88rem;color:#64748b;line-height:1.6;margin:0 0 ${config.subBody ? '8px' : '24px'};">${config.body}</p>
                ${config.subBody ? `<p style="text-align:center;font-size:0.78rem;color:#94a3b8;line-height:1.5;margin:0 0 24px;">${config.subBody}</p>` : ''}
                ${config.hint   ? `<div id="geo-browser-hint" style="display:none;background:#F6F2E7;border-radius:12px;padding:10px 14px;margin-bottom:16px;font-size:0.78rem;color:#768E6B;font-weight:600;text-align:center;line-height:1.5;">📍 ${config.hint}</div>` : ''}
                <div style="display:flex;flex-direction:column;gap:10px;">${actionsHtml}</div>
            </div>`;

        document.body.appendChild(overlay);

        config.actions.forEach(({ onClick }, i) => {
            overlay.querySelector(`[data-geo-action="${i}"]`)
                ?.addEventListener('click', () => { this.dismiss(); onClick?.(); });
        });
        overlay.addEventListener('click', (e) => { if (e.target === overlay) this.dismiss(); });

        // Hint browser (non su Safari iOS reale)
        if (config.hint) {
            const ua = navigator.userAgent;
            const isRealSafari = ua.includes('Safari') && !ua.includes('Chrome') && !ua.includes('Firefox') && !ua.includes('Edg');
            if (!isRealSafari) overlay.querySelector('#geo-browser-hint')?.style.setProperty('display', 'block');
        }

        return overlay;
    },

    dismiss() {
        const el = document.getElementById('geo-modal-overlay');
        if (!el) return;
        el.style.cssText += ';opacity:0;transition:opacity 0.25s;';
        setTimeout(() => el.remove(), 250);
    },
};

// Wrapper pubblici — interfaccia invariata
function _showGeoRequestModal(onGranted, onDenied) {
    window.GeoModal.show({
        iconName: 'my_location',
        iconBg:   'linear-gradient(135deg,#C98A5F,#9E7B6B)',
        title:    window.t('geo_title'),
        body:     window.t('geo_desc'),
        subBody:  window.t('geo_privacy'),
        hint:     window.t('geo_hint'),
        actions: [
            { label: window.t('geo_confirm'), isPrimary: true,  onClick: onGranted },
            { label: window.t('geo_cancel'),  isPrimary: false, onClick: onDenied  },
        ],
    });
}

function _showGeoErrorModal(title, message) {
    window.GeoModal.show({
        iconName: 'location_off',
        iconBg:   '#f1f5f9',
        title,
        body: message,
        actions: [{ label: window.t('geo_ok'), isPrimary: true, onClick: null }],
    });
}



// Richiede il permesso GPS all'utente. Gestisce 3 casi:
//   - "granted" → chiama onGranted subito
//   - "denied" → mostra errore (l'utente deve andare nelle impostazioni del browser)
//   - "prompt" → mostra il modale di richiesta con spiegazione
// Fallback iOS Safari: usa localStorage perché Safari non supporta Permissions API
window._requestGeoPermission = async function(onGranted, onDenied) {
    if (!navigator.geolocation) {
        _showGeoErrorModal(window.t('geo_blocked_title'), window.t('geo_unsupported'));
        onDenied?.();
        return;
    }

    let permState = 'prompt';
    if (navigator.permissions) {
        try {
            const perm = await navigator.permissions.query({ name: 'geolocation' });
            permState = perm.state;
            perm.onchange = () => {
                if (perm.state === 'denied') {
                    try { localStorage.removeItem('f2g_geo_granted'); } catch(e) {}
                    _showGeoErrorModal(window.t('geo_blocked_title'), window.t('geo_blocked_msg'));
                }
            };
        } catch(e) {}
    }

    // Fallback iOS Safari (non supporta Permissions API)
    if (permState === 'prompt') {
        try { if (localStorage.getItem('f2g_geo_granted') === 'true') permState = 'granted'; } catch(e) {}
    }

    if (permState === 'denied') {
        _showGeoErrorModal(window.t('geo_blocked_title'), window.t('geo_blocked_msg'));
        onDenied?.();
        return;
    }

    if (permState === 'granted') { onGranted(); return; }

    _showGeoRequestModal(onGranted, onDenied);
};

window.toggleGPS = function() {
    const map = window.currentMap;
    const btn = document.getElementById('btn-gps');
    if (!map) return;

    if (window.GeoTracker._isTracking('sentieri')) {
        window.GeoTracker.stop('sentieri');
        if (window.userMarker)         { map.removeLayer(window.userMarker);         window.userMarker = null; }
        if (window.userAccuracyCircle) { map.removeLayer(window.userAccuracyCircle); window.userAccuracyCircle = null; }
        if (btn) {
            btn.innerHTML  = '<span class="material-icons text-sm">my_location</span> GPS';
            btn.className  = window._techBtn('terra');
        }
        return;
    }

    window._requestGeoPermission(
        () => _startGeoWatch(btn, map),
        () => {
            if (btn) {
                btn.innerHTML = '<span class="material-icons text-sm">my_location</span> GPS';
                btn.className = window._techBtn('terra');
            }
        }
    );
};

function _startGeoWatch(btn, map) {
    const hasCachedPos = window.GeoTracker?.getLastPos();
    if (!hasCachedPos && btn) {
        btn.innerHTML = `<span class="material-icons spin text-sm">refresh</span> ${window.t('map_gps_search')}`;
        btn.className = window._techBtn('attesa');
    }

    if (navigator.permissions) {
        navigator.permissions.query({ name: 'geolocation' })
            .then(p => { if (p.state === 'prompt') _showGeoBanner(); })
            .catch(() => {});
    }

    window.GeoTracker.start('sentieri', ({ lat, lng, accuracy, isFirst }) => {
        _dismissGeoBanner();
        if (isFirst) {
            // Rimuovi marker precedenti se esistono
            if (window.userMarker)         { map.removeLayer(window.userMarker);         window.userMarker = null; }
            if (window.userAccuracyCircle) { map.removeLayer(window.userAccuracyCircle); window.userAccuracyCircle = null; }

            window.userMarker = L.circleMarker([lat, lng], {
                radius: 8, fillColor: '#2196F3', color: '#fff', weight: 2, opacity: 1, fillOpacity: 1,
            }).addTo(map);

            window.userAccuracyCircle = L.circle([lat, lng], {
                radius: accuracy, color: '#2196F3', fillColor: '#2196F3', fillOpacity: 0.12, weight: 1,
            }).addTo(map);

            map.setView([lat, lng], 15);

            if (btn) {
                btn.innerHTML = `<span class="material-icons text-sm">stop_circle</span> ${window.t('gps_stop')}`;
                btn.className = window._techBtn('ink');
            }
        } else {
            window.userMarker?.setLatLng([lat, lng]);
            if (window.userAccuracyCircle) {
                window.userAccuracyCircle.setLatLng([lat, lng]);
                window.userAccuracyCircle.setRadius(accuracy);
            }
        }
    });
}

function _showGeoBanner() {
    if (document.getElementById('geo-permission-banner')) return;
    const banner = document.createElement('div');
    banner.id = 'geo-permission-banner';
    banner.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:9999;background:#264653;color:white;padding:12px 20px;border-radius:14px;font-size:13px;font-weight:700;max-width:310px;width:calc(100% - 32px);text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.3);pointer-events:none;transition:opacity 0.3s';
    banner.innerHTML = '📍 Cerca il permesso nella <strong>barra del browser</strong> e tocca <strong>"Consenti"</strong>';
    document.body.appendChild(banner);
    setTimeout(_dismissGeoBanner, 8000);
}

function _dismissGeoBanner() {
    const b = document.getElementById('geo-permission-banner');
    if (b) { b.style.opacity = '0'; setTimeout(() => b.remove(), 300); }
}



// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 14 — CHICCO MASCOTTE METEO (SECONDARIO — COMPONENTE PROTETTO)
//
//  Chicco è un grappolo d'uva animato che appare sulla home page.
//  Al tap mostra una card con meteo in tempo reale + curiosità sulle Cinque Terre.
//
//  Componenti:
//    - FAB: bottone rotondo in basso a sinistra (immagine statica Cloudinary)
//    - Lottie: animazione su Chicco al tap, 3 giri (caricata lazy)
//    - Speech bubble: messaggio di benvenuto (primo accesso / fascia oraria)
//    - Fumetto meteo: sopra Chicco, con temperatura, umidità, stato mare + consiglio
//
//  Logica bubble:
//    - Prima visita IN ASSOLUTO (localStorage 'f2g_chicco_ever') → benvenuto caloroso
//    - Prima visita di QUESTA SESSIONE (sessionStorage) → messaggio per fascia oraria
//    - Visite successive nella stessa sessione → nessuna bubble
//
//  ATTENZIONE: Chicco è un componente protetto. Non modificare senza conferma.
//
//  Dipendenze:
//    data-logic.js → window.t() per i messaggi, window.getChiccoRealTimeAdvice() per il meteo
//    Lottie Web (CDN) → window.lottie per le animazioni
//    Cloudinary → immagine statica chicco_wxxwbm.png e animazione chicco.json
// ═══════════════════════════════════════════════════════════════════════════
const CHICCO_STATIC_URL = 'https://res.cloudinary.com/dkg0jfady/image/upload/v1770990643/chicco_wxxwbm.png';
const CHICCO_LOTTIE_URL = 'https://res.cloudinary.com/dkg0jfady/raw/upload/chicco.json';

let _chiccoLottieData = null;
let _chiccoCardAnim   = null;

function _injectChiccoFAB() {
    if (document.getElementById('chicco-fab-wrap')) return;
    const fab = document.createElement('div');
    fab.id = 'chicco-fab-wrap';
    fab.className = 'chicco-fab';
    fab.innerHTML = `
        <button class="chicco-fab-btn" onclick="window.toggleChicco()"
                aria-label="Meteo Cinque Terre" id="chicco-fab-btn">
            <img src="${CHICCO_STATIC_URL}" alt="Chicco" class="chicco-fab-img"
                 id="chicco-fab-static" draggable="false">
        </button>`;
    document.body.appendChild(fab);
    _chiccoPressioneLunga(fab);

    // ── Speech bubble di benvenuto ──
    // Due livelli:
    //   - localStorage 'f2g_chicco_ever' → prima visita IN ASSOLUTO = benvenuto caloroso
    //   - sessionStorage 'f2g_chicco_session' → primo atterraggio di QUESTA SESSIONE = messaggio fascia oraria
    // La bubble appare SOLO all'atterraggio sulla landing page (da URL/browser),
    // MAI quando si naviga tra le view interne della PWA.
    const EVER_KEY    = 'f2g_chicco_ever';
    const SESSION_KEY = 'f2g_chicco_session';
    const alreadyGreetedThisSession = sessionStorage.getItem(SESSION_KEY);

    if (!alreadyGreetedThisSession) {
        // È il primo atterraggio di questa sessione
        const isFirstEver = !localStorage.getItem(EVER_KEY);
        const bubbleKey = isFirstEver
            ? 'chicco_bubble_welcome'       // prima volta in assoluto → benvenuto caloroso
            : _getChiccoBubbleKeyByTime();  // sessione successiva → fascia oraria

        if (isFirstEver) localStorage.setItem(EVER_KEY, '1');
        sessionStorage.setItem(SESSION_KEY, '1');

        // Rimuovi eventuale bubble precedente
        document.getElementById('chicco-bubble')?.remove();

        const bubble = document.createElement('div');
        bubble.className = 'chicco-bubble';
        bubble.id = 'chicco-bubble';
        bubble.textContent = window.t(bubbleKey);
        bubble.addEventListener('click', () => window.toggleChicco());
        document.body.appendChild(bubble);

        // Auto-dismiss dopo 6.5s (1.5s delay CSS + 5s visibile)
        window._chiccoBubbleTimer = setTimeout(() => _dismissChiccoBubble(), 6500);
    }
}

// Demo segreta: tenendo premuto Chicco 5 secondi si apre l'invito a demo/.
// Il tocco breve resta il meteo. demo/ si genera da five2go-app con tools/pubblica_demo.py.
function _chiccoPressioneLunga(fab) {
    const btn = fab.querySelector('#chicco-fab-btn');
    const DURATA = 5000;
    let timer = null, avvio = null, quadro = 0, aperta = false, scade = 0, invito = null;
    const ferma = () => { clearTimeout(timer); clearTimeout(avvio); cancelAnimationFrame(quadro); scade = 0; btn.classList.remove('chicco-preme'); };
    const apri = () => {
        ferma();
        if (!fab.isConnected) return;
        aperta = true;
        _apriInvitoDemo(invito);
        window._haptic?.(40);
    };
    // Ultimo tratto a fotogrammi: si apre in quello più vicino allo scadere
    const attendi = () => { if (performance.now() >= scade - 8) apri(); else quadro = requestAnimationFrame(attendi); };

    btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        ferma();
        aperta = false;
        // I 5 secondi partono da quando il dito tocca, non da quando la pagina (magari ancora in carico) se ne accorge
        const ora = performance.now(), ritardo = Math.min(DURATA, Math.max(0, ora - e.timeStamp));
        scade = ora - ritardo + DURATA;
        avvio = setTimeout(() => btn.classList.add('chicco-preme'), Math.max(0, 600 - ritardo));
        timer = setTimeout(() => { invito = _creaInvitoDemo(); attendi(); }, Math.max(0, scade - ora - 150));
    });
    // Dito alzato dopo i 5 secondi con la pagina occupata: vale lo stesso
    btn.addEventListener('pointerup', (e) => { if (scade && e.timeStamp >= scade) { invito = invito || _creaInvitoDemo(); apri(); } else ferma(); });
    ['pointercancel', 'pointerleave'].forEach((n) => btn.addEventListener(n, ferma));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    // Il rilascio dopo i 5 secondi non deve aprire anche il meteo
    fab.addEventListener('click', (e) => {
        if (!aperta) return;
        aperta = false;
        e.preventDefault();
        e.stopPropagation();
    }, true);
}

function _apriInvitoDemo(d) {
    if (document.querySelector('.chicco-demo')) return;
    document.body.appendChild(d);
    d.showModal();
    _dismissChiccoBubble();
    window._closeChiccoCard();
}

function _creaInvitoDemo() {
    const d = document.createElement('dialog');
    d.className = 'chicco-demo';
    d.setAttribute('aria-labelledby', 'chicco-demo-titolo');
    d.innerHTML = `
        <img src="${CHICCO_STATIC_URL}" alt="">
        <h2 id="chicco-demo-titolo">Hai trovato la demo segreta!</h2>
        <p>Esplora i cinque borghi: parla con chi incontri, raccogli i timbri e trova i 5 limoni di ogni borgo.</p>
        <p>È una versione di prova: può avere errori. Controlla orari e prezzi sui siti ufficiali. I tuoi progressi restano solo su questo dispositivo.</p>
        <button class="demo-si">Accetto, fammi entrare</button>
        <button class="demo-no">No, torno al sito</button>`;
    d.querySelector('.demo-si').onclick = () => {
        try { localStorage.setItem('f2g_demo_ok', '1'); } catch(e) {}
        location.href = './demo/';
    };
    d.querySelector('.demo-no').onclick = () => d.close();
    d.addEventListener('close', () => d.remove());
    return d;
}

/** Restituisce la chiave chicco_bubble_* in base all'ora locale */
function _getChiccoBubbleKeyByTime() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12)  return 'chicco_bubble_morning';
    if (h >= 12 && h < 18) return 'chicco_bubble_afternoon';
    return 'chicco_bubble_evening';
}

function _dismissChiccoBubble() {
    clearTimeout(window._chiccoBubbleTimer);
    const bubble = document.getElementById('chicco-bubble');
    if (!bubble || bubble.classList.contains('bubble-out')) return;
    bubble.classList.add('bubble-out');
    setTimeout(() => bubble.remove(), 350);
}

async function _loadChiccoLottie() {
    if (_chiccoLottieData) return _chiccoLottieData;
    try {
        const resp = await fetch(CHICCO_LOTTIE_URL);
        _chiccoLottieData = await resp.json();
        return _chiccoLottieData;
    } catch(e) {
        console.warn('[Chicco] Lottie load failed:', e);
        return null;
    }
}

// Chicco resta al suo posto e "parla": la Lottie gira su di lui (3 giri, poi
// torna l'immagine statica) e il meteo esce da un fumetto sopra di lui.
// Si chiude toccando Chicco, la X, fuori dal fumetto o con Esc.
function _chiccoOnOutside(e) {
    if (e.target.closest('#chicco-weather-bubble, #chicco-fab-wrap, #chicco-bubble')) return;
    window._closeChiccoCard();
}
// Nella curiosità niente emoji: le icone restano solo nel meteo
const _chiccoSenzaIcone = (t) => String(t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, '').replace(/\s{2,}/g, ' ').trim();
function _chiccoOnKey(e) { if (e.key === 'Escape') window._closeChiccoCard(); }

function _stopChiccoTalk() {
    if (_chiccoCardAnim) { try { _chiccoCardAnim.destroy(); } catch(e) {} _chiccoCardAnim = null; }
    document.getElementById('chicco-fab-lottie')?.remove();
    const img = document.getElementById('chicco-fab-static');
    if (img) img.style.visibility = '';
    document.getElementById('chicco-fab-wrap')?.classList.remove('chicco-talking');
}

window.toggleChicco = async function() {
    if (document.getElementById('chicco-weather-bubble')) { window._closeChiccoCard(); return; }

    _dismissChiccoBubble();
    window._haptic?.(10);

    const fabWrap = document.getElementById('chicco-fab-wrap');
    const fabBtn  = document.getElementById('chicco-fab-btn');
    fabWrap?.classList.add('chicco-talking');
    fabBtn?.setAttribute('aria-expanded', 'true');

    const bubble = document.createElement('div');
    bubble.id = 'chicco-weather-bubble';
    bubble.className = 'chicco-wbubble';
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    bubble.innerHTML = `
        <button class="chicco-wbubble-close" onclick="window._closeChiccoCard()" aria-label="${window.t?.('map_close') || 'Chiudi'}">
            <span class="material-icons">close</span>
        </button>
        <div id="chicco-wbubble-body" class="chicco-wbubble-body">
            <div class="chicco-wbubble-loading" aria-label="${window.t?.('loading') || 'Loading...'}"><span></span><span></span><span></span></div>
        </div>`;
    document.body.appendChild(bubble);

    // Il tocco che ha aperto il fumetto non deve chiuderlo subito
    setTimeout(() => {
        if (!document.getElementById('chicco-weather-bubble')) return;
        document.addEventListener('click', _chiccoOnOutside, true);
        document.addEventListener('keydown', _chiccoOnKey);
    }, 0);

    // Lottie su Chicco (se il movimento non è ridotto)
    const ridotto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const lottieData = ridotto ? null : await _loadChiccoLottie();
    if (lottieData && window.lottie && fabBtn && document.getElementById('chicco-weather-bubble')) {
        const box = document.createElement('div');
        box.id = 'chicco-fab-lottie';
        box.className = 'chicco-fab-lottie';
        fabBtn.appendChild(box);
        const img = document.getElementById('chicco-fab-static');
        if (img) img.style.visibility = 'hidden';
        _chiccoCardAnim = window.lottie.loadAnimation({
            container: box, renderer: 'svg', loop: true, autoplay: true, animationData: lottieData,
        });
        let giri = 0;
        _chiccoCardAnim.addEventListener('loopComplete', () => { if (++giri >= 3) _stopChiccoTalk(); });
    }

    // Meteo
    let html;
    try {
        const info = window.getChiccoRealTimeAdvice ? await window.getChiccoRealTimeAdvice() : { weather: '😴 ...', advice: '' };
        html = `<div class="chicco-wbubble-weather">${info.weather}</div>` +
               (info.advice ? `<div class="chicco-wbubble-advice">${_chiccoSenzaIcone(info.advice)}</div>` : '');
    } catch(e) {
        html = '<div class="chicco-wbubble-weather">Dati meteo non disponibili.</div>';
    }
    const bodyEl = document.getElementById('chicco-wbubble-body');
    if (bodyEl) bodyEl.innerHTML = html;
};

window._closeChiccoCard = function() {
    document.removeEventListener('click', _chiccoOnOutside, true);
    document.removeEventListener('keydown', _chiccoOnKey);
    _stopChiccoTalk();
    document.getElementById('chicco-fab-btn')?.setAttribute('aria-expanded', 'false');

    const bubble = document.getElementById('chicco-weather-bubble');
    if (!bubble) return;
    bubble.id = '';                       // un nuovo tocco può riaprire subito
    bubble.classList.add('bubble-out');
    setTimeout(() => bubble.remove(), 260);
};

// ───────────────────────────────────────────────────────────────────────
//  PANNELLO CAMBIO LINGUA (SECONDARIO)
//
//  Popup che appare dal pulsante lingua nella home page.
//  Mostra le 6 lingue disponibili con bandierina, nome e check sulla attiva.
//  Al tap su una lingua → changeLanguage() aggiorna tutto.
//
//  Dipendenze:
//    data-logic.js → window.AVAILABLE_LANGS, window.currentLang
//    Sezione 3     → changeLanguage()
// ───────────────────────────────────────────────────────────────────────
window._toggleBumpLangPanel = function() {
    if (document.getElementById('bump-lang-panel')) { window._closeBumpLangPanel(); return; }

    const panel = document.createElement('div');
    panel.id = 'bump-lang-panel';

    window.AVAILABLE_LANGS.forEach(function(l, i) {
        var isFirst  = i === 0;
        var isLast   = i === window.AVAILABLE_LANGS.length - 1;
        var isActive = l.code === window.currentLang;

        var btn = document.createElement('button');
        btn.style.cssText = 'width:100%;display:flex;align-items:center;gap:14px;padding:13px 20px;text-align:left;border:none;cursor:pointer;'
            + 'background:' + (isActive ? '#F6F2E7' : 'transparent') + ';'
            + '-webkit-tap-highlight-color:transparent;'
            + (isFirst ? 'border-radius:20px 20px 4px 4px;' : isLast ? 'border-radius:4px 4px 20px 20px;' : '');

        btn.addEventListener('mouseenter', function() { this.style.background = isActive ? '#F6F2E7' : '#f8fafc'; });
        btn.addEventListener('mouseleave', function() { this.style.background = isActive ? '#F6F2E7' : 'transparent'; });
        btn.addEventListener('click', (function(code) { return function() { changeLanguage(code); window._closeBumpLangPanel(); }; })(l.code));

        var flagSpan  = document.createElement('span');
        flagSpan.style.cssText = 'font-size:1.4rem;line-height:1;flex-shrink:0;';
        flagSpan.textContent   = l.flag;

        var labelSpan = document.createElement('span');
        labelSpan.style.cssText = 'font-size:0.85rem;font-weight:700;color:#264653;flex:1;';
        labelSpan.textContent   = l.label;

        btn.appendChild(flagSpan);
        btn.appendChild(labelSpan);

        if (isActive) {
            var check = document.createElement('span');
            check.className    = 'material-icons';
            check.style.cssText= 'color:#56786C;font-size:18px;flex-shrink:0;';
            check.textContent  = 'check_circle';
            btn.appendChild(check);
        }
        panel.appendChild(btn);
    });

    document.body.appendChild(panel);

    var backdrop = document.createElement('div');
    backdrop.id  = 'bump-lang-backdrop';
    backdrop.style.cssText = 'position:fixed;inset:0;z-index:9001;';
    backdrop.onclick = function() { window._closeBumpLangPanel(); };
    document.body.appendChild(backdrop);

    document.getElementById('bump-lang-trigger')?.setAttribute('aria-expanded', 'true');
};

window._closeBumpLangPanel = function() {
    var panel    = document.getElementById('bump-lang-panel');
    var backdrop = document.getElementById('bump-lang-backdrop');
    if (panel) {
        panel.style.cssText += ';transition:opacity 0.18s ease,transform 0.18s ease;opacity:0;transform:translateX(-50%) translateY(8px) scale(0.96);';
        setTimeout(function() { panel.parentNode?.removeChild(panel); }, 190);
    }
    backdrop?.parentNode?.removeChild(backdrop);
    document.getElementById('bump-lang-trigger')?.setAttribute('aria-expanded', 'false');
};

// ───────────────────────────────────────────────────────────────────────
//  PULL-TO-REFRESH (SECONDARIO)
//
//  Quando l'utente tira verso il basso dalla cima della pagina:
//    1. Appare una freccia animata con testo "Tira per aggiornare"
//    2. Se tira abbastanza (65px) e rilascia → ricarica i dati della tabella corrente
//    3. Invalida la cache filtri e ricarica dal database
//
//  Dipendenze:
//    data-logic.js → window.t() per i testi
//    Sezione 9     → loadTableData() per ricaricare i dati
// ───────────────────────────────────────────────────────────────────────
window._initPullToRefresh = function() {
    var container = document.getElementById('app-content');
    if (!container || container._ptrAttached) return;
    container._ptrAttached = true;

    if (!document.getElementById('ptr-indicator')) {
        var ptrEl = document.createElement('div');
        ptrEl.id = 'ptr-indicator';
        ptrEl.setAttribute('aria-hidden', 'true');
        ptrEl.style.cssText = [
            'position:fixed','top:0','left:0','right:0','height:0','overflow:hidden','z-index:9001',
            'display:flex','align-items:center','justify-content:center',
            'background:rgba(244,241,222,0.96)','backdrop-filter:blur(8px)','-webkit-backdrop-filter:blur(8px)',
            'transition:height 0.18s cubic-bezier(0.2,0.8,0.2,1)','pointer-events:none',
            'border-bottom:1px solid rgba(38,70,83,0.08)',
        ].join(';');
        ptrEl.innerHTML = '<div id="ptr-inner" style="opacity:0;transition:opacity 0.2s;display:flex;align-items:center;gap:8px;">'
            + '<span id="ptr-icon" class="material-icons" style="color:#264653;font-size:20px;transition:transform 0.3s ease;">arrow_downward</span>'
            + '<span id="ptr-label" style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:#264653;"></span>'
            + '</div>';
        document.body.appendChild(ptrEl);
    }

    var THRESHOLD = 65, MAX_PULL = 100, startY = 0, pulling = false, released = false;

    function ptrReset() {
        var el = document.getElementById('ptr-indicator'), inner = document.getElementById('ptr-inner'), icon = document.getElementById('ptr-icon');
        if (el)    el.style.height    = '0';
        if (inner) inner.style.opacity = '0';
        if (icon)  { icon.style.transform = ''; icon.textContent = 'arrow_downward'; icon.classList.remove('spin'); }
        pulling = false; released = false;
    }

    container.addEventListener('touchstart', function(e) {
        if (!released && container.scrollTop <= 0) { startY = e.touches[0].clientY; pulling = true; }
    }, { passive: true });

    container.addEventListener('touchmove', function(e) {
        if (!pulling || released) return;
        var dy = Math.max(0, e.touches[0].clientY - startY);
        if (dy <= 0 || container.scrollTop > 0) return;
        var el = document.getElementById('ptr-indicator'), inner = document.getElementById('ptr-inner'),
            icon = document.getElementById('ptr-icon'), label = document.getElementById('ptr-label');
        if (!el) return;
        el.style.height       = Math.min(dy * 0.55, 56) + 'px';
        if (inner) inner.style.opacity = String(Math.min((dy / MAX_PULL) * 2, 1));
        if (icon)  icon.style.transform= 'rotate(' + Math.min((dy / THRESHOLD) * 180, 180) + 'deg)';
        if (label) label.textContent   = dy >= THRESHOLD
            ? (window.t?.('ptr_release') || 'Rilascia per aggiornare')
            : (window.t?.('ptr_pull')    || 'Tira per aggiornare');
    }, { passive: true });

    container.addEventListener('touchend', function(e) {
        if (!pulling || released) return;
        var dy = Math.max(0, e.changedTouches[0].clientY - startY);
        pulling = false;
        if (dy >= THRESHOLD) {
            released = true;
            var icon = document.getElementById('ptr-icon'), label = document.getElementById('ptr-label');
            if (icon)  { icon.textContent = 'refresh'; icon.classList.add('spin'); icon.style.transform = ''; }
            if (label) label.textContent = window.t?.('ptr_loading') || 'Aggiornamento...';
            setTimeout(function() {
                var table = window.currentActiveTable;
                if (table && window.appCache) {
                    delete window.appCache[table];
                    window._invalidateUniqueValCache();   // ← invalida cache filtri
                    loadTableData(table, null);
                } else if (window.currentViewName === 'servizi') {
                    renderServicesGrid();
                }
                setTimeout(ptrReset, 600);
            }, 700);
        } else {
            ptrReset();
        }
    }, { passive: true });
};

// ═══════════════════════════════════════════════════════════════════════════
//  SEZIONE 15 — TRASPORTI: BUS, TRAGHETTI, TRENI (SECONDARIO)
//
//  Queste funzioni gestiscono la ricerca orari per i 3 mezzi di trasporto.
//  Sono chiamate dai modali in ui-modal-contents.js (sezione transport).
//
//  BUS:
//    initBusMap()         → Crea la mappa Leaflet con le fermate (marker cliccabili)
//    setBusStop()         → Imposta partenza/arrivo quando l'utente clicca un marker
//    handleBusSelectionChange() → Aggiorna le destinazioni disponibili
//    eseguiRicercaBus()   → Chiama la RPC Supabase 'trova_bus' e mostra i risultati
//
//  TRAGHETTI:
//    eseguiRicercaTraghetto() → Chiama la RPC 'next_departures'
//                               Caso speciale: Corniglia non ha molo → messaggio ad hoc
//
//  TRENI:
//    apriTrenitalia()     → Apre il sito Trenitalia in un nuovo tab
//
//  Dipendenze:
//    data-logic.js         → window.supabaseClient (RPC calls), window.t(),
//                            isItalianHoliday() per badge feriale/festivo
//    Leaflet.js (CDN)      → L.map, L.marker per la mappa bus
//    ui-modal-contents.js  → genera l'HTML dei form di ricerca
//    Sezione 13            → GPS per auto-localizzazione sulla mappa bus
// ═══════════════════════════════════════════════════════════════════════════
window.initBusMap = function(fermate) {
    const mapContainer = document.getElementById('bus-map');
    if (!mapContainer) return;
    window.currentBusMap?.remove();
    window.currentBusMap = null;

    const map = L.map('bus-map', { zoomControl: false }).setView([44.1000, 9.7385], 13);
    window.currentBusMap = map;

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>', maxZoom: 19,
    }).addTo(map);

    const busIcon = L.divIcon({
        className: '',
        html: `<div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#E9C46A,#F4A261);border:2.5px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1;">🚌</div>`,
        iconSize: [28,28], iconAnchor: [14,14], popupAnchor: [0,-16],
    });

    const markersGroup  = new L.FeatureGroup();
    const labelPartenza = window.t('departure') || 'Partenza';
    const labelArrivo   = window.t('arrival')   || 'Arrivo';

    fermate.forEach(f => {
        if (!f.LAT || !f.LONG) return;
        const marker = L.marker([f.LAT, f.LONG], { icon: busIcon })
            .bindPopup(`
            <div style="text-align:center;min-width:160px;font-family:inherit;">
                <div style="font-weight:800;font-size:0.9rem;color:#1e293b;margin-bottom:10px;line-height:1.2;">${f.NOME_FERMATA}</div>
                <div style="display:flex;gap:6px;justify-content:center;">
                    <button onclick="setBusStop('partenza','${f.ID}')"
                        style="flex:1;background:#16a34a;color:white;border:none;padding:7px 8px;border-radius:8px;cursor:pointer;font-size:0.7rem;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;">↑ ${labelPartenza}</button>
                    <button onclick="setBusStop('arrivo','${f.ID}')"
                        style="flex:1;background:#dc2626;color:white;border:none;padding:7px 8px;border-radius:8px;cursor:pointer;font-size:0.7rem;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;">↓ ${labelArrivo}</button>
                </div>
            </div>`);
        markersGroup.addLayer(marker);
    });
    map.addLayer(markersGroup);

    window._busGeoMarker = null;
    setTimeout(() => {
        map.invalidateSize();
        window._requestGeoPermission(() => {
            window.GeoTracker.start('bus', ({ lat, lng, accuracy, isFirst }) => {
                window._busGeoMarker && map.removeLayer(window._busGeoMarker);
                const userIcon = L.divIcon({
                    className: '',
                    html: `<div style="position:relative;width:20px;height:20px;">
                        <div style="position:absolute;inset:0;border-radius:50%;background:rgba(59,130,246,0.22);animation:geoPulse 1.8s ease-out infinite;"></div>
                        <div style="position:absolute;inset:4px;border-radius:50%;background:#3b82f6;border:2px solid white;box-shadow:0 2px 6px rgba(59,130,246,0.55);"></div>
                        <style>@keyframes geoPulse{0%{transform:scale(1);opacity:.6}70%{transform:scale(2.5);opacity:0}100%{opacity:0}}</style>
                    </div>`,
                    iconSize: [20,20], iconAnchor: [10,10],
                });
                window._busGeoMarker = L.marker([lat, lng], { icon: userIcon, zIndexOffset: 1000 })
                    .addTo(map)
                    .bindPopup(`<div style="font-weight:700;font-size:0.85rem;color:#1e293b;">📍 Sei qui</div>`);
                if (isFirst && lat > 43.9 && lat < 44.3 && lng > 9.5 && lng < 10.0) {
                    map.setView([lat, lng], 14, { animate: true });
                }
            });
        });
    }, 250);
};

window.setBusStop = function(type, value) {
    const selectId = type === 'partenza' ? 'selPartenza' : 'selArrivo';
    const select   = document.getElementById(selectId);
    if (select) {
        select.value = value;
        window.flashInputFeedback(selectId);
        window.handleBusSelectionChange(type);
        window.currentBusMap?.closePopup();
    }
};

window.toggleBusMap = function() {
    const container = document.getElementById('bus-map-wrapper');
    const btn       = document.getElementById('btn-bus-map-toggle');
    if (!container) return;
    const isHidden = container.classList.contains('hidden');
    container.classList.toggle('hidden', !isHidden);
    if (btn) {
        if (isHidden) {
            btn.classList.add('bg-indigo-500','text-white','border-transparent');
            btn.classList.remove('bg-indigo-50','text-indigo-500','border-indigo-100');
            btn.innerHTML = '<span class="material-icons text-lg">expand_less</span>';
            setTimeout(() => window.currentBusMap?.invalidateSize(), 100);
        } else {
            btn.classList.remove('bg-indigo-500','text-white','border-transparent');
            btn.classList.add('bg-indigo-50','text-indigo-500','border-indigo-100');
            btn.innerHTML = '<span class="material-icons text-lg">map</span>';
        }
    }
};


// ─────────────────────────────────────────────────────────────────────────
//  GEOTRACKER — Pub/Sub singleton (unico watchPosition condiviso)
// ─────────────────────────────────────────────────────────────────────────
window.GeoTracker = (function() {
    let _watchId  = null;
    let _lastPos  = null;
    let _smoothed = null;
    const _subs   = {};

    function _smooth(rawLat, rawLng, accuracy) {
        const clampedAcc = Math.max(accuracy || 50, 1);
        const alpha      = Math.min(1.0, Math.max(0.05, 20 / clampedAcc));
        if (!_smoothed) {
            _smoothed = { lat: rawLat, lng: rawLng };
        } else {
            _smoothed.lat = _smoothed.lat * (1 - alpha) + rawLat * alpha;
            _smoothed.lng = _smoothed.lng * (1 - alpha) + rawLng * alpha;
        }
        return { lat: _smoothed.lat, lng: _smoothed.lng, accuracy: clampedAcc, alpha };
    }

    function _ensureWatch() {
        if (_watchId != null || !navigator.geolocation) return;
        _watchId = navigator.geolocation.watchPosition(
            (pos) => {
                _dismissGeoBanner?.();
                const s           = _smooth(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
                const isFirstGlobal = !_lastPos;
                _lastPos = { ...s };
                if (isFirstGlobal) {
                    try { localStorage.setItem('f2g_geo_granted', 'true'); } catch(e) {}
                }
                Object.keys(_subs).forEach(name => {
                    try {
                        const sub = _subs[name];
                        if (sub) { sub.cb({ ...s, isFirst: sub.first }); sub.first = false; }
                    } catch(e) { console.warn(`GeoTracker[${name}]:`, e); }
                });
            },
            (err) => {
                _dismissGeoBanner?.();
                console.warn(`GeoTracker error (${err.code}): ${err.message}`);
                if (err.code === 1) { try { localStorage.removeItem('f2g_geo_granted'); } catch(e) {} }
                Object.keys(_subs).forEach(name => {
                    try { _subs[name]?.onError?.(err); } catch(e) {}
                });
            },
            { enableHighAccuracy: true, maximumAge: 60000, timeout: 15000 }
        );
    }

    function _maybeStopWatch() {
        if (Object.keys(_subs).length > 0 || _watchId == null) return;
        navigator.geolocation.clearWatch(_watchId);
        _watchId = null;
    }

    return {
        start(name, onUpdate, onError) {
            if (!navigator.geolocation) return;
            if (_subs[name]) delete _subs[name];
            _subs[name] = { cb: onUpdate, onError: onError || null, first: true };
            if (_lastPos) {
                try { onUpdate({ ..._lastPos, isFirst: true }); _subs[name].first = false; } catch(e) {}
            }
            _ensureWatch();
        },
        stop(name)  { delete _subs[name]; _maybeStopWatch(); },
        stopAll()   {
            Object.keys(_subs).forEach(name => delete _subs[name]);
            if (_watchId != null) { navigator.geolocation.clearWatch(_watchId); _watchId = null; }
            _lastPos = null; _smoothed = null;
        },
        _isTracking(name) { return _subs[name] != null; },
        getLastPos()      { return _lastPos ? { ..._lastPos } : null; },
    };
})();

// Legacy shims (retrocompatibilità)
window.startBusGeoWatch  = (cb) => window.GeoTracker.start('bus', p => cb({ coords: { latitude: p.lat, longitude: p.lng, accuracy: p.accuracy } }));
window.stopBusGeoWatch   = ()   => window.GeoTracker.stop('bus');
window.getCachedPosition = (cb) => {
    const cached = window.GeoTracker.getLastPos();
    if (cached) { cb({ coords: { latitude: cached.lat, longitude: cached.lng, accuracy: cached.accuracy } }); return; }
    window.GeoTracker.start('_once', p => { window.GeoTracker.stop('_once'); cb({ coords: { latitude: p.lat, longitude: p.lng, accuracy: p.accuracy } }); });
};

// ─────────────────────────────────────────────────────────────────────────
//  BUS STOPS + SELECTION HANDLERS
// ─────────────────────────────────────────────────────────────────────────
window.loadAllStops = async function() {
    const selPart = document.getElementById('selPartenza');
    const selArr  = document.getElementById('selArrivo');
    if (!selPart || !selArr) return;

    if (!window.cachedStops) {
        const { data, error } = await window.supabaseClient
            .from('Fermate_bus').select('ID, NOME_FERMATA, LAT, LONG').order('NOME_FERMATA', { ascending: true });
        if (error) { console.error('Errore fermate:', error); return; }
        window.cachedStops = data;
    }

    if (!window._busConnMap) {
        selPart.innerHTML = `<option value="" disabled selected>⏳ Caricamento orari...</option>`;
        selPart.disabled  = true;
        // Corse in vigore oggi per ogni fermata (una riga per fermata, niente limite delle 1000 righe)
        const { data: conn, error: errConn } = await window.supabaseClient.rpc('fermate_collegate', { p_data: window._oggiISO() });
        if (!errConn && conn) {
            window._busConnMap = new Map(conn.map(r => [r.id_fermata, new Set(r.corse)]));
        }
        selPart.disabled = false;
    }

    const allOpts = window.cachedStops.map(f => `<option value="${f.ID}">${f.NOME_FERMATA}</option>`).join('');
    selPart.innerHTML = `<option value="" selected>${window.t('select_start')}</option>` + allOpts;
    selArr.innerHTML  = `<option value="" selected>${window.t('select_placeholder')}</option>`;
    selArr.disabled   = false;

    window.initBusMap?.(window.cachedStops);
};

window.handleBusSelectionChange = function(source) {
    const selPart = document.getElementById('selPartenza');
    const selArr  = document.getElementById('selArrivo');
    if (!selPart || !selArr || !window.cachedStops || source === 'arrivo') return;

    window.flashInputFeedback?.('selPartenza');
    const prevArrivo = selArr.value;
    const allOpts    = window.cachedStops
        .sort((a, b) => a.NOME_FERMATA.localeCompare(b.NOME_FERMATA))
        .map(f => `<option value="${f.ID}">${f.NOME_FERMATA}</option>`).join('');
    selArr.innerHTML = `<option value="" selected>${window.t('select_placeholder')}</option>` + allOpts;
    if (prevArrivo) selArr.value = prevArrivo;
};

window.handleFerrySelectionChange = function(source) {
    const selPart = document.getElementById('selPartenzaFerry');
    const selArr  = document.getElementById('selArrivoFerry');
    const stops   = window.FERRY_STOPS || [];
    if (!stops.length || source === 'arrivo' || !selPart || !selArr) return;

    window.flashInputFeedback?.('selPartenzaFerry');
    const selectedVal = selPart.value;
    const prevArrivo  = selArr.value;

    if (!selectedVal) {
        selArr.innerHTML = `<option value="" disabled selected>${window.t('select_placeholder')}</option>` +
            stops.map(s => `<option value="${s.id}">${s.label}</option>`).join('');
        selArr.disabled = false;
        return;
    }

    const validStops = stops.filter(s => s.id !== selectedVal);
    selArr.innerHTML = `<option value="" disabled selected>${window.t('select_arrival_placeholder')}</option>` +
        validStops.map(s => `<option value="${s.id}">${s.label}</option>`).join('');
    selArr.disabled = false;
    selArr.value    = (prevArrivo && validStops.some(s => s.id === prevArrivo)) ? prevArrivo : '';
};

window.flashInputFeedback = function(elementId) {
    const el = document.getElementById(elementId);
    const wrapper = el?.parentElement?.parentElement;
    if (!wrapper) return;
    wrapper.classList.add('bg-slate-100', 'rounded-lg');
    setTimeout(() => wrapper.classList.remove('bg-slate-100', 'rounded-lg'), 300);
};

// ─────────────────────────────────────────────────────────────────────────
//  TRANSPORT SEARCH (bus + traghetto)
// ─────────────────────────────────────────────────────────────────────────
// Sentieri: avviso invernale da novembre a marzo (si ripete ogni anno)
window._isTrailWinter = function() { const m = new Date().getMonth(); return m >= 10 || m <= 2; };

// Riquadro in testa alla lista Sentieri: il sito non segue le chiusure, link allo stato ufficiale del Parco
window._trailNoticeHtml = function() {
    const winter = window._isTrailWinter() ? `<p class="font-semibold leading-snug text-ink mb-1">${window.t('trail_notice_winter')}</p>` : '';
    return `<aside class="mb-5 rounded-2xl border border-terra/25 bg-white p-4 shadow-card md:flex md:items-center md:gap-4">
        <div class="flex items-start gap-3 md:flex-1">
            <span class="w-10 h-10 shrink-0 rounded-full bg-terra/10 text-terra flex items-center justify-center"><span class="material-icons text-xl" aria-hidden="true">warning_amber</span></span>
            <div class="min-w-0">${winter}<p class="text-sm leading-relaxed text-ink/70">${window.t('trail_notice')}</p></div>
        </div>
        <a href="https://www.parconazionale5terre.it/rete-sentieristica.php" target="_blank" rel="noopener"
           class="mt-3 ml-[52px] md:m-0 shrink-0 inline-flex items-center gap-1.5 min-h-[44px] rounded-full bg-terra px-4 py-2 text-sm font-semibold text-white">${window.t('trail_notice_link')}<span class="material-icons text-base" aria-hidden="true">open_in_new</span></a>
    </aside>`;
};

// Battelli: la data è fuori da tutti i periodi di servizio caricati (ferry_validity_periods)?
window._ferryPeriods = null;
window._isFerryOutOfSeason = async function(isoDate) {
    if (!window._ferryPeriods) {
        const { data, error } = await window.supabaseClient.from('ferry_validity_periods').select('start_date, end_date, extra_dates');
        if (error || !data) return false;
        window._ferryPeriods = data;
    }
    return !window._ferryPeriods.some(p =>
        (isoDate >= p.start_date && isoDate <= p.end_date) || (p.extra_dates || []).includes(isoDate));
};

// Data di oggi in formato YYYY-MM-DD (ora locale, non UTC)
window._oggiISO = function() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

window.eseguiRicercaBus = async function() {
    const selPartenza = document.getElementById('selPartenza');
    const selArrivo   = document.getElementById('selArrivo');
    const selData     = document.getElementById('selData');
    const selOra      = document.getElementById('selOra');
    const nextCard    = document.getElementById('nextBusCard');
    const list        = document.getElementById('otherBusList');
    const resultsContainer = document.getElementById('busResultsContainer');
    if (!selPartenza || !selArrivo || !selData || !selOra) return;

    const partenzaId = parseInt(selPartenza.value);
    const arrivoId   = parseInt(selArrivo.value);
    if (!partenzaId || !arrivoId) return;

    const [y, m, d]  = selData.value.split('-').map(Number);
    const dateObj    = new Date(y, m - 1, d);
    const isFestivo  = typeof isItalianHoliday === 'function' ? isItalianHoliday(dateObj) : dateObj.getDay() === 0;
    const dayBadge   = `<span class="bg-white/20 backdrop-blur px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider text-white border border-white/20">${isFestivo ? window.t('badge_holiday') : window.t('badge_weekday')}</span>`;

    resultsContainer.style.display = 'block';
    nextCard.innerHTML = `<div class="flex flex-col items-center justify-center py-8"><span class="material-icons spin text-3xl mb-2 opacity-80">sync</span><span class="text-sm font-bold uppercase tracking-widest opacity-80">${window.t('loading')}</span></div>`;
    list.innerHTML = '';
    setTimeout(() => resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

    // trova_bus_v2: usa solo le corse valide nella data scelta (colonne VALIDO_DAL / VALIDO_AL di Corse_bus)
    const { data, error } = await window.supabaseClient.rpc('trova_bus_v2', {
        p_partenza_id: partenzaId, p_arrivo_id: arrivoId, p_orario_min: selOra.value, p_is_festivo: isFestivo,
        p_data: selData.value,
    });

    if (error || !data?.length) {
        nextCard.innerHTML = `<div class="text-center py-6 text-white"><div class="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 backdrop-blur-sm border border-white/30"><span class="material-icons text-3xl">event_busy</span></div><strong class="block text-xl mb-1">${window.t('bus_not_found')}</strong><div class="opacity-80 text-sm mb-4">${window.t('bus_try_change')}</div>${dayBadge}</div>`;
        return;
    }

    const primo      = data[0];
    const successivi = data.slice(1);

    nextCard.innerHTML = `<div class="flex justify-between items-start mb-6"><span class="text-[11px] font-bold uppercase tracking-widest text-white/80 border border-white/20 px-2 py-1 rounded-lg bg-black/5">${window.t('next_departure')}</span>${dayBadge}</div><div class="flex items-end justify-between relative z-10"><div><div class="text-6xl font-serif font-bold text-white leading-none tracking-tight drop-shadow-md mb-1">${primo.ora_partenza.slice(0,5)}</div><div class="text-sm font-bold text-amber-100 uppercase tracking-widest pl-1">${window.t('departure')}</div></div><div class="text-right pb-1"><div class="text-2xl font-bold text-white/90 leading-none">${primo.ora_arrivo.slice(0,5)}</div><div class="text-[11px] font-bold text-amber-100 uppercase tracking-widest opacity-80">${window.t('arrival')}</div></div></div><div class="mt-6 pt-4 border-t border-white/20 flex items-center justify-between"><div class="flex items-center gap-2"><span class="material-icons text-white/80 text-sm">directions_bus</span><span class="text-xs font-bold text-white uppercase tracking-wide">${primo.nome_linea || 'Bus ATC'}</span></div><span class="material-icons text-white/40 rotate-180">arrow_back</span></div><span class="material-icons absolute -right-4 -bottom-8 text-[140px] text-white opacity-10 rotate-12 pointer-events-none">directions_bus</span>`;

    list.innerHTML = successivi.length === 0
        ? `<div class="text-center text-slate-400 text-xs py-4 font-bold uppercase tracking-widest">${window.t('no_runs_today')}</div>`
        : successivi.map(b => `<div class="group flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 transition-all hover:bg-white hover:shadow-md hover:border-amber-100 cursor-default"><div class="flex items-center gap-4"><div class="flex flex-col"><span class="text-xl font-bold text-slate-700 leading-none group-hover:text-amber-600 transition-colors">${b.ora_partenza.slice(0,5)}</span><span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-1">${window.t('departure')}</span></div><span class="material-icons text-slate-400 text-sm opacity-40">arrow_forward</span><div class="flex flex-col"><span class="text-lg font-bold text-slate-500 leading-none">${b.ora_arrivo.slice(0,5)}</span><span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-1">${window.t('arrival')}</span></div></div><div class="bg-white px-3 py-1.5 rounded-xl border border-slate-100 shadow-sm group-hover:bg-amber-50 group-hover:border-amber-100 transition-colors"><span class="text-[11px] font-bold uppercase tracking-widest text-slate-400 group-hover:text-amber-600">Bus</span></div></div>`).join('');
};

window.eseguiRicercaTraghetto = async function() {
    const selPart = document.getElementById('selPartenzaFerry');
    const selArr  = document.getElementById('selArrivoFerry');
    const selData = document.getElementById('selDataFerry');
    const selOra  = document.getElementById('selOraFerry');
    const resultsContainer = document.getElementById('ferryResultsContainer');
    const nextCard         = document.getElementById('nextFerryCard');
    const list             = document.getElementById('otherFerryList');
    if (!selPart.value || !selArr.value || !selOra.value) return;

    // ── Caso 1: Corniglia non ha un molo ──
    // Check client-side, zero latenza — il turista capisce subito perché.
    if (selPart.value === 'corniglia' || selArr.value === 'corniglia') {
        resultsContainer.style.display = 'block';
        list.innerHTML = '';
        nextCard.innerHTML = `<div class="text-center py-6 text-white">
            <div class="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 backdrop-blur-sm border border-white/30">
                <span class="material-icons text-3xl">location_off</span>
            </div>
            <strong class="block text-xl mb-1">Corniglia</strong>
            <div class="opacity-90 text-sm px-4 leading-relaxed">${window.t('ferry_no_corniglia')}</div>
        </div>`;
        setTimeout(() => resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
        return;
    }

    resultsContainer.style.display = 'block';
    nextCard.innerHTML = `<div class="flex flex-col items-center justify-center py-8"><span class="material-icons spin text-3xl mb-2 opacity-80">sync</span><span class="text-sm font-bold uppercase tracking-widest opacity-80">${window.t('loading')}</span></div>`;
    list.innerHTML = '';
    setTimeout(() => resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

    // Chiama la RPC next_departures (nuova struttura DB normalizzata)
    const { data, error } = await window.supabaseClient.rpc('next_departures', {
        from_stop:   selPart.value,
        to_stop:     selArr.value,
        check_date:  selData.value,
        check_time:  selOra.value + ':00',   // TIME vuole hh:mm:ss
        max_results: 10
    });

    if (error || !data?.length) {
        // ── Caso 2: fuori stagione — nessun periodo di servizio copre la data ──
        if (await window._isFerryOutOfSeason(selData.value)) {
            nextCard.innerHTML = `<div class="text-center py-6 text-white">
                <div class="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 backdrop-blur-sm border border-white/30">
                    <span class="material-icons text-3xl">ac_unit</span>
                </div>
                <div class="opacity-90 text-sm px-4 leading-relaxed">${window.t('ferry_winter')}</div>
            </div>`;
            return;
        }
        // ── Caso 3: diagnostica — la fermata è servita oggi? ──
        // Rifacciamo la query con orario 00:00 per capire se esistono
        // corse in QUALUNQUE momento della giornata per questa tratta.
        const { data: allDay } = await window.supabaseClient.rpc('next_departures', {
            from_stop:   selPart.value,
            to_stop:     selArr.value,
            check_date:  selData.value,
            check_time:  '00:00:00',
            max_results: 1
        });
        const stopNotServed = !allDay || allDay.length === 0;
        const errIcon = stopNotServed ? 'event_busy' : 'directions_boat';
        const errMsg  = stopNotServed
            ? window.t('ferry_stop_not_served')
            : window.t('bus_try_change');

        nextCard.innerHTML = `<div class="text-center py-6 text-white">
            <div class="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 backdrop-blur-sm border border-white/30">
                <span class="material-icons text-3xl">${errIcon}</span>
            </div>
            <strong class="block text-xl mb-1">${window.t('bus_not_found')}</strong>
            <div class="opacity-90 text-sm px-4 leading-relaxed">${errMsg}</div>
        </div>`;
        return;
    }

    const primo      = data[0];
    const successivi = data.slice(1);
    const fmtTime    = t => (t || '').slice(0, 5);  // "09:35:00" → "09:35"

    nextCard.innerHTML = `<div class="flex justify-between items-start mb-6"><span class="text-[11px] font-bold uppercase tracking-widest text-white/80 border border-white/20 px-2 py-1 rounded-lg bg-black/5">${window.t('next_departure')}</span><span></span></div><div class="flex items-end justify-between relative z-10"><div><div class="text-6xl font-serif font-bold text-white leading-none tracking-tight drop-shadow-md mb-1">${fmtTime(primo.departure_time)}</div><div class="text-sm font-bold text-cyan-100 uppercase tracking-widest pl-1">${window.t('departure')}</div></div><div class="text-right pb-1"><div class="text-2xl font-bold text-white/90 leading-none">${fmtTime(primo.arrival_time)}</div><div class="text-[11px] font-bold text-cyan-100 uppercase tracking-widest opacity-80">${window.t('arrival')}</div></div></div><div class="mt-6 pt-4 border-t border-white/20 flex items-center justify-between"><div class="flex items-center gap-2"><span class="material-icons text-white/80 text-sm">explore</span><span class="text-xs font-bold text-white uppercase tracking-wide">${primo.route_name_it || ''}</span></div></div><span class="material-icons absolute -right-6 -bottom-6 text-[140px] text-white opacity-10 rotate-[-10deg] pointer-events-none">sailing</span>`;

    list.innerHTML = successivi.length === 0
        ? `<div class="text-center text-slate-400 text-xs py-4 font-bold uppercase tracking-widest">${window.t('last_run_day')}</div>`
        : successivi.map(run => `<div class="group flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 transition-all hover:bg-white hover:shadow-md hover:border-cyan-100 cursor-default"><div class="flex items-center gap-4"><div class="flex flex-col"><span class="text-xl font-bold text-slate-700 leading-none group-hover:text-cyan-600 transition-colors">${fmtTime(run.departure_time)}</span><span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-1">${window.t('departure')}</span></div><span class="material-icons text-slate-400 text-sm opacity-40">arrow_forward</span><div class="flex flex-col"><span class="text-lg font-bold text-slate-500 leading-none">${fmtTime(run.arrival_time)}</span><span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-1">${window.t('arrival')}</span></div></div><div class="bg-white px-3 py-1.5 rounded-xl border border-slate-100 shadow-sm group-hover:bg-cyan-50 group-hover:border-cyan-100 transition-colors"><span class="text-[11px] font-bold uppercase tracking-widest text-slate-400 group-hover:text-cyan-600">Ferry</span></div></div>`).join('');
};

window.apriTrenitalia = function() { window.open('https://www.trenitalia.com', '_blank'); }; 