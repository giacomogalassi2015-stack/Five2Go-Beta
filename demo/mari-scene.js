'use strict';
/* I bonus della rotta, disegnati: I Forzieri, La Lardarina, La Rete del Gigante. Le regole stanno in mari.js, la tela e gli
   attrezzi (luci, scritte, stelle, suoni) li passa slot.js. Ogni scena sa: regole da mostrare, disegna(s), tocca(x, y) e tasti. */
const MariScene = (k) => {
    const { c, LARGO, SCURO, scritta, luce, sfuma, stelle, parti, immagine, forziere, moneta, suoni, vibra, fermo, figure, caso, stringi } = k;
    const nota = (n, i = 0, forza = 0.045) => suoni.campanella(523 * 2 ** (n / 12), 0.45, forza, i);
    const cassaMonete = (testo, y = 20) => scritta(`🪙 ${testo}`, LARGO / 2, y, 18, '#ffe15a');
    const bolle = (H, o, n = 12) => { for (let i = 0; i < n; i++) { const y = H - ((o * (11 + i % 5 * 4) + i * 71) % (H + 20)), x = (i * 67) % LARGO + Math.sin(o * 1.7 + i) * 4; c.strokeStyle = '#d8fbff70'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 1.5 + i % 3, 0, 6.3); c.stroke(); } };
    const piatto = (im, x, y, w, h = w * im.naturalHeight / im.naturalWidth) => { if (im.complete && im.naturalWidth) c.drawImage(im, x, y, w, h); };

    /* ── I Forzieri ── */
    const forzieri = {
        regole: ['<b>Tocca</b> i forzieri: ognuno ha un premio.', '<b>Tre murene</b> sono nascoste: alla seconda si risale.', '<b>La perla</b> dà una vita in più, <b>×2</b> raddoppia tutto.'],
        nuovo: () => Mari.forzieri(), via: 'Scendi',
        posto(i) { const H = k.H(), alto = 40, passo = (H - alto - 34) / 4; return { x: 42 + (i % 3) * 78, y: alto + passo * (Math.floor(i / 3) + 0.78), passo }; },
        scegli: 0,
        tocca(x, y) {
            const s = k.scena(), i = s.p.casse.findIndex((_, n) => { const q = this.posto(n); return Math.abs(x - q.x) < 38 && y < q.y + 14 && y > q.y - q.passo + 14; });
            if (i >= 0) this.apri(i);
        },
        apri(i) {
            const s = k.scena(), r = Mari.apriCassa(s.p, i), q = this.posto(i);
            if (!r) return;
            s.p.casse[i].quando = s.t;
            const su = (testo, oro) => parti.push({ che: 'testo', x: q.x, y: q.y - 34, vx: 0, vy: -16, g: 0, vita: 1.2, testo, oro });
            if (r.che === 'murena') { suoni.nota(300, 0.4, { a: 60, forma: 'sawtooth', volume: 0.06 }); vibra([60, 30, 100]); k.scuoti(1); s.lampo = 1; }
            else if (r.che === 'vita') { [0, 5, 9].forEach((n, j) => nota(n, j * 0.08)); vibra(30); stelle(q.x, q.y - 14, '#ffd3e6', 18); su('+1 vita', true); }
            else { const grande = r.che === 'doppio' || r.vale >= 2; [0, 4, 7, 12, 16].slice(0, grande ? 5 : 2).forEach((n, j) => nota(n, j * 0.07)); vibra(grande ? [30, 30, 60] : 15); stelle(q.x, q.y - 14, '#ffe15a', grande ? 26 : 12); su(r.che === 'doppio' ? '×2' : `+${k.monete(r.vale)}`, true); for (let n = 0; n < (fermo ? 2 : grande ? 12 : 5); n++) parti.push({ che: 'moneta', x: q.x, y: q.y - 16, vx: caso(-45, 45), vy: caso(-130, -60), g: 260, vita: 1.1, giro: caso(0, 6) }); }
            if (s.p.fase === 'fine') { s.finita = s.t; if (s.p.tutti) { [0, 4, 7, 12, 16, 19, 24].forEach((n, j) => nota(n, 0.3 + j * 0.08)); su(`Tutti! +${k.monete(Mari.TUTTI)}`, true); } }
        },
        tasto(key) { const v = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[key]; if (v) { this.scegli = stringi(this.scegli + v, 0, 11); this.tastiera = true; } else this.apri(this.scegli); },
        disegna(s) {
            const sc = k.scena(), H = k.H(), o = k.ora(), { p } = sc;
            c.fillStyle = sfuma(0, H, '#14569a', '#123a78', '#0b1d4c', '#070f2e'); c.fillRect(0, 0, LARGO, H);
            c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = 18 + i * 46 + Math.sin(o * 0.35 + i * 1.7) * 14; c.fillStyle = sfuma(0, H * 0.8, 'rgba(160,215,255,.2)', 'rgba(160,215,255,0)'); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 22, 0); c.lineTo(x - 30, H * 0.8); c.lineTo(x - 90, H * 0.8); c.fill(); } c.restore();
            for (const [id, y, v, via] of [['luna-piena', 0.16, 7, 0], ['orata', 0.42, 12, 3], ['boga', 0.64, 16, 1], ['lucciola', 0.88, 9, 5]]) { c.globalAlpha = 0.25; c.drawImage(immagine(id), Math.round(LARGO + 40 - ((o * v + via * 55) % (LARGO + 110))), Math.round(H * y + Math.sin(o + via) * 5)); } c.globalAlpha = 1;
            // Una cengia di roccia per fila, con le lanternine del presepe
            for (let r = 0; r < 4; r++) {
                const y = this.posto(r * 3).y;
                c.fillStyle = '#0a1535'; c.beginPath(); c.moveTo(0, y + 20); for (let x = 0; x <= LARGO; x += 8) c.lineTo(x, y + 1 + Math.sin(x * 0.11 + r * 2) * 2); c.lineTo(LARGO, y + 20); for (let x = LARGO; x >= 0; x -= 10) c.lineTo(x, y + 12 + Math.sin(x * 0.07 + r) * 5); c.fill();
                c.fillStyle = '#4c63a8'; for (let x = 0; x < LARGO; x += 4) c.fillRect(x, y + 1 + Math.sin(x * 0.11 + r * 2) * 2, 4.2, 2.4);
                for (let i = 0; i < 4; i++) { const x = 3 + i * 78, a = 0.45 + 0.3 * Math.sin(o * 2.2 + i * 2 + r); luce(x, y - 4, 16, ['255,205,100', '120,220,255', '255,140,190'][(i + r) % 3], a); c.fillStyle = '#fff3c0'; c.fillRect(x - 1, y - 5, 3, 4); }
            }
            bolle(H, o);
            p.casse.forEach((x, i) => {
                const q = this.posto(i), t = x.aperta ? sc.t - x.quando : 0, su = stringi(t * 4);
                if (this.tastiera && i === this.scegli) { c.strokeStyle = '#ffe15a'; c.lineWidth = 2; c.strokeRect(q.x - 30, q.y - 40, 60, 46); }
                const trema = !x.aperta && Math.sin(o * 0.9 + i * 2.4) > 0.985 ? Math.sin(o * 60) * 1.5 : 0;
                c.save(); c.beginPath(); c.rect(q.x - 60, q.y - q.passo * 1.2, 120, q.passo * 1.2 + 8); c.clip();
                if (x.aperta && x.che === 'murena') { c.globalAlpha = 0.55; forziere(q.x, q.y, 0); c.globalAlpha = 1; } else forziere(q.x + trema, q.y, x.aperta ? su : 0, false);
                c.restore();
                if (x.aperta) {
                    const y = q.y - 14 - 12 * su - Math.sin(o * 3 + i) * 1.5;
                    if (x.che === 'murena') { const im = immagine('murena'), z = 1 + 0.6 * Math.max(0, 1 - t * 1.5); c.save(); c.translate(q.x, q.y - 14 - 16 * Math.sin(stringi(t * 1.6) * Math.PI)); c.scale(z, z); c.drawImage(im, -im.width / 2, -im.height / 2); c.restore(); }
                    else if (x.che === 'vita') { const im = immagine('perla'); c.drawImage(im, q.x - im.width / 2, y - im.height / 2); }
                    else scritta(x.che === 'doppio' ? '×2' : String(k.monete(x.vale)), q.x, y, 17, x.che === 'doppio' ? '#ff9be0' : '#ffe15a');
                } else if (p.fase === 'fine' && sc.t - sc.finita > 0.7) { // cosa c'era negli altri
                    c.globalAlpha = 0.75; if (x.che === 'murena') { const im = immagine('murena'); c.drawImage(im, q.x - im.width / 2, q.y - 30); } else scritta(x.che === 'doppio' ? '×2' : x.che === 'vita' ? '❤️' : String(k.monete(x.vale)), q.x, q.y - 22, 13, '#cfe0ff'); c.globalAlpha = 1;
                } else if (Math.sin(o * 1.4 + i * 1.9) > 0.93) { c.fillStyle = '#fff'; c.fillRect(q.x + 12, q.y - 25, 1, 5); c.fillRect(q.x + 10, q.y - 23, 5, 1); }
            });
            cassaMonete(k.monete(p.volte)); for (let i = 0; i < p.vite; i++) scritta('❤️', 18 + i * 18, 20, 12, '#fff');
            scritta(`murene ${p.casse.filter((x) => x.aperta && x.che === 'murena').length}/3`, LARGO - 34, 20, 10, '#cfe0ff');
            if (sc.lampo > 0) { sc.lampo -= s * 3; c.fillStyle = `rgba(255,60,90,${stringi(sc.lampo) * 0.4})`; c.fillRect(0, 0, LARGO, H); }
            if (p.fase === 'fine' && sc.t - sc.finita > 2.4) k.fine();
        },
        esito: (p) => [p.tutti ? 'Svuotati tutti!' : 'Bel bottino!', `${p.casse.filter((x) => x.aperta && x.che !== 'murena').length} forzieri buoni su 9`]
    };

    /* ── La Lardarina: Chicco sale la scalinata di Corniglia ── */
    const scalinata = {
        regole: ['<b>Tocca</b> quando il segno è nel verde: Chicco sale una rampa.', '<b>Più sali</b>, più vale. E il verde si stringe.', '<b>Se sbagli</b> tieni la metà. Puoi fermarti quando vuoi.'],
        nuovo: () => Mari.scalinata(), via: 'Comincia', tasti: true,
        punto(n) { const H = k.H(), giu = H - 116, su = 84; return { x: n % 2 ? 178 : 62, y: giu - (giu - su) * n / Mari.RAMPE.length }; },
        tocca() {
            const s = k.scena(), { p } = s;
            if (p.fase !== 'gioca' || s.mossa || s.t < 0.35) return;
            const da = p.salite, bene = Mari.sali(p); s.mossa = { t: 0, da, bene };
            if (bene) { [0, 4, 7].forEach((n, j) => nota(n + da * 2 - 5, j * 0.06)); vibra(20); const a = this.punto(da + 1); stelle(a.x, a.y - 14, '#b8f07a', 14); if (p.cima) [0, 4, 7, 12, 16, 19, 24].forEach((n, j) => nota(n, 0.4 + j * 0.08)); }
            else { suoni.nota(400, 0.6, { a: 70, forma: 'triangle', volume: 0.08 }); vibra([40, 30, 40, 30, 120]); k.scuoti(0.8); }
            k.tasti();
        },
        basta() { const s = k.scena(); if (s.p.fase !== 'gioca' || s.mossa || !s.p.salite) return; Mari.fermati(s.p); s.finita = s.t; [0, 7, 12].forEach((n, j) => nota(n, j * 0.1)); k.tasti(); },
        tasto(key) { if (key === 'Enter' || key === ' ') this.tocca(); },
        disegna(s) {
            const sc = k.scena(), H = k.H(), o = k.ora(), { p } = sc, N = Mari.RAMPE.length;
            c.fillStyle = sfuma(0, H * 0.5, '#6fc3e8', '#cdeaf0', '#fff0cf'); c.fillRect(0, 0, LARGO, H);
            piatto(figure.mare('corniglia'), -14, -78, 360, 220);
            // Il fianco del monte, a fasce di vigna
            c.fillStyle = '#3f7d3c'; c.beginPath(); c.moveTo(0, 128); for (let x = 0; x <= LARGO; x += 6) c.lineTo(x, 122 + Math.sin(x * 0.05) * 5 - x * 0.03); c.lineTo(LARGO, H); c.lineTo(0, H); c.fill();
            for (let y = 134, r = 0; y < H - 60; y += 17, r++) { c.fillStyle = r % 2 ? '#4c9147' : '#5aa24d'; c.fillRect(0, y, LARGO, 13); c.fillStyle = '#9a8f78'; c.fillRect(0, y + 13, LARGO, 4); for (let x = (r * 9) % 14; x < LARGO; x += 14) { const v = Math.sin(o * 1.4 + x + r) * 0.7; c.fillStyle = '#2f6a35'; c.fillRect(x + v, y + 3, 8, 5); c.fillStyle = '#8fc95c'; c.fillRect(x + 1 + v, y + 2, 5, 3); if ((x + r) % 3 === 0) { c.fillStyle = '#7a3f9a'; c.fillRect(x + 3, y + 8, 3, 4); } } }
            // Rampe di mattoni, dal basso
            for (let n = 0; n < N; n++) {
                const a = this.punto(n), b = this.punto(n + 1), passi = 12, fatta = n < p.salite && !(p.caduta && !sc.mossa);
                for (let i = 0; i <= passi; i++) { const x = a.x + (b.x - a.x) * i / passi, y = a.y + (b.y - a.y) * i / passi; c.fillStyle = SCURO; c.fillRect(x - 7, y - 1, 14, 11); c.fillStyle = fatta ? '#ffcf6a' : '#d9825a'; c.fillRect(x - 6, y, 12, 4); c.fillStyle = fatta ? '#d08a2a' : '#9c4a35'; c.fillRect(x - 6, y + 4, 12, 5); }
            }
            for (let n = 1; n <= N; n++) {
                const a = this.punto(n), lato = n % 2 ? 1 : -1, x = a.x + lato * 34, preso = p.salite >= n, qui = p.fase === 'gioca' && n === p.salite + 1;
                c.fillStyle = SCURO; c.fillRect(a.x - 15, a.y - 1, 30, 10); c.fillStyle = '#e9d6a8'; c.fillRect(a.x - 14, a.y, 28, 5);
                c.fillStyle = SCURO; c.beginPath(); c.roundRect(x - 23, a.y - 13, 46, 19, 9); c.fill(); c.fillStyle = preso ? '#ffcf3f' : qui ? '#fffaf0' : '#e8dcc0b0'; c.beginPath(); c.roundRect(x - 21, a.y - 11, 42, 15, 7); c.fill();
                c.font = '800 11px "Plus Jakarta Sans", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = SCURO; c.fillText(String(k.monete(Mari.RAMPE[n - 1])), x, a.y - 3);
            }
            // Chicco
            const m = sc.mossa; let qui = this.punto(p.salite), giro = 0;
            if (m) {
                m.t += s; const t = stringi(m.t / (m.bene ? 0.45 : 1.1)), a = this.punto(m.da);
                if (m.bene) { const b = this.punto(m.da + 1); qui = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.abs(Math.sin(t * Math.PI * 3)) * 9 }; }
                else { const b = this.punto(0); qui = { x: a.x + (b.x - a.x) * t + Math.sin(t * 20) * 12, y: a.y + (b.y - a.y) * t * t - Math.sin(t * Math.PI) * 26 }; giro = t * 12; if (Math.random() < 0.4) parti.push({ che: 'goccia', x: qui.x, y: qui.y, vx: caso(-20, 20), vy: -caso(10, 40), g: 90, vita: 0.6, colore: '#e9d6a8' }); }
                if (t >= 1) { sc.mossa = null; p.t = 0; if (p.fase === 'fine') sc.finita = sc.t; k.tasti(); }
            } else if (p.fase === 'gioca') p.t += s;
            const im = figure.chicco; c.save(); c.translate(qui.x, qui.y - 15); c.rotate(giro + Math.sin(o * 3) * 0.04); c.imageSmoothingEnabled = true; piatto(im, -19, -19, 38); c.imageSmoothingEnabled = false; c.restore();
            if (p.cima && !m && !fermo && Math.random() < 0.3) stelle(qui.x + caso(-30, 30), qui.y - caso(0, 40), '#ffe15a', 5);
            // La barra del tempo
            if (p.fase === 'gioca') {
                const x = 14, w = LARGO - 28, y = H - 84;
                c.fillStyle = SCURO; c.beginPath(); c.roundRect(x - 4, y - 4, w + 8, 24, 10); c.fill(); c.fillStyle = '#e9d6a8'; c.beginPath(); c.roundRect(x - 1, y - 1, w + 2, 18, 7); c.fill();
                const a = Math.max(0, p.centro - p.largo / 2), b = Math.min(1, p.centro + p.largo / 2); c.fillStyle = '#3f9a4a'; c.fillRect(x + w * a, y - 1, w * (b - a), 18); c.fillStyle = '#8fe07a'; c.fillRect(x + w * a, y - 1, w * (b - a), 5);
                if (!m) { const q = x + w * Mari.segno(p); c.fillStyle = SCURO; c.fillRect(q - 3.5, y - 8, 7, 32); c.fillStyle = '#ffe15a'; c.fillRect(q - 2, y - 6.5, 4, 29); }
            }
            cassaMonete(k.monete(p.volte)); if (m && !m.bene) scritta('Scivolato!', LARGO / 2, H * 0.4, 26, '#ffb0a0'); else if (p.cima && !m) scritta('In cima!', LARGO / 2, 54, 26, '#ffe15a');
            if (p.fase === 'fine' && !sc.mossa && sc.t - sc.finita > (p.cima ? 1.8 : 0.7)) k.fine();
        },
        esito: (p) => [p.cima ? 'In cima a Corniglia!' : p.caduta ? 'Che scivolone!' : 'Ben fermato!', `${p.salite} ${p.salite === 1 ? 'rampa' : 'rampe'} su ${Mari.RAMPE.length}${p.caduta && p.salite ? ', metà premio salvo' : ''}`]
    };

    /* ── La Rete del Gigante ── */
    const rete = {
        regole: ['<b>Tre tiri</b> di rete: ogni moneta nuova li riporta a tre.', '<b>Il tridente</b> raddoppia le monete già prese.', `<b>Rete piena</b>: il Gigante aggiunge ${Mari.PIENA} volte la puntata.`],
        nuovo: () => Mari.rete(), via: 'Getta la rete',
        tocca() { k.scena().fretta = true; }, tasto() { this.tocca(); },
        disegna(s) {
            const sc = k.scena(), H = k.H(), o = k.ora(), { p } = sc, ch = stringi((H - 190) / 3, 40, 58), y0 = H - ch * 3 - 48, x0 = 7, cw = 45.2;
            sc.n ??= 0; sc.q = (sc.q ?? 0) + s * (sc.fretta ? 3.5 : 1);
            const ultimo = sc.n >= p.passi.length - 1, durata = sc.n === 0 ? 1.1 : 1.15;
            if (sc.q >= durata && !ultimo) { sc.n += 1; sc.q = 0; sc.suonato = false; }
            const passo = p.passi[sc.n], prima = p.passi[sc.n - 1]?.celle ?? Array(15).fill(null), svelato = sc.q > (sc.n ? 0.72 : 0.15), mostra = svelato ? passo.celle : prima;
            const centro = (i) => [x0 + cw * (i % 5 + 0.5), y0 + ch * (Math.floor(i / 5) + 0.5)];
            if (svelato && !sc.suonato) {
                sc.suonato = true;
                passo.nuove.forEach(({ i, tridente }, j) => { const [x, y] = centro(i); stelle(x, y, tridente ? '#8ff0ff' : '#ffe15a', tridente ? 34 : 16); nota((sc.salto = ((sc.salto ?? -2) + 2) % 24), j * 0.09); if (tridente) { k.scuoti(1); sc.lampo = 1; sc.gesto = sc.t; } });
                if (passo.nuove.length) vibra([25, 25, 50]); else suoni.nota(140, 0.15, { a: 90, forma: 'triangle', volume: 0.06 });
                if (ultimo) { sc.finita = sc.t; if (p.piena) { sc.gesto = sc.t; k.scuoti(1.4); [0, 4, 7, 12, 16, 19, 24, 28].forEach((n, j) => nota(n, 0.2 + j * 0.09, 0.055)); vibra([60, 40, 60, 40, 60, 40, 300]); if (!fermo) for (let i = 0; i < 90; i++) parti.push({ che: 'moneta', x: caso(0, LARGO), y: caso(-260, -10), vx: caso(-10, 10), vy: caso(60, 140), g: 160, vita: 4, giro: caso(0, 6) }); } }
            }
            // Mare di Fegina, sole e il Gigante
            c.fillStyle = sfuma(0, y0, '#1c7fc4', '#69c4e4', '#ffe2a0'); c.fillRect(0, 0, LARGO, H);
            const mare = figure.mare('monterosso'); if (y0 > 222 && mare.complete && mare.naturalWidth) c.drawImage(mare, 0, 0, 360, 1, -30, 0, 360, y0 - 221);
            piatto(mare, -30, y0 - 222, 360, 220);
            const g = figure.gigante, z = stringi((y0 - 30) / 152, 0.45, 1.05), forza = sc.gesto ? Math.max(0, 1 - (sc.t - sc.gesto)) : 0;
            luce(LARGO / 2, y0 - 80 * z, 120, '255,230,150', 0.5 + forza * 0.5); piatto(g, LARGO / 2 - 72 * z, y0 + 2 - 152 * z - Math.abs(Math.sin(forza * 9)) * 6 * forza, 144 * z);
            c.fillStyle = sfuma(y0 - 6, H, '#2c9cc0', '#12608f', '#0b3a66'); c.fillRect(0, y0 - 6, LARGO, H); c.fillStyle = '#e8fbff'; for (let x = 0; x < LARGO; x += 3) c.fillRect(x, y0 - 7 + Math.sin(x * 0.07 + o * 2) * 1.6, 3.2, 2);
            // Rete: corde e caselle
            for (let i = 0; i < 15; i++) {
                const [x, y] = centro(i), v = mostra[i], nuova = svelato && passo.nuove.some((q) => q.i === i), t = sc.q - 0.72;
                c.fillStyle = v ? '#0b2f5899' : '#0b2f5866'; c.beginPath(); c.roundRect(x - cw / 2 + 2, y - ch / 2 + 2, cw - 4, ch - 4, 6); c.fill();
                if (v) {
                    const salto = nuova ? 1 + 0.5 * Math.max(0, 1 - Math.max(0, t) * 5) : 1, r = Math.min(cw, ch) / 2 - 4;
                    if (v >= 3) luce(x, y, 30, '255,214,80', 0.4 + 0.2 * Math.sin(o * 4 + i));
                    c.save(); c.translate(x, y); c.scale(salto, salto); for (const [raggio, col] of [[r + 1.5, SCURO], [r, v >= 6 ? '#b0407a' : '#c98512'], [r - 1.5, v >= 6 ? '#ff8fc4' : '#ffd24a'], [r - 4, v >= 6 ? '#ffc4e0' : '#ffe58a']]) { c.fillStyle = col; c.beginPath(); c.arc(0, 0, raggio, 0, 6.3); c.fill(); }
                    const testo = String(k.monete(v)); c.font = `800 ${testo.length > 2 ? 12 : 15}px "Plus Jakarta Sans", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = SCURO; c.fillText(testo, 0, 1); c.restore();
                    if (nuova && passo.nuove.find((q) => q.i === i).tridente) scritta('×2 a tutte', stringi(x, 34, LARGO - 34), y - ch / 2, 12, '#8ff0ff');
                } else if (!svelato && sc.n) { const f = (o * 9 + i * 1.7) % 3; c.save(); c.beginPath(); c.rect(x - cw / 2 + 3, y - ch / 2 + 3, cw - 6, ch - 6); c.clip(); c.globalAlpha = 0.5; moneta(x, y - ch / 2 + f * ch / 2, o * 10 + i); c.globalAlpha = 1; c.restore(); }
            }
            c.strokeStyle = '#e9d6a8'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i <= 5; i++) { c.moveTo(x0 + cw * i, y0); c.quadraticCurveTo(x0 + cw * i + Math.sin(o * 1.5 + i) * 1.5, y0 + ch * 1.5, x0 + cw * i, y0 + ch * 3); } for (let j = 0; j <= 3; j++) { c.moveTo(x0, y0 + ch * j); c.quadraticCurveTo(LARGO / 2, y0 + ch * j + 1.5 + Math.sin(o * 1.8 + j), x0 + cw * 5, y0 + ch * j); } c.stroke();
            for (let i = 0; i <= 5; i++) for (let j = 0; j <= 3; j++) { c.fillStyle = SCURO; c.fillRect(x0 + cw * i - 2.5, y0 + ch * j - 2.5, 5, 5); c.fillStyle = '#ffcf6a'; c.fillRect(x0 + cw * i - 1.5, y0 + ch * j - 1.5, 3, 3); }
            const tiri = svelato ? passo.tiri : p.passi[sc.n - 1]?.tiri ?? 3, somma = svelato ? passo.somma : p.passi[sc.n - 1]?.somma ?? 0;
            for (let i = 0; i < 3; i++) { const x = LARGO / 2 - 34 + i * 34, y = H - 24; c.fillStyle = SCURO; c.beginPath(); c.arc(x, y, 12, 0, 6.3); c.fill(); c.fillStyle = i < tiri ? '#ffcf3f' : '#3a5578'; c.beginPath(); c.arc(x, y, 10, 0, 6.3); c.fill(); if (i < tiri) { c.fillStyle = SCURO; c.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), x, y + 0.5); } }
            scritta('Tiri', 38, H - 24, 13, '#fff');
            cassaMonete(k.monete(somma + (p.piena && sc.finita && sc.t - sc.finita > 1 ? Mari.PIENA : 0)));
            if (p.piena && sc.finita) scritta('Rete piena!', LARGO / 2, 52, 28, '#ffe15a');
            if (sc.lampo > 0) { sc.lampo -= s * 2.5; c.fillStyle = `rgba(143,240,255,${stringi(sc.lampo) * 0.5})`; c.fillRect(0, 0, LARGO, H); }
            if (sc.finita && sc.t - sc.finita > (p.piena ? 3.4 : 1.1)) k.fine();
        },
        esito: (p) => [p.piena ? 'Rete piena!' : 'Rete a bordo!', `${p.passi.at(-1).celle.filter(Boolean).length} monete su 15`]
    };
    return { forzieri, scalinata, rete };
};
