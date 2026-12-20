// ═══════════════════════════════════════════════════════════════════════════
//  ui-map.js — MAPPA INTERATTIVA FULLSCREEN (PRIMARIO)
//
//  La vista "Mappa" dell'app: una mappa Leaflet fullscreen con tutti i punti
//  di interesse delle Cinque Terre (spiagge, attrazioni) come marker colorati.
//
//  FUNZIONALITÀ:
//    - Marker categorizzati per tipo (spiaggia=blu, attrazione=verde)
//    - Filtri per borgo (5 pill in alto) e categoria (spiaggia/attrazione)
//    - Cluster automatico dei marker vicini
//    - Popup card al tap su un marker (con bottone "Dettagli" → apre modale)
//    - Posizione GPS dell'utente (cerchio blu pulsante)
//    - Chicco mascotte anche sulla mappa
//    - Fly-to automatico quando si arriva dalla card di un luogo specifico
//    - Bottone "indietro" per tornare alla vista precedente
//
//  ARCHITETTURA:
//    renderMappaInterattiva() → crea il contenitore fullscreen fixed
//    _initMap()               → inizializza Leaflet, carica dati da Supabase (tabella Luoghi_mappa)
//    _renderMarkers()         → crea i marker filtrati
//    _buildPopupCard()        → genera l'HTML del popup al tap
//    _updateFilterUI()        → aggiorna i contatori nei filtri
//
//  DIPENDENZE:
//    data-logic.js → window.supabaseClient (tabella Luoghi_mappa),
//                    window.t(), window.dbCol(), window.getSmartUrl()
//    app.js        → window.mapGoBack() per il bottone indietro
//    app.js        → window._mapFlyToTarget per il fly-to da una card
//    app.js        → GeoTracker per la posizione GPS
//    ui-modal.js   → openModal() per aprire i dettagli dal popup
//    Leaflet.js    → L.map, L.marker, L.tileLayer (CDN)
//
//  USATO DA:
//    app.js → _VIEW_RENDERERS.mappa chiama window.renderMappaInterattiva()
// ═══════════════════════════════════════════════════════════════════════════

// ───────────────────────────────────────────────────────────────────────
//  CONFIGURAZIONE MAPPA
//  Coordinate dei 5 borghi, zoom iniziale, categorie con colori/icone
// ───────────────────────────────────────────────────────────────────────
const MAP_CENTER    = [44.1030, 9.7290];
const MAP_ZOOM      = 13;
const BORGHI_ORDER  = ["Riomaggiore","Manarola","Corniglia","Vernazza","Monterosso"];
const BORGHI_COORDS = {
    Riomaggiore: [44.0998, 9.7381],
    Manarola:    [44.1069, 9.7283],
    Corniglia:   [44.1209, 9.7146],
    Vernazza:    [44.1351, 9.6843],
    Monterosso:  [44.1460, 9.6551],
};
const BORGHI_BOUNDS = {
    Riomaggiore: [[44.094, 9.730], [44.106, 9.746]],
    Manarola:    [[44.100, 9.720], [44.114, 9.736]],
    Corniglia:   [[44.114, 9.705], [44.128, 9.724]],
    Vernazza:    [[44.128, 9.675], [44.143, 9.694]],
    Monterosso:  [[44.138, 9.645], [44.155, 9.665]],
};

const CATEGORIE = {
    spiaggia:   { icon:"beach_access",   get label() { return window.t("menu_beach"); }, color:"#0369A1", pill:"bg-sky-100 text-sky-700 border-sky-200",            markerBg:"#EFF6FF", markerBorder:"#38BDF8" },
    attrazione: { icon:"account_balance",get label() { return window.t("menu_monu"); }, color:"#15803D", pill:"bg-emerald-100 text-emerald-700 border-emerald-200", markerBg:"#ECFDF5", markerBorder:"#34D399" },
    ristorante: { icon:"restaurant",     get label() { return window.t("menu_rest"); }, color:"#B45309", pill:"bg-amber-100 text-amber-700 border-amber-200",       markerBg:"#FFFBEB", markerBorder:"#FBBF24" },
    sentiero:   { icon:"hiking",         get label() { return window.t("menu_trail"); }, color:"#6D28D9", pill:"bg-violet-100 text-violet-700 border-violet-200",    markerBg:"#F5F3FF", markerBorder:"#A78BFA" },
};

const BORGHI_COLORS = {
    Riomaggiore:"#E76F51", Manarola:"#2A9D8F",
    Corniglia:"#C9A600",   Vernazza:"#264653", Monterosso:"#606C38"
};

