'use strict';
/* Villaggi: ogni borgo ha la sua pianta, stessi luoghi e stesse regole di gioco.
   Disegni: tools/disegna.py, a due pixel per ogni unità della mappa. */

/** Simbolo di ogni borgo: il custode lo presenta e racconta tutte le attrazioni. Senza `immagine` è già dipinto nello sfondo. */
const SIMBOLI = {
    riomaggiore: { nome: 'Il Castello', icona: '🏰', immagine: 'simbolo-castello', voce: /castello/i, presenta: 'Questo è il Castello, il simbolo di Riomaggiore.' },
    manarola: { nome: 'Il Presepe luminoso', icona: '✨', voce: /presepe/i, presenta: 'Questo è il Presepe luminoso, il simbolo di Manarola.' },
    corniglia: { nome: 'La scalinata Lardarina', icona: '🧱', presenta: 'Questa è la Lardarina, la lunga scalinata che sale dalla stazione a Corniglia.' },
    vernazza: { nome: 'La Torre Doria', icona: '🗼', immagine: 'simbolo-torre', misure: [60, 88], voce: /doria/i, presenta: 'Questa è la Torre dei Doria, il simbolo di Vernazza.' },
    monterosso: { nome: 'Il Gigante', icona: '🔱', immagine: 'simbolo-gigante', misure: [72, 76], voce: /gigante/i, presenta: 'Questo è il Gigante, il Nettuno di Monterosso.' }
};
/** Disegno della spiaggia: ciottoli se non si dice altro. */
const SPIAGGE = { manarola: 'scogli', corniglia: 'scogli', vernazza: 'sabbia', monterosso: 'sabbia' };
const SCOGLI = ['manarola', 'corniglia'];

/** Lampioni e fioriere della passeggiata, subito sopra il mare che comincia alla riga `r`. */
const lungomare = (r, ...fioriere) => [...fioriere.map((x) => ['fioriera', 18, 16, x, r * 16 - 2]), ['lampione', 12, 32, 72, r * 16 + 14], ['lampione', 12, 32, 136, r * 16 + 14]];

/**
 * Piante dei borghi. `griglia`: una lettera per cella di 16 pixel, '.' si cammina, '#' no; la legge anche tools/grafica/mappe.py
 * per dipingere le strade. `punti` e `gente`: x e y dei piedi in pixel; per i punti anche la cella da cui si aprono e, se serve,
 * cosa cambia rispetto a puntiVillaggio. `decori`: [file, larghezza, altezza, x, y, classe, luogo].
 */
