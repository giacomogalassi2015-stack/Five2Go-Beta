// ═══════════════════════════════════════════════════════════════════════════
//  ui-modal.js — SISTEMA MODALE (PRIMARIO)
//
//  Gestisce tutti i pannelli dettaglio che si aprono dal basso (bottom-sheet):
//    - Dettagli ristorante, prodotto, vino, attrazione, spiaggia, sentiero
//    - Trasporti (bus, treno, traghetto)
//    - Mappa tecnica del sentiero con profilo altimetrico
//
//  FUNZIONI PRINCIPALI:
//    openModal(type, payload)   → Apre un bottom-sheet con il contenuto giusto
//    _dismissModal(overlay)     → Chiude il modale con animazione
//    _attachModalSwiper()       → Aggiunge swipe sinistro/destro per sfogliare le card
//    openTechMap(safeObj)        → Apre la mappa tecnica fullscreen di un sentiero
//    closeModal()               → Chiude la mappa tecnica
//
//  MODAL SWIPER:
//    Quando apri un ristorante/spiaggia/ecc. da una lista filtrata, puoi
//    fare swipe a sinistra/destra per vedere il precedente/successivo.
//    Come Instagram Stories o Google Maps cards.
//    Usa window._currentFilteredList (impostato da IncrementalRenderer in app.js).
//
//  DIPENDENZE:
//    ui-modal-contents.js → window.getModalContent(type, payload) genera l'HTML
//    data-logic.js        → window.t(), window.dbCol(), window.valIT()
//    app.js               → window._pushModalState() per il pulsante indietro
//    features.js          → window.renderReportBtn() per il bottone segnalazione
//    Leaflet.js (CDN)     → per la mappa tecnica dei sentieri
//    leaflet-elevation    → per il profilo altimetrico
//
//  USATO DA:
//    ui-renderers.js → onclick delle card chiama openModal()
//    app.js          → popstate chiama _dismissModal() per il pulsante indietro
//    app.js          → ricerca globale chiama openModal() al tap su un risultato
// ═══════════════════════════════════════════════════════════════════════════

// CSS per le animazioni del modale (slide-up, slide-down, swipe left/right, frecce)
// Iniettate una volta sola nel <head> al primo caricamento
try {
    if (!document.getElementById('f2g-modal-styles')) {
        const _s = document.createElement('style');
        _s.id = 'f2g-modal-styles';
        _s.textContent = '@keyframes modalSheetUp{from{opacity:0;transform:translateY(40px) scale(0.98)}to{opacity:1;transform:translateY(0) scale(1)}}@keyframes modalSheetDown{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(100%)}}@keyframes modalBackdropOut{from{opacity:1}to{opacity:0}}.modal-sheet-enter{animation:modalSheetUp .32s cubic-bezier(.2,.8,.2,1) both}.modal-sheet-exit{animation:modalSheetDown .25s ease-in both}.modal-backdrop-exit{animation:modalBackdropOut .2s ease-in both}'
        + '@keyframes msSlideInLeft{from{opacity:0;transform:translateX(-60px)}to{opacity:1;transform:translateX(0)}}'
        + '@keyframes msSlideInRight{from{opacity:0;transform:translateX(60px)}to{opacity:1;transform:translateX(0)}}'
        + '.ms-slide-left{animation:msSlideInLeft .28s cubic-bezier(.2,.8,.2,1) both}'
        + '.ms-slide-right{animation:msSlideInRight .28s cubic-bezier(.2,.8,.2,1) both}'
        // Schede di Cibo e Outdoor: altezza fissa, così sfogliandole non saltano
        + '.modal-scheda{height:92vh;height:92dvh}@media(min-width:768px){.modal-scheda{height:min(86vh,760px)}}'
        // Frecce ai lati solo se c'è spazio; altrimenti stanno nella pillola del contatore
        + '.ms-arrow{position:absolute;top:50%;z-index:30;width:44px;height:44px;margin-top:-22px;border-radius:50%;display:none;align-items:center;justify-content:center;background:#fff;color:#26313B;box-shadow:0 18px 36px -16px rgba(38,49,59,.5)}'
        + '.ms-arrow[data-step="-1"]{left:calc(50% - 400px)}.ms-arrow[data-step="1"]{right:calc(50% - 400px)}'
        + '@media(min-width:860px){.ms-arrow{display:flex}.ms-pill button{display:none}.ms-pill span{padding:0 10px}}'
        + '.ms-pill{display:flex;align-items:center;height:44px;border-radius:22px;background:rgba(38,49,59,.85);color:#F6F2E7;font-size:13px;font-weight:600}'
        + '.ms-pill button{width:44px;height:44px;display:flex;align-items:center;justify-content:center}'
        + '.ms-arrow:disabled,.ms-pill button:disabled{opacity:.35}'
        // Mappa della traccia GPS: in alto sul telefono, a sinistra su PC
        + '.tech-map{position:relative;flex-shrink:0;height:45vh;height:45dvh;min-height:280px}@media(min-width:768px){.tech-map{flex:1;height:auto}}'
        ;
        document.head.appendChild(_s);
    }
} catch(e) { /* CSP o browser vecchio — le animazioni degradano graziosamente */ }