// Mock data (fallback se Supabase non risponde)
const MOCK_DATA = [
    { id:1,  nome:"Spiaggia Fegina",        borgo:"Monterosso",  categoria:"spiaggia",   lat:44.1490, lon:9.6520, descrizione:"La spiaggia più grande delle Cinque Terre." },
    { id:2,  nome:"Spiaggia di Corniglia",  borgo:"Corniglia",   categoria:"spiaggia",   lat:44.1150, lon:9.7200, descrizione:"Spiaggia di ciottoli, acque cristalline." },
    { id:3,  nome:"Torre Aurora",           borgo:"Vernazza",    categoria:"attrazione", lat:44.1358, lon:9.6840, descrizione:"Torre medievale con vista sul golfo." },
    { id:4,  nome:"Via dell'Amore",         borgo:"Riomaggiore", categoria:"attrazione", lat:44.1010, lon:9.7370, descrizione:"Il sentiero romantico tra Riomaggiore e Manarola." },
    { id:5,  nome:"Punta Bonfiglio",        borgo:"Manarola",    categoria:"attrazione", lat:44.1060, lon:9.7270, descrizione:"Terrazza panoramica, tramonto imperdibile." },
    { id:6,  nome:"Spiaggia Guvano",        borgo:"Corniglia",   categoria:"spiaggia",   lat:44.1180, lon:9.7130, descrizione:"Spiaggia selvaggia, acque turchesi." },
];

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------
(function injectMapStyles() {
    if (document.getElementById('map-custom-styles')) return;
    const s = document.createElement('style');
    s.id = 'map-custom-styles';
    s.textContent = `
        #map-leaflet .leaflet-control-attribution { display:none !important; }
        /* ── Geometria ──
           --map-head: altezza dell'intestazione · --map-lift: spazio occupato in basso
           da lista o scheda. Li aggiorna _mapLayout(). Da 1024px la lista è una colonna. */
        #mappa-root { --map-head:150px; --map-lift:84px; --map-col:400px; }
        #map-leaflet { position:absolute; inset:0; z-index:100; }
        #map-header {
            position:absolute; z-index:600; left:12px; right:12px;
            top:max(12px, env(safe-area-inset-top));
            background:rgba(255,255,255,0.92);
            backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px);
            border-radius:20px; padding:12px;
            box-shadow:0 12px 32px -12px rgba(38,49,59,0.35);
        }

        /* ── Marker dot compatto (stile Apple Maps) ──
           Cerchio colorato con icona categoria. Nessun testo sulla mappa
           per evitare sovrapposizione con i label delle vie.
           Al tap → detail card in basso con tutte le info. */
        .map-dot-marker {
            width:30px; height:30px; border-radius:50%;
            display:flex; align-items:center; justify-content:center;
            border:2.5px solid white;
            box-shadow:0 2px 8px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.06);
            cursor:pointer;
            transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s ease;
        }
        .map-dot-marker:hover, .map-dot-marker:active {
            transform:scale(1.25);
            box-shadow:0 4px 16px rgba(0,0,0,0.3), 0 0 0 2px rgba(255,255,255,0.8);
        }
        .map-dot-marker { position:relative; }
        .map-dot-marker .map-dot-fav {
            position:absolute; top:-7px; right:-7px; width:16px; height:16px; border-radius:50%;
            background:white; color:#E11D48 !important; font-size:11px !important; line-height:16px !important;
            text-align:center; box-shadow:0 1px 3px rgba(0,0,0,.35);
        }
        .map-dot-marker .material-icons {
            font-size:14px; color:white; line-height:1;
            filter:drop-shadow(0 1px 1px rgba(0,0,0,0.2));
        }

        /* ── Chip scroll containers — lock vertical scroll ── */
        .chip-scroll-row {
            display:flex; gap:8px;
            overflow-x:auto; overflow-y:hidden;
            -webkit-overflow-scrolling:touch;
            touch-action: pan-x;          /* BLOCCA scroll verticale sulle chip */
            overscroll-behavior-x: contain; /* non propaga alla mappa */
            scrollbar-width:none;
            margin:0 -12px; padding:0 12px;
            /* Dissolvenza a destra: fa capire che si scorre */
            mask-image: linear-gradient(to right, black calc(100% - 28px), transparent 100%);
            -webkit-mask-image: linear-gradient(to right, black calc(100% - 28px), transparent 100%);
        }
        .chip-scroll-row::-webkit-scrollbar { display:none; }

        /* ── Chip borghi e categorie ── */
        .borgo-chip, .cat-toggle {
            flex-shrink:0; display:flex; align-items:center; gap:6px;
            height:36px; padding:0 14px; border-radius:18px; white-space:nowrap;
            font-size:13px; font-weight:600; border:1px solid transparent;
            transition:background-color 0.2s ease, color 0.2s ease;
            -webkit-tap-highlight-color:transparent;
        }
        .borgo-chip { background:#F6F2E7; color:rgba(38,49,59,0.85); }
        .cat-toggle { background:white; color:rgba(38,49,59,0.85); border-color:rgba(38,49,59,0.14); }
        .cat-toggle .material-icons { font-size:16px; color:var(--c); }
        .borgo-chip.active { background:#26313B; color:#F6F2E7; }
        .cat-toggle.active { background:var(--c); border-color:var(--c); color:white; }
        .cat-toggle.active .material-icons { color:white; }

        /* ── Pulsanti flottanti ── */
        #map-bottom-bar, #map-zoom {
            position:absolute; z-index:600; background:white;
            bottom:calc(var(--map-lift) + 12px);
            box-shadow:0 10px 28px -10px rgba(38,49,59,0.4), 0 1px 3px rgba(38,49,59,0.1);
            transition:bottom 0.3s cubic-bezier(0.2,0.8,0.2,1);
        }
        #map-bottom-bar { left:12px; display:flex; align-items:center; gap:2px; padding:4px; border-radius:26px; }
        #map-bottom-bar button {
            display:flex; align-items:center; justify-content:center; gap:5px;
            height:44px; padding:0 12px; border-radius:22px; white-space:nowrap;
            font-size:13px; font-weight:600; color:#26313B;
            -webkit-tap-highlight-color:transparent;
        }
        #map-bottom-bar .material-icons { font-size:18px; }
        #map-bottom-bar #map-list-toggle { background:#26313B; color:#F6F2E7; }
        #map-zoom { right:12px; border-radius:18px; overflow:hidden; }
        #map-zoom button { display:flex; align-items:center; justify-content:center; width:44px; height:44px; color:#26313B; }
        #map-zoom button:active, #map-bottom-bar button:active { opacity:0.7; }
        #map-zoom button + button { border-top:1px solid rgba(38,49,59,0.1); }
        #map-legend-panel {
            position:absolute; z-index:650; left:12px; bottom:calc(var(--map-lift) + 72px);
            width:260px; max-width:calc(100% - 24px); padding:16px;
            background:white; border-radius:18px;
            box-shadow:0 18px 40px -16px rgba(38,49,59,0.45);
        }

        /* ── Lista "In vista" ── */
        #map-sheet {
            position:absolute; left:0; right:0; bottom:0; z-index:1000; height:84px;
            display:flex; flex-direction:column; overflow:hidden;
            background:#F6F2E7; border-radius:24px 24px 0 0;
            box-shadow:0 -10px 32px -12px rgba(38,49,59,0.35);
            transition:height 0.3s cubic-bezier(0.2,0.8,0.2,1), transform 0.3s ease, visibility 0.3s;
        }
        #map-sheet-handle-bar { flex-shrink:0; padding:8px 16px 12px; cursor:grab; touch-action:none; user-select:none; -webkit-user-select:none; }
        #map-sheet-grip { width:40px; height:4px; margin:0 auto 8px; border-radius:2px; background:rgba(38,49,59,0.2); }
        #map-sheet-list {
            flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain;
            padding:0 16px calc(24px + env(safe-area-inset-bottom));
        }
        .map-cap { display:inline-block; }
        .map-cap::first-letter { text-transform:uppercase; }

        /* ── Scheda del posto ── */
        #map-detail-sheet {
            position:absolute; left:0; right:0; bottom:0; z-index:1100; pointer-events:none;
            padding:0 12px max(12px, env(safe-area-inset-bottom));
        }
        #map-detail-card {
            pointer-events:auto; position:relative; max-width:32rem; margin:0 auto;
            max-height:calc(100vh - var(--map-head) - 24px); max-height:calc(100dvh - var(--map-head) - 24px); overflow-y:auto;
            background:white; border-radius:20px; padding:16px;
            box-shadow:0 18px 44px -16px rgba(38,49,59,0.5);
        }

        #map-fly-toast {
            position:absolute; z-index:700; top:50%; left:50%; transform:translate(-50%,-50%);
            max-width:80%; padding:10px 20px; border-radius:22px; text-align:center;
            background:rgba(38,49,59,0.92); color:#F6F2E7; font-size:13px; font-weight:600;
            pointer-events:none; transition:opacity 0.35s ease;
        }

        /* Telefono e tablet: la lista sale dal basso */
        @media (max-width:1023.98px) {
            #map-sheet.is-dragging { transition:none; }
            #mappa-root.is-dragging #map-bottom-bar, #mappa-root.is-dragging #map-zoom { transition:none; }
            #mappa-root[data-sheet="hidden"] #map-sheet { transform:translateY(105%); visibility:hidden; }
            #mappa-root[data-sheet="peek"] #map-sheet:not(.is-dragging) #map-sheet-list { visibility:hidden; }
            #mappa-root[data-sheet="full"] #map-zoom { visibility:hidden; }
        }

        /* PC: colonna a sinistra con intestazione e lista, mappa a destra */
        @media (min-width:1024px) {
            #map-leaflet { left:var(--map-col); }
            #map-header {
                top:0; left:0; right:auto; width:var(--map-col); padding:16px; border-radius:0;
                background:white; box-shadow:none;
                border-right:1px solid rgba(38,49,59,0.1); border-bottom:1px solid rgba(38,49,59,0.1);
            }
            #map-header .chip-scroll-row {
                flex-wrap:wrap; overflow:visible; margin:0; padding:0 !important;
                mask-image:none; -webkit-mask-image:none;
            }
            #map-sheet {
                top:var(--map-head); right:auto; width:var(--map-col); height:auto !important;
                border-radius:0; box-shadow:none; border-right:1px solid rgba(38,49,59,0.1);
            }
            #map-sheet-handle-bar { cursor:default; padding-top:16px; }
            #map-sheet-grip, #map-sheet-action, #map-bottom-bar #map-list-toggle { display:none; }
            #map-bottom-bar { top:16px; right:16px; bottom:auto; left:auto; }
            #map-zoom { top:80px; right:16px; bottom:auto; }
            #map-legend-panel { top:80px; right:72px; bottom:auto; left:auto; }
            #map-detail-sheet { left:var(--map-col); padding:0 24px 24px; }
            #map-fly-toast { left:calc(50% + var(--map-col) / 2); }
        }

        .place-card { transition:transform 0.12s ease; }
        .place-card:active { transform:scale(0.98); }

        /* ── GPS ── */
        .gps-user-dot {
            width: 18px; height: 18px;
            background: #2196F3;
            border: 3px solid white;
            border-radius: 50%;
            box-shadow: 0 2px 8px rgba(33,150,243,0.5);
            position: relative;
        }
        .gps-user-dot::after {
            content: '';
            position: absolute;
            inset: -6px;
            border-radius: 50%;
            background: rgba(33,150,243,0.2);
            animation: gpsPulse 1.8s ease-out infinite;
        }
        @keyframes gpsPulse {
            0%   { transform: scale(1);   opacity: 0.6; }
            100% { transform: scale(2.4); opacity: 0;   }
        }
        #map-gps-btn {
            transition: all 0.25s cubic-bezier(0.34,1.56,0.64,1);
        }
        #map-gps-btn.gps-searching {
            background: #F59E0B !important;
            color: white !important;
        }
        #map-gps-btn.gps-active {
            background: #2196F3 !important;
            color: white !important;
            box-shadow: 0 0 0 4px rgba(33,150,243,0.2);
        }
        @keyframes spinCW {
            from { transform: rotate(0deg); }
            to   { transform: rotate(360deg); }
        }
        .spin-anim { animation: spinCW 1s linear infinite; display:inline-block; }

        #map-detail-card.detail-entering {
            animation: detailSlideUp 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
        }
        @keyframes detailSlideUp {
            from { opacity: 0; transform: translateY(24px); }
            to   { opacity: 1; transform: translateY(0);    }
        }
    `;
    document.head.appendChild(s);
})();

