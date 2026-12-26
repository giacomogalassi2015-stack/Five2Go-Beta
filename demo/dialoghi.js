'use strict';
/* Dialoghi del villaggio: ogni luogo ha un personaggio che parla per fumetti brevi e propone scelte.
   Una battuta è { volto, testo, carta?, scelte } dove:
     testo   una stringa o più fumetti da leggere uno alla volta
     carta   l'oggetto mostrato sopra le parole { icona, nome, sotto, foto?, dati: [[valore, etichetta]], righe: [[ora, testo]] }
     scelte  { i: icona, t: testo, s: seconda riga } più una azione: vai (battuta successiva), href (link o telefono), foglio (tabellone), viaggio (altro borgo), pesca (minigioco), lotta (allenatore del borgo), tornei (tornei.js), carte (carte.js), mercato ('vendi' o 'compra'), ciao (chiude) */

/** Personaggi: [disegno in assets/, nome]. Ognuno ha il suo file, così non si possono scambiare. */
const VOLTI = { bottegaia: ['volto-bottegaia', 'La bottegaia'], info: ['volto-addetto-info', 'Info Point'], farmacista: ['volto-farmacista', 'La farmacista'], capostazione: ['volto-capostazione', 'Il capostazione'], marinaio: ['volto-marinaio', 'Il marinaio'],
    bambino: ['volto-bambino', 'Un bambino in spiaggia'], viaggiatrice: ['volto-viaggiatrice', 'Una viaggiatrice'], custode: ['volto-custode', 'Il custode'], oste: ['volto-oste', 'L\'oste'], pescatore: ['volto-pescatore', 'Il pescatore'], chicco: ['chicco', 'Chicco'] };

const CIAO = { i: '👋', t: 'Ciao, a dopo!', ciao: true };
/** Ultima scelta: si torna alla battuta di prima, oppure una scelta già pronta. */
const torna = (vai, t = 'Torniamo indietro') => (typeof vai === 'function' ? { i: '↩️', t, vai } : vai);
const link = (i, t, href, s = '') => ({ i, t, s, href });
/** Pagina di five2go.it con numeri e farmacie: dal gioco non si telefona a farmacie e soccorsi. */
const sulSito = (sezione, titolo) => link('🌐', titolo, `https://five2go.it/#/${sezione}`, 'Si apre five2go.it');
const chiama = (x, titolo = 'Chiama') => x.telefono && link('📞', titolo, `tel:${x.telefono}`, x.telefono);
const portami = (x) => x.lat && link('🗺️', 'Portami lì', `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lon}&travelmode=walking`, 'Apre Google Maps');
const PARCO = 'https://www.parconazionale5terre.it/rete-sentieristica.php';

/** Testi con un indirizzo web dentro: l'indirizzo diventa una scelta, non si legge a voce. */
const senzaLink = (testo) => pagine(testo.replace(/[^.!?]*https:\/\/\S+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.]+/, ''));
const linkDentro = (testo) => [...testo.matchAll(/https:\/\/[^\s<]*[^\s<.,]/g)].map(([u]) => link('🌐', 'Sito ufficiale', u, new URL(u).hostname.replace('www.', '')));

function battutaBiglietti(mezzo, volto, indietro) {
    const { info, biglietti } = D.trasporti_info[mezzo];
    return { volto, testo: [...senzaLink(t(biglietti)), ...senzaLink(t(info))], scelte: [...linkDentro(t(biglietti)), torna(indietro)] };
}

/* ── Voci: attrazioni, ristoranti, spiagge, numeri… ── */
const FRASE_VUOTA = { farmacie: 'Ecco la farmacia del borgo.' };
const breve = (testo) => String(testo).replace(/^Tempo visita\s*/i, '');

function battutaVoce(b, k, x, volto, indietro) {
    if (k === 'sentieri') return battutaSentiero(b, x, volto, indietro);
    const segreto = t(x.curiosita);
    const dati = [[breve(t(x.tempo_visita) || ''), 'visita'], [t(x.difficolta), 'difficoltà'], [x.a_pagamento && 'Sì', 'a pagamento'], [x.orari, 'orari']].filter(([v]) => v);
    const qui = () => battutaVoce(b, k, x, volto, indietro);
    return { volto, testo: pagine(t(x.descrizione) || FRASE_VUOTA[k] || 'Eccolo qui!'),
        carta: { icona: ICONE[k], nome: t(x.nome), sotto: [t(x.categoria), x.indirizzo].filter(Boolean).join(' · '), dati },
        scelte: [segreto && { i: '🤫', t: 'Dimmi un segreto', vai: () => ({ volto, testo: pagine(segreto), scelte: [portami(x), torna(qui)] }) }, chiama(x), portami(x), torna(indietro)] };
}

