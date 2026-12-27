// ═══════════════════════════════════════════════════════════════════════════
//  ui-modal-contents.js — CONTENUTO DEI MODALI (PRIMARIO)
//
//  Contiene la funzione getModalContent(type, payload) che genera l'HTML
//  per ogni tipo di bottom-sheet. È il "catalogo" dei template modali.
//
//  TIPI SUPPORTATI:
//    'ristorante'/'restaurant' → Dettagli ristorante (foto, descrizione, mappa, tel)
//    'product'                 → Dettagli prodotto (foto, descrizione, ideale per)
//    'Vini'/'wine'             → Dettagli vino (fetch da Supabase per ID, uve, gradi, abbinamenti)
//    'attrazione'/'Attrazioni' → Dettagli attrazione (fetch da Supabase per POI_ID)
//    'Spiagge'                 → Dettagli spiaggia (foto, descrizione, come arrivare)
//    'sentieroInfo'            → Scheda sentiero (stats, regole, fonti ufficiali)
//    'transport'               → Form ricerca trasporti (bus/train/ferry)
//
//  COME FUNZIONA:
//    1. openModal() in ui-modal.js chiama getModalContent(type, payload)
//    2. Questa funzione restituisce { html, class?, onRender?, actions? }
//       (actions = bottoni del piede fisso, nelle schede di Cibo e Outdoor)
//    3. ui-modal.js inserisce l'HTML nel bottom-sheet
//    4. Se c'è onRender(), viene chiamata dopo il rendering (per mappe, fetch, ecc.)
//
//  DIPENDENZE:
//    data-logic.js → window.t(), window.dbCol(), window.valIT(), window.getSmartUrl(),
//                    window.supabaseClient, window.FERRY_STOPS, isItalianHoliday()
//    features.js   → window.renderHeartBtnOverlay() per il cuoricino
//    Leaflet.js    → per le mini-mappe nelle card spiaggia/attrazione
//
//  USATO DA: ui-modal.js → openModal()
// ═══════════════════════════════════════════════════════════════════════════

// ── Pezzi comuni delle schede di Cibo e Outdoor ──

// Bottone del piede fisso
const _sheetBtn = (icon, label, onclick, tono = 'ink') => `
    <button onclick="${onclick}" class="flex-1 min-w-0 min-h-[48px] rounded-2xl px-3 py-1.5 flex items-center justify-center gap-2 text-sm font-semibold leading-tight active:scale-95 transition-transform touch-manipulation ${tono === 'terra' ? 'bg-terra text-white' : 'bg-ink text-sand'}">
        <span class="material-icons text-lg" aria-hidden="true">${icon}</span><span>${label}</span>
    </button>`;
// Cuore + "Vedi sulla mappa" + "Chiama" (se ci sono coordinate / telefono)
const _sheetActions = (tipo, riga, lat, lon, tel) => window.renderHeartBtnSheet(window.WL.crea(tipo, riga), !(lat && lon) && !tel)
    + (lat && lon ? _sheetBtn('map', window.t('trail_btn_onmap'), `window._dismissModal(this.closest('.fixed')); window.openMapBtn(event, ${Number(lat)}, ${Number(lon)}, '${tipo}')`) : '')
    + (tel ? _sheetBtn('call', window.t('btn_call'), `window.location.href='tel:${String(tel).replace(/[^+\d]/g, '')}'`, 'terra') : '');

// Testata con foto: sopra c'è un'etichetta, sotto il titolo. Se la foto manca resta l'icona.
const _sheetPhoto = ({ img, riserva, icon, etichetta, titolo }) => `
    <div class="relative aspect-[16/10] md:aspect-[2/1] overflow-hidden bg-olive flex items-center justify-center">
        <span class="material-icons text-7xl text-sand/40" aria-hidden="true">${icon}</span>
        <img src="${img}" alt="" class="absolute inset-0 w-full h-full object-cover" onerror="${riserva ? `this.onerror=function(){this.remove()};this.src='${riserva}'` : 'this.remove()'}">
        <div class="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/25 to-transparent pointer-events-none"></div>
        <div class="absolute inset-x-0 bottom-0 p-5 md:p-7 flex flex-col items-start gap-2.5">
            ${etichetta || ''}
            <h2 class="font-serif text-3xl md:text-4xl font-semibold leading-tight text-sand">${titolo}</h2>
        </div>
    </div>`;
const _sheetBody = (html) => `<div class="flex flex-col gap-5 p-5 md:p-7">${html}</div>`;
const _sheetMeta = (icon, testo) => testo ? `<p class="flex items-center gap-1.5 text-sm font-medium text-ink/70"><span class="material-icons text-base text-olive" aria-hidden="true">${icon}</span>${testo}</p>` : '';
const _sheetText = (testo) => testo ? `<p class="text-base leading-relaxed text-ink/80">${testo}</p>` : '';
const _sheetNote = (icon, titolo, testo, tono = 'olive') => testo ? `
    <div class="rounded-2xl p-4 ${tono === 'terra' ? 'bg-terra/10' : 'bg-olive/10'}">
        <p class="flex items-center gap-1.5 text-sm font-semibold ${tono === 'terra' ? 'text-terra' : 'text-olive'}"><span class="material-icons text-base" aria-hidden="true">${icon}</span>${titolo}</p>
        <p class="mt-1 leading-relaxed text-ink">${testo}</p>
    </div>` : '';