// ---------------------------------------------------------------------------
// STATO GLOBALE
// ---------------------------------------------------------------------------
window._mapLeaflet      = null;
window._mapMarkers      = [];
window._mapAllData      = [];
window._mapActiveCat    = 'Tutte';
window._mapTrailsReady  = null;   // Promise del caricamento tracciati (una volta per apertura)
window._mapGen          = 0;      // cresce a ogni chiusura della mappa
window._mapTrailLines   = [];     // Linee dei sentieri disegnate: { id, casing, line }
window._mapSelTrail     = null;   // Id del sentiero selezionato
window._mapTrailEnds    = [];     // Etichette partenza/arrivo del sentiero selezionato

// Lista "In vista" (sotto i 1024px): 'hidden' | 'peek' | 'half' | 'full'
window._sheetState      = 'peek';
window._mapLayoutObs    = null;   // ResizeObserver di intestazione, scheda e contenitore

// GPS tracking state
window._gpsWatchId      = null;   // ID del watchPosition
window._gpsUserMarker   = null;   // Marker pulsante sulla mappa
window._gpsAccCircle    = null;   // Cerchio accuratezza
window._gpsLatLng       = null;   // Ultima posizione nota {lat, lng}

// ---------------------------------------------------------------------------
// RENDER PRINCIPALE
// ---------------------------------------------------------------------------
window.renderMappaInterattiva = async function() {
    const content = document.getElementById('app-content');
    if (!content) return;

    // Blocca padding-bottom di app-content durante la mappa
    content.style.paddingBottom = '0';

    // Reset always to 'Tutte' — pre-filter (if any) is applied after init
    window._mapActiveCat = 'Tutte';
    window._mapSelTrail  = null;
    // Arrivo da una scheda: il GPS automatico non deve spostare la vista dal punto scelto
    window._mapKeepView  = !!window._mapFlyToTarget;

    await window._mapLoadData();

    // Aperta da una scheda: metti da parte la lista, la riprende _mapRestoreList()
    const back = window._mapReturn;
    if (back && !back.nodes) { back.nodes = [...content.childNodes]; content.replaceChildren(); }
    const backLabel = (window.escapeHtml || (x => x))(back?.label || '');

    content.innerHTML = `
    <div id="mappa-root" data-sheet="peek" style="position:fixed; inset:0; z-index:40; overflow:hidden; background:#F6F2E7;">

        <!-- Intestazione: indietro, titolo, contatore, filtri -->
        <div id="map-header">
            <div class="flex items-center gap-3 mb-3">
                <button id="map-back-btn" onclick="window.mapGoBack()" aria-label="${window.t('map_back')}"
                    class="flex items-center justify-center gap-1.5 h-11 min-w-[44px] ${backLabel ? 'px-3 max-w-[40%]' : ''} rounded-full bg-sand text-ink shrink-0 active:scale-95 transition-transform">
                    <span class="material-icons" style="font-size:20px;" aria-hidden="true">arrow_back</span>
                    ${backLabel ? `<span class="text-sm font-semibold truncate">${backLabel}</span>` : ''}
                </button>
                <div class="flex-1 min-w-0">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-terra leading-none">${window.t('btn_map')}</p>
                    <h1 class="font-serif text-[17px] font-bold text-ink leading-tight mt-1 truncate">${window.t('map_title')}</h1>
                </div>
                <p class="shrink-0 rounded-full bg-olive/10 px-3 py-1.5 text-xs font-semibold text-olive whitespace-nowrap">
                    <span id="map-result-count">0</span> ${window.t('map_count_label')}
                </p>
            </div>

            <!-- Borghi: spostano la mappa -->
            <div class="chip-scroll-row" role="group" aria-label="${window.t('filter_village')}">
                <button data-borgo="Tutti" class="borgo-chip active" aria-pressed="true"
                    onclick="window.mapFlyTo('Tutti', this)">${window.t('label_all')}</button>
                ${BORGHI_ORDER.map(b => `
                <button data-borgo="${b}" class="borgo-chip" aria-pressed="false" onclick="window.mapFlyTo('${b}', this)">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${BORGHI_COLORS[b]};"></span>${b}
                </button>`).join('')}
            </div>

            <!-- Categorie: filtrano pin e lista -->
            <div class="chip-scroll-row mt-2" role="group" aria-label="${window.t('filter_cat')}">
                <button data-cat="Tutte" class="cat-toggle active" aria-pressed="true" style="--c:#26313B;"
                    onclick="window.mapSetCat('Tutte', this)">${window.t('label_all_fem')}</button>
                <button data-cat="preferiti" class="cat-toggle" aria-pressed="false" style="--c:#BE123C;"
                    onclick="window.mapSetCat('preferiti', this); window.mapFitFavs()">
                    <span class="material-icons" aria-hidden="true">favorite</span>${window.t('fav_filter')}
                </button>
                ${Object.entries(CATEGORIE).map(([key,cfg]) => `
                <button data-cat="${key}" class="cat-toggle" aria-pressed="false" style="--c:${cfg.color};"
                    onclick="window.mapSetCat('${key}', this)${key === 'sentiero' ? '; window.mapFitTrails()' : ''}">
                    <span class="material-icons" aria-hidden="true">${cfg.icon}</span>${cfg.label}
                </button>`).join('')}
            </div>
        </div>

        <!-- Mappa Leaflet -->
        <div id="map-leaflet"></div>

        <!-- Pulsanti flottanti -->
        <div id="map-bottom-bar">
            <button id="map-list-toggle" onclick="window.mapToggleList()">
                <span class="material-icons" id="map-list-toggle-icon" aria-hidden="true">list</span>
                <span id="map-list-toggle-label">${window.t('map_list')}</span>
            </button>
            <button id="map-gps-btn" onclick="window.mapToggleGPS()" title="GPS">
                <span class="material-icons" id="map-gps-icon" aria-hidden="true">my_location</span>
                <span id="map-gps-label">GPS</span>
            </button>
            <button id="map-legend-btn" onclick="window.mapToggleLegend()">
                <span class="material-icons" aria-hidden="true">info_outline</span>
                <span>${window.t('btn_info')}</span>
            </button>
        </div>
        <div id="map-zoom">
            <button onclick="window._mapLeaflet?.zoomIn()" aria-label="${window.t('map_zoom_in')}"><span class="material-icons" aria-hidden="true">add</span></button>
            <button onclick="window._mapLeaflet?.zoomOut()" aria-label="${window.t('map_zoom_out')}"><span class="material-icons" aria-hidden="true">remove</span></button>
        </div>

        <div id="map-legend-panel" class="hidden">
            <p class="font-serif text-base font-bold text-ink mb-2">${window.t('map_legend_title')}</p>
            ${Object.values(CATEGORIE).map(c => `
            <div class="flex items-center gap-2.5 py-1.5">
                <span class="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style="background:${c.color};">
                    <span class="material-icons text-white" style="font-size:15px;" aria-hidden="true">${c.icon}</span>
                </span>
                <span class="text-sm font-semibold text-ink">${c.label}</span>
            </div>`).join('')}
            <p class="text-xs text-ink/70 leading-relaxed mt-2">${window.t('map_legend_hint')}</p>
        </div>

        <!-- Lista "In vista": dal basso su telefono, colonna a sinistra su PC -->
        <div id="map-sheet">
            <div id="map-sheet-handle-bar">
                <div id="map-sheet-grip"></div>
                <div class="flex items-center justify-between gap-3">
                    <div class="min-w-0">
                        <h2 class="font-serif text-lg font-bold text-ink leading-tight flex items-center gap-2">
                            <span class="map-cap">${window.t('map_count_label')}</span>
                            <span id="list-count-badge" class="rounded-full bg-terra px-2 py-0.5 text-xs font-sans font-bold text-white leading-none">0</span>
                        </h2>
                        <p class="text-xs text-ink/60 truncate">${window.t('map_move_hint')}</p>
                    </div>
                    <button id="map-sheet-action" onclick="window.mapToggleList()"
                        class="shrink-0 h-10 rounded-full bg-white px-4 text-[13px] font-semibold text-ink">${window.t('map_list_open')}</button>
                </div>
            </div>
            <div id="map-sheet-list"></div>
        </div>

        <!-- Scheda del posto selezionato -->
        <div id="map-detail-sheet" class="hidden">
            <div id="map-detail-card">
                <div class="flex items-start gap-3">
                    <div id="map-detail-side" class="w-14 h-14 rounded-2xl shrink-0 flex items-center justify-center"></div>
                    <div class="flex-1 min-w-0">
                        <div id="map-detail-badges" class="flex flex-wrap gap-1.5 mb-1.5"></div>
                        <h3 id="map-detail-title" class="font-serif text-lg font-bold text-ink leading-tight truncate"></h3>
                        <p id="map-detail-desc" class="text-ink/70 text-[13px] leading-snug mt-0.5 line-clamp-2"></p>
                        <div id="map-detail-meta" class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1"></div>
                    </div>
                    <button onclick="window.mapCloseDetail()" aria-label="${window.t('map_close')}"
                        class="-mt-2 -mr-2 w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-ink/60 active:bg-sand">
                        <span class="material-icons" style="font-size:20px;" aria-hidden="true">close</span>
                    </button>
                </div>

                <div id="map-detail-notice" class="hidden mt-3 space-y-2"></div>

                <div class="flex items-center gap-2 mt-3 pt-3 border-t border-ink/10">
                    <button id="map-detail-fav" onclick="window.mapToggleFav(this)"
                        class="w-11 h-11 rounded-xl border border-ink/15 flex items-center justify-center shrink-0 active:scale-95 transition-transform"></button>
                    <button id="map-detail-cta"
                        class="h-11 flex-1 min-w-0 rounded-xl bg-terra text-white text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform">
                        <span class="material-icons" style="font-size:18px;" aria-hidden="true">info_outline</span>
                        <span class="truncate">${window.t('btn_details')}</span>
                    </button>
                    <button id="map-detail-navigate"
                        class="h-11 flex-1 min-w-0 rounded-xl bg-ink text-sand text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform">
                        <span class="material-icons" style="font-size:18px;" aria-hidden="true">directions</span>
                        <span class="truncate">${window.t('map_navigate')}</span>
                    </button>
                </div>
            </div>
        </div>

    </div>
    `;

    await window._mapInit();
    window._sheetInit();
    window._mapLoadTrails(); // in sottofondo: la mappa è già utilizzabile

    // Apply pre-filter if set (e.g. coming from aperitivo shortcut)
    if (window._mapPreFilter) {
        const cat = window._mapPreFilter;
        window._mapPreFilter = null; // consume — don't re-apply on next open
        // Simulate a cat-toggle button click once DOM is ready
        requestAnimationFrame(() => {
            const btn = document.querySelector(`.cat-toggle[data-cat="${cat}"]`);
            if (btn) {
                window.mapSetCat(cat, btn);
            } else {
                // Fallback: set directly without button highlight
                window._mapActiveCat = cat;
                window._mapRenderMarkers();
                window._mapUpdateListFromBounds();
            }
        });
    }

    // Fly-to target: quando l'utente arriva dal bottone mappa di una card spiaggia/attrazione
    if (window._mapFlyToTarget) {
        const { lat, lon, cat, id } = window._mapFlyToTarget;
        window._mapFlyToTarget = null; // consuma — non ri-applicare al prossimo accesso

        requestAnimationFrame(() => {
            // Pre-filtra la categoria se specificata
            if (cat) {
                const btn = document.querySelector(`.cat-toggle[data-cat="${cat}"]`);
                if (btn) {
                    window.mapSetCat(cat, btn);
                } else {
                    window._mapActiveCat = cat;
                    window._mapRenderMarkers();
                    window._mapUpdateListFromBounds();
                }
            }

            if (cat === 'preferiti') { window.mapFitFavs(); return; }

            // Sentiero: aspetta il tracciato, poi inquadra tutto il percorso
            if (id) {
                window._mapLoadTrails().then(() => window.mapFocusItem(id));
                return;
            }

            if (window._mapLeaflet) {
                window._mapLeaflet.flyTo([lat, lon], 17, { duration: 0.8 });
                // Cerca il POI più vicino e apri il detail
                setTimeout(() => {
                    const closest = window._mapAllData.filter(i => !cat || i.categoria === cat).reduce((best, item) => {
                        const dist = Math.abs(item.lat - lat) + Math.abs(item.lon - lon);
                        return (!best || dist < best.dist) ? { item, dist } : best;
                    }, null);
                    if (closest && closest.dist < 0.001) {
                        window.mapOpenDetail(closest.item);
                    }
                }, 900);
            }
        });
    }
};