function battutaLista(b, k, volto, testo, fine = CIAO, prima = []) {
    const qui = () => battutaLista(b, k, volto, testo, fine, prima);
    return { volto, testo, scelte: [...prima, ...b[k].map((x) => ({ i: ICONE[k], t: t(x.nome), scheda: t(x.nome), vai: () => battutaVoce(b, k, x, volto, qui) })), fine] };
}

const battutaRistoranti = (b) => battutaLista(b, 'ristoranti', 'oste', 'Fame? Ti dico io dove mangiare! Scegli un posto.', CIAO, [Leggende.scelta(b.id, 'ristoranti', () => battutaRistoranti(b))]);

/* ── Spiaggia: si guarda il posto o si pesca (pesca.js) ── */
function battutaSpiaggia(b) {
    const qui = () => battutaSpiaggia(b);
    const romano = b.id === 'riomaggiore', volto = romano ? 'pescatore' : 'bambino'; // il pescatore di Riomaggiore è l'unico che parla romanesco, leggero e senza spiegarlo
    return { volto, testo: romano ? ['Oh, eccoti! Stavo giusto a guardà er mare: oggi promette bene.', 'Una canna per te ce l\'ho. Annamo?'] : b.spiagge.length ? 'Un tuffo o una canna da pesca?' : 'Qui niente spiaggia, ma dagli scogli si pesca benissimo!',
        scelte: [Leggende.richiesta(b, volto, qui), { i: '🎣', t: romano ? 'Daje, andiamo a pescare!' : 'Andiamo a pescare!', s: 'Scopri i pesci del mare ligure', pesca: true },
            { i: '❓', t: 'Come funziona?', s: 'Dal lancio alle sfide', gioco: true, vai: () => battutaRegole(volto, qui) },
            ...b.spiagge.map((x) => ({ i: ICONE.spiagge, t: t(x.nome), scheda: t(x.nome), vai: () => battutaVoce(b, 'spiagge', x, volto, qui) })), CIAO] };
}

/** Il gioco dall'inizio alla fine, in sei fumetti. */
const battutaRegole = (volto, indietro) => ({ volto, testo: [
    'Tieni premuto per caricare e rilascia per lanciare. Più è pieno, più vai lontano: lì nuotano i pesci rari.',
    'Poi aspetta il segnale ! e tocca subito. Se tocchi prima, il pesce si spaventa.',
    'Per recuperare tieni premuto e scivola col dito dalla parte opposta al pesce. La lancetta deve restare nel verde.',
    'Se salta o la lenza diventa rossa, lascia un attimo. Ma non troppo: se resta molle, il pesce si slama.',
    'I pesci che prendi entrano in squadra: sfida gli allenatori nelle Attrazioni e cresceranno, qualcuno si evolve.',
    'Quelli in più li vendi al Mercato: con le monete compri attrezzi, esche e canne nuove, ognuna si usa a modo suo. E nel passaporto 📖 trovi gli obiettivi di oggi.'
], scelte: [{ i: '🎣', t: 'Ho capito, si pesca!', pesca: true }, torna(indietro)] });

/* ── Mercato ── */
const ICONE_PRODOTTI = [[/olio/i, '🫒'], [/sciacchetr/i, '🍯'], [/muscol|cozz/i, '🦪'], [/acciugh/i, '🐟'], [/limon/i, '🍋'], [/miele/i, '🐝']];
const iconaProdotto = (p) => ICONE_PRODOTTI.find(([r]) => r.test(p.nome.it))?.[1] ?? '🧺';

const battutaMercato = (b = borgo(location.hash.split('/')[2])) => ({ volto: 'bottegaia', testo: 'Ciao! Sul mio banco c\'è il meglio delle 5 Terre. Cosa ti faccio vedere?',
    scelte: [{ i: '🎣', t: 'Negozio di pesca', s: 'Vendi pesci, compra attrezzi ed esche', mercato: 'vendi' }, Leggende.scelta(b?.id, 'mercato', () => battutaMercato(b)), { i: '🫒', t: 'I prodotti tipici', vai: battutaProdotti }, { i: '🍷', t: 'I vini', vai: battutaVini }, CIAO] });
const battutaProdotti = () => ({ volto: 'bottegaia', testo: 'Tutta roba nostra. Scegli!',
    scelte: [...D.prodotti.map((p) => ({ i: iconaProdotto(p), t: t(p.nome), scheda: t(p.nome), vai: () => battutaProdotto(p) })), torna(battutaMercato)] });