// Chiude un modale con animazione slide-down + fade-out del backdrop.
// Esposta su window perché viene chiamata anche da app.js (pulsante indietro)
window._dismissModal = function(overlay) {
    if (!overlay || overlay._dismissing) return;
    overlay._dismissing = true;
    // Cleanup swiper se attivo
    if (overlay._swiperCleanup) overlay._swiperCleanup();
    const sheet = overlay.querySelector('.modal-sheet');
    if (sheet) { sheet.classList.add('modal-sheet-exit'); }
    overlay.classList.add('modal-backdrop-exit');
    const cleanup = () => { try { overlay.remove(); } catch(e){} };
    overlay.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 400); // fallback sicurezza
};

// ───────────────────────────────────────────────────────────────────────
//  MODAL SWIPER — Navigazione orizzontale tra elementi (SECONDARIO)
//
//  Aggiunge frecce ← → e swipe touch per sfogliare gli item dentro il modale.
//  Quando l'utente fa swipe o preme una freccia:
//    1. Chiude il modale corrente
//    2. Apre il modale dell'item precedente/successivo con animazione slide
//
//  Dipendenze:
//    app.js → window._currentFilteredList (la lista filtrata corrente)
//    app.js → window._currentCardRenderer (il renderer della card corrente)
// ───────────────────────────────────────────────────────────────────────
window._attachModalSwiper = function(overlay, items, startIdx, modalType) {
    if (!overlay || !items || items.length <= 1) return;

    let currentIdx = startIdx;
    const total = items.length;

    const freccia = (step) => `<button data-step="${step}" aria-label="${window.t(step < 0 ? 'nav_prev' : 'nav_next')}"><span class="material-icons" style="font-size:22px;" aria-hidden="true">${step < 0 ? 'chevron_left' : 'chevron_right'}</span></button>`;

    // Frecce ai lati (PC): restano ferme mentre la scheda cambia
    overlay.insertAdjacentHTML('beforeend', [-1, 1].map(n => freccia(n).replace('<button', '<button class="ms-arrow"')).join(''));

    // Pillola "1 / N" dentro la scheda: si ridisegna a ogni scheda nuova
    function _updateNav() {
        overlay.querySelector('.ms-nav').innerHTML = `<div class="ms-pill">${freccia(-1)}<span aria-live="polite">${currentIdx + 1} / ${total}</span>${freccia(1)}</div>`;
        overlay.querySelectorAll('[data-step]').forEach(b => {
            const step = Number(b.dataset.step);
            b.disabled = !items[currentIdx + step];
            b.onclick = (e) => { e.stopPropagation(); _navigateTo(currentIdx + step, step < 0 ? 'left' : 'right'); };
        });
    }

    // ── Naviga ad un item con animazione slide ──
    function _navigateTo(newIdx, direction) {
        if (newIdx < 0 || newIdx >= total || newIdx === currentIdx) return;

        const newItem = items[newIdx];
        // Vini e Attrazioni si aprono con il codice, gli altri con tutta la riga
        const perCodice = ['Vini', 'wine', 'attrazione', 'Attrazioni'].includes(modalType);
        const payload = perCodice ? String(newItem.POI_ID ?? newItem.ID ?? newItem.id) : encodeURIComponent(JSON.stringify(newItem)).replace(/'/g, '%27');
        const scheda = _modalSheet(modalType, payload, perCodice ? newItem : null, direction === 'left' ? 'ms-slide-left' : 'ms-slide-right');
        if (!scheda) return;
        currentIdx = newIdx;

        const conTastiera = overlay.querySelector('.modal-sheet')?.contains(document.activeElement);
        overlay.querySelector('.modal-sheet')?.remove();
        overlay.insertAdjacentHTML('afterbegin', scheda.html);
        _updateNav();
        if (conTastiera) overlay.querySelector('.modal-close').focus({ preventScroll: true });
        window._haptic?.(5);

        // ── Scroll sync: porta la card corrispondente in vista nella lista ──
        _syncListScroll(newIdx, newItem);
    }

    // ── Scroll sync con la lista sotto ──
    function _syncListScroll(idx, item) {
        // Trova la card corrispondente nel DOM della lista
        const listContainer = document.getElementById('dynamic-list');
        if (!listContainer) return;

        const cards = listContainer.querySelectorAll('[data-card-id]');
        if (!cards.length) return;

        // Cerca per data-card-id o per indice posizionale
        const itemId = String(item?.id || item?.ID || item?.POI_ID || item?.poi_id || '');
        let targetCard = null;

        if (itemId) {
            targetCard = listContainer.querySelector(`[data-card-id="${itemId}"]`);
        }
        if (!targetCard && cards[idx]) {
            targetCard = cards[idx];
        }

        if (targetCard) {
            // scrollIntoView smooth — centra la card nel viewport
            targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });

            // Flash visivo leggero per indicare quale card è quella attiva
            targetCard.style.transition = 'box-shadow 0.3s ease, transform 0.3s ease';
            targetCard.style.boxShadow = '0 0 0 3px rgba(233,196,106,0.5)';
            targetCard.style.transform = 'scale(1.01)';
            setTimeout(() => {
                targetCard.style.boxShadow = '';
                targetCard.style.transform = '';
            }, 800);
        }
    }

    // ── Touch swipe orizzontale sul modale ──
    let _sStartX = 0, _sStartY = 0, _swiping = false, _sDeltaX = 0;
    const SWIPE_THRESHOLD = 50;    // px minimi per attivare lo swipe
    const ANGLE_LOCK = 1.2;        // rapporto dy/dx sotto il quale è "orizzontale"

    function _onTouchStart(e) {
        _sStartX = e.touches[0].clientX;
        _sStartY = e.touches[0].clientY;
        _swiping = false;
        _sDeltaX = 0;
    }

    function _onTouchMove(e) {
        const dx = e.touches[0].clientX - _sStartX;
        const dy = e.touches[0].clientY - _sStartY;

        // Lock: deve essere un gesto prevalentemente orizzontale
        if (!_swiping && Math.abs(dx) > 15 && Math.abs(dx) > Math.abs(dy) * ANGLE_LOCK) {
            _swiping = true;
        }

        if (_swiping) {
            _sDeltaX = dx;
            // Feedback visivo: leggero spostamento del sheet
            const currentSheet = overlay.querySelector('.modal-sheet');
            if (currentSheet) {
                const dampedX = dx * 0.3;
                currentSheet.style.transform = `translateX(${dampedX}px)`;
                currentSheet.style.transition = 'none';
            }
        }
    }

    function _onTouchEnd() {
        if (!_swiping) return;
        _swiping = false;

        const currentSheet = overlay.querySelector('.modal-sheet');
        if (currentSheet) {
            currentSheet.style.transition = 'transform 0.2s ease';
            currentSheet.style.transform = '';
        }

        if (Math.abs(_sDeltaX) > SWIPE_THRESHOLD) {
            if (_sDeltaX > 0) {
                // Swipe verso destra → item precedente
                _navigateTo(currentIdx - 1, 'left');
            } else {
                // Swipe verso sinistra → item successivo
                _navigateTo(currentIdx + 1, 'right');
            }
        }
        _sDeltaX = 0;
    }

    overlay.addEventListener('touchstart', _onTouchStart, { passive: true });
    overlay.addEventListener('touchmove',  _onTouchMove,  { passive: true });
    overlay.addEventListener('touchend',   _onTouchEnd,   { passive: true });

    // ── Keyboard nav (accessibilità desktop) ──
    function _onKeyNav(e) {
        if (document.getElementById('tech-modal-overlay')) return; // sopra c'è la traccia GPS
        if (e.key === 'ArrowLeft')  { e.preventDefault(); _navigateTo(currentIdx - 1, 'left'); }
        if (e.key === 'ArrowRight') { e.preventDefault(); _navigateTo(currentIdx + 1, 'right'); }
    }
    document.addEventListener('keydown', _onKeyNav);

    // ── Cleanup function (chiamata da _dismissModal) ──
    overlay._swiperCleanup = function() {
        overlay.removeEventListener('touchstart', _onTouchStart);
        overlay.removeEventListener('touchmove',  _onTouchMove);
        overlay.removeEventListener('touchend',   _onTouchEnd);
        document.removeEventListener('keydown', _onKeyNav);
    };

    _updateNav();
};