// ---------------------------------------------------------------------------
// LEAFLET INIT
// ---------------------------------------------------------------------------
window._mapInit = async function() {
    if (window._mapLeaflet) { window._mapLeaflet.remove(); window._mapLeaflet = null; }
    const mapEl = document.getElementById('map-leaflet');
    if (!mapEl) return;

    const map = L.map('map-leaflet', {
        zoomControl: false,
        scrollWheelZoom: true, tap: true,
    }).setView(MAP_CENTER, MAP_ZOOM);

    window._mapLeaflet = map;
    map.panBy([0, -_mapHead() / 2], { animate: false }); // centro nella parte non coperta dall'intestazione

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);

    // Render iniziale marker
    window._mapRenderMarkers();

    // ── EVENTO CHIAVE: aggiorna lista quando la mappa si muove ──
    map.on('moveend zoomend', () => {
        window._mapUpdateListFromBounds();
    });

    // Chiudi detail al click sulla mappa e ripristina lista
    map.on('click', () => {
        window.mapCloseDetail();
        document.getElementById('map-legend-panel')?.classList.add('hidden');
    });

    setTimeout(() => {
        map.invalidateSize();
        window._mapUpdateListFromBounds();
        // Auto-start GPS silently — fires only if user grants permission
        window.mapToggleGPS(true);
    }, 200);
};

// ---------------------------------------------------------------------------
// CARICAMENTO DATI
// ---------------------------------------------------------------------------
window._mapLoadData = async function() {
    if (window._mapAllData && window._mapAllData.length > 0) return;
    try {
        // Fetch parallelo da Spiagge, Attrazioni e Ristoranti
        const [spRes, atRes, riRes] = await Promise.all([
            window.supabaseClient.from('Spiagge').select('*'),
            window.supabaseClient.from('Attrazioni').select('*'),
            window.supabaseClient.from('Ristoranti').select('*')
        ]);
        if (spRes.error) throw spRes.error;
        if (atRes.error) throw atRes.error;
        if (riRes.error) throw riRes.error;

        const spiagge = (spRes.data || [])
            .filter(s => s.lat_sp && s.long_sp)
            .map(s => ({
                id:          'sp-' + (s.POI_ID || s.id),
                nome:        window.dbCol(s, 'Nome') || s.Nome || 'Spiaggia',
                borgo:       window.dbCol(s, 'Paesi') || s.Paesi || '',
                categoria:   'spiaggia',
                lat:         parseFloat(s.lat_sp),
                lon:         parseFloat(s.long_sp),
                descrizione: window.dbCol(s, 'Tipo') || '',
                _src:        'Spiagge',
                _raw:        s
            }));

        const attrazioni = (atRes.data || [])
            .filter(a => a.lat_at && a.long_at)
            .map(a => ({
                id:          'at-' + (a.POI_ID || a.id),
                nome:        window.dbCol(a, 'Attrazioni') || window.dbCol(a, 'Titolo') || 'Attrazione',
                borgo:       window.dbCol(a, 'Paese') || a.Paese || '',
                categoria:   'attrazione',
                lat:         parseFloat(a.lat_at),
                lon:         parseFloat(a.long_at),
                descrizione: window.dbCol(a, 'Label') || '',
                _src:        'Attrazioni',
                _raw:        a
            }));

        const ristoranti = (riRes.data || [])
            .filter(r => r.lat_ri && r.long_ri)
            .map(r => ({
                id:          'ri-' + (r.POI_ID || r.id),
                nome:        window.dbCol(r, 'Nome') || 'Ristorante',
                borgo:       window.dbCol(r, 'Paesi') || r.Paesi || '',
                categoria:   'ristorante',
                lat:         parseFloat(r.lat_ri),
                lon:         parseFloat(r.long_ri),
                descrizione: '',
                indirizzo:   window.escapeHtml(r.Indirizzo || ''),
                _src:        'Ristoranti',
                _raw:        r
            }));

        window._mapAllData = [...spiagge, ...attrazioni, ...ristoranti];
    } catch(err) {
        console.error("❌ Mappa — errore fetch Spiagge/Attrazioni/Ristoranti:", err.message);
        window._mapAllData = [];
    }
};