const PIANTE = {
    // Dalle foto: la via stretta fra le case alte della valle, la casa rossa sul bastione, la rampa delle barche e la diga di massi.
    riomaggiore: {
        griglia: ['#############', '#############', '#############', '#############', '#####..#...#.', '#####........', '.............',
            '##.###..#####', '##.###..#####', '##.###..#####', '##.###..#####', '##.###.......', '##.####..####', '##.####..####',
            '##.####..####', '.........####', '#####...#####', '#####...#####', '#####........', '#####..######', '#####..######',
            '.......######', '#####...#####', '#####...#####', '.............', '#####...#####', '#####...#####', '#####...#####',
            '#####...#####', '#####...#####', '#####.......#', '#####..###..#', '#####..###..#', '#####..###..#', '#####..###..#',
            '#####..###..#', '#####..####.#', '###....###..#', '###..#####..#', '##########..#', '##########..#', '##########..#',
            '##########..#', '#############', '#############', '#############', '#############', '#############'],
        limoni: [[12, 4], [2, 9], [0, 15], [12, 24], [11, 42]], partenza: [7, 13],
        punti: {
            simbolo: [44, 94, [4, 6]], bus: [120, 78, [6, 5]], sentieri: [190, 78, [11, 5]], info: [184, 174, [10, 11]], farmacia: [72, 238, [4, 15]],
            alloggi: [175, 286, [9, 18]], ristoranti: [33, 334, [4, 21]], mercato: [173, 382, [9, 24]], stazione: [33, 462, [5, 28]],
            molo: [134, 664, [10, 40]], spiaggia: [36, 652, [4, 38], { file: 'scogli' }]
        },
        gente: { info: [151, 172], farmacia: [104, 236], ristoranti: [72, 332], mercato: [134, 380], stazione: [72, 460], molo: [168, 590], spiaggia: [72, 640] },
        decori: [['arco', 28, 44, 40, 180], ['arco-largo', 60, 54, 104, 446], ['autobus', 48, 28, 154, 64, '', 'bus'],
            ['gozzo-rosso', 31, 14, 138, 530, 'v-onda'], ['gozzo-azzurro', 31, 14, 136, 552, 'v-onda'], ['gozzo-rosso', 31, 14, 70, 690, 'v-onda'],
            ['lampione', 12, 32, 133, 175], ['lampione', 12, 32, 75, 382], ['lampione', 12, 32, 75, 560], ['lampione', 12, 32, 199, 662], ['lampione', 12, 32, 88, 174], ['lampione', 12, 32, 134, 270], ['lampione', 12, 32, 134, 478], ['lampione', 12, 32, 199, 574], ['fioriera', 18, 16, 200, 494]]
    },
    // Il presepe sulla collina, le barche in secco lungo la strada, le case ammassate sulla rupe sopra il porticciolo e gli scogli dove si fa il bagno.
    manarola: {
        griglia: ['#############', '#############', '#############', '#############', '#############', '.............', '####...######',
            '####...######', '####...######', '####...######', '.............', '######..#####', '######..#####', '######..#####',
            '######..#####', '######.......', '........#####', '#####..######', '#####..######', '#####..######', '#####..######',
            '............#', '####..#######', '####..#######', '####..#######', '####..#######', '###....######', '.......######',
            '#####..######', '#####..######', '#####...#####', '######...####', '######....###', '#############', '#############',
            '#############', '#############', '#############', '#############'],
        limoni: [[7, 5], [12, 15], [0, 16], [0, 27], [7, 30]], partenza: [6, 13],
        punti: {
            simbolo: [104, 82, [6, 5], { giu: 17 }], bus: [44, 80, [3, 5]], sentieri: [190, 80, [11, 5]], info: [24, 158, [3, 10]], stazione: [174, 158, [9, 10]],
            farmacia: [184, 238, [10, 15]], ristoranti: [33, 334, [4, 21]], mercato: [173, 334, [9, 21]],
            spiaggia: [36, 498, [3, 27]], molo: [184, 608, [9, 32]]
        },
        gente: { info: [57, 156], stazione: [134, 156], farmacia: [151, 236], ristoranti: [72, 332], mercato: [134, 332], spiaggia: [72, 462], molo: [152, 510] },
        decori: [['chiesa-lorenzo', 72, 80, 48, 254], ['gozzo-azzurro', 31, 14, 78, 520, 'v-onda'], ['gozzo-rosso', 31, 14, 60, 540, 'v-onda'], ['gozzo-azzurro', 31, 14, 34, 566, 'v-onda'],
            ['lampione', 12, 32, 8, 254], ['lampione', 12, 32, 199, 440], ['lampione', 12, 32, 72, 79], ['lampione', 12, 32, 134, 222], ['lampione', 12, 32, 58, 414], ['lampione', 12, 32, 118, 446], ['fioriera', 18, 16, 200, 350]]
    },
    // Il paese in cima alla rupe con il mare a picco di lato, la piazzetta con il belvedere, la Lardarina fra le vigne, stazione e pulmino in basso.
    // Niente molo: oltre i binari ci sono solo gli scogli per pescare.
    corniglia: {
        griglia: ['#############', '#############', '#############', '######.....#.', '######.......', '######..#####', '######..#####',
            '.............', '#####..#.####', '#####..#.####', '#####..#.####', '#####..#.####', '#####........', '#######.#####',
            '#######.#####', '#######.#####', '#######.#####', '###..........', '#####...#..##', '###..........', '###..########',
            '###..########', '###..########', '###..........', '##########.##', '####.......##', '####.########', '####.......##',
            '##########.##', '####.......##', '####.########', '####....#####', '####....#####', '####....#####', '####....#####',
            '####.........', '#####..######', '#####..######', '#####.....###', '######....###', '#############', '#############',
            '#############'],
        limoni: [[7, 3], [12, 7], [3, 22], [4, 26], [9, 39]], partenza: [7, 12],
        punti: {
            sentieri: [190, 62, [11, 4]], info: [184, 190, [10, 12]], farmacia: [71, 270, [4, 17]], ristoranti: [177, 270, [10, 17]], mercato: [173, 366, [9, 23]],
            simbolo: [120, 456, [7, 27], { giu: 14 }],
            bus: [56, 558, [4, 34]], stazione: [174, 558, [9, 35]], spiaggia: [48, 642, [5, 38], { lato: '' }]
        },
        gente: { info: [151, 188], farmacia: [102, 268], ristoranti: [138, 268], mercato: [134, 364], stazione: [134, 556], spiaggia: [88, 638] },
        decori: [['chiesa-pietro', 72, 80, 50, 110], ['arco', 28, 44, 120, 230], ['autobus', 48, 28, 32, 540, '', 'bus'], ['albero', 20, 24, 136, 302],
            ['gozzo-rosso', 31, 14, 182, 640, 'v-onda'], ['lampione', 12, 32, 86, 366], ['lampione', 12, 32, 199, 430], ['lampione', 12, 32, 59, 430], ['lampione', 12, 32, 134, 494], ['lampione', 12, 32, 150, 600], ['lampione', 12, 32, 42, 382], ['lampione', 12, 32, 91, 110], ['lampione', 12, 32, 73, 190], ['lampione', 12, 32, 59, 508]]
    },
    // Dalle foto: il caruggio stretto fra le case ammassate, la piazzetta sul porto, la chiesa sull'acqua, la torre sullo scoglio, il molo che gira.
    vernazza: {
        griglia: ['#############', '#############', '#############', '#############', '#####..####..', '#####..#...#.', '#####........',
            '#####...#####', '#####...#####', '#####...#####', '######...####', '######...####', '##.......####', '##.####..####',
            '##.####..####', '##.####......', '##.####..####', '##.####..####', '##.......####', '####...######', '####...######',
            '####....#####', '#####...#####', '#####...#####', '.............', '#####.....###', '####..#..####', '#######..####',
            '#######..####', '#######..####', '#######..####', '#######......', '#######..####', '######...####', '######...####',
            '#####...#####', '####....#####', '###....######', '#############', '#############', '#############'],
        limoni: [[12, 4], [2, 15], [12, 15], [0, 24], [11, 31]], partenza: [7, 12],
        punti: {
            stazione: [33, 110, [5, 6]], bus: [120, 94, [7, 6]], sentieri: [190, 94, [11, 6]], info: [57, 190, [3, 12]], farmacia: [184, 238, [10, 15]],
            ristoranti: [33, 382, [3, 24]], mercato: [173, 382, [9, 24]], simbolo: [172, 494, [10, 31]],
            spiaggia: [84, 470, [5, 26], { lato: '' }], molo: [24, 612, [3, 37], { lato: 'sinistra' }]
        },
        gente: { stazione: [72, 108], info: [88, 190], farmacia: [151, 236], ristoranti: [71, 380], mercato: [134, 380], spiaggia: [104, 446], molo: [57, 588] },
        decori: [['chiesa', 56, 104, 28, 486], ['arco', 28, 44, 40, 242], ['arco-largo', 60, 54, 88, 334], ['autobus', 48, 28, 152, 78, '', 'bus'],
            ['gozzo-azzurro', 31, 14, 92, 498, 'v-onda'], ['gozzo-rosso', 31, 14, 88, 516, 'v-onda'], ['gozzo-azzurro', 31, 14, 74, 536, 'v-onda'], ['gozzo-rosso', 31, 14, 62, 556, 'v-onda'],
            ['lampione', 12, 32, 199, 526], ['lampione', 12, 32, 149, 285], ['lampione', 12, 32, 200, 414], ['lampione', 12, 32, 151, 446], ['lampione', 12, 32, 151, 562]]
    },
    // Dalle foto: in alto il borgo storico con la chiesa a righe e il ponte della ferrovia, il colle con il convento e la galleria,
    // poi Fegina che si apre sulla spiaggia lunga, lo scoglio in mare e il Gigante sulla rupe.
    monterosso: {
        griglia: ['#############', '#############', '#############', '..####.###.#.', '.............', '####..##.####', '####..##.####',
            '####..##.####', '####..##.####', '.............', '#####..######', '#####..######', '#####..######', '.......######',
            '.............', '#####...#####', '#####...#####', '#####...#####', '..........###', '#####...#####', '######..#####',
            '####....#####', '###.....#####', '######..#####', '######..#####', '######..#####', '######..#####', '######..#####',
            '#####...#####', '######..#####', '######..#####', '#####........', '######..#####', '####....#####', '####....#####',
            '####....#####', '#####...#####', '###.......###', '####....#####', '#####...#####', '####....#####', '####....#####',
            '###..........', '###..........', '#############', '#############', '#############'],
        limoni: [[6, 3], [8, 7], [9, 18], [4, 40], [12, 43]], partenza: [6, 13],
        punti: {
            bus: [40, 64, [2, 4]], sentieri: [190, 64, [11, 4]], info: [24, 142, [3, 9]], farmacia: [184, 142, [10, 9]], mercato: [37, 206, [4, 13]],
            molo: [24, 398, [3, 22], { lato: 'sinistra' }], stazione: [174, 494, [9, 31]], ristoranti: [175, 590, [9, 37]],
            spiaggia: [62, 580, [4, 35]], simbolo: [172, 670, [10, 42]]
        },
        gente: { info: [57, 140], farmacia: [151, 140], mercato: [73, 204], stazione: [134, 492], ristoranti: [137, 588], spiaggia: [73, 588], molo: [57, 350] },
        decori: [['autobus', 48, 28, 73, 62, '', 'bus'], ['chiesa-righe', 96, 100, 160, 222], ['ponte-ferrovia', 208, 50, 104, 288], ['galleria-via', 76, 54, 112, 418],
            ['gozzo-rosso', 31, 14, 22, 452, 'v-onda'], ['gozzo-azzurro', 31, 14, 66, 322, 'v-onda'],
            ['lampione', 12, 32, 133, 420], ['lampione', 12, 32, 42, 694], ['lampione', 12, 32, 102, 142], ['lampione', 12, 32, 133, 318], ['lampione', 12, 32, 134, 526], ['lampione', 12, 32, 134, 626], ['fioriera', 18, 16, 198, 302]]
    }
};
/** Chi sta in ogni luogo: [file, larghezza, altezza]. Toccarlo è come toccare il luogo. */
const PERSONE = Object.fromEntries(Object.entries({ info: 'addetto-info', farmacia: 'farmacista', mercato: 'bottegaia', ristoranti: 'oste', stazione: 'capostazione', molo: 'marinaio', spiaggia: 'bambino' }).map(([id, file]) => [id, [file, 16, 26]]));
/** A Riomaggiore in spiaggia c'è il pescatore, non il bambino. */
const chiSta = (id, borgo) => (id === 'spiaggia' && borgo === 'riomaggiore' ? ['pescatore', 16, 26] : PERSONE[id]);
let PIANTA = PIANTE.riomaggiore;
let GRIGLIA = PIANTA.griglia;
/** Limoni da raccogliere: ognuno svela una curiosità del borgo. */
let LIMONI = PIANTA.limoni;
let PARTENZA = PIANTA.partenza;
/** Chi scende dal treno comincia davanti alla stazione. */
let inTreno = false;

const ICONE = { attrazioni: '🏛️', spiagge: '🏖️', ristoranti: '🍽️', farmacie: '💊', servizi: 'ℹ️', sentieri: '🥾' };