const battutaProdotto = (p) => ({ volto: 'bottegaia', testo: pagine(t(p.descrizione)), carta: { icona: iconaProdotto(p), nome: t(p.nome), sotto: 'Prodotto tipico' },
    scelte: [t(p.ideale_per) && { i: '🍽️', t: 'Con cosa ci sta bene?', vai: () => ({ volto: 'bottegaia', testo: `Ideale per: ${t(p.ideale_per).replace(/\.$/, '')}.`, scelte: [torna(battutaProdotti, 'Fammi vedere altro'), CIAO] }) }, torna(battutaProdotti)] });

const battutaVini = () => ({ volto: 'bottegaia', testo: 'Uve cresciute sulle terrazze, a picco sul mare. Quale bottiglia stappiamo?',
    scelte: [...D.vini.map((v) => ({ i: '🍾', t: t(v.nome), s: v.produttore, scheda: `${t(v.nome)}, ${v.produttore}`, vai: () => battutaVino(v) })), torna(battutaMercato)] });
function battutaVino(v) {
    const { intro, guarda, annusa, assaggia, resto } = degusta(t(v.descrizione));
    const [prima, ...altre] = pagine(intro || t(v.descrizione));
    // Se il primo fumetto finisce a metà frase, si legge anche il secondo.
    const saluto = prima?.endsWith('…') && altre.length ? [prima, altre.shift()] : [prima ?? 'Senti che profumo!'];
    const ancora = [...altre, ...pagine(resto)];
    const senso = (i, titolo, testo) => testo && { i, t: titolo, vai: () => ({ volto: 'bottegaia', testo: pagine(testo), scelte: sensi(titolo) }) };
    const sensi = (tranne) => [senso('👁️', 'Guarda il colore', guarda), senso('👃', 'Annusa', annusa), senso('👅', 'Assaggia', assaggia),
        t(v.abbinamenti) && { i: '🍽️', t: 'Con cosa lo bevo?', vai: () => ({ volto: 'bottegaia', testo: `Provalo con: ${t(v.abbinamenti).toLowerCase()}.`, scelte: sensi('Con cosa lo bevo?') }) },
        ancora.length && { i: '📜', t: 'Raccontami di più', vai: () => ({ volto: 'bottegaia', testo: ancora, scelte: sensi('Raccontami di più') }) },
        torna(battutaVini, 'Un\'altra bottiglia')].filter((x) => x && x.t !== tranne);
    return { volto: 'bottegaia', testo: saluto, scelte: sensi(),
        carta: { icona: '🍾', nome: t(v.nome), sotto: `${v.produttore} · ${t(v.uve)}`, dati: [[t(v.tipo), 'tipo'], [v.gradi, 'gradi']].filter(([x]) => x) } };
}

/* ── Info Point: Trekking Card, Card Treno, Via dell'Amore; i numeri utili si leggono sul sito ── */
const battutaInfo = (b) => ({ volto: 'info', testo: 'Ciao! Card, Via dell\'Amore, numeri utili: da dove cominciamo?',
    scelte: [{ i: '🃏', t: 'Carte dei pesci', s: 'Apri le bustine e completa l\'album', carte: true }, ...D.carte.map((c) => ({ i: c.id === 'treno' ? '🚆' : '🥾', t: c.id === 'treno' ? 'Card Treno' : 'Trekking Card', scheda: c.testi.it.title, vai: () => battutaCarta(c, () => battutaInfo(b)) })),
        { i: '💕', t: 'Prenota la Via dell\'Amore', scheda: 'Via dell\'Amore', vai: () => battutaAmore(() => battutaInfo(b), 'info') },
        sulSito('numeri', 'Numeri utili su Five2Go'),
        ALLOGGI.some((a) => a.borgo === b.id) && { i: '🛏️', t: 'Dove dormire', s: 'Le nostre camere', vai: () => battutaAlloggi(b) }, CIAO] });

/** Le nostre camere: è un invito in prima persona, quindi si capisce da sé di chi sono. Il CIN va sempre mostrato. */
const battutaAlloggi = (b) => ({ volto: 'chicco', testo: `Vuoi dormire a ${b.nome}? Vieni da noi!`,
    scelte: [...ALLOGGI.filter((a) => a.borgo === b.id).map((a) => ({ i: '🛏️', t: a.nome, s: a.indirizzo, scheda: a.nome, vai: () => battutaAlloggio(b, a) })), sulSito('alloggi', 'Tutte le nostre camere'), CIAO] });