// ---------------------------------------------------------------------------
// SENTIERI — tracciati GPX disegnati come linee
// Caricati dopo l'apertura della mappa. Un GPX non raggiungibile viene saltato
// e ritentato alla prossima apertura.
// ---------------------------------------------------------------------------
window._mapLoadTrails = function() {
    if (window._mapTrailsReady) return window._mapTrailsReady;
    const apertura = window._mapGen;
    window._mapTrailsReady = (async () => {
        const { data, error } = await window.supabaseClient.from('Sentieri').select('*');
        if (error) throw error;
        const trails = await Promise.all((data || []).filter(s => s.gpx_url).map(async s => {
            try {
                const res = await fetch(s.gpx_url.trim());
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const xml   = new DOMParser().parseFromString(await res.text(), 'application/xml');
                const linea = [...xml.querySelectorAll('trkpt, rtept')]
                    .map(p => [parseFloat(p.getAttribute('lat')), parseFloat(p.getAttribute('lon'))])
                    .filter(p => !isNaN(p[0]) && !isNaN(p[1]));
                if (linea.length < 2) throw new Error('tracciato vuoto');
                return {
                    id:          'se-' + s.POI_ID,
                    nome:        window.escapeHtml(s.nome || 'Sentiero'),
                    borgo:       (s.nome_partenza || '').trim(),
                    arrivo:      (s.nome_arrivo || '').trim(),
                    categoria:   'sentiero',
                    lat:         linea[0][0],
                    lon:         linea[0][1],
                    linea,
                    bounds:      L.latLngBounds(linea),
                    descrizione: [s.durata_minuti && s.durata_minuti + ' min', s.distanza_km && s.distanza_km + ' km', s.difficolta_cai && 'CAI ' + s.difficolta_cai].filter(Boolean).join(' · '),
                    _src:        'Sentieri',
                    _raw:        s
                };
            } catch(err) {
                console.warn('Mappa — tracciato non caricato:', s.nome, err.message);
                if (apertura === window._mapGen) window._mapTrailsReady = null;
                return null;
            }
        }));
        if (apertura !== window._mapGen) return; // mappa chiusa nel frattempo: li ricarica la prossima apertura
        window._mapAllData = window._mapAllData.filter(i => i.categoria !== 'sentiero').concat(trails.filter(Boolean));
        window._mapRenderMarkers();
        window._mapUpdateListFromBounds();
    })().catch(err => {
        console.error('❌ Mappa — errore fetch Sentieri:', err.message);
        if (apertura === window._mapGen) window._mapTrailsReady = null;
    });
    return window._mapTrailsReady;
};

// Stile delle linee: sottili in "Tutte", evidenti nel filtro Sentieri,
// in risalto quella selezionata (le altre si attenuano).
window._mapStyleTrails = function() {
    const map = window._mapLeaflet;
    if (!map) return;
    const sel   = window._mapSelTrail;
    const focus = ['sentiero', 'preferiti'].includes(window._mapActiveCat);
    window._mapTrailLines.forEach(({ id, casing, line }) => {
        const on = id === sel;
        const weight  = on ? 6 : focus ? 4 : 3;
        const opacity = on ? 1 : sel ? 0.3 : focus ? 0.9 : 0.55;
        line.setStyle({ weight, opacity });
        casing.setStyle({ weight: weight + 4, opacity: on || (focus && !sel) ? 0.9 : 0 });
        if (on) { casing.bringToFront(); line.bringToFront(); }
    });

    window._mapTrailEnds.forEach(m => map.removeLayer(m));
    window._mapTrailEnds = [];
    const item = sel && window._mapAllData.find(d => d.id === sel);
    if (!item) return;
    [[item.linea[0], item.borgo, '#15803D'], [item.linea[item.linea.length - 1], item.arrivo, '#B91C1C']].forEach(([pos, text, color]) => {
        const icon = L.divIcon({
            className: '',
            html: `<div style="display:flex;flex-direction:column;align-items:center;">
                <div style="background:white;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#1e293b;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.3);margin-bottom:2px;">${window.escapeHtml(text)}</div>
                <div style="width:12px;height:12px;background:${color};border:2px solid white;border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,.4);"></div>
            </div>`,
            iconSize: [160, 34], iconAnchor: [80, 28],
        });
        window._mapTrailEnds.push(L.marker(pos, { icon, interactive: false, zIndexOffset: 600 }).addTo(map));
    });
};

// ---------------------------------------------------------------------------
// MARKER (tutti, filtrati solo per categoria)
// ---------------------------------------------------------------------------
const _mapIsFav = (item) => !!item._raw && window.WL.has(window.WL.idDi(item.categoria, item._raw));
// L'elemento rientra nel filtro attivo?
const _mapInCat = (item) => {
    const cat = window._mapActiveCat;
    return cat === 'Tutte' || (cat === 'preferiti' ? _mapIsFav(item) : item.categoria === cat);
};

window._mapRenderMarkers = function() {
    const map = window._mapLeaflet;
    if (!map) return;

    window._mapMarkers.forEach(m => map.removeLayer(m));
    window._mapMarkers = [];
    window._mapTrailLines = [];

    const toShow = window._mapAllData.filter(_mapInCat);

    toShow.forEach(item => {
        const cfg  = CATEGORIE[item.categoria] || CATEGORIE.attrazione;
        if (item.linea) {
            const casing = L.polyline(item.linea, { color: '#fff', interactive: false }).addTo(map);
            const line   = L.polyline(item.linea, { color: cfg.color, interactive: false }).addTo(map);
            // Linea invisibile e larga: si tocca facilmente col dito
            const touch  = L.polyline(item.linea, { color: cfg.color, weight: 24, opacity: 0 }).addTo(map);
            touch.on('click', e => {
                L.DomEvent.stopPropagation(e);
                window.mapOpenDetail(item);
            });
            window._mapMarkers.push(casing, line, touch);
            window._mapTrailLines.push({ id: item.id, casing, line });
            return;
        }
        const icon = L.divIcon({
            className: '',
            html: `<div class="map-dot-marker" style="background:${cfg.color};">
                <span class="material-icons">${cfg.icon}</span>${_mapIsFav(item) ? '<span class="material-icons map-dot-fav">favorite</span>' : ''}
            </div>`,
            iconSize:[30,30], iconAnchor:[15,15],
        });
        const marker = L.marker([item.lat, item.lon], { icon, zIndexOffset:400 }).addTo(map);
        marker.on('click', e => {
            L.DomEvent.stopPropagation(e);
            window.mapOpenDetail(item);
        });
        window._mapMarkers.push(marker);
    });
    window._mapStyleTrails();
};

// ---------------------------------------------------------------------------
// AGGIORNA LISTA IN BASE AI BOUNDS CORRENTI
// ---------------------------------------------------------------------------
window._mapUpdateListFromBounds = function() {
    const map = window._mapLeaflet;
    if (!map) return;

    // Solo la parte di mappa non coperta dall'intestazione
    const size   = map.getSize();
    const bounds = L.latLngBounds(map.containerPointToLatLng([0, _mapHead()]), map.containerPointToLatLng([size.x, size.y]));

    // Filtra per visibilità geografica + categoria attiva
    const visible = window._mapAllData.filter(item => {
        const inBounds = item.bounds ? bounds.intersects(item.bounds) : bounds.contains(L.latLng(item.lat, item.lon));
        return inBounds && _mapInCat(item);
    });

    // Aggiorna contatore header
    const rc = document.getElementById('map-result-count');
    const cb = document.getElementById('list-count-badge');
    if (rc) rc.textContent = visible.length;
    if (cb) cb.textContent = visible.length;

    // Raggruppa per borgo mantenendo l'ordine geografico N→S
    const grouped = {};
    BORGHI_ORDER.forEach(b => { grouped[b] = []; });
    visible.forEach(item => {
        if (grouped[item.borgo]) grouped[item.borgo].push(item);
        else grouped[item.borgo] = [item];
    });

    const listEl = document.getElementById('map-sheet-list');
    if (!listEl) return;

    if (visible.length === 0) {
        listEl.innerHTML = `
        <div class="rounded-2xl bg-white px-4 py-8 text-center">
            <span class="material-icons text-3xl text-olive" aria-hidden="true">travel_explore</span>
            <p class="font-serif text-ink font-bold text-base mt-1">${window.t('map_empty_title')}</p>
            <p class="text-sm text-ink/70 mt-1">${window.t('map_empty_hint')}</p>
        </div>`;
        return;
    }

    let html = '';
    Object.keys(grouped).forEach(borgo => {
        const items = grouped[borgo];
        if (items.length === 0) return;

        html += `
        <div class="flex items-center gap-2 pt-3 pb-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${BORGHI_COLORS[borgo] || '#26313B'}"></span>
            <span class="text-sm font-bold text-ink">${borgo}</span>
            <span class="flex-1 h-px bg-ink/10"></span>
            <span class="text-xs font-semibold text-ink/60">${items.length}</span>
        </div>`;

        items.forEach(item => {
            const cfg = CATEGORIE[item.categoria] || CATEGORIE.attrazione;
            html += `
            <button class="place-card w-full text-left flex items-center gap-3 rounded-2xl bg-white p-3 mb-2 shadow-card"
                onclick="window.mapFocusItem('${item.id}')">
                <span class="w-12 h-12 rounded-xl shrink-0 flex items-center justify-center" style="background:${cfg.markerBg};">
                    <span class="material-icons text-[22px]" style="color:${cfg.color};" aria-hidden="true">${cfg.icon}</span>
                </span>
                <span class="flex-1 min-w-0">
                    <span class="block text-[11px] font-semibold" style="color:${cfg.color};">${cfg.label}</span>
                    <span class="block font-serif font-bold text-ink text-[15px] leading-tight truncate">${item.nome}</span>
                    ${item.descrizione ? `<span class="block text-xs text-ink/60 truncate mt-0.5">${item.descrizione}</span>` : ''}
                </span>
                ${_mapIsFav(item) ? '<span class="material-icons text-lg shrink-0" style="color:#E11D48;" aria-hidden="true">favorite</span>' : ''}
                <span class="material-icons text-ink/40 text-lg shrink-0" aria-hidden="true">chevron_right</span>
            </button>`;
        });
    });

    listEl.innerHTML = html;
};


