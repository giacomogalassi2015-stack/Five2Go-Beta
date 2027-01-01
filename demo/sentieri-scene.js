'use strict';
/* Disegni dei sentieri, in cima alla scheda di ciascuno. Tutto a pixel: il paesaggio si dipinge una volta sola, si muovono solo mare e barche.
   La luce è quella vera di adesso (momento.js): alba, giorno, tramonto o notte, con la luna del giorno. */
const SentieriScene = (() => {
    const L = 180, A = 76, MARE = 36;
    const ORE = {
        alba: { cielo: ['#8fb6cf', '#a9c6d2', '#c9d3cf', '#ecd9bd', '#f6d3a4'], mare: ['#8fb3bd', '#6c9cad', '#4f8399', '#3f6f88'], colle: ['#9fb0b4', '#7f989c'], terra: ['#8fa068', '#73874f', '#56693d'], muro: '#b3a483', bosco: ['#4c6a47', '#38533a'], roccia: ['#a08f7c', '#7d6e61'], via: '#f0dfb4', astro: '#fff0c4' },
        giorno: { cielo: ['#5fa8d3', '#79b8dc', '#97c9e3', '#b8dbe8', '#d6e9ea'], mare: ['#4f9fc0', '#3a8ab2', '#2c76a1', '#24648d'], colle: ['#8fb0ae', '#6f9891'], terra: ['#8db25a', '#6f9648', '#547839'], muro: '#c9b58c', bosco: ['#3f7a48', '#2d5f3a'], roccia: ['#b39a7c', '#8a7562'], via: '#f6e6bd', astro: '#fff6d0' },
        tramonto: { cielo: ['#54618f', '#86749c', '#bd8495', '#e59c7d', '#f8c07c'], mare: ['#d99a7f', '#a67c8a', '#6d6488', '#4a4d77'], colle: ['#8b7090', '#6a597f'], terra: ['#7d7452', '#625f49', '#4a4a42'], muro: '#b58f6f', bosco: ['#46564a', '#33423f'], roccia: ['#8e6f66', '#66525a'], via: '#f5cf98', astro: '#ffe3a3' },
        notte: { cielo: ['#141b3a', '#1b2448', '#262f58', '#353d69', '#4a4f7c'], mare: ['#3d4674', '#2f3863', '#242c53', '#1a2144'], colle: ['#2f3560', '#272c53'], terra: ['#37365a', '#2d2b4c', '#24223f'], muro: '#57496b', bosco: ['#29304c', '#20253f'], roccia: ['#40385c', '#2b2744'], via: '#e7b184', astro: '#fff' },
    };
    /* astro: dove stanno sole e luna. fondo: colline lontane. terra: [tipo, profilo]. via: il sentiero. cose: [che cosa, x, y]. barche: [x, y, lampeggio per il movimento]. */
    const SCENE = {
        'sentiero-P03': { astro: 112, fondo: [[[118, 36], [140, 31], [160, 27], [180, 24]]],
            terra: [['roccia', [[0, 12], [14, 15], [26, 22], [40, 27], [52, 37], [62, 44], [66, 54], [74, 62], [80, 76]]]],
            via: [[0, 41], [18, 42], [34, 45], [50, 46], [61, 47]], ringhiera: true, cose: [['galleria', 30, 44]],
            barche: [[92, 42, [7.3, 3.1, 7.3, 53, 2.4, 3.2, 7.3, 3.4, 2.4, 3.3, 2.4, 3.3, 7.3, 8.8]], [114, 45, [7, 8.8, 2.3, 3.2, 7.1, 3.2, 2.6, 3.2, 7.3, 51, 2.5, 3.1, 7.2, 3.3]], [138, 41, [7.1, 3.3, 2.5, 3.4, 7.3, 8.7, 2.5, 3.2, 2.4, 3.4, 2.3, 3.1, 2.5, 41, 7.2, 3.1]], [161, 47, [2.5, 3.2, 2.6, 8.5, 7.4, 3.2, 2.3, 3.3, 7.3, 3.4, 7.2, 3.2, 7.4, 45]]] },
        'sentiero-P04': { astro: 150, fondo: [[[0, 27], [30, 30], [58, 36]], [[138, 36], [160, 31], [180, 28]]],
            terra: [['terrazze', [[22, 76], [38, 58], [58, 42], [76, 27], [92, 19], [104, 21], [122, 33], [142, 47], [160, 60], [172, 76]]]],
            via: [[50, 76], [66, 62], [60, 54], [78, 47], [74, 40], [88, 33], [85, 27], [93, 20], [103, 27], [100, 34], [116, 42], [112, 50], [132, 58], [140, 76]], cose: [['casa', 103, 23, '#d9876a'], ['nuvola', 30, 16], ['nuvola', 140, 20]], barche: [[14, 46, [2.5, 3.3, 7, 45, 2.4, 3.2, 7, 3.3, 2.4, 3.2, 2.5, 3.1, 2.3, 3.3, 7.4, 8.5]], [166, 43, [7.2, 3.2, 2.4, 8.7, 7, 3.4, 2.5, 3.3, 2.5, 48, 2.4, 3.3]]] },
        'sentiero-P05': { astro: 126, fondo: [[[96, 36], [112, 31], [130, 30], [148, 33], [156, 36]], [[160, 36], [166, 33], [173, 34], [178, 36]]],
            terra: [['bosco', [[0, 14], [20, 17], [36, 24], [54, 27], [70, 36], [82, 42], [96, 43], [104, 50], [112, 76]]]],
            via: [[0, 34], [16, 32], [30, 36], [46, 37], [60, 43], [74, 47], [88, 45]], cose: [['chiesa', 89, 43, '#cdb7a6']],
            barche: [[128, 44, [7, 3.4, 2.4, 3.4, 2.4, 8.6, 2.6, 3.2, 7.5, 3.4, 7.1, 41]], [158, 48, [7.4, 3.1, 2.5, 3.2, 7.1, 3.2, 7.4, 45, 7.5, 3.2, 7.2, 8.5]]] },
        'sentiero-P11': { astro: 66, fondo: [[[0, 36], [18, 32], [40, 31], [60, 36]]],
            terra: [['terrazze', [[46, 76], [62, 60], [80, 48], [100, 39], [120, 29], [138, 23], [158, 23], [180, 28]]]],
            via: [[72, 76], [86, 62], [82, 55], [102, 51], [99, 44], [120, 41], [117, 34], [136, 30], [146, 24]], cose: [['santuario', 149, 24, '#f1e6d2'], ['cipresso', 134, 25], ['cipresso', 165, 25]], barche: [[20, 46, [2.4, 3.1, 2.5, 3.4, 7.2, 3.3, 7.4, 53, 2.6, 3.3, 7.3, 8.6]]] },
        'sentiero-P02': { astro: 112, fondo: [[[104, 36], [126, 28], [150, 24], [180, 17]], [[120, 36], [136, 33], [146, 36]]],
            terra: [['terrazze', [[0, 23], [20, 22], [44, 23], [60, 29], [68, 42], [78, 50], [96, 52], [116, 47], [140, 41], [162, 33], [180, 29]]]],
            via: [[52, 28], [60, 38], [68, 49], [84, 56], [104, 56], [124, 51], [146, 45], [166, 38], [180, 36]], cose: [['casa', 6, 24, '#e6b17a'], ['casa', 14, 23, '#d9876a'], ['chiesa', 24, 23, '#efe2c8'], ['casa', 35, 23, '#e9c98a'], ['casa', 43, 24, '#cf7f6c'], ['nuvola', 92, 18]], barche: [[90, 43, [7.3, 3.3, 2.6, 3.2, 7.4, 3.4, 7.2, 8.7, 2.4, 3.2, 2.5, 41]]] },
        'sentiero-P01': { astro: 30, fondo: [[[120, 36], [138, 30], [158, 22], [180, 20]]],
            terra: [['roccia', [[18, 44], [26, 39], [40, 38], [50, 44]]], ['terrazze', [[0, 52], [20, 47], [40, 47], [58, 43], [78, 34], [98, 29], [118, 34], [138, 43], [156, 52], [166, 60], [176, 76]]]],
            via: [[30, 52], [48, 52], [64, 47], [80, 40], [98, 35], [116, 40], [134, 49], [150, 58], [160, 68]], cose: [['torre', 33, 39], ['casa', 6, 52, '#e6b17a'], ['casa', 14, 50, '#d9876a'], ['casa', 22, 49, '#e9c98a'], ['nuvola', 62, 17]], barche: [[150, 42, [2.4, 8.8, 7.3, 3.1, 2.5, 3.2, 7.4, 48, 7.4, 3.3, 7.1, 3.4, 2.5, 3.2]]] },
        'sentiero-P10': { astro: 54, fondo: [[[0, 36], [24, 33], [44, 36]]],
            terra: [['bosco', [[40, 76], [54, 56], [74, 40], [96, 29], [118, 23], [150, 21], [180, 17]]], ['terrazze', [[0, 62], [30, 60], [64, 58], [100, 51], [140, 47], [180, 44]]]],
            via: [[18, 76], [40, 66], [70, 62], [96, 54], [88, 47], [108, 41], [104, 34], [126, 29], [134, 24]], cose: [['santuario', 138, 23, '#f1e6d2'], ['cipresso', 122, 26], ['cipresso', 154, 23], ['cipresso', 82, 57], ['cipresso', 116, 50], ['edicola', 56, 60], ['edicola', 102, 51]], barche: [[20, 45, [7.2, 3.4, 2.5, 3.3, 7.2, 8.4, 2.5, 3.3, 7.3, 3.2, 7.1, 52, 2.4, 3.3]]] },
        'sentiero-P06': { astro: 52, fondo: [[[0, 36], [14, 31], [34, 29], [50, 36]]],
            terra: [['bosco', [[66, 76], [72, 60], [80, 45], [90, 35], [104, 26], [124, 20], [150, 18], [180, 22]]]],
            via: [[180, 46], [160, 42], [142, 44], [124, 37], [110, 36], [98, 32]], cose: [['rudere', 104, 27], ['pino', 128, 21], ['pino', 142, 20], ['pino', 164, 21]],
            barche: [[24, 46, [7.3, 3.3, 2.4, 3.2, 2.6, 8.7, 2.6, 3.2, 2.6, 3.2, 7.2, 3.3, 2.6, 45]], [50, 42, [7.1, 3.2, 2.6, 3.1, 7, 3.3, 2.3, 3.3, 2.5, 8.3, 2.4, 3.1, 2.4, 47, 2.4, 3.2]]] },
        'sentiero-P08': { astro: 50, fondo: [[[0, 30], [20, 32], [46, 36]]],
            terra: [['bosco', [[28, 76], [42, 58], [60, 44], [84, 33], [108, 24], [130, 22], [156, 24], [180, 18]]]],
            via: [[52, 76], [70, 64], [64, 56], [86, 50], [82, 43], [104, 37], [100, 31], [120, 25]], cose: [['santuario', 131, 24, '#f0d9b0'], ['pino', 112, 25], ['pino', 156, 24], ['nuvola', 54, 18]], barche: [[16, 44, [7.2, 3.2, 7.4, 53, 2.4, 3.4, 7.3, 8.2, 7.5, 3.4, 7.3, 3.3, 7.4, 3.2]]] },
    };

    /** Sempre gli stessi numeri per lo stesso sentiero: il disegno non cambia a ogni apertura. */
    const caso = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
    const altezza = (p, x) => { const i = p.findIndex(([a]) => a >= x); if (i < 0 || (!i && p[0][0] > x)) return null; if (!i) return p[0][1]; const [[a, b], [c, d]] = [p[i - 1], p[i]]; return Math.round(b + ((d - b) * (x - a)) / (c - a)); };
    const morbido = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

    /** Un colore di giorno, visto di notte. */
    const scuro = (c) => '#' + [29, 34, 72].map((n, i) => Math.round(parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * .34 + n * .66).toString(16).padStart(2, '0')).join('') + c.slice(7);
    const adesso = () => (Momento.notte ? 'notte' : !Momento.crepuscolo ? 'giorno' : Momento.altezza(new Date(Date.now() + 6e5)) > Momento.altezza() ? 'alba' : 'tramonto');

    /* Edifici e piante. L'ultimo valore di r() segna le finestre, che di notte si accendono. */
    const COSE = {
        nuvola(r, x, y) { r(x, y, 20, 2, '#ffffffb0'); r(x + 4, y - 2, 11, 2, '#ffffffd0'); r(x - 5, y + 2, 15, 1, '#ffffff70'); },
        casa(r, x, y, o, c) { r(x, y - 7, 7, 9, c); r(x + 5, y - 7, 2, 9, '#00000022'); r(x - 1, y - 8, 9, 1, '#8e4f3c'); r(x + 1, y - 5, 1, 2, '#3d4a44', 1); r(x + 4, y - 5, 1, 2, '#3d4a44', 1); r(x + 2, y - 1, 2, 3, '#5a4334'); },
        chiesa(r, x, y, o, c) { r(x, y - 6, 8, 8, c); r(x + 1, y - 7, 6, 1, '#8e4f3c'); r(x + 3, y - 8, 2, 1, '#8e4f3c'); r(x + 8, y - 11, 3, 13, c); r(x + 9, y - 9, 1, 2, '#4a4038', 1); r(x + 8, y - 12, 3, 1, '#8e4f3c'); r(x + 3, y - 1, 2, 3, '#5a4334'); },
        santuario(r, x, y, o, c) { r(x, y - 7, 13, 9, c); r(x - 1, y - 8, 15, 1, '#a0583f'); r(x + 2, y - 9, 9, 1, '#a0583f'); r(x + 5, y - 10, 3, 1, '#a0583f'); r(x + 5, y - 5, 3, 2, '#6f7f86', 1); r(x + 5, y - 1, 3, 3, '#5a4334'); r(x - 5, y - 13, 4, 15, c); r(x - 4, y - 11, 2, 2, '#4a4038'); r(x - 5, y - 14, 4, 1, '#a0583f'); r(x - 4, y - 15, 2, 1, '#a0583f'); },
        torre(r, x, y) { r(x, y - 12, 6, 14, '#b9a383'); r(x + 4, y - 12, 2, 14, '#94805f'); r(x - 1, y - 13, 8, 2, '#b9a383'); r(x + 2, y - 8, 1, 2, '#4a4038', 1); },
        rudere(r, x, y) { r(x, y - 6, 2, 8, '#a98a7a'); r(x + 2, y - 3, 4, 5, '#a98a7a'); r(x + 6, y - 7, 2, 9, '#a98a7a'); r(x + 3, y - 1, 2, 3, '#4a3d48'); },
        cipresso(r, x, y, o) { r(x, y - 9, 1, 2, o.bosco[1]); r(x - 1, y - 7, 3, 8, o.bosco[1]); r(x - 1, y - 6, 1, 6, o.bosco[0]); },
        pino(r, x, y, o) { r(x, y - 7, 1, 8, '#4e3b33'); r(x - 4, y - 9, 9, 2, o.bosco[1]); r(x - 3, y - 11, 7, 2, o.bosco[0]); },
        edicola(r, x, y) { r(x, y - 5, 3, 6, '#f1e6d2'); r(x, y - 6, 3, 1, '#a0583f'); r(x + 1, y - 4, 1, 2, '#5b7fa0', 1); },
        galleria(r, x, y) { r(x, y - 5, 5, 6, '#1a1730'); r(x + 1, y - 6, 3, 1, '#1a1730'); },
    };

    /** Il sole, basso all'alba e al tramonto; di notte la luna, con la parte illuminata di stasera. */
    function astro(r, x, ora, o) {
        const y = ora === 'giorno' ? 17 : ora === 'notte' ? 18 : 27, { luce, icona } = Momento.luna(), cresce = '🌑🌒🌓🌔🌕'.includes(icona);
        for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) {
            if (a * a + b * b > 18) continue;
            if (ora !== 'notte' || (cresce ? a : -a) >= (1 - 2 * luce) * Math.sqrt(18.5 - b * b)) r(x + a, y + b, 1, 1, ora === 'notte' ? '#f3ecd0' : o.astro);
        }
    }

    function paesaggio(s, ora, seme) {
        const tela = document.createElement('canvas'); tela.width = L; tela.height = A;
        const g = tela.getContext('2d'), o = ORE[ora], d = caso(seme), notte = ora === 'notte';
        const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        const cosa = ([che, x, y, c]) => COSE[che]((a, b, w, h, k, finestra) => r(a, b, w, h, !notte ? k : finestra ? '#ffd27a' : o.bosco.includes(k) ? k : scuro(k)), x, y, o, c);
        // Strisce di colore, con una riga a puntini fra una e l'altra.
        const strisce = (colori, da, a) => colori.forEach((c, i) => {
            const y = Math.round(da + ((a - da) * i) / colori.length);
            r(0, y, L, a - y, c);
            if (i) for (let x = i % 2; x < L; x += 2) r(x, y - 1, 1, 1, c);
        });
        strisce(o.cielo, 0, MARE); strisce(o.mare, MARE, A);
        if (notte) for (let i = 0; i < 26; i++) r(Math.floor(d() * L), Math.floor(d() * 24), 1, 1, i % 3 ? '#ffffff70' : '#ffffffc0');
        astro(r, s.astro, ora, o);
        s.cose.filter(([che]) => che === 'nuvola').forEach(cosa);
        s.fondo.forEach((p, i) => { for (let x = 0; x < L; x++) { const y = altezza(p, x); if (y !== null && y < MARE) r(x, y, 1, MARE - y, o.colle[i % 2]); } });
        for (const [tipo, p] of s.terra) {
            for (let x = 0; x < L; x++) {
                const y = altezza(p, x);
                if (y === null) continue;
                const c = tipo === 'terrazze' ? o.terra : tipo === 'bosco' ? [...o.bosco, o.bosco[1]] : [o.roccia[0], o.roccia[1], o.roccia[1]];
                r(x, y, 1, 3, c[0]); r(x, y + 3, 1, A, c[1]);
                if (tipo !== 'terrazze') continue;
                // Muretti a secco e, fra l'uno e l'altro, i filari.
                for (let k = 6; y + k < A; k += 6) { r(x, y + k, 1, 1, (x + k) % 7 ? o.muro : o.terra[2]); if (x % 3 === (k / 6) % 3) r(x, y + k - 3, 1, 2, o.terra[2]); }
            }
            if (tipo === 'terrazze') continue;
            for (let i = 0; i < 260; i++) {
                const x = Math.floor(d() * L), y = altezza(p, x), z = y + Math.floor(d() * (A - y));
                if (y === null) continue;
                if (tipo === 'bosco') { r(x, z, 3, 1, o.bosco[0]); r(x + 1, z - 1, 1, 1, o.bosco[0]); if (i < 40) r(x, y - 1, 2, 1, o.bosco[0]); } else r(x, z, 1 + (i % 4), 1, i % 2 ? o.roccia[0] : '#00000022');
            }
        }
        for (let i = 1; i < s.via.length; i++) {
            const [[a, b], [c, e]] = [s.via[i - 1], s.via[i]], n = Math.max(Math.abs(c - a), Math.abs(e - b));
            for (let k = 0; k <= n; k++) {
                const x = Math.round(a + ((c - a) * k) / n), y = Math.round(b + ((e - b) * k) / n);
                r(x, y + 1, 1, 1, '#00000030'); r(x, y, 1, 1, o.via);
                if (s.ringhiera) { r(x, y - 3, 1, 1, `${o.via}90`); if (x % 5 === 0) r(x, y - 2, 1, 2, `${o.via}90`); }
            }
        }
        s.cose.filter(([che]) => che !== 'nuvola').forEach(cosa);
        return tela;
    }

    /** Luce della lampada mentre la barca si muove. */
    function luce(moto, t) {
        const giro = moto.reduce((a, b) => a + b, 0), x = (t + giro - 9) % giro;
        let v = 0, da = 0;
        moto.forEach((d, i) => { const y = x - da > giro - 1 ? x - da - giro : x - da; if (!(i % 2)) v = Math.max(v, morbido(y + .5) * morbido(d - y + .5)); da += d; });
        return .5 + .32 * v + .03 * Math.sin(t * 4.3 + moto[0]);
    }

    /** Di giorno vanno a vela, dal tramonto escono le lampare. */
    function barca(g, [x, y, moto], i, t, lampara) {
        x += Math.round(Math.sin(t / 9 + i * 3) * 1.4); y += Math.round(Math.sin(t / 1.6 + i * 2) * .5);
        const r = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
        if (!lampara) { r(-4, 0, 9, 1, '#f4efe2'); r(-3, 1, 7, 1, i % 2 ? '#b5483a' : '#2f6d8c'); r(0, -7, 1, 7, '#6b5646'); r(1, -6, 2, 5, '#fff'); r(3, -4, 1, 3, '#fff'); r(-3, 2, 7, 1, '#ffffff40'); return; }
        const k = luce(moto, t);
        g.save();
        g.fillStyle = '#ffcf6a';
        for (const [d, a] of [[6, .1], [4, .16], [2, .34]]) { g.globalAlpha = k * a; g.fillRect(x - d, y - 3 - d + 1, d * 2 + 1, d * 2 - 1); g.fillRect(x - d + 1, y - 3 - d, d * 2 - 1, d * 2 + 1); }
        for (let n = 0; n < 7; n++) { g.globalAlpha = k * (.5 - n * .06); g.fillRect(x - 1 + Math.round(Math.sin(t * 1.3 + n * 2 + i)), y + 3 + n, 3 - (n > 3), 1); }
        g.restore();
        r(-4, 0, 9, 1, '#14152b'); r(-3, 1, 7, 1, '#14152b'); r(0, -2, 1, 2, '#14152b'); r(0, -3, 1, 1, '#ffe9b0');
    }

    /** Disegna il sentiero `id` nella tela e la tiene viva finché resta nella pagina. */
    function avvia(tela) {
        const s = SCENE[tela.dataset.sentiero];
        if (!s) return tela.remove();
        tela.width = L; tela.height = A;
        const g = tela.getContext('2d'), ora = adesso(), lampara = ora === 'notte' || ora === 'tramonto', fondo = paesaggio(s, ora, 7 + Number(tela.dataset.sentiero.slice(-2)) * 131);
        const riflessi = Array.from({ length: 26 }, (_, i) => [(i * 47) % L, MARE + 2 + ((i * 29) % (A - MARE - 3)), 3 + (i % 4)]);
        // I riflessi stanno solo sull'acqua, mai sopra la terra.
        const acqua = riflessi.filter(([x, y, w]) => [x - 1, x + w + 1].every((z) => s.terra.every(([, p]) => { const h = altezza(p, z); return h === null || h > y; })));
        const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let inizio = 0, ultimo = -1;
        const passo = (ora) => {
            if (!tela.isConnected) return;
            if (!fermo) requestAnimationFrame(passo);
            inizio ||= ora;
            const t = (ora - inizio) / 1000;
            if (t - ultimo < .06) return;
            ultimo = t;
            g.drawImage(fondo, 0, 0);
            acqua.forEach(([x, y, w], i) => { g.fillStyle = `rgba(255,255,255,${(.13 + .11 * Math.sin(t * .9 + i * 1.7)).toFixed(3)})`; g.fillRect(x, y, w, 1); });
            s.barche.forEach((b, i) => barca(g, b, i, t, lampara));
        };
        requestAnimationFrame(passo);
    }

    return { avvia, ha: (id) => id in SCENE };
})();