const battutaAlloggio = (b, a) => ({ volto: 'chicco', testo: pagine(a.testo), carta: { foto: a.foto, icona: '🛏️', nome: a.nome, sotto: `${a.indirizzo} · CIN\u00a0${a.cin}` },
    scelte: [a.whatsapp && link('💬', 'Scrivici su WhatsApp', `https://wa.me/${a.whatsapp}`), a.sito && link('🌐', 'Foto e camere', a.sito, new URL(a.sito).hostname.replace('www.', '')), portami(a), torna(() => battutaAlloggi(b))] });

function battutaCarta(carta, indietro, volto = 'info') {
    const c = carta.testi[LINGUA] ?? carta.testi.it;
    const primo = c.prices[0];
    const etichette = [['standard', c.col_standard], ['peak', c.col_peak], ['low', c.col_low], ['med', c.col_med], ['high', c.col_high]].filter(([k, n]) => n && primo[k]);
    // Tariffa valida oggi (dal database); senza database vale il listino della copia.
    const oggiVale = carta.prezzi?.find((p) => p.VALIDO_DAL <= oggi() && p.VALIDO_AL >= oggi());
    const inverno = oggiVale?.Stagione === 'inverno';
    const dati = inverno ? [[euro(oggiVale.Prezzo_base), 'tariffa invernale']] : etichette.map(([k, n]) => [primo[k], n]);
    const daConfermare = carta.prezzi && !oggiVale ? ' Per oggi il prezzo è da confermare: questo è l\'ultimo che conosco.' : '';
    const qui = () => battutaCarta(carta, indietro, volto);
    return { volto, testo: `${carta.id === 'treno' ? 'Con questa sali sui treni tra La Spezia, le Cinque Terre e Levanto tutte le volte che vuoi. Sopra c\'è il prezzo per un adulto, un giorno.' : 'È la tessera del Parco per i sentieri a pagamento. Sopra c\'è il prezzo per un adulto, un giorno.'}${daConfermare}`,
        carta: { icona: carta.id === 'treno' ? '🚆' : '🥾', nome: c.title, sotto: `${inverno ? c.winter_title : c.prices_title} · verifica sul sito ufficiale`, dati },
        scelte: [{ i: '🎁', t: 'Cosa comprende?', vai: () => ({ volto, testo: c.included.map((x) => `${x.replace(/\.$/, '')}.`), scelte: [torna(qui)] }) },
            { i: '💶', t: 'Tutti i prezzi e il calendario', foglio: () => `<h2 id="foglio-titolo">Listino</h2>${schedaCarta(carta)}` },
            { i: '📍', t: 'Dove la compro?', vai: () => ({ volto, testo: `Qui: ${c.where.map((x) => x.replace(/\.$/, '')).join('; ')}.`, scelte: [link('🛒', 'Comprala online', linkCarta(carta), 'Sito ufficiale'), torna(qui)] }) },
            link('🛒', 'Comprala online', linkCarta(carta), 'Sito ufficiale'), torna(indietro)] };
}
const linkCarta = ({ link: u }) => (LINGUA === 'it' ? u.replace('/en/', '/it/') : u);

/** Regole di five2go.it: due strade, per non comprare la Card due volte. */
function battutaAmore(indietro, volto) {
    const qui = () => battutaAmore(indietro, volto);
    return { volto, carta: { icona: '💕', nome: 'Via dell\'Amore', sotto: 'Senso unico da Riomaggiore a Manarola' },
        testo: ['Per entrare servono la Cinque Terre Card, Trekking o Treno, e la prenotazione.', 'Tu la Card ce l\'hai già?'],
        scelte: [
            { i: '🙅', t: 'No, non ancora', vai: () => ({ volto, testo: 'Allora compri tutto insieme: ingresso e Card. Scegli la versione Trekking o Treno.', scelte: [link('🎟️', 'Prenota e acquista', 'https://www.viadellamore.info/biglietti', 'viadellamore.info'), torna(qui)] }) },
            { i: '🎫', t: 'Sì, ce l\'ho', vai: () => ({ volto, testo: ['Non ricomprarla! Se sul biglietto c\'è un codice voucher, prenota online.', 'Se il codice non c\'è, chiedi il supplemento a un Info Point del Parco, tra La Spezia e Levanto.'], scelte: [link('🎟️', 'Usa il voucher', 'https://card.parconazionale5terre.it/it/usavaucher', 'Sito del Parco'), torna(qui)] }) },
            torna(indietro)] };
}