// ---------------------------------------------------------------------------
// LAYOUT E LISTA "IN VISTA"
// Sotto i 1024px la lista sale dal basso in tre altezze (peek, half, full) e
// sparisce ('hidden') mentre è aperta la scheda di un posto.
// Su PC è una colonna fissa: lo stato non ha effetto.
// ---------------------------------------------------------------------------
const SHEET_PEEK = 84;
const _mapWide = () => window.matchMedia('(min-width:1024px)').matches;

// Spazio in alto coperto dall'intestazione (zero su PC, dove sta di lato)
const _mapHead = () => {
    const h = document.getElementById('map-header');
    return !h || _mapWide() ? 0 : h.offsetTop + h.offsetHeight;
};

// Margini per inquadrare un'area: escludono l'intestazione e lasciano sempre
// un po' di spazio utile, anche con il telefono in orizzontale.
const _mapPad = (lato, sopra, sotto) => {
    const alto = _mapHead() + sopra;
    const k = Math.min(1, Math.max(0, window._mapLeaflet.getSize().y - 80) / (alto + sotto));
    return { paddingTopLeft: [lato, alto * k], paddingBottomRight: [lato, sotto * k] };
};

const _sheetHeight = (state) => {
    const rootH = document.getElementById('mappa-root').clientHeight;
    const full  = Math.max(SHEET_PEEK, rootH - _mapHead() - 80); // 80: posto per i pulsanti
    return { hidden: SHEET_PEEK, peek: SHEET_PEEK, half: Math.min(full, Math.round(rootH * 0.46)), full }[state];
};

// Ricalcola altezze e posizione dei pulsanti flottanti
function _mapLayout() {
    const root   = document.getElementById('mappa-root');
    const sheet  = document.getElementById('map-sheet');
    const detail = document.getElementById('map-detail-sheet');
    const header = document.getElementById('map-header');
    if (!root || !sheet || !detail || !header) return;
    root.style.setProperty('--map-head', header.offsetTop + header.offsetHeight + 'px');
    const h = _sheetHeight(window._sheetState);
    sheet.style.height = h + 'px';
    root.style.setProperty('--map-lift', (detail.offsetHeight || (window._sheetState === 'hidden' ? 0 : h)) + 'px');
}

window._sheetInit = function() {
    const root  = document.getElementById('mappa-root');
    const sheet = document.getElementById('map-sheet');
    const bar   = document.getElementById('map-sheet-handle-bar');
    if (!root || !sheet || !bar) return;

    _sheetSet('peek');

    window._mapLayoutObs?.disconnect();
    window._mapLayoutObs = new ResizeObserver(() => {
        _mapLayout();
        window._mapLeaflet?.invalidateSize();
        window._mapUpdateListFromBounds();
    });
    ['mappa-root', 'map-header', 'map-detail-sheet'].forEach(id => window._mapLayoutObs.observe(document.getElementById(id)));

    // Trascinamento (dito e mouse) dalla fascia in alto; un tocco semplice apre o riduce
    let start = null;
    const fine = (e) => {
        if (!start) return;
        const { y, h, state, mosso, suBottone } = start;
        start = null;
        sheet.classList.remove('is-dragging');
        root.classList.remove('is-dragging');
        if (!mosso) {
            if (e.type === 'pointerup' && !suBottone) window.mapToggleList();
            return;
        }
        const stati = ['peek', 'half', 'full'];
        const delta = y - e.clientY;
        const ora   = h + delta;
        let i = stati.reduce((best, s, j) => Math.abs(_sheetHeight(s) - ora) < Math.abs(_sheetHeight(stati[best]) - ora) ? j : best, 0);
        // Uno strappo corto ma deciso passa comunque allo stato successivo
        if (stati[i] === state && Math.abs(delta) > 40) i = Math.min(2, Math.max(0, i + Math.sign(delta)));
        _sheetSet(e.type === 'pointerup' ? stati[i] : state);
    };
    bar.addEventListener('pointerdown', e => {
        if (_mapWide() || e.button) return;
        start = { y: e.clientY, h: sheet.offsetHeight, state: window._sheetState, mosso: false, suBottone: !!e.target.closest('button') };
    });
    bar.addEventListener('pointermove', e => {
        if (!start) return;
        const delta = start.y - e.clientY;
        if (!start.mosso) {
            if (Math.abs(delta) < 6) return;
            start.mosso = true;
            bar.setPointerCapture(e.pointerId);
            sheet.classList.add('is-dragging');
            root.classList.add('is-dragging');
        }
        const h = Math.min(_sheetHeight('full'), Math.max(SHEET_PEEK, start.h + delta));
        sheet.style.height = h + 'px';
        root.style.setProperty('--map-lift', h + 'px');
    });
    bar.addEventListener('pointerup', fine);
    bar.addEventListener('pointercancel', fine);
    bar.addEventListener('pointerleave', () => { if (start && !start.mosso) start = null; });
};

function _sheetSet(state) {
    const root = document.getElementById('mappa-root');
    if (!root) return;
    window._sheetState = state;
    root.dataset.sheet = state;
    const aperta = state === 'half' || state === 'full';
    const icon   = document.getElementById('map-list-toggle-icon');
    const label  = document.getElementById('map-list-toggle-label');
    const action = document.getElementById('map-sheet-action');
    if (icon)   icon.textContent   = aperta ? 'close' : 'list';
    if (label)  label.textContent  = window.t(aperta ? 'map_close' : 'map_list');
    if (action) action.textContent = window.t(aperta ? 'map_list_reduce' : 'map_list_open');
    _mapLayout();
}

// Pulsanti Lista/Chiudi e Apri lista/Riduci
window.mapToggleList = function() {
    const aperta = window._sheetState === 'half' || window._sheetState === 'full';
    window.mapCloseDetail();
    _sheetSet(aperta ? 'peek' : 'half');
};

// ---------------------------------------------------------------------------
// NAVIGAZIONE
// ---------------------------------------------------------------------------


// ─── Map toast helper ───────────────────────────────────────────────────
function _showMapToast(msg) {
    const root = document.getElementById('mappa-root');
    if (!root) return;
    const old = root.querySelector('#map-fly-toast');
    if (old) old.remove();
    const toast = document.createElement('div');
    toast.id = 'map-fly-toast';
    toast.textContent = msg;
    root.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; }, 1100);
    setTimeout(() => toast.remove(), 1500);
}

// Evidenzia la chip scelta nella sua riga
function _mapPaintChips(selector, attiva) {
    document.querySelectorAll(selector).forEach(b => {
        b.classList.toggle('active', b === attiva);
        b.setAttribute('aria-pressed', b === attiva);
    });
    attiva.scrollIntoView({ inline: 'center', block: 'nearest' });
}

// Chip borgo → fly-to (non filtra)
window.mapFlyTo = function(borgo, btnEl) {
    _mapPaintChips('.borgo-chip', btnEl);

    // ── Visual feedback during flyTo ──
    const toastLabel = borgo === 'Tutti' ? '🌊 ' + window.t('label_all') : `📍 ${borgo}`;
    _showMapToast(toastLabel);

    const map = window._mapLeaflet;
    if (!map) return;

    if (borgo === 'Tutti') {
        // Fit-bounds su tutti i marker
        const all = window._mapAllData;
        if (all.length > 0) {
            const group = L.featureGroup(all.map(d => L.marker([d.lat, d.lon])));
            map.flyToBounds(group.getBounds(), { ..._mapPad(50, 40, 110), maxZoom:14, duration:0.7 });
        }
    } else if (BORGHI_BOUNDS[borgo]) {
        map.flyToBounds(BORGHI_BOUNDS[borgo], { ..._mapPad(30, 20, 96), duration:0.7 });
    } else if (BORGHI_COORDS[borgo]) {
        map.flyTo(BORGHI_COORDS[borgo], 15, { duration:0.7 });
    }
};