const CELLA = 16;
const VELOCITA = 92, CORSA = 138;
/** Levetta: raggio in pixel dello schermo, e quanto si deve trascinare perché non sia un tocco. */
const LEVA = 46, TRASCINA = 10;
const CAMMINA = 'five2go-cammina'; // il suggerimento si vede solo la prima volta
/** Distanza in celle a cui un punto si attiva. */
const VICINO = 1.4;
const TASTI = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };

const piedi = ([x, y]) => [x * CELLA + CELLA / 2, y * CELLA + CELLA - 2];
const cella = (x, y) => [Math.floor(x / CELLA), Math.floor(y / CELLA)];
const libera = (x, y) => GRIGLIA[y]?.[x] === '.';

const cerca = (b, regola) => b.servizi.filter((x) => regola.test(x.nome.it));
const MEDICO = /guardia medica/i;

/** Sentiero Riomaggiore - Manarola lungo il mare. */
const VIA_AMORE = 'sentiero-P03';
const LIVELLI = { T: 'Turistico', E: 'Escursionisti', EE: 'Esperti' };
const durata = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ''}`);

/**
 * Punti attivi del villaggio. `img`: [file, larghezza, altezza]; dove stanno lo dice PIANTE.
 * `lato`: bordo a cui si allinea l'etichetta; `giu`: pixel di cui l'etichetta scende sull'oggetto.
 */
function puntiVillaggio(b) {
    const s = SIMBOLI[b.id];
    const { punti } = PIANTE[b.id];
    const haMolo = Object.values(D.trasporti_mappa).some((x) => x.partenza === b.id && x.battello.disponibile);
    return [
        b.sentieri.length && { id: 'sentieri', nome: 'Sentieri', icona: '🥾', img: ['cartello', 24, 30], lato: 'destra', cartello: true, parla: () => battutaSentieri(b) },
        { id: 'simbolo', nome: 'Attrazioni', icona: s.icona, img: s.immagine ? [s.immagine, ...(s.misure ?? [72, 68])] : [null, 60, 34], giu: -5, parla: () => battutaSimbolo(b, s) },
        D.bus_lista.zone.some((z) => slug(z.zona) === b.id) && { id: 'bus', nome: 'Bus', icona: '🚌', img: ['fermata', 16, 34], parla: () => battutaBus(b) },
        { id: 'info', nome: 'Info Point', icona: 'ℹ️', img: ['info', 46, 62], lato: 'sinistra', parla: () => battutaInfo(b) },
        { id: 'mercato', nome: 'Mercato', icona: '🧺', img: ['mercato', 66, 48], parla: () => battutaMercato(b) },
        { id: 'farmacia', nome: 'Farmacia', icona: '💊', img: ['farmacia', 46, 62], lato: 'destra', parla: () => battutaFarmacia(b) },
        { id: 'ristoranti', nome: 'Ristoranti', icona: '🍽️', img: [`ristoranti-${b.id}`, 60, 64], giu: 8, parla: () => battutaRistoranti(b) },
        { id: 'stazione', nome: 'Stazione', icona: '🚆', img: ['stazione', 66, 65], giu: 12, parla: () => battutaTreno(b) },
        ALLOGGI.some((x) => x.borgo === b.id) && { id: 'alloggi', nome: 'Dove dormire', icona: '🛏️', img: ['alloggi', 60, 64], giu: 8, extra: true, parla: () => battutaAlloggi(b) }, // niente timbro: non serve per completare il borgo
        { id: 'spiaggia', nome: SCOGLI.includes(b.id) ? 'Scogli' : 'Spiaggia', icona: '🏖️', img: [SPIAGGE[b.id] ?? 'spiaggia', 66, 48], lato: 'sinistra', giu: 5, parla: () => battutaSpiaggia(b) },
        haMolo && { id: 'molo', nome: 'Molo battelli', icona: '⛴️', img: ['traghetto', 42, 94, 'v-onda'], lato: 'destra', giu: 8, parla: () => battutaMolo(b) }
    ].filter((p) => p && p.id in punti).map((p) => {
        const [x, y, posto, { file, ...altro } = {}] = punti[p.id];
        const [disegno, w, h, classe] = p.img;
        return { ...p, img: [file ?? disegno, w, h, x, y, classe], posto, ...altro };
    });
}

/** Curiosità dietro ai limoni: tutte prese dai dati. I prodotti ruotano, così ogni borgo ne racconta di diversi. */
function curiosita(b) {
    const prodotti = D.prodotti.map((p) => [t(p.nome), t(p.descrizione)]).sort(([a], [c]) => /limon/i.test(c) - /limon/i.test(a));
    prodotti.push(...prodotti.splice(0, b.ordine - 1));
    return [prodotti[0], ...b.attrazioni.filter((x) => t(x.curiosita)).map((x) => [t(x.nome), t(x.curiosita)]), ...prodotti.slice(1)].slice(0, LIMONI.length);
}

/* ── Meteo di Chicco: il cielo vero (cielo.js) e i pesci a cui piace ── */
async function meteo() {
    try {
        const m = await Cielo.misure(), { temperature_2m: gradi, relative_humidity_2m: umido, wind_speed_10m: vento, weather_code: codice, wave_height: onda, sea_surface_temperature: acqua } = m;
        const { clima, pesci } = await PesciStore.carica(), tempo = Cielo.adesso(), c = clima.cielo[tempo.cielo];
        const ora = Momento.notte ? 'notte' : 'giorno', voglia = (p) => Cielo.gradito(p, tempo);
        const ghiotti = pesci.filter((p) => !p.evoluta && voglia(p) && (p.momento ?? ora) === ora).sort((p, q) => voglia(q) - voglia(p)).slice(0, 3).map((p) => p.nome.toLowerCase());
        const consiglio = vento > 25 || onda > 1.2 ? 'Prima di andare al molo controlla che i battelli partano.' : codice > 48 ? 'Meglio stare al coperto: passa dal mercato o dall\'oste.' : 'Bel momento per esplorare il borgo.';
        return `${tempo.cielo === 'sereno' ? Momento.icona : c.icona} ${c.nome}, ${Math.round(gradi)}°C · 💧 ${Math.round(umido)}% · 💨 ${Math.round(vento)} km/h${Number.isFinite(onda) ? `<br>🌊 Onde ${onda.toFixed(1).replace('.', ',')} m${Number.isFinite(acqua) ? ` · acqua ${Math.round(acqua)}°C` : ''}` : ''}<br>${consiglio}${ghiotti.length ? `<br>🎣 Adesso abboccano di più: ${ghiotti.join(', ')}.` : ''}`;
    } catch {
        return 'Non riesco a vedere il cielo adesso. Riprova tra poco.';
    }
}

/* ── Passaporto: timbri dei luoghi aperti e limoni raccolti, salvati solo su questo dispositivo ── */
const CHIAVE = 'five2go-passaporto';
function leggiPassaporto(id) {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(CHIAVE))?.[id] ?? {}; } catch { /* memoria non disponibile o rovinata: si riparte da zero */ }
    // I due cartelli di prima sono diventati uno solo.
    return { timbri: new Set(p.timbri?.map((x) => (['avanti', 'indietro'].includes(x) ? 'sentieri' : x))), limoni: new Set(p.limoni) };
}
function salvaPassaporto(id, { timbri, limoni }) {
    try { localStorage.setItem(CHIAVE, JSON.stringify({ ...JSON.parse(localStorage.getItem(CHIAVE)), [id]: { timbri: [...timbri], limoni: [...limoni] } })); } catch { /* si gioca lo stesso, senza salvare */ }
}

/** Quanto manca in un borgo: [raccolti, totale] fra timbri e limoni. */
function progressi(b) {
    const { timbri, limoni } = leggiPassaporto(b.id);
    const punti = puntiVillaggio(b).filter((p) => !p.extra);
    return [punti.filter((p) => timbri.has(p.id)).length + limoni.size, punti.length + PIANTE[b.id].limoni.length];
}

/** Scelta del borgo: una cartolina per ognuno, con il suo simbolo e quanto manca. */
const sceltaBorghi = (qui) => `<h2 id="foglio-titolo">Dove andiamo?</h2><div class="v-borghi">${D.borghi.map((b) => {
    const [fatti, tutti] = progressi(b);
    const { immagine, nome } = SIMBOLI[b.id];
    return `<button data-borgo="${b.id}"${b.id === qui ? ' aria-current="location"' : ''}><i class="v-cartolina" data-di="${b.id}" style="background-image:${immagine ? `url(assets/${immagine}.png?v=f4cf9786),` : ''}url(assets/villaggio-${b.id}.png?v=f4cf9786)" aria-hidden="true"></i>
        <span><b>${esc(b.nome)}</b><small>${esc(nome)}</small><small class="v-fatti">${fatti === tutti ? '🎉 Completato' : `📖 ${fatti}/${tutti}`}</small></span><em>${b.id === qui ? 'Sei qui' : '🚆'}</em></button>`;
}).join('')}</div>`;

/** Celle da attraversare, partenza esclusa; null se non ci si arriva. */
function percorso(da, a) {
    const chiave = (c) => c.join();
    const prima = new Map([[chiave(da), null]]);
    for (const coda = [da]; coda.length;) {
        const c = coda.shift();
        if (chiave(c) === chiave(a)) {
            const passi = [];
            for (let p = c; prima.get(chiave(p)); p = prima.get(chiave(p))) passi.unshift(p);
            return passi;
        }
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
            const n = [c[0] + dx, c[1] + dy];
            if (!libera(...n) || prima.has(chiave(n))) continue;
            prima.set(chiave(n), c);
            coda.push(n);
        }
    }
    return null;
}

/** Fili di lampadine sopra le vie, accesi solo di notte: da un muro all'altro. */
const LUMINARIE = {
    riomaggiore: [[111, 196, 145, 196], [79, 354, 129, 350]], manarola: [[63, 112, 113, 112], [79, 284, 113, 284]], corniglia: [[79, 162, 113, 162], [50, 280, 128, 276], [128, 276, 206, 280]],
    vernazza: [[111, 222, 145, 222], [66, 392, 140, 392]], monterosso: [[79, 172, 113, 172], [95, 548, 129, 548], [95, 632, 129, 632]]
};
/** Luci della notte su un borgo: aloni che bucano il velo scuro, finestre, lampadine e riflessi. `c` è in unità della mappa. */
function accendi(c, borgo, punti) {
    const { decori, gente } = PIANTE[borgo], ora = new Date().getHours(), notti = Math.floor(Date.now() / 36e5);
    // [x, y, raggio, forza]: vetrine piene, monumenti illuminati da sotto, spiaggia e molo più tenui
    const TENUI = { simbolo: [18, 50, 0.7], sentieri: [14, 24, 0.5], spiaggia: [20, 40, 0.45], molo: [48, 40, 0.6], bus: [22, 34, 0.8] };
    const lumi = punti.map(({ id, img: [, , , x, y] }) => { const [su, r, forza] = TENUI[id] ?? [14, 48, 0.85]; return [x, y - su, r, forza]; });
    for (const [file, , , x, y] of decori) {
        if (file === 'lampione') lumi.push([x, y - 25, 44, 0.9], [x, y - 2, 24, 0.4]);
        else if (file.startsWith('chiesa')) lumi.push([x, y - 14, 44, 0.65], [x, y - 52, 34, 0.5]);
        else if (file.startsWith('gozzo')) lumi.push([x, y - 8, 17, 0.7]);
        else if (file === 'ponte-ferrovia') for (const q of [12, 56, 152, 198]) lumi.push([q, y - 20, 28, 0.75]);
        else if (/^(arco|galleria)/.test(file)) lumi.push([x, y - 16, 26, 0.6]);
    }
    // Finestre accese: cambiano ogni ora e a notte fonda sono meno. Quelle coperte da un edificio o da una persona restano spente.
    const davanti = [...punti.map((p) => p.img), ...decori, ...Object.values(gente).map(([x, y]) => [0, 16, 26, x, y])];
    const quante = ora >= 1 && ora < 6 ? 0.3 : ora >= 23 || ora < 1 ? 0.5 : 0.7;
    const caso = (n) => { const x = Math.sin(n * 127.1 + notti * 11.7) * 43758.5453; return x - Math.floor(x); };
    const SOPRA = { info: [[-11.5, -43], [11.5, -42.5]], ristoranti: [[-20, -45], [20, -44.5]], arco: [[-20, -41], [0, -40.5], [20, -41]] }; // finestre dei negozi e del passaggio, dai piedi
    SOPRA.farmacia = SOPRA.info; SOPRA.alloggi = SOPRA.ristoranti;
    const case_ = [...punti.map(({ id, img }) => [SOPRA[id], ...img.slice(3)]), ...decori.filter(([f]) => f === 'arco-largo').map((d) => [SOPRA.arco, d[3], d[4]])];
    const vetri = [...FINESTRE[borgo].split(' ').map((q) => [...q.split(',').map(Number), 0]), ...case_.flatMap(([f, x, y]) => (f ?? []).map(([a, b]) => [x + a, y + b, y]))];
    const finestre = vetri.filter(([x, y, base], n) => caso(n) < (base ? quante + 0.2 : quante) && !davanti.some(([, w, h, cx, piedi]) => piedi > base && y < piedi && y > piedi - h && Math.abs(x - cx) < w / 2 + 1));
    const fili = LUMINARIE[borgo].flatMap(([x0, y0, x1, y1]) => { const n = Math.round((x1 - x0) / 6); return Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(Math.PI * k) * 6, i]; }); });
    const alone = (x, y, r, colore, forza) => { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(${colore},${forza})`); g.addColorStop(0.45, `rgba(${colore},${forza * 0.5})`); g.addColorStop(1, `rgba(${colore},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    c.globalCompositeOperation = 'destination-out';
    for (const [x, y, r, k] of lumi) alone(x, y, r, '0,0,0', k);
    for (const [x, y] of finestre) alone(x, y, 13, '0,0,0', 0.45);
    for (const [x, y, i] of fili) if (i % 2) alone(x, y + 6, 22, '0,0,0', 0.22);
    c.globalCompositeOperation = 'source-over';
    for (const [x, y, r, k] of lumi) alone(x, y, r, '255,184,74', k * 0.3);
    for (const [x, y] of finestre) {
        alone(x, y, 11, '255,190,90', 0.3);
        c.fillStyle = '#ffdc86'; c.fillRect(x - 2, y - 3.5, 4, 7);
        c.fillStyle = '#a8703c'; c.fillRect(x - 0.25, y - 3.5, 0.5, 7); c.fillRect(x - 2, y - 0.25, 4, 0.5);
    }
    c.strokeStyle = '#2a2438'; c.lineWidth = 0.5;
    c.beginPath(); fili.forEach(([x, y, i]) => (i ? c.lineTo(x, y - 1) : c.moveTo(x, y - 1))); c.stroke();
    fili.forEach(([x, y, i]) => { const col = ['255,214,110', '255,140,110', '150,232,190', '255,244,214'][i % 4]; alone(x, y, 5, col, 0.55); c.fillStyle = `rgb(${col})`; c.fillRect(x - 1, y - 1, 2, 2.5); });
    // Barche: la lampara a bordo e il suo riflesso sull'acqua
    for (const [file, , , x, y] of decori) if (file.startsWith('gozzo')) { c.fillStyle = '#fff2b8'; c.fillRect(x + 5, y - 10, 2, 3); for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(255,214,120,${0.55 - i * 0.12})`; c.fillRect(x + 2 - i % 2 * 2, y + 2 + i * 3, 8 - i, 1); } }
}