/* ── Farmacia: nome, indirizzo e informazioni; per i numeri si va sul sito ── */
function battutaFarmacia(b) {
    const [f] = b.farmacie, altre = b.farmacie.slice(1);
    const medico = cerca(b, MEDICO)[0], qui = () => battutaFarmacia(b);
    return { volto: 'farmacista', testo: f ? 'Ciao! La farmacia è qui.' : 'Ciao! Sul sito trovi le farmacie più vicine.', carta: f && { icona: '💊', nome: t(f.nome), sotto: f.indirizzo },
        scelte: [Leggende.scelta(b.id, 'farmacia', qui), sulSito('farmacie', 'Farmacie su Five2Go'),
            ...altre.map((x) => ({ i: '💊', t: t(x.nome), s: x.indirizzo, vai: () => ({ volto: 'farmacista', testo: 'C\'è anche questa.', carta: { icona: '💊', nome: t(x.nome), sotto: x.indirizzo }, scelte: [torna(qui)] }) })),
            medico && t(medico.descrizione) && { i: '🩺', t: 'E se è chiusa?', vai: () => ({ volto: 'farmacista', carta: { icona: '🩺', nome: t(medico.nome) }, testo: pagine(t(medico.descrizione)), scelte: [sulSito('numeri', 'Numeri utili su Five2Go'), torna(qui)] }) }, CIAO] };
}

/* ── Simbolo del borgo e attrazioni: per prima quella del simbolo, se c'è nei dati ── */
function battutaSimbolo(b, s) {
    const prima = b.attrazioni.filter((x) => s.voce?.test(t(x.nome)));
    const ordinate = { ...b, attrazioni: [...prima, ...b.attrazioni.filter((x) => !prima.includes(x))] };
    return battutaLista(ordinate, 'attrazioni', 'custode', `${s.presenta} ${b.attrazioni.length > 1 ? 'Di quale posto vuoi sapere di più?' : 'Vuoi scoprire un altro posto?'}`, CIAO,
        [{ i: '⚔️', t: 'Sfida Allenatore', s: 'Metti alla prova i tuoi pesci', lotta: true }, { i: '🏆', t: 'Tornei', s: 'Lampo, del giorno e del giovedì', tornei: true }, Leggende.scelta(b.id, 'simbolo', () => battutaSimbolo(b, s))]);
}

/* ── Sentieri: un cartello solo, con tutti quelli del borgo ── */
function battutaSentieri(b) {
    const qui = () => battutaSentieri(b);
    const nome = (s) => (s.id === VIA_AMORE ? 'Via dell\'Amore' : t(s.nome));
    return { volto: 'chicco', testo: `${b.sentieri.length > 1 ? `Da ${b.nome} si cammina su ${b.sentieri.length} sentieri` : `Da ${b.nome} parte questo sentiero`}. Prima di andare controlla sempre che sia tutto aperto!`,
        scelte: [...[...b.sentieri].sort((x, y) => (y.id === VIA_AMORE) - (x.id === VIA_AMORE)).map((s) => ({ i: s.id === VIA_AMORE ? '💕' : '🥾', t: nome(s), s: `${String(s.km).replace('.', ',')} km · ${durata(s.minuti)}`, scheda: nome(s), vai: () => battutaSentiero(b, s, 'chicco', qui) })),
            { i: '🍇', t: 'La vendemmia', s: 'Porta l\'uva a valle col trenino', gioco: true, vendemmia: true }, link('🚧', 'È aperto?', PARCO, 'Stato ufficiale del Parco'), CIAO] };
}
function battutaSentiero(b, s, volto, indietro) {
    const amore = s.id === VIA_AMORE;
    const qui = () => battutaSentiero(b, s, volto, indietro);
    const fatica = { T: 'È una passeggiata facile.', E: 'Servono scarpe da trekking e un po\' di gamba.', EE: 'Solo per chi è esperto!' }[s.difficolta_cai];
    const accesso = amore ? (b.id === 'manarola' ? 'È a senso unico da Riomaggiore: da qui non si entra.' : 'Per entrare servono Card e prenotazione.')
        : s.accesso === 'Gratuito' ? 'L\'accesso è gratuito, senza Card.' : 'Serve la Cinque Terre Card, Trekking o Treno. Niente prenotazione.';
    return { volto, testo: [fatica, accesso].filter(Boolean).join(' '),
        carta: { icona: amore ? '💕' : '🥾', nome: amore ? 'Via dell\'Amore' : t(s.nome), dati: [[`${String(s.km).replace('.', ',')} km`, 'lunghezza'], [durata(s.minuti), 'a piedi'], [`${s.dislivello} m`, 'salita'], [s.difficolta_cai, LIVELLI[s.difficolta_cai] ?? 'difficoltà']] },
        scelte: [amore && b.id !== 'manarola' && { i: '🎟️', t: 'Come prenoto?', vai: () => battutaAmore(qui, volto) }, s.gpx && link('📡', 'Scarica la traccia', s.gpx, 'File GPX'), link('🚧', 'È aperto?', PARCO, 'Stato ufficiale del Parco'), torna(indietro)] };
}

