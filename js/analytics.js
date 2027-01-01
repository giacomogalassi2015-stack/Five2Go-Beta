// ═══════════════════════════════════════════════════════════════════════════
//  analytics.js — COSA VIENE USATO NEL SITO (Google Analytics 4)
//
//  Il sito è una pagina sola: senza questo file Analytics vede solo l'ingresso.
//  Qui si inviano:
//    - page_view per ogni sezione e ogni scheda aperta
//        /cibo/ristoranti, /scheda/ristoranti/belforte → report "Pagine e schermate"
//    - un evento per ogni azione (chiama, naviga, apri_mappa, search…)
//        con content_type (che cosa) e content_id (quale) → report "Eventi"
//
//  PRIVACY: parte solo con il consenso alle statistiche del banner LegalBlink.
//  Senza consenso non viene inviato né conservato nulla. Mai la posizione GPS.
//  Nomi sempre in italiano, così le 6 lingue si sommano.
//
//  Va caricato per ultimo: aggancia funzioni già definite negli altri file.
//  Un errore qui non deve mai bloccare il sito (vedi try/catch in "prima").
// ═══════════════════════════════════════════════════════════════════════════
(function () {
    const STATS = 'third_party_stats_cookies';
    let consenso = false;
    // Chi ha già accettato in passato: il banner conferma il consenso con qualche
    // secondo di ritardo, intanto le azioni aspettano qui.
    let coda = /(^|; )_ga=/.test(document.cookie) ? [] : null;
    let pagina = { page_location: location.origin + '/', page_title: 'Home' };

    window.addEventListener('legalblink_consent_update', (e) => {
        consenso = Array.isArray(e.detail) && e.detail.includes(STATS);
        if (consenso) (coda || []).forEach(([n, p]) => gtag('event', n, p));
        coda = null;
    });

    function invia(nome, dati) {
        const p = { ...pagina, lingua: window.currentLang, ...dati };
        for (const k in p) if (typeof p[k] === 'string') p[k] = p[k].slice(0, k === 'page_location' ? 400 : 100);
        if (consenso) gtag('event', nome, p);
        else if (coda && coda.length < 50) coda.push([nome, p]);
    }
    const azione = (nome, tipo, quale) => invia(nome, { content_type: String(tipo || 'altro'), content_id: String(quale || '-').replace(/\s+/g, ' ').trim() });

    const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    function vista(percorso, titolo, sempre) {
        const loc = location.origin + percorso;
        if (!sempre && loc === pagina.page_location) return;
        pagina = { page_location: loc, page_title: titolo };
        invia('page_view', {});
    }

    // Esegue fn prima della funzione originale, senza mai poterla bloccare
    function prima(oggetto, nome, fn) {
        const originale = oggetto?.[nome];
        if (typeof originale !== 'function') return;
        oggetto[nome] = function (...a) {
            try { fn(...a); } catch (err) { console.warn('[analytics]', nome, err); }
            return originale.apply(this, a);
        };
    }

    // ── Nomi ────────────────────────────────────────────────────────────────
    const VISTE = { home: 'Home', wishlist: 'Preferiti', ct_card: 'Cinque Terre Card', treno_card: 'Treno Card', cibo: 'Cibo', outdoor: 'Outdoor', servizi: 'Servizi', mappa: 'Mappa' };
    const TIPI  = {
        ristorante: 'Ristoranti', restaurant: 'Ristoranti', Spiagge: 'Spiagge', attrazione: 'Attrazioni', Attrazioni: 'Attrazioni',
        Vini: 'Vini', wine: 'Vini', product: 'Prodotti', sentieroInfo: 'Sentieri', transport: 'Trasporti', alloggio: 'Alloggi', noleggio: 'Noleggi',
    };
    // Alcune tabelle hanno le traduzioni come testo JSON: si tiene solo l'italiano
    const italiano = (v) => { try { return String(v).startsWith('{') ? JSON.parse(v).it || '' : String(v); } catch { return String(v); } };
    const nomeDi = (r) => {
        if (!r) return '';
        for (const k of ['Nome', 'Attrazioni', 'Prodotti', 'nome', 'Mezzo']) if (r[k]) return italiano(window.valIT(r, k) || r[k]);
        return '';
    };
    const decodifica = (p) => { try { return JSON.parse(decodeURIComponent(p)); } catch { return null; } };
    const cerca = (tabella, ok) => (window.appCache?.[tabella] || []).find(ok);
    const sentiero = (id) => nomeDi(cerca('Sentieri', s => s.POI_ID === id)) || id;
    // Titolo della scheda o della card in cui si trova un bottone
    const titoloVicino = (el) => (el.closest('.modal-sheet')?.querySelector('h2')
        || el.closest('[data-card-id], .master-card')?.querySelector('h3'))?.textContent || '';

    // ── Sezioni e schede → page_view ────────────────────────────────────────
    prima(window, 'switchView', (v) => vista(v === 'home' ? '/' : '/' + (v === 'wishlist' ? 'preferiti' : slug(v)), VISTE[v] || v));
    prima(window, '_openSubTable', (t) => vista(`/${slug(window.currentViewName)}/${slug(t)}`, t));
    prima(window, 'renderSimpleList', (t) => vista('/servizi/' + slug(t), t.replace(/_/g, ' ')));
    prima(window, 'renderBagagli', () => vista('/servizi/bagagli', 'Deposito bagagli'));
    prima(window, 'renderAlloggi', () => vista('/servizi/alloggi', 'I nostri alloggi'));
    prima(window, 'getModalContent', (tipo, payload, item) => {
        const sezione = TIPI[tipo] || String(tipo);
        const nome = (tipo === 'alloggio' && window.alloggioDi(payload)?.nome) || nomeDi(item) || nomeDi(decodifica(payload)) || (String(payload ?? '').length < 40 ? String(payload ?? '') : '');
        vista(`/scheda/${slug(sezione)}${nome ? '/' + slug(nome) : ''}`, nome ? `${sezione}: ${nome}` : sezione, true);
    });

    // ── Azioni → eventi ─────────────────────────────────────────────────────
    const COORD = { ristorante: ['Ristoranti', 'lat_ri', 'long_ri'], spiaggia: ['Spiagge', 'lat_sp', 'long_sp'], attrazione: ['Attrazioni', 'lat_at', 'long_at'] };
    prima(window, 'openMapBtn', (e, lat, lon, cat) => {
        const [t, a, o] = COORD[cat] || [];
        azione('apri_mappa', cat, nomeDi(cerca(t, r => Number(r[a]) === Number(lat) && Number(r[o]) === Number(lon))));
    });
    const quanti = (n) => 'lista di ' + n;
    prima(window, 'openFavsOnMap', () => azione('apri_mappa', 'preferiti', quanti(window.WL.get().length)));
    prima(window, '_shareWishlist', () => azione('lista_inviata', 'preferiti', quanti(window.WL.get().length)));
    prima(window, '_importWishlist', (c) => azione('lista_aperta', 'preferiti', quanti(c.split('_').length)));
    prima(window, 'openTrailOnMap', (id) => azione('apri_mappa', 'sentiero', sentiero(id)));
    prima(window, 'mapOpenDetail', (i) => azione('punto_mappa', i.categoria, nomeDi(i._raw) || i.nome));
    prima(window, 'openTechMap', (p) => azione('traccia_gps', 'sentiero', nomeDi(decodifica(p))));
    prima(window, 'downloadGPX', (u) => azione('scarica_gpx', 'sentiero', decodeURIComponent(String(u).split('/').pop())));
    prima(window, 'changeLanguage', (l) => azione('cambia_lingua', 'lingua', l));
    prima(window, 'toggleNearMe', () => azione('vicino_a_me', window.currentActiveTable, window._nearMeEnabled ? 'spento' : 'acceso'));
    prima(window, '_submitReport', (tipo, id, nome) => azione('segnalazione', TIPI[tipo] || tipo, nome || id));
    prima(window, '_chiccoGioca', () => azione('chicco_gioca', 'chicco', 'Gioca'));
    prima(window, '_chiccoMappa', () => azione('chicco_mappa', 'chicco', 'Esplora la mappa'));
    prima(window, 'apriTrenitalia', () => azione('link_esterno', 'www.trenitalia.com', 'Trenitalia'));
    prima(window.WL, 'toggle', (i) => azione(window.WL.has(i.wl_id) ? 'preferito_tolto' : 'preferito_aggiunto', i.wl_type, i.wl_name));

    const scelta = (id) => { const s = document.getElementById(id); return s?.value ? (s.selectedOptions?.[0]?.textContent || s.value).trim() : ''; };
    const tratta = (nome, tipo, da, a) => { if (scelta(da) && scelta(a)) azione(nome, tipo, `${scelta(da)} > ${scelta(a)}`); };
    prima(window, 'eseguiRicercaBus', () => tratta('ricerca_bus', 'bus', 'selPartenza', 'selArrivo'));
    prima(window, 'eseguiRicercaTraghetto', () => tratta('ricerca_battello', 'battello', 'selPartenzaFerry', 'selArrivoFerry'));

    // Ricerca: una sola volta, quando si smette di scrivere. Scarta email e numeri lunghi.
    let timer;
    prima(window, '_runSearch', (q) => {
        clearTimeout(timer);
        timer = setTimeout(() => { if (!/@|\d{5}/.test(q)) invia('search', { search_term: q.toLowerCase() }); }, 1500);
    });

    // Telefonate, navigatore, filtri e link: si leggono dal tocco
    document.addEventListener('click', (e) => {
        try {
            const el = e.target.closest?.('a[href], button, [onclick]');
            if (!el) return;
            const cod = el.getAttribute('onclick') || '', href = el.getAttribute('href') || '';
            // alloggio_whatsapp, alloggio_sito, alloggio_indicazioni
            if (el.dataset.alloggio) return azione('alloggio_' + el.dataset.alloggio, 'alloggio', el.dataset.nome);
            // noleggio_chiama, _whatsapp, _sito, _mappa, _ios, _android
            if (el.dataset.noleggio) return azione('noleggio_' + el.dataset.noleggio, 'noleggio', el.dataset.nome);
            if (/tel:/.test(cod + href)) return azione('chiama', window.currentActiveTable, titoloVicino(el));
            if (el.id === 'map-detail-navigate') { const i = window._mapDetailItem; return azione('naviga', i?.categoria, nomeDi(i?._raw) || i?.nome); }
            if (/SmartFilter\(/.test(cod) && /^window\.apply/.test(cod)) return azione('filtro', window.currentActiveTable, ((cod.match(/'([^']*)'/) || [])[1] || '-').replace('__ALL__', 'Tutti'));
            const url = /^https?:/.test(href) ? href : (cod.match(/window\.open\('(https?:[^']+)'/) || [])[1];
            if (url) { const u = new URL(url); azione(/viadellamore|card\.parco/.test(u.hostname) ? 'prenota' : 'link_esterno', u.hostname, titoloVicino(el) || u.pathname); }
        } catch (err) { console.warn('[analytics] click', err); }
    }, true);
})();