function vistaVillaggio(b) {
    PIANTA = PIANTE[b.id];
    ({ griglia: GRIGLIA, limoni: LIMONI, partenza: PARTENZA } = PIANTA);
    const punti = puntiVillaggio(b);
    const gente = Object.entries(PIANTA.gente).filter(([id]) => punti.some((p) => p.id === id));
    const fatti = curiosita(b);
    const diario = leggiPassaporto(b.id), daTimbro = punti.filter((p) => !p.extra);
    const finito = () => daTimbro.every((p) => diario.timbri.has(p.id)) && diario.limoni.size >= LIMONI.length;
    const oggetto = ([file, w, h, x, y, classe = ''], id = '') => `<i class="v-cosa ${classe}" data-o="${id}" style="--w:${w};--h:${h};--x:${x};--y:${y};z-index:${y};background-image:url(assets/${file}.png?v=f4cf9786)"></i>`;

    app.innerHTML = `<div class="villaggio">
        <div class="v-barra">${DEMO ? '<a href="../" aria-label="Esci dalla demo">‹</a>' : ''}<button class="v-chicco" aria-label="Chiedi il meteo a Chicco"><img src="assets/chicco.png?v=f4cf9786" alt=""></button><div><small>Five2Go${DEMO ? ' · Demo' : ''} <span class="v-ora"></span></small><h1>${esc(b.nome)}</h1></div>
            <button class="v-passaporto"><span aria-hidden="true">📖</span> <span class="v-conto"></span></button>
        </div>
        <div class="v-gioco" tabindex="0" role="application" aria-label="Villaggio di ${esc(b.nome)}. Trascina il dito o usa le frecce per camminare, Invio per aprire il punto vicino.">
            <div class="v-mondo" style="background-image:url(assets/villaggio-${b.id}.png?v=f4cf9786)">
                ${punti.filter((p) => p.img[0]).map((p) => oggetto(p.img, p.id)).join('')}${gente.map(([id, posto]) => oggetto([...chiSta(id, b.id), ...posto, 'v-oste'], id)).join('')}${PIANTA.decori.map((d) => oggetto(d, d[6])).join('')}
                ${LIMONI.map((posto, n) => { const [x, y] = piedi(posto); return `<i class="v-cosa v-limone" data-l="${n}" style="--w:14;--h:14;--x:${x};--y:${y};z-index:${y};background-image:url(assets/limone.png?v=f4cf9786)"></i>`; }).join('')}
                <canvas class="v-notte" aria-hidden="true" hidden></canvas><i class="v-meta" hidden></i><i class="v-cosa v-eroe" style="--w:16;--h:26"></i>
                ${punti.map(({ id, nome, icona, img: [, w, h, x, y], lato = '', giu = 0, cartello }) => `<button class="v-punto${cartello ? ' v-cartello' : ''}" data-p="${id}" data-lato="${lato}" style="--w:${w};--h:${h};--x:${x};--y:${y};--giu:${giu}"><span><i aria-hidden="true">${icona}</i> ${esc(nome)}</span></button>`).join('')}
            </div>
            <i class="v-leva" aria-hidden="true" hidden><b></b></i>
            <p class="v-nota" role="status" hidden></p>
        </div>
        <div class="v-azioni"><button class="v-tasto v-zaino"><i aria-hidden="true">🎒</i>Zaino</button><button class="v-tasto v-lista"><i aria-hidden="true">🗺️</i>Borghi</button><button class="btn v-apri" disabled></button></div>
        <dialog class="dialogo" aria-labelledby="dialogo-nome"></dialog>
        <dialog class="foglio" aria-labelledby="foglio-titolo"></dialog>
    </div>`;
    const el = (s) => app.querySelector(s);
    const [gioco, mondo, eroe, foglio, dialogo, bottone, nota, meta] = ['.v-gioco', '.v-mondo', '.v-eroe', '.foglio', '.dialogo', '.v-apri', '.v-nota', '.v-meta'].map(el);
    for (const p of punti) {
        p.el = el(`[data-p="${p.id}"]`);
        p.cose = [p.el, ...app.querySelectorAll(`[data-o="${p.id}"]`)];
    }

    /* ── Luce del momento: velo sul borgo, con porte e lampioni accesi quando fa buio ── */
    const luce = () => {
        const buio = Momento.buio(), tela = el('.v-notte');
        el('.v-ora').textContent = Momento.icona;
        tela.hidden = !buio;
        if (!buio) return;
        const [w, h] = [GRIGLIA[0].length * CELLA, GRIGLIA.length * CELLA], c = Object.assign(tela, { width: w * 2, height: h * 2 }).getContext('2d');
        c.scale(2, 2);
        c.fillStyle = Momento.velo(buio, 0.62);
        c.fillRect(0, 0, w, h);
        if (buio < 0.4) return;
        accendi(c, b.id, punti);
    };
    luce();
    const orologio = setInterval(() => (gioco.isConnected ? luce() : clearInterval(orologio)), 60000);

    /* ── Dialogo con chi sta nel luogo; il pannello resta per borghi, passaporto e tabelloni ── */
    const occupato = () => foglio.open || dialogo.open || Boolean(Pesca.partita) || Squadra.aperta || Lotta.aperta || Tornei.aperto || Mercato.aperto || Carte.aperto || Slot.aperto || Gatti.aperto || Vendemmia.aperto || Tavolo.aperto || Amici.aperto;
    /** In treno verso un altro borgo. */
    const parti = (id) => {
        dialogo.close();
        foglio.close();
        if (id === b.id || el('.v-viaggio')) return;
        app.querySelector('.villaggio').insertAdjacentHTML('beforeend', `<div class="v-viaggio" role="status"><i aria-hidden="true">🚆</i><p>Prossima fermata<b>${esc(nomeLuogo(id))}</b></p></div>`);
        setTimeout(() => { if (gioco.isConnected) { inTreno = true; location.hash = `#/borgo/${id}`; } }, 1300);
    };
    /** Finestre a tutto schermo: dove aprirle e cosa fare quando si chiudono. */
    const sopra = { dove: app.querySelector('.villaggio'), chiusa: () => { if (gioco.isConnected) chiuso(); } };
    const conAmici = (gioco) => () => Amici.apri(gioco, { ...sopra, borgo: b.id });
    const { mostra: parlaCon } = creaDialogo(dialogo, { suFoglio: (html) => mostraFoglio(html), suScheda: (nome) => racconta('scheda', nome), suViaggio: parti, suLotta: () => { dialogo.close(); Lotta.apri(b.id, { ...sopra, suAmici: conAmici('duello'), suSpiaggia: () => vaiAlPunto(punti.find((p) => p.id === 'spiaggia')) }); }, suTornei: () => { dialogo.close(); Tornei.apri(b.id, { ...sopra, suSpiaggia: () => vaiAlPunto(punti.find((p) => p.id === 'spiaggia')) }); }, suPesca: () => { dialogo.close(); Pesca.apri(b.id, sopra); }, suCarte: () => { dialogo.close(); Carte.apri({ ...sopra, suAmici: conAmici('scambio') }); }, suSlot: () => { dialogo.close(); Slot.apri(sopra); }, suGatti: () => { dialogo.close(); Gatti.apri(sopra); }, suVendemmia: () => { dialogo.close(); Vendemmia.apri(b.id, sopra); }, suCirulla: () => { dialogo.close(); Tavolo.apri({ ...sopra, suAmici: conAmici('cirulla') }); }, suMercato: (scheda) => { dialogo.close(); Mercato.apri(scheda, sopra); } });
    const mostraFoglio = (html) => {
        foglio.innerHTML = `<div class="f-corpo"><button class="f-chiudi" aria-label="Chiudi">✕</button>${html}</div>`;
        if (!foglio.open) foglio.showModal();
        foglio.scrollTop = 0;
        (foglio.querySelector('[autofocus]') ?? foglio.querySelector('.f-chiudi')).focus();
    };
    foglio.onclick = ({ target }) => {
        const { borgo: meta, vai, linguetta, tesoro, salva } = target.closest('[data-borgo], [data-vai], [data-linguetta], [data-tesoro], [data-salva]')?.dataset ?? {};
        // Tocco fuori dal pannello: il bersaglio è il dialog stesso, non il suo contenuto.
        if (target === foglio || target.closest('.f-chiudi')) foglio.close();
        else if (target.closest('[data-azzera]')) { diario.timbri.clear(); diario.limoni.clear(); salvaPassaporto(b.id, diario); aggiornaPassaporto(); mostraFoglio(passaporto()); }
        else if (linguetta) { mostraFoglio(passaporto(linguetta)); foglio.querySelector('[aria-selected=true]').focus(); }
        else if (tesoro) Obiettivi.scegli(tesoro).then((ok) => { if (ok && foglio.open) { mostraFoglio(passaporto('oggi')); aggiornaPassaporto(); foglio.querySelector('.o-lista').insertAdjacentHTML('beforebegin', `<p class="o-fatto" role="status">${Obiettivi.TESORI[tesoro].icona} È nello zaino: apri la scheda di un pesce per usarla.</p>`); } });
        else if (salva) Salvataggio.premi(salva, foglio);
        else if (meta) parti(meta);
        else if (vai) { foglio.close(); vaiAlPunto(punti.find((p) => p.id === vai)); }
    };

    foglio.onchange = () => aggiornaViaggio(foglio, b.id);
    const chiuso = () => { aggiornaPassaporto(); if (!occupato()) { gioco.focus({ preventScroll: true }); if (nota.hidden) festeggia(); } };
    foglio.onclose = () => { foglio.innerHTML = ''; chiuso(); };
    dialogo.addEventListener('close', chiuso);

    /* ── Passaporto ── */
    /** Tre linguette: oggi (obiettivi e pass), timbri del borgo, salva (codice). */
    const passaporto = (quale = 'timbri') => `<div class="o-linguette" role="tablist">${[['oggi', '🎯 Oggi'], ['timbri', '📖 Timbri'], ['salva', '💾 Salva']].map(([k, n]) => `<button role="tab" data-linguetta="${k}" aria-selected="${k === quale}">${n}</button>`).join('')}</div>${{ oggi: () => `<h2 id="foglio-titolo">Obiettivi di oggi</h2>${Leggende.riga(b.id)}${Obiettivi.pagina()}`, timbri, salva: () => `<h2 id="foglio-titolo">Salva i progressi</h2>${Salvataggio.pagina()}` }[quale]()}`;
    const timbri = () => {
        const dopo = D.borghi.find((x) => x.ordine === b.ordine + 1);
        return `<h2 id="foglio-titolo">${finito() ? `${esc(b.nome)} esplorata! 🎉` : `Passaporto di ${esc(b.nome)}`}</h2>
            <p>${finito() ? 'Hai tutti i timbri e tutti i limoni.' : 'Apri i luoghi del borgo per avere il timbro e raccogli i limoni: ognuno svela una curiosità.'}</p>
            ${finito() && dopo ? `<button class="btn" data-borgo="${dopo.id}">Prossima tappa: ${esc(dopo.nome)}</button>` : ''}
            <h3 class="v-titoletto">Timbri · ${diario.timbri.size} su ${daTimbro.length}</h3>
            <div class="v-timbri">${daTimbro.map((p) => `<button data-vai="${p.id}" class="${diario.timbri.has(p.id) ? 'preso' : ''}" aria-label="${esc(p.nome)}, ${diario.timbri.has(p.id) ? 'timbro preso' : 'da visitare'}: vai"><i aria-hidden="true">${p.icona}</i><span>${esc(p.nome.replace(/[←→]/g, '').trim())}</span></button>`).join('')}</div>
            <h3 class="v-titoletto">Limoni · ${diario.limoni.size} su ${LIMONI.length}</h3>
            <ul class="v-curiosi">${fatti.map(([titolo, testo], n) => (diario.limoni.has(n) ? `<li>🍋 <span><b>${esc(titolo)}</b> ${esc(testo)}</span></li>` : '<li class="soft">❔ <span>Limone ancora da trovare</span></li>')).join('')}</ul>
            ${diario.timbri.size + diario.limoni.size ? '<button class="btn alt" data-azzera>Ricomincia da capo</button>' : ''}`;
    };
    const aggiornaPassaporto = () => {
        el('.v-conto').textContent = `${diario.timbri.size + diario.limoni.size}/${daTimbro.length + LIMONI.length}`;
        PesciStore.carica().then(() => { const z = el('.v-zaino'); if (!z) return; const n = PesciStore.leggi().squadra.filter((p) => PesciStore.offertaTalenti(p)).length; if (n) { z.dataset.premio = '🎓'; z.setAttribute('aria-label', `Zaino: ${n} ${n > 1 ? 'pesci possono' : 'pesce può'} imparare un talento`); } else { delete z.dataset.premio; z.removeAttribute('aria-label'); } }).catch(() => { /* senza rete niente segno */ }); // c'è un talento da scegliere
        if (Obiettivi.daScegliere) el('.v-passaporto').dataset.premio = '🎁'; else delete el('.v-passaporto').dataset.premio; // c'è un premio da scegliere
        el('.v-passaporto').setAttribute('aria-label', `Passaporto: ${diario.timbri.size} timbri su ${daTimbro.length}, ${diario.limoni.size} limoni su ${LIMONI.length}`);
        app.querySelectorAll('[data-l]').forEach((x) => { x.hidden = diario.limoni.has(Number(x.dataset.l)); });
    };
    let festa = false; // passaporto appena completato: si festeggia alla prima occasione
    const festeggia = () => { if (festa && !occupato()) { festa = false; fermati(); mostraFoglio(passaporto()); } };
    // Chi vuole contare l'uso ascolta questo evento (demo-analitica.js); l'app da sola non invia nulla.
    const racconta = (...cosa) => document.dispatchEvent(new CustomEvent('villaggio', { detail: cosa }));
    const segna = (insieme, valore) => {
        insieme.add(valore);
        festa = finito();
        if (festa) racconta('completata', b.nome);
        salvaPassaporto(b.id, diario);
        aggiornaPassaporto();
    };
    let spegni;
    const annuncia = (html, inAlto = false) => {
        nota.innerHTML = html;
        nota.classList.toggle('alto', inAlto);
        nota.hidden = false;
        clearTimeout(spegni);
        spegni = setTimeout(chiudiNota, 8000);
    };
    el('.v-chicco').onclick = async () => {
        annuncia('<b>Chicco</b> Guardo il cielo…', true);
        const frase = await meteo();
        if (gioco.isConnected && !occupato()) annuncia(`<b>Chicco dice</b> ${frase}`, true);
    };
    const chiudiNota = () => { clearTimeout(spegni); nota.hidden = true; festeggia(); };
    const raccogli = () => LIMONI.forEach((posto, n) => {
        const [x, y] = piedi(posto);
        if (diario.limoni.has(n) || Math.hypot(x - io.x, y - io.y) > 12) return;
        segna(diario.limoni, n);
        racconta('limone', `${diario.limoni.size} su ${LIMONI.length}`);
        annuncia(`<b>🍋 Lo sapevi? ${esc(fatti[n][0])}</b> ${esc(fatti[n][1])}`);
    });

    /* ── Personaggio ── */
    const [x0, y0] = piedi(inTreno ? punti.find((p) => p.id === 'stazione').posto : PARTENZA);
    inTreno = false;
    const io = { x: x0, y: y0, strada: [], verso: 0, specchio: false, passo: 0, vx: 0, vy: 0, veloce: 0 };
    const camera = { x: null, y: null }, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* Levetta: compare dove si appoggia il dito e lo segue se si allontana. Un tocco breve resta un tocco: porta al punto. */
    const leva = { dito: null, x: 0, y: 0, dx: 0, dy: 0, attiva: false, finita: -300 }, pomello = el('.v-leva');
    const lasciaLeva = () => { if (leva.attiva) leva.finita = performance.now(); Object.assign(leva, { dito: null, dx: 0, dy: 0, attiva: false }); pomello.hidden = true; };
    const premuti = new Set();
    let scelto = null; // punto toccato, anche se lontano
    let attivo; // punto che il pulsante apre adesso; null se non ce n'è, undefined prima del primo disegno
    let zoom = 1;

    const gira = (dx, dy) => {
        const lato = Math.abs(dx) > Math.abs(dy);
        io.verso = lato ? 3 : dy < 0 ? 6 : 0;
        io.specchio = lato && dx < 0;
    };
    const ok = (x, y) => [-4, 4].every((lato) => libera(...cella(x + lato, y)));
    /** Dal percorso a celle toglie i passaggi inutili, così si cammina dritto e non a scalini. */
    const raddrizza = (tappe) => {
        const vista = ([x, y], [u, w]) => {
            const n = Math.ceil(Math.hypot(u - x, w - y) / 2);
            return Array.from({ length: n + 1 }, (_, i) => i / (n || 1)).every((q) => ok(x + (u - x) * q, y + (w - y) * q));
        };
        const strada = [];
        for (let da = [io.x, io.y], i = 0; i < tappe.length; i++) {
            if (i + 1 < tappe.length && vista(da, tappe[i + 1])) continue;
            strada.push(da = tappe[i]);
        }
        return strada;
    };
    const vaiA = (cellaMeta) => {
        io.strada = raddrizza((percorso(cella(io.x, io.y), cellaMeta) ?? []).map(piedi));
        const [x, y] = piedi(cellaMeta);
        meta.style.cssText = `--x:${x};--y:${y}`;
    };
    const fermati = () => { premuti.clear(); lasciaLeva(); io.vx = io.vy = 0; io.strada = []; scelto = null; };
    /** Un passo, un asse alla volta: lungo i muri si scivola, e contro uno spigolo si gira da soli attorno. */
    const cammina = (dx, dy) => {
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3)), [ax, ay] = [dx / n, dy / n];
        for (let i = 0; i < n; i++) {
            const spinge = (x, y, lato, fino, forza) => { // cerca il varco più vicino di fianco
                for (let k = 1; k <= fino; k++) for (const s of [1, -1]) if (lato === 'x' ? ok(x + s * k, y) && ok(x + s * Math.min(k, 2), io.y) : ok(x, y + s * k) && ok(io.x, y + s * Math.min(k, 2))) { const q = s * Math.min(k, forza); if (lato === 'x') { if (ok(io.x + q, io.y)) io.x += q; } else if (ok(io.x, io.y + q)) io.y += q; return; }
            };
            const x = ok(io.x + ax, io.y), dritto = Math.abs(ax) > Math.abs(ay) * 2 ? 'x' : Math.abs(ay) > Math.abs(ax) * 2 ? 'y' : '';
            if (x) io.x += ax; else if (dritto === 'x') spinge(io.x + ax, io.y, 'y', 13, Math.abs(ax));
            if (ok(io.x, io.y + ay)) io.y += ay; else if (dritto === 'y') spinge(io.x, io.y + ay, 'x', 13, Math.abs(ay));
        }
    };
    const muovi = (sec) => {
        const tasti = [...premuti].reduce(([x, y], k) => [x + TASTI[k][0], y + TASTI[k][1]], [0, 0]).map(Math.sign);
        let [mx, my] = tasti;
        if (leva.attiva) [mx, my] = [leva.dx, leva.dy]; else if (mx && my) { mx *= 0.707; my *= 0.707; }
        const forza = Math.hypot(mx, my), comanda = forza > 0.16;
        // Poco inclinata si cammina, fino in fondo si corre. Partenza e arresto sono morbidi ma brevi.
        const mira = comanda ? (leva.attiva ? VELOCITA * 0.5 + (CORSA - VELOCITA * 0.5) * Math.min(1, (forza - 0.16) / 0.74) : VELOCITA * 1.2) / forza : 0, q = 1 - Math.exp(-sec * (comanda ? 16 : 26));
        if (comanda || (!io.strada.length && Math.hypot(io.vx, io.vy) > 6)) {
            io.vx += (mx * mira - io.vx) * q; io.vy += (my * mira - io.vy) * q;
            if (comanda) { io.strada = []; scelto = null; gira(mx, my); }
            const [px, py] = [io.x, io.y];
            cammina(io.vx * sec, io.vy * sec);
            io.veloce = sec ? Math.hypot(io.x - px, io.y - py) / sec : 0;
            return comanda || io.veloce > 20;
        }
        io.vx = io.vy = 0;
        // Verso un punto toccato: se è lontano si va di corsa.
        const manca = io.strada.reduce(([n, a], t) => [n + Math.hypot(t[0] - a[0], t[1] - a[1]), t], [0, [io.x, io.y]])[0];
        io.veloce = VELOCITA + (CORSA - VELOCITA) * Math.min(1, Math.max(0, (manca - 24) / 60));
        let resta = io.veloce * sec;
        if (!io.strada.length) return false;
        while (resta > 0 && io.strada.length) {
            const [mx, my] = io.strada[0];
            const dx = mx - io.x, dy = my - io.y, d = Math.hypot(dx, dy);
            if (d > 0.01) gira(dx, dy);
            const q = d > resta ? resta / d : 1;
            io.x += dx * q; io.y += dy * q;
            if (q === 1) io.strada.shift();
            resta -= d;
        }
        return true;
    };

    const disegna = (cammina, sec) => {
        io.passo = cammina ? io.passo + sec * Math.max(0.6, io.veloce / VELOCITA) : 0;
        const quadro = io.verso + (cammina ? 1 + Math.floor(io.passo / 0.16) % 2 : 0);
        eroe.style.cssText = `--w:16;--h:26;--x:${io.x.toFixed(2)};--y:${io.y.toFixed(2)};--q:${quadro};--lato:${io.specchio ? -1 : 1};z-index:${Math.round(io.y)}`;
        // La telecamera guarda un po' avanti e segue con dolcezza; `sec` a zero = subito a posto.
        const avanti = cammina && !quieto ? 0.34 : 0, [vx, vy] = io.strada.length ? [io.strada[0][0] - io.x, io.strada[0][1] - io.y].map((v, _, d) => v / (Math.hypot(...d) || 1) * io.veloce) : [io.vx, io.vy], segue = sec && !quieto ? 1 - Math.exp(-sec * 6) : 1;
        camera.x = camera.x === null ? io.x : camera.x + (io.x + vx * avanti - camera.x) * segue;
        camera.y = camera.y === null ? io.y : camera.y + (io.y + vy * avanti - camera.y) * segue;
        const centra = (p, vista, tutto) => Math.round(Math.max(Math.min(0, vista - tutto), Math.min(0, vista / 2 - p)));
        mondo.style.transform = `translate(${centra(camera.x * zoom, gioco.clientWidth, mondo.offsetWidth)}px,${centra(camera.y * zoom, gioco.clientHeight, mondo.offsetHeight)}px)`;

        const distanza = (p) => { const [x, y] = piedi(p.posto); return Math.hypot(x - io.x, y - io.y) / CELLA; };
        const vicino = punti.filter((p) => distanza(p) <= VICINO).sort((p, q) => distanza(p) - distanza(q))[0] ?? null;
        const nuovo = scelto ?? vicino;
        if (nuovo === attivo) return;
        attivo?.cose.forEach((c) => c.classList.remove('attivo'));
        attivo = nuovo;
        attivo?.cose.forEach((c) => c.classList.add('attivo'));
        if (attivo && leva.attiva) Pesca.vibra(12); // si sente quando si arriva da qualcuno
        bottone.disabled = !attivo;
        bottone.textContent = attivo ? `Apri: ${attivo.nome.replace(/[←→]/g, '').trim()}` : 'Avvicinati a un luogo';
    };

    const apriAttivo = () => {
        if (!attivo) return;
        const p = attivo;
        fermati();
        const nuovo = !p.extra && !diario.timbri.has(p.id);
        if (nuovo) segna(diario.timbri, p.id);
        Obiettivi.segna('luogo', { id: p.id });
        racconta('luogo', p.nome.replace(/[←→]/g, '').trim());
        parlaCon(p.parla(), nuovo ? `<p class="f-timbro">Nuovo timbro ${p.icona} ${diario.timbri.size}/${daTimbro.length}</p>` : '');
    };
    const vaiAlPunto = (p) => { scelto = p; vaiA(p.posto); };
    el('.v-passaporto').onclick = () => { fermati(); mostraFoglio(passaporto('oggi')); };
    bottone.onclick = apriAttivo;
    el('.v-zaino').onclick = () => { fermati(); Squadra.apri(sopra); };
    el('.v-lista').onclick = () => { fermati(); mostraFoglio(sceltaBorghi(b.id)); };

    gioco.addEventListener('pointerdown', (e) => {
        if (leva.dito !== null || e.button || occupato()) return;
        Object.assign(leva, { dito: e.pointerId, x: e.clientX, y: e.clientY });
    });
    mondo.onclick = (e) => {
        if (performance.now() - leva.finita < 300) return; // era un trascinamento, non un tocco
        chiudiNota();
        if (occupato()) return;
        const toccato = e.target.closest('.v-punto')?.dataset.p ?? e.target.closest('.v-oste')?.dataset.o;
        const p = punti.find((q) => q.id === toccato);
        if (p && p === attivo) return apriAttivo();
        if (p) return vaiAlPunto(p);
        scelto = null;
        // Terra: la cella toccata o, se non si cammina, la più vicina.
        const r = mondo.getBoundingClientRect();
        const [cx, cy] = [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom];
        let meglio = null, minima = Infinity;
        GRIGLIA.forEach((riga, y) => [...riga].forEach((c, x) => {
            const d = Math.hypot(x * CELLA + 8 - cx, y * CELLA + 8 - cy);
            if (c === '.' && d < minima) { minima = d; meglio = [x, y]; }
        }));
        vaiA(meglio);
    };

    /* ── Tastiera e ciclo: si fermano da soli quando si cambia pagina ── */
    const fine = new AbortController();
    const ascolta = (nome, f) => addEventListener(nome, f, { signal: fine.signal });
    ascolta('keydown', (e) => {
        if (occupato() || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (TASTI[k]) {
            e.preventDefault();
            premuti.add(k);
            gioco.focus({ preventScroll: true });
        } else if (k === 'e' || (['enter', ' '].includes(k) && !document.activeElement.closest('button, a'))) {
            e.preventDefault();
            apriAttivo();
        }
    });
    ascolta('keyup', (e) => premuti.delete(e.key.toLowerCase()));
    ascolta('blur', () => { premuti.clear(); lasciaLeva(); });
    ascolta('pointermove', (e) => {
        if (e.pointerId !== leva.dito) return;
        if (occupato()) return lasciaLeva();
        let [dx, dy] = [e.clientX - leva.x, e.clientY - leva.y], d = Math.hypot(dx, dy);
        if (!leva.attiva) { if (d < TRASCINA) return; leva.attiva = true; pomello.hidden = false; chiudiNota(); try { localStorage.setItem(CAMMINA, '1'); } catch { /* si rivedrà */ } }
        // Il dito è uscito dalla levetta: la base gli va dietro, così cambiare direzione è immediato.
        if (d > LEVA) { leva.x += dx * (1 - LEVA / d); leva.y += dy * (1 - LEVA / d); dx *= LEVA / d; dy *= LEVA / d; }
        leva.dx = dx / LEVA; leva.dy = dy / LEVA;
        const r = gioco.getBoundingClientRect();
        pomello.style.cssText = `--x:${(leva.x - r.left).toFixed(1)}px;--y:${(leva.y - r.top).toFixed(1)}px;--dx:${dx.toFixed(1)}px;--dy:${dy.toFixed(1)}px`;
    });
    for (const n of ['pointerup', 'pointercancel']) ascolta(n, (e) => { if (e.pointerId === leva.dito) lasciaLeva(); });

    const misura = () => {
        zoom = Math.max(gioco.clientWidth / (GRIGLIA[0].length * CELLA), gioco.clientHeight / (GRIGLIA.length * CELLA));
        mondo.style.setProperty('--s', `${zoom}px`);
        disegna(false, 0);
    };
    mondo.style.width = `calc(var(--s) * ${GRIGLIA[0].length * CELLA})`;
    mondo.style.height = `calc(var(--s) * ${GRIGLIA.length * CELLA})`;
    new ResizeObserver(misura).observe(gioco);
    aggiornaPassaporto();
    misura();
    racconta('borgo', b.nome);
    Obiettivi.segna('borgo', { id: b.id });
    let sa = true;
    try { sa = localStorage.getItem(CAMMINA) === '1'; } catch { /* niente suggerimento */ }
    if (!sa) annuncia('<b>👆 Trascina il dito per camminare</b> Più lo sposti, più corri. Oppure tocca un luogo per andarci.');
    else if (Obiettivi.daAnnunciare()) annuncia('<b>🎯 Tre obiettivi per oggi</b> Li trovi nel passaporto 📖: monete e premi per tutta la settimana.');
    let prima = performance.now();
    requestAnimationFrame(function ciclo(ora) {
        if (!gioco.isConnected) return fine.abort();
        const sec = Math.min(0.05, Math.max(0, (ora - prima) / 1000));
        prima = ora;
        if (!occupato()) {
            disegna(muovi(sec), sec);
            meta.hidden = !io.strada.length;
            raccogli();
            // Luogo toccato e raggiunto: si apre da solo.
            if (scelto && !io.strada.length) apriAttivo();
        }
        requestAnimationFrame(ciclo);
    });
}