/* ── Treno, battello, bus ── */
const oraAdesso = () => new Date().toTimeString().slice(0, 5);

function battutaTreno(b) {
    const { treno } = Object.values(D.trasporti_mappa)[0];
    const card = D.carte.find((c) => c.id === 'treno');
    return { volto: 'capostazione', testo: 'In carrozza! Il treno collega i cinque borghi, La Spezia e Levanto. Gli orari di oggi sono su Trenitalia.',
        scelte: [link('🕐', 'Orari e biglietti', treno.link, 'trenitalia.com'), card && { i: '🎫', t: 'Viaggi illimitati?', s: 'Card Treno', scheda: card.testi.it.title, vai: () => battutaCarta(card, () => battutaTreno(b), 'capostazione') },
            { i: '🎰', t: 'Casinò', s: 'Slot e cirulla, con le monete del gioco', gioco: true, vai: () => battutaCasino(b) },
            { i: '🚆', t: 'Sali a bordo!', s: 'Gioca in un altro borgo', gioco: true, vai: () => ({ volto: 'capostazione', testo: 'Tutti in carrozza! Dove scendi?', scelte: [...D.borghi.filter((x) => x.id !== b.id).map((x) => ({ i: SIMBOLI[x.id].icona, t: x.nome, viaggio: x.id })), torna(() => battutaTreno(b))] }) }, CIAO] };
}

/** Il Casinò: solo monete di gioco, mai soldi veri. */
function battutaCasino(b) {
    return { volto: 'capostazione', testo: 'Benvenuti al Casinò! Qui valgono solo le monete del gioco. Rulli o carte?',
        scelte: [{ i: '🎰', t: 'Sala slot', s: 'Cinque mari, un bonus per borgo', gioco: true, slot: true }, { i: '🐈', t: 'Gatti di Porto', s: 'Quattro gatti a caccia di pesci', gioco: true, gatti: true }, { i: '🃏', t: 'Cirulla', s: 'Il gioco di carte dei liguri, anche con gli amici', gioco: true, cirulla: true }, torna(() => battutaTreno(b))] };
}

function battutaMolo(b) {
    const mete = altriLuoghi(b.id).map((l) => [l, cercaTrasporti(b.id, l.id, 'battello')]).filter(([, r]) => r.stato !== 'non_disponibile');
    if (!mete.length) return { volto: 'marinaio', testo: 'Da questo borgo non partono battelli.', scelte: [CIAO] };
    const fermi = mete.every(([, r]) => r.stato === 'fermo');
    return { volto: 'marinaio', testo: fermi ? ['Oggi niente battelli: la stagione non è attiva.', 'Se vuoi ti mostro gli ultimi orari, solo come riferimento.'] : 'Si salpa, mare permettendo! Dove ti porto?',
        scelte: [...(fermi ? [{ i: '📋', t: 'Guarda il tabellone', foglio: () => schedaBattello(b.id) }] : mete.map(([l]) => ({ i: '⛴️', t: l.nome, scheda: `Battello per ${l.nome}`, vai: () => battutaBattello(b, l) }))),
            Leggende.scelta(b.id, 'molo', () => battutaMolo(b)), { i: '🎟️', t: 'Quanto costa?', vai: () => battutaBiglietti('battello', 'marinaio', () => battutaMolo(b)) }, CIAO] };
}
function battutaBattello(b, l) {
    const r = cercaTrasporti(b.id, l.id, 'battello');
    const dopo = r.corse.filter((c) => c.parte > oraAdesso());
    const testo = dopo.length ? `Il prossimo per ${l.nome} parte alle ${dopo[0].parte} e arriva alle ${dopo[0].arriva}.${dopo.length === 1 ? ' È l\'ultimo di oggi!' : ''}`
        : r.corse.length ? `Per oggi i battelli per ${l.nome} sono finiti. Sul tabellone puoi vedere un altro giorno.` : `Oggi nessuna corsa per ${l.nome}. Sul tabellone puoi vedere un altro giorno.`;
    return { volto: 'marinaio', testo, carta: dopo.length ? { icona: '⛴️', nome: `Per ${l.nome}`, sotto: 'Prossime partenze di oggi', dati: dopo.slice(0, 3).map((c) => [c.parte, `arriva ${c.arriva}`]) } : null,
        scelte: [{ i: '📋', t: 'Guarda il tabellone', s: 'Tutti gli orari, altri giorni', foglio: () => schedaBattello(b.id, l.id) }, torna(() => battutaMolo(b), 'Un\'altra meta')] };
}