// Le schede di Cibo e Outdoor: contatore, testo che scorre e piede fisso con le azioni.
// Le altre finestre (trasporti, alloggi…) mantengono il loro aspetto.
const _SCHEDE = ['ristorante', 'restaurant', 'product', 'Vini', 'wine', 'attrazione', 'Attrazioni', 'Spiagge', 'sentieroInfo'];

const _rigaDi = (payload) => { try { return JSON.parse(decodeURIComponent(payload)); } catch { return null; } };
const _nomeDi = (r, leggi) => ['Nome', 'Prodotti', 'Attrazioni', 'nome'].map(k => leggi(r, k)).find(Boolean) || '';
const _codiceDi = (r) => String(r.POI_ID ?? r.ID ?? r.id ?? '');

// HTML completo di una finestra. Usata all'apertura e quando si sfoglia.
function _modalSheet(type, payload, item, animazione) {
    const content = window.getModalContent(type, payload, item);
    if (!content?.html) return null;
    const chiudi = (classi) => `<button class="modal-close ${classi} rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer touch-manipulation" onclick="window._dismissModal(this.closest('.fixed'))" aria-label="${window.t('close_label')}">
            <span class="material-icons" style="font-size:20px;" aria-hidden="true">close</span>
        </button>`;

    if (!_SCHEDE.includes(type)) {
        const classi = content.class || 'bg-white w-full max-w-md rounded-t-[1.75rem] md:rounded-[2rem] shadow-2xl overflow-hidden relative overflow-y-auto max-h-[85vh] max-h-[85dvh]';
        return { onRender: content.onRender, html: `
    <div class="modal-sheet ${classi} ${animazione} transform transition-all scale-100">
        ${chiudi('absolute top-3 right-4 z-20 w-9 h-9 bg-slate-100/90 backdrop-blur text-slate-500 shadow-sm')}
        ${content.html}
    </div>` };
    }

    const riga = item || _rigaDi(payload) || {};
    return { onRender: content.onRender, html: `
    <div class="modal-sheet modal-scheda ${animazione} relative w-full max-w-2xl flex flex-col overflow-hidden bg-white rounded-t-[24px] md:rounded-[24px] shadow-lift">
        <div class="absolute inset-x-0 top-0 z-20 p-3 flex items-center justify-between pointer-events-none">
            <div class="ms-nav pointer-events-auto"></div>
            ${chiudi('pointer-events-auto w-11 h-11 bg-white/95 text-ink shadow-card')}
        </div>
        <div class="modal-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain">${content.html}</div>
        <footer class="shrink-0 border-t border-ink/10 bg-white px-3 pt-3 md:px-7" style="padding-bottom:max(6px, env(safe-area-inset-bottom));">
            <div class="flex items-stretch gap-2">${content.actions || ''}</div>
            <div class="flex justify-center pt-1">${window.renderReportBtn(type, _codiceDi(riga), _nomeDi(riga, window.dbCol))}</div>
        </footer>
    </div>` };
}