// Filtro categoria → ri-renderizza marker e aggiorna lista
window.mapSetCat = function(cat, btnEl) {
    window._mapActiveCat = cat;
    _mapPaintChips('.cat-toggle', btnEl);

    window.mapCloseDetail();
    window._mapRenderMarkers();
    window._mapUpdateListFromBounds();
};

// Inquadra tutti i sentieri (tap sul filtro Sentieri)
window.mapFitTrails = function() {
    window._mapLoadTrails().then(() => {
        const trails = window._mapAllData.filter(i => i.bounds);
        if (!window._mapLeaflet || window._mapActiveCat !== 'sentiero' || window._mapSelTrail || !trails.length) return;
        const all = trails.reduce((b, i) => b.extend(i.bounds), L.latLngBounds([]));
        window._mapLeaflet.flyToBounds(all, { ..._mapPad(20, 30, 110), duration: 0.6 });
    });
};

// Inquadra i preferiti (tap sul filtro Preferiti, o arrivo dalla pagina Preferiti)
window.mapFitFavs = function() {
    window._mapLoadTrails().then(() => {
        if (!window._mapLeaflet || window._mapActiveCat !== 'preferiti') return;
        const fav = window._mapAllData.filter(_mapIsFav);
        if (!fav.length) { _showMapToast('❤ ' + window.t('fav_map_empty')); return; }
        const all = fav.reduce((b, i) => b.extend(i.bounds || [i.lat, i.lon]), L.latLngBounds([]));
        window._mapLeaflet.flyToBounds(all, { ..._mapPad(40, 40, 110), maxZoom: 16, duration: 0.6 });
    });
};

// Apre la mappa con i soli preferiti. Usata da: pagina Preferiti (features.js)
window.openFavsOnMap = function() {
    window._mapFlyToTarget = { cat: 'preferiti' };
    window.switchView('mappa');
};

// Cuore nel riquadro di dettaglio
window.mapToggleFav = function(btn) {
    const item = window._mapDetailItem;
    const added = window.WL.toggle(window.WL.crea(item.categoria, item._raw));
    window._haptic?.(added ? 12 : 6);
    _mapPaintFav(btn, added);
    window._mapRenderMarkers();
    window._mapUpdateListFromBounds();
};
function _mapPaintFav(btn, on) {
    btn.setAttribute('aria-label', window.t(on ? 'aria_fav_remove' : 'aria_fav_add'));
    btn.innerHTML = `<span class="material-icons" style="font-size:24px; color:${on ? '#E11D48' : '#64748B'};">${on ? 'favorite' : 'favorite_border'}</span>`;
}

// Tap su card lista → nascondi sheet, vola al marker, apri detail
window.mapFocusItem = function(id) {
    const item = window._mapAllData.find(d => d.id === id);
    if (!item || !window._mapLeaflet) return;

    // 1. Nascondi subito il list sheet con animazione
    _sheetSet('hidden');

    // 2. FlyTo con feedback toast
    _showMapToast('📍 ' + item.nome);
    if (item.bounds) {
        // Tutto il percorso visibile sopra il riquadro di dettaglio
        window._mapLeaflet.flyToBounds(item.bounds, { ..._mapPad(40, 40, 320), maxZoom: 16, duration: 0.6 });
    } else {
        window._mapLeaflet.flyTo([item.lat, item.lon], 16, { duration: 0.6 });
    }

    // 3. Mostra il detail banner dopo il volo
    setTimeout(() => window.mapOpenDetail(item), 550);
};

