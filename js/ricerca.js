// ═══════════════════════════════════════════════════════════════════════════
//  ricerca.js — IL VOCABOLARIO DELLA RICERCA
//
//  Capisce che cosa intende chi scrive: "otel", "dormire" e "Zimmer" portano agli
//  alloggi. app.js (Sezione 11) usa queste funzioni e disegna i risultati.
//
//  PER AGGIUNGERE UN SINONIMO: scriverlo nella riga "parole" della meta giusta,
//  minuscolo e senza accenti. Più parole insieme vanno fra virgolette in "frasi".
//  Gli errori di battitura e i plurali si riconoscono da soli.
//  Mettere solo parole a cui il sito risponde davvero (niente parcheggi, gelaterie, bagni…).
// ═══════════════════════════════════════════════════════════════════════════
(function () {
    const tabella = (view, table) => async () => { await vista(view); window._openSubTable(table); };
    const servizio = (apri) => async () => { await vista('servizi'); apri(); };
    const vista = (v) => window.switchView(v, document.querySelector(`.nav-item[onclick*="${v}"]`));
    const t = (k) => window.t(k);

    const METE = [
        { id: 'Alloggi', icona: 'bed', colore: '#C2694A', nome: () => window.alloggiTitolo(), sotto: () => 'Riomaggiore', vai: servizio(() => window.renderAlloggi()),
            parole: 'hotel hotels albergo alberghi alloggio alloggi dormire pernottare pernottamento affittacamere affitto camera camere stanza stanze letto appartamento appartamenti bnb ostello pensione struttura strutture soggiorno soggiornare accommodation accomodation lodging room rooms sleep sleeping stay hostel apartment apartments guesthouse airbnb booking hebergement hebergements chambre chambres dormir nuit auberge logement unterkunft unterkunfte ubernachten ubernachtung zimmer schlafen ferienwohnung pension alojamiento alojamientos habitacion habitaciones hospedaje hostal 酒店 住宿 旅馆 民宿 客房 房间 宾馆',
            frasi: ['b b', 'bed and breakfast', 'casa vacanze', 'place to stay', 'ca della valletta', 'ca de carme'] },
        { id: 'Ristoranti', icona: 'restaurant', colore: '#C98A5F', nome: () => t('menu_rest'), sotto: () => t('hub_rest'), vai: tabella('cibo', 'Ristoranti'),
            parole: 'ristorante ristoranti mangiare mangio cibo cena cenare pranzo pranzare fame pizza pizze pizzeria pizzerie trattoria trattorie osteria locale locali tavolo cucina restaurant restaurants food eat eating dinner lunch hungry manger dejeuner diner repas faim essen abendessen mittagessen hunger speisen comer comida cenar almuerzo almorzar restaurante restaurantes hambre 餐厅 餐馆 吃饭 美食 晚餐 午餐 披萨 饭店' },
        { id: 'Prodotti', icona: 'lunch_dining', colore: '#C98A5F', nome: () => t('menu_prod'), sotto: () => t('hub_prod'), vai: tabella('cibo', 'Prodotti'),
            parole: 'prodotto prodotti tipico tipici specialita souvenir souvenirs regalo regali local products specialties specialty gift gifts produit produits cadeau cadeaux produkt produkte spezialitaten geschenk geschenke producto productos regalos recuerdos 特产 纪念品 礼物' },
        { id: 'Vini', icona: 'wine_bar', colore: '#8B5E5E', nome: () => t('menu_wine'), sotto: () => t('hub_wine'), vai: tabella('cibo', 'Vini'),
            parole: 'vino vini bere cantina cantine enoteca degustazione bianco sciacchetra wine wines winery tasting vin vins cave degustation wein weine weingut weinprobe vinos bodega 葡萄酒 红酒 白葡萄酒 酒庄' },
        { id: 'Attrazioni', icona: 'attractions', colore: '#7E7A9A', nome: () => t('menu_monu'), sotto: () => t('hub_monu'), vai: tabella('outdoor', 'Attrazioni'),
            parole: 'attrazione attrazioni vedere visitare visita monumento monumenti chiesa chiese santuario santuari castello castelli torre panorama panorami belvedere vista tramonto attraction attractions sightseeing sights visit church churches castle viewpoint view views sunset landmark eglise eglises chateau vue visiter sehenswurdigkeit sehenswurdigkeiten kirche kirchen burg aussicht aussichtspunkt sonnenuntergang besichtigen iglesia iglesias castillo mirador miradores atardecer visitar atraccion atracciones 景点 教堂 城堡 观景 日落',
            frasi: ['cosa fare', 'cosa vedere', 'things to do', 'what to see', 'que faire', 'que voir', 'que ver', 'que hacer'] },
        { id: 'Spiagge', icona: 'beach_access', colore: '#7097A8', nome: () => t('menu_beach'), sotto: () => t('hub_beach'), vai: tabella('outdoor', 'Spiagge'),
            parole: 'spiaggia spiagge mare nuotare nuotata tuffo tuffi tuffarsi sabbia scogli scogliera ombrellone balneare beach beaches sea swim swimming sand plage plages mer nager baignade sable strand strande meer schwimmen baden playa playas mar nadar arena banarse 海滩 沙滩 游泳 海边',
            frasi: ['fare il bagno'] },
        { id: 'Sentieri', icona: 'hiking', colore: '#56786C', nome: () => t('menu_trail'), sotto: () => t('hub_trail'), vai: tabella('outdoor', 'Sentieri'),
            parole: 'sentiero sentieri camminare camminata camminate passeggiata passeggiate passeggiare escursione escursioni escursionismo trekking percorso percorsi trail trails hike hikes hiking walk walks walking path paths randonnee randonnees sentier sentiers marche marcher promenade wandern wanderung wanderungen wanderweg wanderwege spaziergang sendero senderos senderismo caminata caminar excursion ruta rutas 步道 徒步 远足 路线',
            frasi: ['via dell amore', 'via amore', 'path of love', 'lovers path', 'sentiero azzurro', 'blue trail'] },
        { id: 'Noleggi', icona: 'kayaking', colore: '#3E7C8C', nome: () => window.noleggiTesto('titolo'), sotto: () => window.noleggiTesto('hub'), vai: tabella('outdoor', 'Noleggi'),
            parole: 'kayak kajak kayaks kajaks kaiak caiac caiacco cayak canoa canoe canoes sup paddle barca barche gommone gozzo noleggio noleggi noleggiare tour gita gite skipper snorkeling boat boats rental rentals rent bateau bateaux location boot boote bootstour verleih mieten barco barcos alquiler alquilar 游船 皮划艇 桨板 租船 坐船 '
                + 'ebike ebikes ebyke bici bicicletta biciclette bike bikes bicycle bicycles cycling ciclismo mtb weelo velo velos fahrrad fahrrader bicicletas 自行车 电动车 骑行' },
        { id: 'Bus', icona: 'directions_bus', colore: '#B45309', nome: () => t('label_bus'), sotto: () => t('menu_trans'), vai: servizio(() => window.openModal('transport', 'bus')),
            parole: 'bus autobus pullman corriera corriere navetta navette fermata fermate orari orario trasporto trasporti atc shuttle timetable schedule transport transports transportation horaires arret fahrplan haltestelle autobuses horario horarios parada transporte 公交 巴士 班车 交通 时刻表' },
        { id: 'Treno', icona: 'train', colore: '#5E7A8C', nome: () => t('label_train'), sotto: () => t('menu_trans'), vai: servizio(() => window.openModal('transport', 'train')),
            parole: 'treno treni stazione stazioni ferrovia trenitalia express trasporto trasporti train trains station railway transport gare zug zuge bahn bahnhof tren trenes estacion transporte 火车 车站 交通' },
        { id: 'Battello', icona: 'directions_boat', colore: '#0369A1', nome: () => t('label_ferry'), sotto: () => t('menu_trans'), vai: servizio(() => window.openModal('transport', 'ferry')),
            parole: 'battello battelli traghetto traghetti nave navi aliscafo imbarco barca barche trasporto trasporti ferry ferries boat boats ship transport ferries bateau bateaux fahre fahren schiff boot barco barcos ferri transporte 渡轮 轮渡 船票 交通' },
        { id: 'Card', icona: 'confirmation_number', colore: '#26313B', nome: () => 'Cinque Terre Card', sotto: () => 'Trekking Card', vai: () => vista('ct_card'),
            parole: 'card carta tessera biglietto biglietti prezzo prezzi tariffe costo ingresso abbonamento ticket tickets pass price prices billet billets tarif tarifs prix karte eintritt fahrkarte preise entrada entradas billete billetes tarjeta precio precios 门票 票价 通票' },
        { id: 'TrenoCard', icona: 'train', colore: '#C2694A', nome: () => 'Cinque Terre Treno', sotto: () => 'Treno Card', vai: () => vista('treno_card'),
            parole: 'card carta tessera biglietto biglietti prezzo prezzi tariffe abbonamento ticket tickets pass price prices billet billets tarif tarifs karte fahrkarte preise billete billetes tarjeta precios 门票 票价 通票 火车票',
            frasi: ['treno card', 'train card', 'train ticket', 'biglietto treno', 'biglietti treno'] },
        { id: 'Farmacie', icona: 'local_pharmacy', colore: '#6E9173', nome: () => t('menu_pharm'), sotto: () => '', vai: servizio(() => window.renderSimpleList('Farmacie')),
            parole: 'farmacia farmacie parafarmacia medicina medicine medicinale medicinali farmaco farmaci cerotti pharmacy pharmacies drugstore medication pharmacie pharmacies medicament medicaments apotheke apotheken medikamente farmacias medicamento medicamentos 药店 药房 药品' },
        { id: 'Bagagli', icona: 'luggage', colore: '#3E7C8C', nome: () => window.bagagliTitolo(), sotto: () => 'Riomaggiore', vai: servizio(() => window.renderBagagli()),
            parole: 'deposito bagaglio bagagli valigia valigie trolley zaino zaini luggage baggage bag bags suitcase suitcases locker lockers storage consigne bagage bagages valise valises gepack gepackaufbewahrung koffer schliessfach schliessfacher consigna equipaje maleta maletas bounce baronetto 行李 寄存' },
        { id: 'Numeri_utili', icona: 'phonelink_ring', colore: '#264653', nome: () => t('menu_num'), sotto: () => '', vai: servizio(() => window.renderSimpleList('Numeri_utili')),
            parole: 'emergenza emergenze polizia carabinieri ambulanza medico dottore medica ospedale soccorso soccorsi pompieri taxi telefono numeri 112 118 comune infopoint informazioni emergency police ambulance doctor hospital help phone urgence urgences medecin hopital notfall polizei krankenwagen arzt krankenhaus emergencia emergencias policia ambulancia hospital 急救 警察 医生 医院 出租车 电话',
            frasi: ['guardia medica', 'info point', 'numeri utili', 'pronto soccorso'] },
        { id: 'Mappa', icona: 'map', colore: '#56786C', nome: () => t('menu_map'), sotto: () => '', vai: () => vista('mappa'),
            parole: 'mappa mappe cartina piantina map maps plan landkarte stadtplan mapa mapas plano 地图' },
        { id: 'Preferiti', icona: 'favorite', colore: '#C2694A', nome: () => t('fav_filter'), sotto: () => '', vai: () => vista('wishlist'),
            parole: 'preferiti preferito salvati favourites favorites favoris favoriten favoritos 收藏' },
    ];
    const BORGHI = ['riomaggiore', 'manarola', 'corniglia', 'vernazza', 'monterosso'];
    const SUGGERITE = ['Ristoranti', 'Alloggi', 'Spiagge', 'Sentieri', 'Noleggi', 'Treno'];
    // Parole giuste ma fuori dal sito: non vanno scambiate per un errore (cane → canoe)
    const ALTRO = new Set(['cane', 'cani', 'casa', 'case', 'auto', 'dogs']);
    // Parole che non dicono che cosa si cerca
    const VUOTE = new Set(('a ad al alla alle allo ai agli il lo la le gli i un uno una di del della dei delle da dal in nel nella nei con per su sul e o che chi cosa dove come quando quale quali si ci mi vorrei voglio cerco cercare trovare trova posso devo vicino migliore migliori buono '
        + 'the an of to at on for and or is are where what how when can near best good want find looking '
        + 'du des les de une et ou au aux dans sur pour avec est je veux cherche trouver pres meilleur '
        + 'der die das den dem ein eine einen und oder im am zu zum zur mit fur von wo wie was ich suche finden nahe beste '
        + 'el los las unos unas y en con para por donde como quiero busco buscar encontrar cerca mejor').split(' '));

    const TESTI = {
        it: { niente: 'Non ho trovato', prova: 'Forse cerchi' }, en: { niente: 'No results for', prova: 'Maybe you want' },
        fr: { niente: 'Aucun résultat pour', prova: 'Vous cherchez peut-être' }, de: { niente: 'Keine Ergebnisse für', prova: 'Vielleicht suchst du' },
        es: { niente: 'Sin resultados para', prova: 'Quizá buscas' }, zh: { niente: '未找到', prova: '您可能想找' },
    };

    for (const m of METE) { m.parole = [...new Set(m.parole.split(' '))]; m.frasi = m.frasi || []; }

    // Minuscole, senza accenti né segni: "Sciacchetrà!" → "sciacchetra"
    const pulisci = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const cinese = (s) => /\p{Script=Han}/u.test(s);

    // Lettere sbagliate, mancanti, in più o scambiate fra due parole
    function distanza(a, b) {
        const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
        for (let j = 1; j <= b.length; j++) d[0][j] = j;
        for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
        return d[a.length][b.length];
    }
    // Quanti errori si perdonano: 1 nelle parole corte, 2 da 8 lettere in su. Infinity = parole diverse
    function errori(scritta, giusta) {
        if (scritta.length < 4 || giusta.length < 4 || cinese(scritta) || ALTRO.has(scritta)) return Infinity;
        const max = scritta.length >= 8 ? 2 : 1;
        if (Math.abs(scritta.length - giusta.length) > max) return Infinity;
        const n = distanza(scritta, giusta);
        return n <= max ? n : Infinity;
    }

    /** Che cosa vuole chi scrive: mete del sito, borgo citato, parole da cercare nei testi */
    function capisci(query) {
        const q = pulisci(query);
        const tutte = q.split(' ').filter(Boolean);
        const utili = tutte.filter(p => !VUOTE.has(p));
        const parole = utili.length ? utili : tutte;

        const borgoDi = (p) => BORGHI.find(b => b === p || (p.length >= 5 && b.startsWith(p))) || BORGHI.find(b => errori(p, b) < Infinity);
        const borgo = parole.map(borgoDi).find(Boolean) || null;
        const resto = parole.filter(p => !borgoDi(p));

        // Dal più sicuro al meno sicuro: ci si ferma al primo livello che dà una risposta
        const uguale  = (p, w) => p === w || (cinese(p) && cinese(w) && (p.includes(w) || w.includes(p)));
        const inizio  = (p, w) => p.length >= 3 && w.startsWith(p);
        const conta   = (m, simile) => resto.filter(p => m.parole.some(w => simile(p, w))).length;
        const ordina  = (punti) => METE.map(m => [m, punti(m)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([m]) => m);

        let mete = ordina(m => conta(m, uguale) + (m.frasi.some(f => ` ${q} `.includes(` ${f} `)) ? 5 : 0));
        if (!mete.length) mete = ordina(m => conta(m, inizio) + (q.length >= 4 && m.frasi.some(f => f.startsWith(q)) ? 5 : 0));
        const sicura = mete.length > 0;
        if (!sicura) {
            const vicinanza = METE.map(m => [m, Math.min(Infinity, ...resto.flatMap(p => m.parole.map(w => errori(p, w))))]);
            const minimo = Math.min(...vicinanza.map(([, n]) => n));
            if (minimo < Infinity) mete = vicinanza.filter(([, n]) => n === minimo).map(([m]) => m);
        }
        return { mete: mete.slice(0, 4), sicura, borgo, parole };
    }

    // Tutto il testo leggibile di una riga, in ogni lingua, esclusi codici, coordinate e link
    const testoDi = (riga) => ' ' + pulisci(Object.entries(riga).filter(([k]) => !/^(id|poi_id|lat|lon|gpx|foto|sito|cid|camere)|_foto$/i.test(k))
        .map(([, v]) => v && typeof v === 'object' ? Object.values(v).join(' ') : v ?? '').join(' '));
    const contiene = (testo, p) => cinese(p) ? testo.includes(p) : testo.includes(' ' + p);

    window.Ricerca = {
        capisci,
        /** Tutte le parole compaiono nella riga (a inizio parola) */
        nelTesto: (riga, parole) => { const s = testoDi(riga); return parole.length > 0 && parole.every(p => contiene(s, p)); },
        delBorgo: (riga, borgo) => pulisci([riga.Paesi, riga.Paese, riga.nome, riga.borgo].filter(Boolean).join(' ')).includes(borgo),
        /** Nome scritto con qualche errore: "Kepri", "Soviorre" */
        nomeSimile: (nome, parole) => { const w = pulisci(nome).split(' '); return parole.some(p => w.some(x => errori(p, x) < Infinity)); },
        meta: (id) => METE.find(m => m.id === id),
        suggerite: () => SUGGERITE.map(id => METE.find(m => m.id === id)),
        testo: (k) => (TESTI[window.currentLang] || TESTI.en)[k],
        vai: (id) => { window._closeSearch(); return METE.find(m => m.id === id)?.vai(); },
    };
})();