window.openModal = async function(type, payload) {
    // ── History: pusha stato modale per il back button ──
    if (window._pushModalState) window._pushModalState();

    const modal = document.createElement('div');
    // Bottom-sheet su mobile (items-end), centrato su desktop (md:items-center)
    modal.className = 'fixed inset-0 z-[100] bg-ink/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(modal);

    // ── Chiudi con Escape (accessibilità) ──
    const _onEscape = (e) => { if (e.key === 'Escape' && !document.getElementById('tech-modal-overlay')) { window._dismissModal(modal); document.removeEventListener('keydown', _onEscape); } };
    document.addEventListener('keydown', _onEscape);
    // Cleanup: quando l'overlay viene rimosso, rimuovi il listener
    const _escObs = new MutationObserver(() => { if (!modal.parentNode) { modal._swiperCleanup?.(); document.removeEventListener('keydown', _onEscape); _escObs.disconnect(); } });
    try { _escObs.observe(document.body, { childList: true }); } catch(e) {}

    // ── Backdrop dismiss: solo tap diretto, protetto da drag accidentali ──
    let _bgTouchMoved = false;
    modal.addEventListener('touchstart', () => { _bgTouchMoved = false; }, { passive: true });
    modal.addEventListener('touchmove',  () => { _bgTouchMoved = true; },  { passive: true });
    modal.onclick = (e) => { 
        if(e.target === modal && !_bgTouchMoved) {
            window._dismissModal(modal);
        }
    };

    // ── Smart swipe-down: chiude SOLO quando lo scroll è in cima ──
    // Risolve il conflitto scroll-contenuto vs dismiss-gesto
    let _swipeStartY = 0, _swipeStartX = 0, _swipeActive = false, _swipeStartedAtTop = false;
    modal.addEventListener('touchstart', e => {
        _swipeStartY = e.touches[0].clientY;
        _swipeStartX = e.touches[0].clientX;
        const inner = modal.querySelector('.modal-scroll') || modal.querySelector('.modal-sheet');
        _swipeStartedAtTop = inner ? inner.scrollTop <= 5 : true;
        _swipeActive = false;
    }, { passive: true });
    modal.addEventListener('touchmove', e => {
        if (!_swipeStartedAtTop) return; // scroll normale, non interferire
        const dy = e.touches[0].clientY - _swipeStartY;
        const dx = e.touches[0].clientX - _swipeStartX;
        // Attiva solo se gesto chiaramente verso il basso
        if (!_swipeActive && dy > 10 && Math.abs(dy) > Math.abs(dx) * 1.5) {
            _swipeActive = true;
        }
        if (_swipeActive) {
            const inner = modal.querySelector('.modal-sheet');
            if (inner) {
                inner.style.transform = `translateY(${Math.min(dy * 0.5, 100)}px)`;
                inner.style.opacity   = String(Math.max(0.4, 1 - dy / 300));
                inner.style.transition = 'none';
            }
        }
    }, { passive: true });
    modal.addEventListener('touchend', e => {
        if (!_swipeActive) return;
        _swipeActive = false;
        const dy = e.changedTouches[0].clientY - _swipeStartY;
        const inner = modal.querySelector('.modal-sheet');
        if (dy > 100) {
            // Dismiss con animazione fluida
            if (inner) {
                inner.style.transition = 'transform 0.25s ease-in, opacity 0.2s ease-in';
                inner.style.transform  = 'translateY(100%)';
                inner.style.opacity    = '0';
            }
            setTimeout(() => modal.remove(), 280);
        } else if (inner) {
            // Snap back
            inner.style.transition = 'transform 0.3s cubic-bezier(0.2,0.8,0.2,1), opacity 0.3s ease';
            inner.style.transform  = '';
            inner.style.opacity    = '';
            setTimeout(() => { inner.style.transition = ''; }, 350);
        }
    }, { passive: true });

    let item = null; 
    // Sempre dalla tabella giusta: i codici (P01…) si ripetono, e da preferiti, mappa
    // o ricerca currentTableData può essere un'altra tabella.
    const tabella = { Vini: 'Vini', wine: 'Vini', Attrazioni: 'Attrazioni', attrazione: 'Attrazioni' }[type];
    if (tabella) {
        const righe = await window._righe(tabella).catch(() => []);
        item = righe.find(i => i.id == payload || i.ID == payload || i.POI_ID == payload);
        if (!modal.isConnected) return; // chiusa durante il caricamento
    }

    if (!window.getModalContent) { modal.remove(); return; }
    
    const scheda = _modalSheet(type, payload, item, 'modal-sheet-enter');
    if (!scheda) { modal.remove(); return; }
    modal.innerHTML = scheda.html;

    if (typeof scheda.onRender === 'function') {
        setTimeout(() => scheda.onRender(), 50);
    }

    // ── MODAL SWIPER: se la scheda viene da una lista, si sfoglia con frecce e swipe ──
    // Si confrontano codice e nome: i codici (P01…) si ripetono tra tabelle diverse.
    const riga = item || _rigaDi(payload);
    if (_SCHEDE.includes(type) && riga) {
        const list = window._currentFilteredList || [];
        const idx  = list.findIndex(r => _codiceDi(r) === _codiceDi(riga) && _nomeDi(r, window.valIT) === _nomeDi(riga, window.valIT));
        if (idx >= 0) window._attachModalSwiper(modal, list, idx, type);
    }
};