// ---------------------------------------------------------------------------
// DETAIL BANNER (tap marker o card lista)
// ---------------------------------------------------------------------------
window.mapOpenDetail = function(item) {
    const sheet    = document.getElementById('map-detail-sheet');
    const sideEl   = document.getElementById('map-detail-side');
    const badgesEl = document.getElementById('map-detail-badges');
    const titleEl  = document.getElementById('map-detail-title');
    const descEl   = document.getElementById('map-detail-desc');
    const metaEl   = document.getElementById('map-detail-meta');
    const ctaBtn   = document.getElementById('map-detail-cta');
    if (!sheet) return;

    const cfg     = CATEGORIE[item.categoria] || CATEGORIE.attrazione;
    const borgCol = BORGHI_COLORS[item.borgo] || '#264653';

    // Icona e cuore
    if (sideEl) {
        sideEl.innerHTML = `<span class="material-icons" style="font-size:28px; color:${cfg.color};" aria-hidden="true">${cfg.icon}</span>`;
        sideEl.style.background = cfg.markerBg;
    }
    const favBtn = document.getElementById('map-detail-fav');
    if (favBtn) {
        favBtn.classList.toggle('hidden', !item._raw);
        if (item._raw) _mapPaintFav(favBtn, _mapIsFav(item));
    }

    // Badges: borgo + categoria
    if (badgesEl) badgesEl.innerHTML = `
        <span class="flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sand text-ink">
            <span class="w-2 h-2 rounded-full shrink-0" style="background:${borgCol};"></span>${item.borgo}
        </span>
        <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full border ${cfg.pill}">${cfg.label}</span>`;

    // Title
    if (titleEl) {
        titleEl.textContent = item._src === 'Sentieri' ? item._raw.nome : item.nome;
        titleEl.classList.toggle('truncate', !item.linea);
    }

    // Sentiero: evidenzia la linea, mostra regole di accesso e link allo stato ufficiale
    window._mapSelTrail = item.linea ? item.id : null;
    window._mapStyleTrails();
    const noticeEl = document.getElementById('map-detail-notice');
    if (noticeEl) {
        noticeEl.classList.toggle('hidden', !item.linea);
        noticeEl.innerHTML = item.linea ? `${window._trailAccessHtml(item._raw, true)}
            <a href="https://www.parconazionale5terre.it/rete-sentieristica.php" target="_blank" rel="noopener"
               class="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900">
                <span class="material-icons text-lg text-amber-600">warning_amber</span>
                <span class="flex-1">${window.t('trail_notice_link')}</span>
                <span class="material-icons text-sm">open_in_new</span></a>` : '';
    }

    // Description (short)
    if (descEl) {
        descEl.textContent  = item.descrizione || '';
        descEl.style.display = item.descrizione ? '' : 'none';
    }

    // Meta row: indirizzo + orari
    if (metaEl) {
        let metaHtml = '';
        if (item.indirizzo) metaHtml += `
            <span class="flex items-center gap-1 text-xs text-ink/70">
                <span class="material-icons text-xs">place</span>${item.indirizzo}
            </span>`;
        if (item.orari) metaHtml += `
            <span class="flex items-center gap-1 text-xs text-ink/70">
                <span class="material-icons text-xs">schedule</span>${item.orari}
            </span>`;
        metaEl.innerHTML = metaHtml;
        metaEl.style.display = metaHtml ? '' : 'none';
    }

    // CTA → apre il modal specifico (Spiagge o attrazione) e chiude il banner
    if (ctaBtn) {
        ctaBtn.onclick = () => {
            if (item._src === 'Spiagge' && item._raw) {
                // Apri modale spiaggia con il record originale
                const safePayload = encodeURIComponent(JSON.stringify(item._raw)).replace(/'/g, '%27');
                window.mapCloseDetail();
                window.openModal('Spiagge', safePayload);
            } else if (item._src === 'Attrazioni' && item._raw) {
                // Apri modale attrazione con il POI_ID
                const poiId = item._raw.POI_ID || item._raw.id;
                window.mapCloseDetail();
                window.openModal('attrazione', String(poiId));
            } else if (item._src === 'Ristoranti' && item._raw) {
                // Apri modale ristorante con il record originale
                const safePayload = encodeURIComponent(JSON.stringify(item._raw)).replace(/'/g, '%27');
                window.mapCloseDetail();
                window.openModal('ristorante', safePayload);
            } else if (item._src === 'Sentieri' && item._raw) {
                // Apri scheda sentiero con il record originale
                const safePayload = encodeURIComponent(JSON.stringify(item._raw)).replace(/'/g, '%27');
                window.mapCloseDetail();
                window.openModal('sentieroInfo', safePayload);
            } else {
                // Fallback generico
                const safePayload = encodeURIComponent(JSON.stringify(item)).replace(/'/g, '%27');
                window.mapCloseDetail();
                window.openModal('luogo_mappa', safePayload);
            }
        };
    }

    // Naviga → apre Google/Apple Maps con destinazione preimpostata
    const navBtn = document.getElementById('map-detail-navigate');
    if (navBtn) {
        navBtn.onclick = () => {
            const dest = `${item.lat},${item.lon}`;
            let url;
            if (window._gpsLatLng) {
                // GPS attivo: route precisa da posizione corrente
                const orig = `${window._gpsLatLng.lat},${window._gpsLatLng.lng}`;
                url = `https://www.google.com/maps/dir/${orig}/${dest}`;
            } else {
                // GPS non attivo: Maps userà la posizione del dispositivo
                url = `https://www.google.com/maps/dir//${dest}`;
            }
            window.open(url, '_blank');
        };
    }

    // La scheda prende il posto della lista
    _sheetSet('hidden');

    // Mostra detail con animazione
    sheet.classList.remove('hidden');
    _mapLayout();
    const card = document.getElementById('map-detail-card');
    if (card) {
        card.classList.remove('detail-entering');
        void card.offsetWidth; // reflow
        card.classList.add('detail-entering');
    }

    // Store item reference for potential re-open
    window._mapDetailItem = item;
};

// ---------------------------------------------------------------------------
// GPS TRACKING
// ---------------------------------------------------------------------------
window.mapToggleGPS = function(autoStart = false) {
    const map   = window._mapLeaflet;
    const btn   = document.getElementById('map-gps-btn');
    const icon  = document.getElementById('map-gps-icon');
    const label = document.getElementById('map-gps-label');
    if (!map) return;
    if (!autoStart) window._mapKeepView = false;

    // ── Se GPS già attivo e non è auto-start → spegnilo ──────────────────
    const isTracking = window.GeoTracker && window.GeoTracker._isTracking('mappa');
    if (!autoStart && isTracking) {
        window.GeoTracker.stop('mappa');
        window._gpsLatLng = null;
        if (window._gpsUserMarker) { map.removeLayer(window._gpsUserMarker); window._gpsUserMarker = null; }
        if (window._gpsAccCircle)  { map.removeLayer(window._gpsAccCircle);  window._gpsAccCircle  = null; }
        if (btn)   { btn.classList.remove('gps-active', 'gps-searching'); }
        if (icon)  { icon.textContent = 'my_location'; icon.classList.remove('spin-anim'); }
        if (label) { label.textContent = 'GPS'; }
        _showMapToast('📍 ' + window.t('map_gps_off_msg'));
        return;
    }

    if (!navigator.geolocation) { _showMapToast('⚠️ ' + window.t('map_gps_unsupported')); return; }

    if (autoStart) {
        // ── Auto-start al caricamento mappa ──────────────────────────────
        // Parte SOLO se il permesso è già stato concesso in una sessione precedente.
        // In questo modo "Scopri" non mostra MAI il popup nativo né il modal branded.
        // L'utente può sempre attivare il GPS toccando il pulsante dedicato.
        if (navigator.permissions) {
            navigator.permissions.query({ name: 'geolocation' }).then(perm => {
                if (perm.state === 'granted') _doStartMapGPS();
                // 'prompt' o 'denied' → silenzio totale
            }).catch(() => { /* Safari / browser senza Permissions API → non fare nulla */ });
        }
        // Browser senza Permissions API → non avviare (evita popup inatteso)
        return;
    }

    // ── Tap manuale sul pulsante GPS ──────────────────────────────────────
    // Mostra il modal branded PRIMA del popup nativo del browser.
    window._requestGeoPermission(
        _doStartMapGPS,
        () => {
            if (btn)   { btn.classList.remove('gps-searching', 'gps-active'); }
            if (icon)  { icon.textContent = 'my_location'; icon.classList.remove('spin-anim'); }
            if (label) { label.textContent = 'GPS'; }
        }
    );
};

// _doStartMapGPS è definita FUORI da mapToggleGPS per evitare problemi
// di hoisting con function declaration dentro arrow/function expression.
function _doStartMapGPS() {
    const map   = window._mapLeaflet;
    const btn   = document.getElementById('map-gps-btn');
    const icon  = document.getElementById('map-gps-icon');
    const label = document.getElementById('map-gps-label');
    if (!map) return;

    // Se NON abbiamo posizione cached, mostra stato "Cerco..." durante il cold start.
    // Se la posizione è già cached dal singleton, la callback arriva istantaneamente
    // dentro GeoTracker.start() e non vedremo mai "Cerco..." (override sotto).
    const hasCachedPos = window.GeoTracker && window.GeoTracker.getLastPos();
    if (!hasCachedPos) {
        if (btn)   { btn.classList.add('gps-searching'); }
        if (icon)  { icon.textContent = 'sync'; icon.classList.add('spin-anim'); }
        if (label) { label.textContent = window.t('map_gps_search'); }
    }

    window.GeoTracker.start('mappa', ({ lat, lng, accuracy, isFirst }) => {
        window._gpsLatLng = { lat, lng };

        if (window._gpsUserMarker) map.removeLayer(window._gpsUserMarker);
        if (window._gpsAccCircle)  map.removeLayer(window._gpsAccCircle);

        const dotIcon = L.divIcon({
            className: '',
            html: '<div class="gps-user-dot"></div>',
            iconSize: [18, 18], iconAnchor: [9, 9],
        });
        window._gpsUserMarker = L.marker([lat, lng], {
            icon: dotIcon, zIndexOffset: 1000, interactive: true,
        }).addTo(map);
        window._gpsUserMarker.on('click', () => {
            _showMapToast(`📡 ${window.t('map_gps_accuracy')}: ±${Math.round(accuracy)}m`);
        });

        // Accuracy circle — radius from raw fix, position from smoothed
        window._gpsAccCircle = L.circle([lat, lng], {
            radius: accuracy, color: '#2196F3', fillColor: '#2196F3',
            fillOpacity: 0.07, weight: 1.5, opacity: 0.35,
        }).addTo(map);

        if (isFirst && !window._mapKeepView) {
            map.flyTo([lat, lng], 16, { duration: 0.8 });
            _showMapToast('📡 ' + window.t('map_gps_found'));
        }

        if (btn)   { btn.classList.remove('gps-searching'); btn.classList.add('gps-active'); }
        if (icon)  { icon.textContent = 'my_location'; icon.classList.remove('spin-anim'); }
        if (label) { label.textContent = window.t('map_gps_on'); }
    });
}

window.mapToggleLegend = function() {
    const panel = document.getElementById('map-legend-panel');
    if (!panel) return;
    if (panel.classList.contains('hidden')) {
        panel.classList.remove('hidden');
        // chiude automaticamente dopo 8s
        clearTimeout(window._legendTimer);
        window._legendTimer = setTimeout(() => panel.classList.add('hidden'), 8000);
    } else {
        panel.classList.add('hidden');
    }
};

window.mapCloseDetail = function() {
    const sheet = document.getElementById('map-detail-sheet');
    if (sheet) sheet.classList.add('hidden');
    if (window._mapSelTrail) { window._mapSelTrail = null; window._mapStyleTrails(); }
    // Torna la lista, ridotta: la si apre col pulsante Lista
    if (window._sheetState === 'hidden') _sheetSet('peek');
    else _mapLayout();
};

// Spegne GPS e mappa quando si lascia la vista
window._mapTeardown = function() {
    window._mapLayoutObs?.disconnect();
    window._mapLayoutObs = null;
    clearTimeout(window._legendTimer);
    // Stop GPS watch → evita drain batteria
    if (window._gpsWatchId !== null) {
        navigator.geolocation.clearWatch(window._gpsWatchId);
        window._gpsWatchId = null;
        window._gpsLatLng  = null;
    }
    window._gpsUserMarker = null;
    window._gpsAccCircle  = null;

    // Ripristina padding-bottom di app-content
    const content = document.getElementById('app-content');
    if (content) content.style.paddingBottom = '';
    // Distruggi mappa per evitare memory leak
    if (window.GeoTracker) window.GeoTracker.stop('mappa');
    if (window._mapLeaflet) { window._mapLeaflet.remove(); window._mapLeaflet = null; }
    window._mapAllData = []; // forza reload al prossimo accesso
    window._mapTrailsReady = null;
    window._mapGen++;
};

const _origSwitchView = window.switchView;
if (_origSwitchView) {
    window.switchView = async function(view, el) {
        if (view !== 'mappa') window._mapTeardown();
        return _origSwitchView(view, el);
    };
} 