// Alcune traduzioni iniziano con un'emoji: nelle schede c'è già l'icona
const _senzaEmoji = (testo) => testo.replace(/^[^\p{L}\p{N}]+/u, '');

// Funzione principale: riceve il tipo di modale e il payload (dati),
// restituisce l'HTML da inserire nel bottom-sheet.
window.getModalContent = function(type, payload, item) {
    
    let contentHtml = '';
    let modalClass = ''; 

    // --- RISTORANTE ---
   if (type === 'ristorante' || type === 'restaurant') {
    const item = JSON.parse(decodeURIComponent(payload));
    const esc = window.escapeHtml || (s => s);
    const nome = esc(window.dbCol(item, 'Nome'));
    const nomeIT = window.valIT(item, 'Nome');
    return {
        html: _sheetPhoto({
            img: window.getSmartUrl(nomeIT, '', 900), riserva: window._restaurantCover(nomeIT), icon: 'restaurant',
            etichetta: window.borgoPillHtml(window.dbCol(item, 'Paesi')), titolo: nome,
        }) + _sheetBody(_sheetMeta('place', esc(item.Indirizzo || '')) + _sheetText(esc(window.dbCol(item, 'Descrizioni')) || window.t('desc_missing'))),
        actions: _sheetActions('ristorante', item, item.lat_ri, item.long_ri, item.Numero || item.Telefono),
    };
    }
    // --- ALLOGGI (dati e HTML in alloggi.js) ---
    else if (type === 'alloggio') {
        contentHtml = window.alloggioSheetHtml(payload);
    }
    // --- NOLEGGI (dati e HTML in noleggi.js) ---
    else if (type === 'noleggio') {
        contentHtml = window.noleggioSheetHtml(payload);
    }
    // --- PRODOTTI ---
    else if (type === 'product') {
        const p = JSON.parse(decodeURIComponent(payload));
        const esc = window.escapeHtml || (s => s);
        const nome = esc(window.dbCol(p, 'Prodotti') || window.dbCol(p, 'Nome'));
        const nomeIT = window.valIT(p, 'Prodotti') || window.valIT(p, 'Nome');
        const tipo = esc(window._prodottoTipo(p));
        return {
            html: _sheetPhoto({
                img: window.getSmartUrl(p.Prodotti_foto || nomeIT, '', 900), icon: 'lunch_dining', titolo: nome,
                etichetta: tipo ? `<span class="rounded-full bg-sand/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink">${tipo}</span>` : '',
            }) + _sheetBody(_sheetText(esc(window.dbCol(p, 'Descrizione'))) + _sheetNote('auto_awesome', window.t('ideal_for'), esc(window.dbCol(p, 'Ideale per')))),
            actions: window.renderHeartBtnSheet(window.WL.crea('prodotto', p), true),
        };
    }

    // --- VINI ---
    else if (type === 'Vini' || type === 'wine') {
        if (!item) { return { html: '', class: '' }; }
        const esc = window.escapeHtml || (s => s);
        const nome = esc(window.dbCol(item, 'Nome'));
        const produttore = esc(window.dbCol(item, 'Produttore'));
        const uve = String(window.dbCol(item, 'Uve')).split(/[,、，]/).map(u => esc(u.trim())).filter(Boolean);
        const gradi = esc(window.dbCol(item, 'Gradi'));
        const foto = window.dbCol(item, 'Foto');
        const tipo = esc(window.dbCol(item, 'Tipo'));
        // Stessi toni della card: Bianco giallo paglierino, Orange terracotta, Rosso vinaccia
        const tipoIT = String(window.valIT(item, 'Tipo')).toLowerCase();
        const tono = tipoIT.includes('bianco') ? 'bg-ct-yellow/30 text-[#7A5A10]' : tipoIT.includes('rosso') ? 'bg-ct-wine/10 text-ct-wine' : 'bg-terra/10 text-terra';

        return {
            html: `
            ${foto ? `<img src="${foto}" alt="" class="w-full aspect-[16/10] md:aspect-[2/1] object-cover" onerror="this.remove()">` : ''}
            <div class="bg-sand px-5 pb-6 ${foto ? 'pt-6' : 'pt-16'} md:px-7">
                ${tipo ? `<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${tono}"><span class="material-icons text-sm" aria-hidden="true">wine_bar</span>${tipo}</span>` : ''}
                <h2 class="mt-3 font-serif text-3xl md:text-4xl font-semibold leading-tight text-ink">${nome}</h2>
                ${produttore ? `<p class="mt-1 flex items-center gap-1.5 text-sm font-medium text-ink/70"><span class="material-icons text-base" aria-hidden="true">storefront</span>${produttore}</p>` : ''}
            </div>` + _sheetBody(`
                <dl class="grid grid-cols-3 divide-x divide-ink/10 rounded-2xl border border-ink/10">
                    <div class="p-3.5"><dt class="text-xs font-medium text-ink/60">${window.t('wine_deg')}</dt><dd class="mt-0.5 font-serif text-2xl font-semibold text-ink">${gradi || '--'}</dd></div>
                    <div class="col-span-2 p-3.5"><dt class="text-xs font-medium text-ink/60">${window.t('wine_grapes')}</dt>
                        <dd class="mt-1.5 flex flex-wrap gap-1.5">${uve.map(u => `<span class="rounded-full bg-sand px-2.5 py-0.5 text-[13px] font-medium text-ink">${u}</span>`).join('') || '--'}</dd></div>
                </dl>
                ${_sheetNote('restaurant', window.t('wine_pairings'), esc(window.dbCol(item, 'Abbinamenti')))}
                ${_sheetText(esc(window.dbCol(item, 'Descrizione')))}`),
            actions: window.renderHeartBtnSheet(window.WL.crea('vino', item), true),
        };
    }

    // --- SENTIERI ---
    else if (type === 'trail') {
        const p = JSON.parse(decodeURIComponent(payload));
        const titolo = window.dbCol(p, 'Paesi') || p.Nome;
        const nomeSentiero = p.Nome || '';
        const dist = p.Distanza || '--';
        const dura = p.Durata || '--';
        const diff = p.Tag || p.Difficolta || 'Media'; 
        const desc = window.dbCol(p, 'Descrizione') || '';
        let linkGpx = p.Link_Gpx || p.Link_gpx || p.gpxlink || p.Mappa || p.Gpx;
        if (!linkGpx) {
            const key = Object.keys(p).find(k => k.toLowerCase().includes('gpx') || k.toLowerCase().includes('mappa'));
            if (key) linkGpx = p[key];
        }

        contentHtml = `
        <div class="p-6">
            <h2 class="text-center font-serif text-2xl font-bold text-slate-800 mb-1">${titolo}</h2>
            ${nomeSentiero ? `<p class="text-center text-sm font-medium text-slate-500 mb-6">${nomeSentiero}</p>` : ''}
            
            <div class="grid grid-cols-3 gap-3 mb-6">
                <div class="bg-ct-sand p-3 rounded-2xl text-center border border-slate-100">
                    <span class="material-icons text-primary mb-1">straighten</span>
                    <div class="font-extrabold text-slate-700 text-lg leading-none">${dist}</div>
                    <div class="text-[11px] uppercase font-bold text-slate-400 mt-1">${window.t('distance')}</div>
                </div>
                <div class="bg-ct-sand p-3 rounded-2xl text-center border border-slate-100">
                    <span class="material-icons text-primary mb-1">schedule</span>
                    <div class="font-extrabold text-slate-700 text-lg leading-none">${dura}</div>
                    <div class="text-[11px] uppercase font-bold text-slate-400 mt-1">${window.t('duration')}</div>
                </div>
                <div class="bg-ct-sand p-3 rounded-2xl text-center border border-slate-100">
                    <span class="material-icons text-primary mb-1">terrain</span>
                    <div class="font-extrabold text-slate-600 text-sm pt-1 leading-none uppercase">${diff}</div>
                    <div class="text-[11px] uppercase font-bold text-slate-400 mt-2">${window.t('level')}</div>
                </div>
            </div>

            <div class="flex flex-col gap-3 mb-6">
                ${linkGpx ? `
                <a href="${linkGpx}" download="${nomeSentiero || 'percorso'}.gpx" target="_blank" class="flex items-center justify-center gap-2 w-full py-3 bg-ct-sage text-white font-bold rounded-2xl shadow-soft active:scale-95 transition-transform">
                    <span class="material-icons">file_download</span> ${window.t('btn_download_gpx')}
                </a>` : `
                <div class="flex items-center justify-center gap-2 w-full py-3 bg-red-50 text-red-500 font-bold rounded-xl border border-red-100">
                    <span class="material-icons">error_outline</span> ${window.t('gpx_missing')}
                </div>`}
            </div>

            <div class="prose prose-slate prose-p:text-slate-600 prose-sm text-justify">
                ${desc}
            </div>
        </div>`;
    }

  else if (type === 'sentieroInfo') {
    let item = {};
    try { item = JSON.parse(decodeURIComponent(payload)); } catch(e) {}
    const esc = window.escapeHtml || (s => s);

    const { nome, via } = window._trailNome(item);
    const desc = window.dbCol(item, 'Descrizione') || window.dbCol(item, 'descrizione') || '';
    const safeObj = encodeURIComponent(JSON.stringify(item)).replace(/'/g, "%27");
    const regola = (icon, chiave) => `
                <li class="flex gap-3">
                    <span class="w-9 h-9 shrink-0 rounded-full bg-white text-olive flex items-center justify-center"><span class="material-icons text-lg" aria-hidden="true">${icon}</span></span>
                    <div><p class="text-sm font-semibold text-ink">${_senzaEmoji(window.t(chiave + '_label'))}</p><p class="text-sm leading-relaxed text-ink/70">${window.t(chiave + '_text')}</p></div>
                </li>`;
    const fonte = (url, chiave) => `
                <a href="${url}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold text-olive underline underline-offset-4">
                    <span class="material-icons text-base" aria-hidden="true">open_in_new</span>${window.t(chiave)}</a>`;

    return {
        html: `
        <div class="bg-olive px-5 pb-16 pt-16 md:px-7 text-sand">
            <p class="text-xs font-semibold uppercase tracking-[0.2em] text-sand/90">${esc([window._trailCai(item), (item.nome_partenza || '').trim()].filter(Boolean).join(' · '))}</p>
            <h2 class="mt-2 font-serif text-3xl md:text-4xl font-semibold leading-tight">${esc(nome)}${via ? ` <span class="italic text-sand/90">(${esc(via)})</span>` : ''}</h2>
        </div>` + _sheetBody(`
            <div class="relative -mt-16 rounded-2xl bg-white p-3.5 shadow-lift">${window._trailFactsHtml(item)}</div>
            ${item.accesso ? window._trailAccessHtml(item) : ''}
            ${desc ? `<section><h3 class="font-serif text-lg font-semibold text-ink mb-1">${window.t('trail_desc_label')}</h3><div class="leading-relaxed text-ink/80">${desc}</div></section>` : ''}
            <section class="rounded-2xl bg-sand p-4">
                <h3 class="font-serif text-lg font-semibold text-ink">${_senzaEmoji(window.t('trail_rules_title'))}</h3>
                <p class="mt-1 text-sm text-ink/70">${window.t('trail_rules_intro')}</p>
                <ul class="mt-3 flex flex-col gap-3">${regola('hiking', 'trail_rule_shoes')}${regola('thunderstorm', 'trail_rule_weather')}${regola('water_drop', 'trail_rule_water')}</ul>
            </section>
            <section>
                <h3 class="font-serif text-lg font-semibold text-ink">${_senzaEmoji(window.t('trail_sources_title'))}</h3>
                <p class="mt-1 text-sm text-ink/70">${window.t('trail_sources_intro')}</p>
                <div class="mt-1 flex flex-col items-start">${fonte('http://www.parconazionale5terre.it/sentieri-outdoor.php', 'trail_source1_label')}${fonte('https://www.cailaspezia.it/', 'trail_source2_label')}</div>
                <p class="mt-3 text-sm text-ink/60">${window.t('trail_footer_hint')}</p>
            </section>`),
        actions: window.renderHeartBtnSheet(window.WL.crea('sentiero', item), !item.gpx_url)
            + (item.gpx_url && item.POI_ID ? _sheetBtn('map', window.t('trail_btn_onmap'), `window._dismissModal(this.closest('.fixed')); window.openTrailOnMap('${item.POI_ID}')`) : '')
            + (item.gpx_url ? _sheetBtn('route', window.t('gps_track'), `window.openTechMap('${safeObj}')`, 'terra') : ''),
    };
}

    // --- SPIAGGE ---
    else if (type === 'Spiagge') {
        let beachItem = {};
        try { beachItem = JSON.parse(decodeURIComponent(payload)); } catch(e) { if(item) beachItem = item; }
        if (!beachItem || Object.keys(beachItem).length === 0) { return { html: `<div class="p-8 text-center text-slate-500">Dati non trovati</div>`, class: '' }; }

        const esc = window.escapeHtml || (s => s);
        const nome = esc(window.dbCol(beachItem, 'Nome') || 'Spiaggia');
        const nomeIT = window.valIT(beachItem, 'Nome') || nome;
        return {
            html: _sheetPhoto({
                img: window.getSmartUrl(nomeIT, '', 900), icon: 'beach_access',
                etichetta: window.borgoPillHtml(window.dbCol(beachItem, 'Paesi')), titolo: nome,
            }) + _sheetBody(_sheetMeta('waves', esc(window._spiaggiaTipo(beachItem))) + _sheetText(esc(window.dbCol(beachItem, 'Descrizione')) || window.t('desc_missing'))),
            actions: _sheetActions('spiaggia', beachItem, beachItem.lat_sp, beachItem.long_sp),
        };
    }

    // --- ATTRAZIONI ---
    else if (type === 'Attrazioni' || type === 'attrazione') {
        if (!item) { return { html: '', class: '' }; }
        const esc = window.escapeHtml || (s => s);
        const titolo = esc(window.dbCol(item, 'Attrazioni') || window.dbCol(item, 'Titolo'));
        const titoloIT = window.valIT(item, 'Attrazioni') || window.valIT(item, 'Titolo'); 
        return {
            html: _sheetPhoto({
                img: window.getSmartUrl(titoloIT, '', 900), icon: window._attrazioneCat(item).icon,
                etichetta: window.borgoPillHtml(window.dbCol(item, 'Paese')), titolo,
            }) + _sheetBody(_sheetMeta('schedule', esc(window._attrazioneMeta(item)))
                + _sheetText(esc(window.dbCol(item, 'Descrizione')) || window.t('desc_missing'))
                + _sheetNote('lightbulb', window.t('label_curiosity'), esc(window.dbCol(item, 'Curiosita')), 'terra')),
            actions: _sheetActions('attrazione', item, item.lat_at, item.long_at),
        };
    }
    // --- TRASPORTI ---
    else if (type === 'transport') {
    const transportId = payload;

    // ── Shared image URLs ──
    const trainImgUrl  = window.getSmartUrl('Treno', '', 600);
    const busImgUrl    = `https://res.cloudinary.com/dkg0jfady/image/upload/w_600,c_fill,g_north,f_auto,q_auto:eco,dpr_1.0,fl_progressive/Bus`;
    const ferryImgUrl  = window.getSmartUrl('Battello', '', 600);

    // ═══════════════════════
    // A. TRENO
    // ═══════════════════════
    if (transportId === 'train') {
        contentHtml = `
        <div class="relative bg-white">

            <!-- Hero image -->
            <div class="relative h-52 w-full overflow-hidden">
                <img src="${trainImgUrl}" class="w-full h-full object-cover" onerror="this.parentElement.style.background='#C98A5F'">
                <div class="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/30 to-transparent"></div>
                <div class="absolute bottom-0 left-0 p-5 w-full">
                    <span class="text-[10px] font-black uppercase tracking-widest text-white/70 block mb-1">Cinque Terre Express</span>
                    <h2 class="font-serif text-3xl font-bold text-white leading-none drop-shadow-md">${window.t('label_train')}</h2>
                </div>
            </div>

            <!-- Content -->
            <div class="p-5 space-y-4">

                <!-- Tempi medi card -->
                <div class="bg-ct-sand rounded-2xl p-4 border border-slate-100">
                    <h4 class="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                        <span class="material-icons text-sm text-ct-terracotta">timer</span> ${window.t('avg_times')}
                    </h4>
                    <div class="space-y-2.5">
                        <div class="flex justify-between items-center">
                            <span class="text-slate-600 text-sm font-medium">La Spezia ↔ Riomaggiore</span>
                            <span class="text-ct-terracotta font-bold text-sm bg-white px-3 py-0.5 rounded-xl border border-ct-terracotta/20">7 min</span>
                        </div>
                        <div class="flex justify-between items-center">
                            <span class="text-slate-600 text-sm font-medium">${window.t('between_villages')}</span>
                            <span class="text-ct-terracotta font-bold text-sm bg-white px-3 py-0.5 rounded-xl border border-ct-terracotta/20">2–4 min</span>
                        </div>
                        <div class="flex justify-between items-center">
                            <span class="text-slate-600 text-sm font-medium">Monterosso ↔ Levanto</span>
                            <span class="text-ct-terracotta font-bold text-sm bg-white px-3 py-0.5 rounded-xl border border-ct-terracotta/20">5 min</span>
                        </div>
                    </div>
                </div>

                <!-- Descrizione -->
                <p class="text-slate-500 text-sm leading-relaxed">${window.t('train_desc')}</p>

                <!-- CTA -->
                <button onclick="window.apriTrenitalia()"
                    class="w-full py-4 rounded-2xl bg-ct-service text-white font-bold text-base shadow-soft active:scale-[0.98] transition-all touch-manipulation flex items-center justify-center gap-2">
                    <span>${window.t('train_cta')}</span>
                    <span class="material-icons text-sm">open_in_new</span>
                </button>
                <p class="text-center text-[11px] text-slate-400 font-bold uppercase tracking-wide pb-4">${window.t('check_site')}</p>
            </div>
        </div>`;
        return { html: contentHtml, class: 'bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden relative max-h-[90vh] overflow-y-auto' };
    }

    // ═══════════════════════
    // B. BUS & BATTELLO
    // ═══════════════════════
    else {
        const isBus = transportId === 'bus';

        const cfg = isBus ? {
            img:            busImgUrl,
            accentBg:       'bg-ct-yellow',
            accentFrom:     'from-amber-500',
            accentTo:       'to-ct-yellow',
            markerColor:    'bg-amber-500',
            gradientOverlay:'from-amber-900/80 via-amber-900/30',
            icon:           'directions_bus',
            label:          'ATC · Navette',
            btnFunction:    'eseguiRicercaBus()',
            changeFn:       'window.handleBusSelectionChange',
            mapToggle:      true,
            resultsId:      'busResultsContainer',
            nextCardId:     'nextBusCard',
            otherListId:    'otherBusList',
            nextCardGrad:   'from-ct-yellow to-orange-400',
        } : {
            img:            ferryImgUrl,
            accentBg:       'bg-ct-service',
            accentFrom:     'from-teal-700',
            accentTo:       'to-ct-blue',
            markerColor:    'bg-cyan-500',
            gradientOverlay:'from-teal-900/80 via-teal-900/30',
            icon:           'directions_boat',
            label:          'Navigazione',
            btnFunction:    'eseguiRicercaTraghetto()',
            changeFn:       'window.handleFerrySelectionChange',
            mapToggle:      false,
            resultsId:      'ferryResultsContainer',
            nextCardId:     'nextFerryCard',
            otherListId:    'otherFerryList',
            nextCardGrad:   'from-ct-blue to-teal-600',
        };

        const idPartenza = isBus ? 'selPartenza'      : 'selPartenzaFerry';
        const idArrivo   = isBus ? 'selArrivo'        : 'selArrivoFerry';
        const idData     = isBus ? 'selData'           : 'selDataFerry';
        const idOra      = isBus ? 'selOra'            : 'selOraFerry';
        const todayISO   = new Date().toISOString().split('T')[0];
        const nowTime    = new Date().getHours().toString().padStart(2,'0') + ':' + new Date().getMinutes().toString().padStart(2,'0');

        contentHtml = `
        <div class="relative bg-white">

            <!-- ── Hero image with gradient ── -->
            <div class="relative h-48 w-full overflow-hidden">
                <img src="${cfg.img}" class="w-full h-full object-cover" onerror="this.parentElement.style.background='#7097A8'">
                <div class="absolute inset-0 bg-gradient-to-t ${cfg.gradientOverlay} to-transparent"></div>
                <div class="absolute bottom-0 left-0 p-5 w-full">
                    <span class="text-[10px] font-black uppercase tracking-widest text-white/70 block mb-1">${cfg.label}</span>
                    <h2 class="font-serif text-3xl font-bold text-white leading-none drop-shadow-md">${isBus ? window.t('label_bus') : window.t('label_ferry')}</h2>
                </div>
            </div>

            <!-- ── Search form card ── -->
            <div class="mx-4 -mt-5 relative z-10 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden mb-4">

                <!-- Route selector -->
                <div class="p-4 pb-3 relative">
                    <!-- Vertical connector line -->
                    <div class="absolute left-7 top-[2.1rem] bottom-[2.6rem] w-px border-l-2 border-dashed border-slate-200 pointer-events-none"></div>

                    <!-- Partenza -->
                    <div class="flex items-start gap-3 mb-4">
                        <div class="w-3 h-3 rounded-full border-[3px] border-slate-300 bg-white shadow-sm mt-[0.85rem] shrink-0 z-10"></div>
                        <div class="flex-1 min-w-0">
                            <label class="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">${window.t('departure')}</label>
                            <select id="${idPartenza}"
                                class="w-full appearance-none bg-transparent text-base font-bold text-slate-800 focus:outline-none cursor-pointer truncate py-0.5"
                                onchange="${cfg.changeFn}('partenza')">
                                <option value="" selected>${window.t('select_start')}</option>
                            </select>
                        </div>
                        ${isBus ? `<button onclick="toggleBusMap()" id="btn-bus-map-toggle"
                            class="shrink-0 w-11 h-11 flex items-center justify-center rounded-xl active:scale-90 transition-all touch-manipulation mt-0.5 relative overflow-hidden shadow-sm"
                            style="background:linear-gradient(135deg,#F59E0B,#E9C46A); border:1.5px solid rgba(255,255,255,0.6);"
                            title="${window.t('show_map')}">
                            <span class="absolute inset-0" style="background:radial-gradient(circle at 28% 28%, rgba(255,255,255,0.45), transparent 55%);"></span>
                            <span style="font-size:17px; line-height:1; position:relative; z-index:10; filter:drop-shadow(0 1px 2px rgba(0,0,0,0.15));">🚏</span>
                        </button>` : ''}
                    </div>

                    <!-- Arrivo -->
                    <div class="flex items-start gap-3">
                        <div class="w-3 h-3 rounded-sm ${cfg.markerColor} shadow-sm mt-[0.85rem] shrink-0 z-10"></div>
                        <div class="flex-1 min-w-0">
                            <label class="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">${window.t('arrival')}</label>
                            <select id="${idArrivo}"
                                class="w-full appearance-none bg-transparent text-base font-bold text-slate-800 focus:outline-none cursor-pointer truncate py-0.5"
                                onchange="${cfg.changeFn}('arrivo')">
                                <option value="" selected>${window.t('select_placeholder')}</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Date + Time row -->
                <div class="bg-slate-50 border-t border-slate-100 p-3 flex gap-2">
                    <div class="flex-1 bg-white rounded-xl border border-slate-200 px-3 py-2.5 flex items-center gap-2">
                        <span class="material-icons text-slate-300 text-sm">event</span>
                        <input type="date" id="${idData}"
                            class="bg-transparent text-sm font-bold text-slate-700 w-full focus:outline-none cursor-pointer"
                            value="${todayISO}">
                    </div>
                    <div class="flex-1 bg-white rounded-xl border border-slate-200 px-3 py-2.5 flex items-center gap-2">
                        <span class="material-icons text-slate-300 text-sm">schedule</span>
                        <input type="time" id="${idOra}"
                            class="bg-transparent text-sm font-bold text-slate-700 w-full focus:outline-none cursor-pointer"
                            value="${nowTime}">
                    </div>
                </div>
            </div>

            <!-- ── Mappa bus (hidden by default) ── -->
            ${isBus ? `
            <div id="bus-map-wrapper" class="hidden mx-4 mb-4 rounded-2xl overflow-hidden shadow-inner border border-slate-200 bg-slate-100 relative h-56 z-0">
                <div class="absolute top-2 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-[10px] font-bold text-slate-500 shadow-sm z-[400] pointer-events-none border border-slate-200 whitespace-nowrap">
                    ${window.t('map_hint')}
                </div>
                <div id="bus-map" class="h-full w-full"></div>
            </div>` : ''}

            <!-- ── Search CTA ── -->
            <div class="px-4 pb-4 space-y-3">
                <button onclick="${cfg.btnFunction}"
                    class="w-full py-4 rounded-2xl ${cfg.accentBg} text-white font-bold text-base shadow-md active:scale-[0.98] transition-all touch-manipulation flex items-center justify-center gap-2">
                    <span class="material-icons">search</span>
                    <span class="uppercase tracking-wide">${window.t('find_times')}</span>
                </button>

                <div class="text-center">
                    <button onclick="toggleTicketInfo()"
                        class="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-slate-400 py-2 px-4 rounded-xl hover:bg-slate-50 active:bg-slate-100 transition-colors touch-manipulation">
                        <span class="material-icons text-sm">confirmation_number</span> ${window.t('how_to_ticket')}
                    </button>
                    <div id="ticket-info-box" class="hidden mt-2 p-4 bg-slate-50 rounded-xl text-xs text-slate-500 border border-slate-100 text-center leading-relaxed">
                        <p>${window.t('ticket_info_text')}</p>
                    </div>
                </div>
            </div>

            <!-- ── Results area ── -->
            <div id="${cfg.resultsId}" class="hidden px-4 pb-10 pt-2 border-t border-slate-100 bg-white">
                <div id="${cfg.nextCardId}"
                    class="bg-gradient-to-br ${cfg.nextCardGrad} text-white p-6 rounded-2xl shadow-md mb-6 relative overflow-hidden">
                </div>
                <div class="flex items-center gap-2 mb-3">
                    <div class="h-px bg-slate-100 flex-1"></div>
                    <span class="text-[10px] font-bold uppercase tracking-widest text-slate-300">${window.t('next_runs')}</span>
                    <div class="h-px bg-slate-100 flex-1"></div>
                </div>
                <div id="${cfg.otherListId}" class="space-y-3"></div>
            </div>
        </div>`;

        setTimeout(() => {
            if (isBus && window.loadAllStops)       window.loadAllStops();
            else if (!isBus && window.initFerrySearch) window.initFerrySearch();
        }, 100);

        return { html: contentHtml, class: 'bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden relative max-h-[90vh] overflow-y-auto' };
    }

    // --- FARMACIA --- 
    } else if (type === 'farmacia') {
        const item = JSON.parse(decodeURIComponent(payload)); 
        const nome = window.dbCol(item, 'Nome');
        const paesi = window.dbCol(item, 'Paesi');
        contentHtml = `
            <div class="p-6 text-center">
                <div class="w-16 h-16 bg-ct-health-light rounded-full flex items-center justify-center mx-auto mb-4 text-ct-health">
                    <span class="material-icons text-3xl">local_pharmacy</span>
                </div>
                <h2 class="font-serif text-2xl font-bold text-slate-800 mb-2">${nome}</h2>
                <p class="text-slate-500 mb-6 flex items-center justify-center gap-1 font-medium"><span class="material-icons text-sm">place</span> ${item.Indirizzo || item.Paesi || ''}</p>
                <a href="tel:${item.Numero || item.Telefono}" class="inline-flex items-center justify-center gap-2 bg-ct-health text-white py-3 px-8 rounded-full font-bold shadow-lg shadow-ct-health/20 active:scale-95 transition-transform">
                    <span class="material-icons">call</span> Chiama
                </a>
            </div>`;
    }

    // --- LUOGO MAPPA ---
    else if (type === 'luogo_mappa') {
        const item = JSON.parse(decodeURIComponent(payload));

        const cfg     = {
            vino:       { emoji:'🍷', label:'Vino',       color:'#C0392B', bg:'#FFF0EE' },
            aperitivo:  { emoji:'🥂', label:'Aperitivo',  color:'#D97706', bg:'#FFFBEB' },
            spiaggia:   { emoji:'🏖️', label:'Spiaggia',   color:'#0369A1', bg:'#EFF6FF' },
            attrazione: { emoji:'🏛️', label:'Attrazioni', color:'#15803D', bg:'#ECFDF5' },
        };
        const catCfg  = cfg[item.categoria] || cfg.attrazione;
        const borgCol = {
            Riomaggiore:'#C98A5F', Manarola:'#7097A8',
            Corniglia:'#C9A600',   Vernazza:'#5E7A8C', Monterosso:'#768E6B'
        }[item.borgo] || '#264653';

        const hasPhoto = !!item.foto;

        contentHtml = `
            <!-- HERO immagine o fallback colorato -->
            ${hasPhoto
                ? `<div class="h-60 w-full relative bg-slate-200">
                       <img src="${item.foto}" loading="lazy"
                            class="w-full h-full object-cover"
                            onerror="this.style.display='none'">
                       <div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent pointer-events-none"></div>
                       <!-- Overlay info sul hero -->
                       <div class="absolute bottom-0 left-0 p-5 w-full">
                           <div class="flex flex-wrap gap-1.5 mb-2">
                               <span class="text-[11px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                                   style="color:white; background:${borgCol}99; border:1px solid ${borgCol}60;">
                                   📍 ${item.borgo}
                               </span>
                               <span class="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full"
                                   style="background:${catCfg.bg}cc; color:${catCfg.color}; border:1px solid ${catCfg.color}40;">
                                   ${catCfg.emoji} ${catCfg.label}
                               </span>
                           </div>
                           <h2 class="font-serif text-2xl font-bold text-white leading-tight drop-shadow-lg">${item.nome}</h2>
                       </div>
                   </div>`
                : `<div class="h-36 w-full flex items-center justify-center relative overflow-hidden"
                        style="background:linear-gradient(135deg, ${catCfg.bg}, white);">
                       <span class="text-7xl opacity-20 absolute -right-2 -bottom-2 rotate-12">${catCfg.emoji}</span>
                       <div class="relative z-10 text-center px-6">
                           <div class="text-4xl mb-1">${catCfg.emoji}</div>
                           <div class="flex flex-wrap justify-center gap-1.5 mb-2">
                               <span class="text-[11px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                                   style="color:${borgCol}; background:${borgCol}18; border:1px solid ${borgCol}30;">
                                   📍 ${item.borgo}
                               </span>
                           </div>
                           <h2 class="font-serif text-xl font-bold text-slate-800 leading-tight">${item.nome}</h2>
                       </div>
                   </div>`}

            <!-- CORPO -->
            <div class="p-5 ${hasPhoto ? '' : 'pt-4'}">

                <!-- Badge categoria (solo se no-photo, altrimenti è già nell'hero) -->
                ${!hasPhoto ? `
                <div class="flex items-center gap-2 mb-4">
                    <span class="text-[11px] font-bold uppercase px-3 py-1 rounded-full border"
                        style="background:${catCfg.bg}; color:${catCfg.color}; border-color:${catCfg.color}30;">
                        ${catCfg.emoji} ${catCfg.label}
                    </span>
                    ${item.prezzo ? `<span class="ml-auto text-[11px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-full">${item.prezzo}</span>` : ''}
                </div>` : `
                ${item.prezzo ? `<div class="flex justify-end mb-3">
                    <span class="text-[11px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-full">${item.prezzo}</span>
                </div>` : ''}`}

                <!-- Descrizione -->
                ${item.descrizione ? `
                <p class="text-slate-600 text-sm leading-relaxed mb-4">${item.descrizione}</p>` : ''}

                <!-- Info grid: indirizzo / orari / telefono -->
                ${(item.indirizzo || item.orari || item.telefono) ? `
                <div class="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-4 flex flex-col gap-3">
                    ${item.indirizzo ? `
                    <div class="flex items-start gap-3">
                        <div class="w-8 h-8 bg-white rounded-xl flex items-center justify-center shadow-sm flex-shrink-0 border border-slate-100">
                            <span class="material-icons text-slate-400 text-sm">place</span>
                        </div>
                        <div>
                            <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Indirizzo</div>
                            <div class="text-sm font-medium text-slate-700">${item.indirizzo}</div>
                        </div>
                    </div>` : ''}
                    ${item.orari ? `
                    <div class="flex items-start gap-3">
                        <div class="w-8 h-8 bg-white rounded-xl flex items-center justify-center shadow-sm flex-shrink-0 border border-slate-100">
                            <span class="material-icons text-slate-400 text-sm">schedule</span>
                        </div>
                        <div>
                            <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Orari</div>
                            <div class="text-sm font-medium text-slate-700">${item.orari}</div>
                        </div>
                    </div>` : ''}
                    ${item.telefono ? `
                    <div class="flex items-start gap-3">
                        <div class="w-8 h-8 bg-white rounded-xl flex items-center justify-center shadow-sm flex-shrink-0 border border-slate-100">
                            <span class="material-icons text-slate-400 text-sm">call</span>
                        </div>
                        <div>
                            <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Telefono</div>
                            <a href="tel:${item.telefono}"
                                class="text-sm font-bold text-ct-shore active:opacity-70">${item.telefono}</a>
                        </div>
                    </div>` : ''}
                </div>` : ''}

                <!-- Tag -->
                ${item.tag ? `
                <div class="flex flex-wrap gap-1.5 mb-4">
                    ${item.tag.split(',').map(t => `
                    <span class="text-[11px] font-bold bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full border border-slate-200">
                        ${t.trim()}
                    </span>`).join('')}
                </div>` : ''}

                <!-- Azioni: Google Maps -->
                ${item.link_maps ? `
                <a href="${item.link_maps}" target="_blank" rel="noopener"
                    class="flex items-center justify-center gap-2 w-full py-3.5 bg-ct-shore text-white font-bold rounded-2xl shadow-soft active:scale-95 transition-transform text-sm">
                    <span class="material-icons text-lg">directions</span>
                    Indicazioni stradali
                </a>` : ''}

            </div>`;

        return { html: contentHtml, class: 'bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden relative max-h-[88vh] overflow-y-auto' };
    }

    return { html: contentHtml, class: modalClass };
};

// LISTA FERMATE TRAGHETTI
// Ridefinita qui per sovrascrivere la definizione di data-logic.js (caricato prima),
// garantendo che ui-modal-contents sia la fonte autoritativa per questa lista.
window.FERRY_STOPS = [
    { id: 'levanto',      label: 'Levanto' },
    { id: 'monterosso',  label: 'Monterosso' },
    { id: 'vernazza',    label: 'Vernazza' },
    { id: 'corniglia',   label: 'Corniglia' },
    { id: 'manarola',    label: 'Manarola' },
    { id: 'riomaggiore', label: 'Riomaggiore' },
    { id: 'portovenere', label: 'Portovenere' },
    { id: 'la spezia',   label: 'La Spezia' },
    { id: 'lerici',      label: 'Lerici' }
];

window.initFerrySearch = function() {
    const selPart = document.getElementById('selPartenzaFerry');
    const selArr  = document.getElementById('selArrivoFerry');
    if (!selPart || !selArr) return;

    const stops = window.FERRY_STOPS || [];

    // Popola partenza con tutte le fermate
    selPart.innerHTML = `<option value="" disabled selected>${window.t('select_start')}</option>` +
        stops.map(s => `<option value="${s.id}">${s.label}</option>`).join('');
    selPart.disabled = false;

    // Popola arrivo vuoto (verrà filtrato da handleFerrySelectionChange via onchange)
    selArr.innerHTML = `<option value="" disabled selected>${window.t('select_placeholder')}</option>`;
    selArr.disabled = false;
    // NOTA: NON aggiungiamo addEventListener qui — il <select> ha già onchange="handleFerrySelectionChange"
    // per evitare il doppio firing.
}; 