// ───────────────────────────────────────────────────────────────────────
//  MAPPA TECNICA SENTIERO — Fullscreen con profilo altimetrico (SECONDARIO)
//
//  Apre una pagina fullscreen con:
//    - Stats in alto (distanza, durata, dislivello, altitudine max)
//    - Mappa Leaflet con traccia GPX rossa
//    - Profilo altimetrico interattivo (leaflet-elevation)
//    - Bottoni: GPS tracking, download GPX, chiudi
//
//  Dipendenze:
//    Leaflet.js + leaflet-gpx + leaflet-elevation (CDN)
//    data-logic.js → window.t() per le etichette tradotte
//    app.js Sezione 13 → toggleGPS() per il tracking GPS sulla mappa
// ───────────────────────────────────────────────────────────────────────
// Bottoni in fondo alla traccia GPS. Usata anche da toggleGPS() in app.js
window._techBtn = (tono) => 'flex-1 min-w-0 h-12 rounded-2xl px-2 text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-transform '
    + { sabbia: 'bg-sand text-ink', terra: 'bg-terra text-white', ink: 'bg-ink text-sand', attesa: 'bg-ct-yellow text-ink' }[tono];

window.openTechMap = function(safeObj) {
    try {
        const s = JSON.parse(decodeURIComponent(safeObj));
        let gpxUrl = s.gpx_url ? s.gpx_url.trim() : null;

        // Dati con formattazione e fallback
        const dist = s.distanza_km || '--';
        const dur = s.durata_minuti || '--';
        const d_plus = s.dislivello_positivo || s.dislivello_passivo || '--';
        const d_minus = s.dislivello_negativo || '--';
        const alt_max = s.altitudine_max || '--';
        const alt_min = s.altitudine_minima || '--';
        
        const mapContainerId = 'tech-map-canvas-' + Math.floor(Math.random() * 10000);

        const { nome, via } = window._trailNome(s);
        const dato = (icon, valore, unita, chiave) => `
                        <div class="rounded-2xl bg-sand p-3 min-w-0">
                            <dt class="flex items-center gap-1 text-xs text-ink/70"><span class="material-icons text-sm text-olive" aria-hidden="true">${icon}</span><span class="truncate">${window.t(chiave)}</span></dt>
                            <dd class="mt-0.5 font-serif text-xl font-semibold text-ink">${valore}<span class="ml-0.5 font-sans text-xs font-medium text-ink/60">${unita}</span></dd>
                        </div>`;

        const modalHtml = `
            <div class="bg-white w-full h-full md:max-w-5xl md:h-[min(720px,90vh)] md:rounded-[24px] flex flex-col md:flex-row relative overflow-hidden shadow-lift">

                <div class="tech-map z-0">
                    <button onclick="closeModal()" class="absolute top-3 right-3 z-[500] w-11 h-11 bg-white/95 rounded-full flex items-center justify-center text-ink shadow-card active:scale-90 transition-transform"
                            aria-label="${window.t('close_label')}">
                        <span class="material-icons text-xl" aria-hidden="true">close</span>
                    </button>
                    <div id="${mapContainerId}" class="bg-olive/10" style="position:absolute; inset:0;"></div>
                </div>

                <div class="flex-1 min-h-0 flex flex-col md:max-w-sm md:border-l md:border-ink/10">
                    <div class="tech-scroll-wrapper flex-1 min-h-0 overflow-y-auto p-5">
                        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-terra">${window.t('gps_track')}</p>
                        <h2 class="mt-1 font-serif text-2xl font-semibold leading-tight text-ink">${window.escapeHtml(nome)}${via ? ` <span class="italic text-ink/70">(${window.escapeHtml(via)})</span>` : ''}</h2>
                        <dl class="mt-4 grid grid-cols-2 gap-2">
                            ${dato('straighten', dist, 'km', 'distance')}${dato('schedule', dur, 'min', 'duration')}
                            ${dato('trending_up', d_plus, 'm', 'ascent')}${dato('trending_down', d_minus, 'm', 'descent')}
                            ${dato('keyboard_arrow_up', alt_max, 'm', 'alt_max')}${dato('keyboard_arrow_down', alt_min, 'm', 'alt_min')}
                        </dl>
                        <div id="elevation-div" class="hidden mt-4 p-2 rounded-2xl border border-ink/10 h-[180px]"></div>
                    </div>

                    <div class="shrink-0 flex gap-2 border-t border-ink/10 p-3" style="padding-bottom:max(12px, env(safe-area-inset-bottom));">
                        <button class="${window._techBtn('sabbia')}" onclick="window.downloadGPX('${gpxUrl}')">
                            <span class="material-icons text-sm">download</span> GPX
                        </button>
                        <button id="btn-toggle-ele" class="${window._techBtn('sabbia')}" onclick="toggleElevationChart()">
                            <span class="material-icons text-sm">show_chart</span> ${window.t('chart_label')}
                        </button>
                        <button id="btn-gps" class="${window._techBtn('terra')}" onclick="window.toggleGPS()">
                            <span class="material-icons text-sm">my_location</span> GPS
                        </button>
                    </div>
                </div>
            </div>
        `;

        let modalOverlay = document.createElement('div');
        modalOverlay.id = 'tech-modal-overlay';
        modalOverlay.className = 'fixed inset-0 z-[200] bg-ink/70 backdrop-blur-sm flex items-center justify-center p-0 md:p-6 animate-fade';
        modalOverlay.setAttribute('role', 'dialog');
        modalOverlay.setAttribute('aria-modal', 'true');
        modalOverlay.innerHTML = modalHtml;
        document.body.appendChild(modalOverlay);

        setTimeout(() => { initLeafletMap(mapContainerId, gpxUrl); }, 300);

    } catch (e) { console.error("Errore TechMap:", e); }
};
// Mostra/nasconde il grafico altimetrico nella mappa tecnica
window.toggleElevationChart = function() {
    const elDiv = document.getElementById('elevation-div');
    const btn = document.getElementById('btn-toggle-ele');
    
    if (!elDiv || !btn) return;

    const isHidden = elDiv.classList.contains('hidden');

    if (isHidden) {
        elDiv.classList.remove('hidden');
        
        btn.innerHTML = '<span class="material-icons text-sm">close</span> ' + (window.t('close_label') || 'Chiudi');
        btn.className = window._techBtn('ink');
        
        if (window.currentMap) {
            setTimeout(() => { window.currentMap.invalidateSize(); }, 100);
        }

        const wrapper = document.querySelector('.tech-scroll-wrapper');
        if (wrapper) {
            setTimeout(() => wrapper.scrollTo({ top: wrapper.scrollHeight, behavior: 'smooth' }), 100);
        }

    } else {
        elDiv.classList.add('hidden');
        
        btn.innerHTML = '<span class="material-icons text-sm">show_chart</span> ' + (window.t('chart_label') || 'Grafico');
        btn.className = window._techBtn('sabbia');
        
        if (window.currentMap) {
            setTimeout(() => { window.currentMap.invalidateSize(); }, 50);
        }
    }
};