/* ── Schede dei trasporti: ogni mezzo ha la sua ── */

const sceltaMeta = (mete, scelta) => `<label>Dove vuoi andare?<select name="a">${mete.map((l) => `<option value="${l.id}"${l.id === scelta ? ' selected' : ''}>${esc(l.nome)}</option>`).join('')}</select></label>`;
const sceltaGiorno = () => `<label>Giorno <input type="date" value="${oggi()}"></label>`;
const altriLuoghi = (da) => [...D.borghi, ...D.destinazioni_esterne].filter((l) => l.id !== da);

const conLink = (testo) => esc(testo).replace(/https:\/\/[^\s<]*[^\s<.,]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.split('/')[2]}</a>`);
const infoMezzo = (mezzo) => `<details class="card"><summary><b>🎟️ Biglietti e avvisi</b></summary><p>${conLink(t(D.trasporti_info[mezzo].info))}</p><p>${conLink(t(D.trasporti_info[mezzo].biglietti))}</p></details>`;

function schedaBattello(da, meta) {
    const mete = altriLuoghi(da).filter((l) => cercaTrasporti(da, l.id, 'battello').stato !== 'non_disponibile');
    return `<h2 id="foglio-titolo">Molo di ${esc(nomeLuogo(da))}</h2>${mete.length ? `${sceltaMeta(mete, meta)}${sceltaGiorno()}
        <section class="card"><h3>⛴️ Battello</h3><div data-battello aria-live="polite">${htmlRisultato(cercaTrasporti(da, meta ?? mete[0].id, 'battello'))}</div></section>${infoMezzo('battello')}` : '<p>Nei dati non ci sono battelli da questo borgo.</p>'}`;
}

function schedaBus(da) {
    return `<h2 id="foglio-titolo">Bus a ${esc(nomeLuogo(da))}</h2>${sceltaGiorno()}<section class="card"><h3>🚌 Bus</h3><div data-bus aria-live="polite">${htmlRisultato(cercaTrasporti(da, null, 'bus'))}</div></section>${infoMezzo('bus')}`;
}

/** Dopo un cambio di meta o di giorno: aggiorna solo i mezzi presenti nella scheda. */
function aggiornaViaggio(foglio, da) {
    const a = foglio.querySelector('[name=a]')?.value ?? null;
    const giorno = foglio.querySelector('[type=date]')?.value;
    const [battello, bus] = ['battello', 'bus'].map((m) => foglio.querySelector(`[data-${m}]`));
    if (!isData(giorno)) return;
    if (battello) battello.innerHTML = htmlRisultato(cercaTrasporti(da, a, 'battello', giorno));
    if (bus) bus.innerHTML = htmlRisultato(cercaTrasporti(da, a, 'bus', giorno));
}