function battutaBus(b) {
    const r = cercaTrasporti(b.id, null, 'bus');
    const partenze = r.corse.map((c) => {
        const qui = c.fermate.findIndex(([f]) => r.zona.fermate.includes(f));
        return { ora: c.fermate[qui][1], da: c.fermate[qui][0], a: c.fermate.at(-1)[0], arriva: qui === c.fermate.length - 1 };
    }).filter((c) => !c.arriva && c.ora > oraAdesso());
    const [p] = partenze;
    return { volto: 'viaggiatrice', testo: [p ? `Aspetto il bus anch'io! Il prossimo passa alle ${p.ora}: fermata ${bello(p.da)}, direzione ${bello(p.a)}.`
        : r.corse.length ? 'Per oggi i bus sono finiti. Sul tabellone puoi vedere un altro giorno.' : 'Oggi non passa nessun bus. Sul tabellone puoi vedere un altro giorno.', r.avviso].filter(Boolean),
        carta: p ? { icona: '🚌', nome: 'Prossime partenze', sotto: `${b.nome}, oggi`, righe: partenze.slice(0, 4).map((c) => [c.ora, `${bello(c.da)} → ${bello(c.a)}`]) } : null,
        scelte: [{ i: '📋', t: 'Guarda il tabellone', s: 'Tutte le fermate, altri giorni', foglio: () => schedaBus(b.id) }, { i: '🎟️', t: 'Come faccio il biglietto?', vai: () => battutaBiglietti('bus', 'viaggiatrice', () => battutaBus(b)) }, CIAO] };
}
/** Le fermate nel database sono tutte maiuscole. */
const bello = (f) => (f === f.toUpperCase() ? f.toLowerCase().replace(/(^|[\s.(])(\p{L})/gu, (_, a, c) => a + c.toUpperCase()) : f);

/* ── Finestra del dialogo ── */
/**
 * Apre i dialoghi dentro `el` (un <dialog>). `suFoglio(html)` apre il tabellone, `suScheda(nome)` viene chiamata per ogni voce scelta, `suViaggio(id)` porta a un altro borgo.
 * Risponde con { mostra(battuta, distintivo) }.
 */
/** Gioco (icona gialla), guida vera con dati reali (azzurra) o uscita, che sta nel piede del pannello. */
const genere = (s) => (s.gioco || s.carte || s.pesca || s.lotta || s.tornei || s.mercato || s.viaggio ? 'gioco' : s.ciao || s.i === '↩️' ? '' : 'guida');
const GENERI = { gioco: ['🎮 Gioca', 'è un gioco'], guida: ['📖 Guida', 'informazioni vere'] };

function creaDialogo(el, { suFoglio, suScheda, suViaggio, suPesca, suLotta, suTornei, suMercato, suCarte, suSlot, suGatti, suVendemmia, suCirulla }) {
    let scelte = [], fumetti = [], n = 0, scrivi = 0, finito = true;
    const q = (s) => el.querySelector(s);
    const lento = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fineScrittura = () => {
        clearInterval(scrivi);
        finito = true;
        q('.d-testo').textContent = fumetti[n];
        (n < fumetti.length - 1 ? q('.d-avanti') : q('.d-scelte > :is(a, button)') ?? q('.d-piede [data-n]'))?.focus({ preventScroll: true });
    };
    const fumetto = () => {
        clearInterval(scrivi);
        q('.d-voce').textContent = fumetti[n]; // per chi usa un lettore di schermo: la frase intera, una volta
        // Le scelte arrivano con l'ultimo fumetto, già mentre si scrive: il pannello prende subito la sua misura.
        const ultimo = n === fumetti.length - 1;
        q('.d-avanti').hidden = ultimo;
        el.querySelectorAll('.d-scelte, .d-piede [data-n]').forEach((x) => { x.hidden = !ultimo; });
        if (lento) return fineScrittura();
        finito = false;
        const inizio = performance.now(), passo = Math.min(16, 1100 / fumetti[n].length);
        const resto = document.createElement('span'), scritto = document.createTextNode('');
        resto.textContent = fumetti[n];
        q('.d-testo').replaceChildren(scritto, resto);
        scrivi = setInterval(() => {
            const k = Math.ceil((performance.now() - inizio) / passo);
            if (k >= fumetti[n].length) fineScrittura(); else { scritto.data = fumetti[n].slice(0, k); resto.textContent = fumetti[n].slice(k); }
        }, 16);
    };
    const avanti = () => { if (!finito) fineScrittura(); else if (n < fumetti.length - 1) { n += 1; fumetto(); } };

    const mostra = (battuta, distintivo = '') => {
        const [disegno, nome] = VOLTI[battuta.volto];
        const { carta } = battuta;
        fumetti = [battuta.testo].flat().filter(Boolean);
        // Prima il gioco, poi la guida (i titoli servono solo se ci sono tutti e due); le uscite stanno nel piede.
        scelte = battuta.scelte.filter(Boolean);
        n = 0;
        const [gioco, guida, uscite] = ['gioco', 'guida', ''].map((g) => scelte.filter((s) => genere(s) === g));
        const misto = gioco.length > 0 && guida.length > 0;
        const voce = (s) => {
            const dentro = `<i aria-hidden="true">${s.i}</i><span>${esc(s.t)}${s.s ? `<small>${esc(s.s)}</small>` : ''}</span>`, g = genere(s);
            return s.href ? `<a class="${g}" href="${esc(s.href)}"${s.href.startsWith('tel:') ? '' : ' target="_blank" rel="noopener"'}>${dentro}</a>` : `<button class="${g}" data-n="${scelte.indexOf(s)}">${dentro}</button>`;
        };
        const gruppo = (g, voci) => (misto ? `<h3 class="d-genere">${GENERI[g][0]} <small>${GENERI[g][1]}</small></h3>` : '') + voci.map(voce).join('');
        el.innerHTML = `<div class="d-corpo">${distintivo}<div class="d-pannello">
            ${carta ? `<div class="d-carta">${carta.foto ? `<img src="${esc(carta.foto)}" alt="">` : ''}<i aria-hidden="true">${carta.icona}</i><div><b>${esc(carta.nome)}</b>${carta.sotto ? `<small>${esc(carta.sotto)}</small>` : ''}</div>
                ${carta.dati?.length ? `<ul>${carta.dati.map(([v, e]) => `<li><b>${esc(v)}</b>${esc(e)}</li>`).join('')}</ul>` : ''}${carta.righe ? `<ol>${carta.righe.map(([o, x]) => `<li><b>${esc(o)}</b> ${esc(x)}</li>`).join('')}</ol>` : ''}</div>` : ''}
            <div class="d-fumetto"><img class="d-volto${battuta.volto === 'chicco' ? ' d-chicco' : ''}" src="assets/${disegno}.png?v=f4cf9786" alt=""><div class="d-parole"><h2 id="dialogo-nome">${esc(nome)}</h2><p class="d-testo" aria-hidden="true"></p><p class="d-voce" aria-live="polite"></p></div></div>
            ${gioco.length + guida.length ? `<div class="d-scelte" hidden>${gruppo('gioco', gioco)}${gruppo('guida', guida)}</div>` : ''}
            <div class="d-piede"><button class="d-avanti" hidden>Avanti ▼</button>${uscite.map((s) => `<button data-n="${scelte.indexOf(s)}" hidden><span aria-hidden="true">${s.i}</span> ${esc(s.t)}</button>`).join('')}</div></div></div>`;
        if (!el.open) el.showModal();
        fumetto();
    };

    el.onclick = ({ target }) => {
        if (target === el) { if (finito && n === fumetti.length - 1) el.close(); else avanti(); return; } // tocco sulla mappa
        const s = scelte[target.closest('[data-n]')?.dataset.n];
        if (s) {
            if (s.scheda) suScheda(s.scheda);
            if (s.ciao) el.close(); else if (s.foglio) suFoglio(s.foglio()); else if (s.viaggio) suViaggio(s.viaggio); else if (s.carte) suCarte(); else if (s.slot) suSlot(); else if (s.gatti) suGatti(); else if (s.vendemmia) suVendemmia(); else if (s.cirulla) suCirulla(); else if (s.pesca) suPesca(); else if (s.lotta) suLotta(); else if (s.tornei) suTornei(); else if (s.mercato) suMercato(s.mercato); else mostra(s.vai());
        } else if (target.closest('.d-fumetto, .d-avanti')) avanti();
    };
    el.addEventListener('close', () => { clearInterval(scrivi); el.innerHTML = ''; });
    return { mostra };
}