// Scarica il file GPX del sentiero (apre il link in un nuovo tab)
window.downloadGPX = function(url) {
    if(!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = url.split('/').pop();
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// toggleGPS: implementazione in app.js — usa _requestGeoPermission + modal branded

// Chiude la mappa tecnica fullscreen (rimuove overlay + pulisce GPS)
// Chiamata da: bottone X nella mappa tecnica, pulsante indietro (popstate)
window.closeModal = function() {
    const m = document.getElementById('tech-modal-overlay');
    if (m) m.remove();
    
    const oldM = document.getElementById('modal-container');
    if (oldM) oldM.remove();

    // Ferma il GPS tracker della mappa sentieri se attivo
    if (window.GeoTracker) {
        window.GeoTracker.stop('sentieri');
        window.GeoTracker.stop('bus');
    }

    // Pulisce i marker GPS lasciati sulla mappa sentieri
    if (window.userMarker && window.currentMap) {
        try { window.currentMap.removeLayer(window.userMarker); } catch(e) {}
        window.userMarker = null;
    }
    if (window.userAccuracyCircle && window.currentMap) {
        try { window.currentMap.removeLayer(window.userAccuracyCircle); } catch(e) {}
        window.userAccuracyCircle = null;
    }

    if (window.currentMap) { 
        window.currentMap.off();
        window.currentMap.remove(); 
        window.currentMap = null; 
    }
};

// Funzione Inizializzazione Mappa (Invariata)
function initLeafletMap(divId, gpxUrl) {
    const el = document.getElementById(divId);
    if (!el) return;
    
    // Assicura che il container abbia dimensione
    if(el.clientHeight === 0) el.style.height = '450px';

    if (window.currentMap) { 
        window.currentMap.off();
        window.currentMap.remove(); 
        window.currentMap = null; 
    }
    document.getElementById('elevation-div').innerHTML = '';

    const map = L.map(divId);
    window.currentMap = map;
    map.setView([44.118, 9.711], 13); 

    L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 16, attribution: 'OpenTopoMap'
    }).addTo(map);

    if (gpxUrl) {
        try {
            const elevationOptions = {
                theme: "steelblue-theme",
                detached: true,
                elevationDiv: "#elevation-div",
                xAttr: 'dist', yAttr: 'altitude', 
                time: false, summary: false, followMarker: true,
                margins: { top: 20, right: 20, bottom: 20, left: 50 },
                polyline: { color: '#D32F2F', opacity: 0.9, weight: 5 }
            };
            L.control.elevation(elevationOptions).addTo(map).load(gpxUrl);
        } catch (e) {
            new L.GPX(gpxUrl, { async: true, polyline_options: { color: 'red' } })
              .on('loaded', e => map.fitBounds(e.target.getBounds())).addTo(map);
        }
    }
    setTimeout(() => { map.invalidateSize(); }, 300);
} 

// eseguiRicercaBus: implementazione canonica in app.js
// eseguiRicercaTraghetto: implementazione canonica in app.js


// ── FUNZIONI BUS / FERRY / GPS ──────────────────────────────
// Tutte spostate in app.js (caricato dopo) che è la fonte canonica.
// initBusMap, loadAllStops, handleBusSelectionChange,
// setBusStop, toggleBusMap, handleBusSelectionChange,
// initFerrySearch, handleFerrySelectionChange, flashInputFeedback 
// ─────────────────────────────────────────────────────────────