'use strict';
/* Carte dei pesci, all'Info Point: Carte.apri(). Bustine (una gratis al giorno, le altre con le monete di gioco: mai soldi veri) e album.
   Quattro versioni: normale per tutte le specie; secret, alternativa e animata solo per rare e leggendarie.
   Le leggende dei borghi (leggende.js) hanno una carta sola, che si vince pescandole: niente bustine né scaglie.
   Normali e secret sono disegnate qui, dagli stessi pesci del gioco. Le alternative sono illustrazioni in assets/carta-<specie>.webp?v=f4cf9786:
   esistono solo quelle elencate in pesci.json ("carte.alternative"), le altre non escono dalle bustine. Si aggiungono con tools/prepara_carte.py.
   Le animate sono assets/carta-<specie>-animata.webp?v=f4cf9786 ("carte.animate"): si muovono solo grandi o appena uscite, nell'album resta l'illustrazione ferma.
   I doppioni si vendono per monete: il prezzo di ogni carta cambia ogni giorno, uguale per tutti, e una copia resta sempre nell'album.
   Chiave di una carta: "orata", "orata*s" (secret), "orata*a" (alternativa), "orata*m" (animata). I numeri stanno in pesci.json ("carte"), il salvataggio in pesciStore.js. */
const Carte = (() => {
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const VERSIONI = { n: 'Normale', s: 'Secret', a: 'Alternativa', m: 'Animata' };
    let dati = null, aperto = false;

    /* ── Regole, senza schermo ── */
    const speciale = (p) => !p.leggenda && ['raro', 'leggendario'].includes(p.rarita);
    const leggi = (chiave) => { const [id, v = 'n'] = chiave.split('*'); return { p: PesciStore.specie(id), v }; };
    /** Per id: due caricamenti insieme danno copie diverse dello stesso pesce. */
    const posizione = (p) => dati.pesci.findIndex((x) => x.id === p.id) + 1;
    const chiave = (p, v) => (v === 'n' ? p.id : `${p.id}*${v}`);
    const pronta = (p, v) => ({ a: dati.carte.alternative, m: dati.carte.animate })[v]?.includes(p.id) ?? true;
    /** Tutte le carte di una versione, nell'ordine dell'album. Alternative: solo quelle con l'illustrazione. */
    const elenco = (v) => dati.pesci.filter((p) => (v === 'n' || speciale(p)) && pronta(p, v)).map((p) => chiave(p, v));
    const valore = (k, tabella) => { const { p, v } = leggi(k); return tabella[{ n: p.rarita, m: 'animata' }[v] ?? 'speciale']; };
    const pesca = (pesi, rnd) => { let x = rnd() * Object.values(pesi).reduce((a, b) => a + b, 0); return Object.keys(pesi).find((k) => (x -= pesi[k]) < 0) ?? Object.keys(pesi)[0]; };
    /** Le carte di una bustina: l'ultima è sempre almeno non comune. `certa`: una speciale garantita. */
    const estrai = (certa, rnd = Math.random) => {
        const c = dati.carte, prese = [];
        for (let i = 0; i < c.perBustina; i++) {
            const ultima = i === c.perBustina - 1, rarita = ultima && certa ? pesca({ raro: 8, leggendario: 2 }, rnd) : pesca(ultima ? c.ultima : c.pesi, rnd);
            const tra = dati.pesci.filter((p) => p.rarita === rarita && !p.leggenda && !prese.includes(p.id)), p = tra[Math.floor(rnd() * tra.length)];
            let v = 'n';
            if (speciale(p)) { const x = rnd(); if (pronta(p, 'm') && rnd() < c.animata) v = 'm'; else if (pronta(p, 'a') && x < c.alternativa) v = 'a'; else if (x < c.alternativa + c.secret || (ultima && certa)) v = 's'; }
            prese.push(chiave(p, v));
        }
        return prese;
    };
    /** Apre una bustina: prima quella gratis di oggi, poi quelle vinte, altrimenti si paga. */
    const apriBustina = (oggi = Tornei.motore.oggiQui(), rnd = Math.random) => PesciStore.cambia((a) => {
        const c = dati.carte, mie = a.carte, gratis = mie.gratis !== oggi, vinta = !gratis && mie.bustine > 0;
        if (!gratis && !vinta && a.monete < c.prezzo) return { ok: false, motivo: `Ti mancano ${c.prezzo - a.monete} monete: vendi qualche pesce al Mercato.` };
        if (gratis) mie.gratis = oggi; else if (vinta) mie.bustine -= 1; else a.monete -= c.prezzo;
        const prese = estrai(mie.attesa + 1 >= c.garanzia, rnd);
        mie.attesa = prese.some((k) => k.includes('*')) ? 0 : mie.attesa + 1;
        return { ok: true, gratis, vinta, carte: prese.map((k) => {
            const nuova = !mie.mie[k], scaglie = nuova ? 0 : valore(k, c.doppione);
            mie.mie[k] = Math.min(999, (mie.mie[k] ?? 0) + 1);
            mie.scaglie = Math.min(99999, mie.scaglie + scaglie);
            return { k, nuova, scaglie };
        }) };
    });
    /** Con le scaglie dei doppioni si prende proprio la carta che manca. */
    const scambia = (k) => PesciStore.cambia((a) => {
        const costo = valore(k, dati.carte.scambio), { p, v } = leggi(k);
        if (a.carte.mie[k] || p.leggenda || !pronta(p, v)) return { ok: false, motivo: 'Questa carta non si può prendere.' };
        if (a.carte.scaglie < costo) return { ok: false, motivo: `Ti mancano ${costo - a.carte.scaglie} scaglie.` };
        a.carte.scaglie -= costo;
        a.carte.mie[k] = 1;
        return { ok: true };
    });

    /** Quanto vale oggi un doppione: il valore base per un numero fra vendita.min e vendita.max, che dipende solo dalla carta e dal giorno. */
    const prezzo = (k, giorno) => {
        let h = 2166136261;
        for (const x of `${giorno}|${k}`) h = Math.imul(h ^ x.charCodeAt(0), 16777619);
        h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
        const { min, max, valore: base } = dati.carte.vendita, b = valore(k, base), ora = Math.max(1, Math.round(b * (min + (max - min) * (((h ^ (h >>> 16)) >>> 0) / 4294967296))));
        return { ora, segno: Math.sign(ora - b) };
    };
    const doppioni = (mie) => Object.keys(mie).filter((k) => mie[k] > 1 && !leggi(k).p.leggenda);
    /** Vende le copie in più: `quante` è { chiave: copie }. Una copia resta sempre. */
    const vendi = (quante, giorno = Tornei.motore.oggiQui()) => PesciStore.cambia((a) => {
        const mie = a.carte.mie, lista = Object.entries(quante);
        if (!lista.length || lista.some(([k, n]) => !(Number.isInteger(n) && n > 0 && mie[k] > n) || leggi(k).p.leggenda)) return { ok: false, motivo: 'Si vendono solo i doppioni.' };
        let incasso = 0, copie = 0;
        for (const [k, n] of lista) { mie[k] -= n; copie += n; incasso += n * prezzo(k, giorno).ora; }
        a.monete = Math.min(999999, a.monete + incasso);
        return { ok: true, incasso, copie };
    });

    /** Scambio con un amico (amici.js): si dà un doppione e si riceve una carta. */
    const valida = (k) => { const [id, v = 'n', altro] = k.split('*'), p = PesciStore.specie(id); return Boolean(p) && altro === undefined && !p.leggenda && Object.hasOwn(VERSIONI, v) && k === chiave(p, v) && (v === 'n' || speciale(p)) && pronta(p, v); };
    const baratta = (da, per) => PesciStore.cambia((a) => {
        const { mie } = a.carte;
        if (!valida(da) || !valida(per) || !(mie[da] > 1)) return { ok: false, motivo: 'Si scambiano solo i doppioni.' };
        mie[da] -= 1;
        mie[per] = Math.min(999, (mie[per] ?? 0) + 1);
        return { ok: true };
    });

    /* ── Disegno: scena a 60x44 pixel secondo il tipo, con il pesce sopra ── */
    const FONDI = { Acqua: ['#8fe0e6', '#5cc0d8', '#3a9cc8', '#2f82b6'], Scoglio: ['#79c4c4', '#4f9fae', '#3d7f93', '#32687c'], Sabbia: ['#a5e4d8', '#74cbd0', '#4fabc0', '#3d92ae'], Profondo: ['#3a6fa8', '#2a5288', '#1e3a68', '#16294c'] };
    /** La secret cambia livrea: oro per le leggendarie, iridescente per le rare. */
    const livrea = (p) => ({ ...p, id: `${p.id}*s`, evoluta: true, disegno: { ...p.disegno, colori: p.rarita === 'leggendario' ? ['#d99a1e', '#fff3b8', '#a8322a'] : ['#7a4fd0', '#c8fbff', '#ff7ac0'] } });
    const dipingi = (t) => {
        const { p, v } = leggi(t.dataset.arte), c = t.getContext('2d'), L = 60, H = 44, secret = v === 's';
        t.width = L; t.height = H;
        const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
        const colori = secret ? ['#3b1f6b', '#2c1857', '#1f1244', '#150c33'] : FONDI[p.tipo];
        colori.forEach((col, i) => { for (let x = 0; x < L; x += 2) r(x, i * 11 + (i ? Math.sin(x / 6 + i * 2) * 1.5 : 0), 2, H, col); });
        if (secret) {
            for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#ffd24a30' : '#8ff0ff24'; c.beginPath(); c.moveTo(30, 22); c.arc(30, 22, 44, i * Math.PI / 7, (i + 0.55) * Math.PI / 7); c.fill(); }
            for (let i = 0; i < 26; i++) { const x = (i * 23 + 5) % L, y = (i * 17 + 3) % H; r(x, y, 1, 1, i % 3 ? '#fff6c8' : '#8ff0ff'); if (i % 7 === 0) { r(x - 1, y, 3, 1, '#ffe15a'); r(x, y - 1, 1, 3, '#ffe15a'); } }
        } else {
            c.fillStyle = '#ffffff1c';
            for (const x of [6, 24, 44]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 6, 0); c.lineTo(x + 15, H); c.lineTo(x + 2, H); c.fill(); }
            const onda = (y, k, col) => { for (let x = 0; x < L; x++) r(x, y + Math.sin(x / k) * 1.6, 1, H, col); };
            if (p.tipo === 'Sabbia') { onda(35, 7, '#c9a868'); onda(37, 9, '#e8cf94'); for (let i = 0; i < 12; i++) r((i * 19) % L, 39 + i % 5, 1, 1, '#b8935a'); }
            else if (p.tipo === 'Scoglio') for (const [x, w, h] of [[-3, 15, 13], [9, 9, 7], [42, 9, 8], [49, 14, 16]]) { r(x, H - h, w, h, '#4a5560'); r(x + 1, H - h, w - 3, 2, '#8a98a0'); r(x + w - 2, H - h + 2, 2, h, '#37414b'); }
            else if (p.tipo === 'Profondo') { onda(38, 6, '#101d38'); for (let i = 0; i < 14; i++) r((i * 29) % L, (i * 13) % 36, 1, 1, '#8fc0e8'); }
            else { r(0, 0, L, 1, '#ffffff'); for (let i = 0; i < 9; i++) r((i * 17) % L, 3 + i * 3, 4, 1, '#ffffff66'); }
            if (p.tipo !== 'Profondo') for (const x of [4, 7, 53, 56]) for (let k = 0; k < 8; k++) r(x + Math.sin(k + x) * 1.2, H - k, 1, 1, '#3f9268');
            for (const [x, y] of [[10, 9], [13, 5], [50, 12]]) { r(x, y, 2, 2, '#e8fbff'); r(x + 1, y + 1, 1, 1, '#9fd8e8'); }
        }
        const s = Pesca.sprite(secret ? livrea(p) : p);
        c.drawImage(s, Math.round((L - s.width) / 2), Math.round((H - s.height) / 2) - 1);
    };
    const riempi = (dove) => dove.querySelectorAll('canvas[data-arte]').forEach(dipingi);
    /** Una carta. `mini` = in griglia: solo disegno e nome. */
    const carta = (k, { mini = false, ferma = false } = {}) => {
        const { p, v } = leggi(k), numero = posizione(p), s = p.stats_base, file = e(p.id); // `file` a parte: così pubblica_demo.py mette la versione nel link
        const mossa = v === 'm' && !ferma && !matchMedia('(prefers-reduced-motion: reduce)').matches;
        const arte = mossa ? `<img src="assets/carta-${file}-animata.webp?v=f4cf9786" alt="" draggable="false" style="background:url(assets/carta-${file}.webp?v=f4cf9786) center / cover">` : 'am'.includes(v) ? `<img src="assets/carta-${file}.webp?v=f4cf9786" alt="" loading="lazy" draggable="false">` : `<canvas data-arte="${e(k)}" aria-hidden="true"></canvas>`;
        return `<div class="k-carta${mini ? ' mini' : ''}" data-v="${v}" data-r="${e(p.rarita)}" data-tipo="${e(p.tipo)}"${p.leggenda ? ' data-leggenda' : ''} role="img" aria-label="${e(p.nome)}, carta ${VERSIONI[v].toLowerCase()}, ${e(p.rarita)}"><div class="k-dentro">
            <div class="k-nome"><b>${e(p.nome)}</b><span>${s.ps}<small> PS</small></span></div><div class="k-arte">${arte}</div>
            <div class="k-riga"><span class="z-tipo">${e(p.tipo)}</span><span class="k-stelle">${'★'.repeat(Pesca.RARITA[p.rarita].stelle)}</span></div>
            <p class="k-nota">${e(p.nota)}</p>
            <div class="k-forza"><span>ATT <b>${s.att}</b></span><span>DIF <b>${s.dif}</b></span><span>VEL <b>${s.vel}</b></span></div>
            <div class="k-piede"><span>${p.leggenda ? 'Leggenda · ' : v === 'n' ? '' : `${VERSIONI[v]} · `}Five2Go</span><span>${String(numero).padStart(2, '0')}/${dati.pesci.length}</span></div></div><i class="k-luce"></i></div>`;
    };
    const dorso = '<div class="k-dorso"><img src="assets/chicco.png?v=f4cf9786" alt="" draggable="false"><b>Five2Go</b></div>';

    /* ── Finestra ── */
    async function apri({ dove = document.body, chiusa = () => {}, suAmici = null } = {}) {
        if (aperto) return;
        aperto = true;
        const el = document.createElement('dialog');
        el.className = 'pesca zaino carte';
        el.setAttribute('aria-label', 'Carte dei pesci');
        el.innerHTML = '<p class="p-attendi">Apro l\'album…</p>';
        dove.append(el);
        const chiudi = () => { if (!aperto) return; aperto = false; removeEventListener('hashchange', chiudi); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi);
        el.showModal();
        try { dati = await Pesca.carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">L\'album non si apre. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (!el.open) return;
        const { suoni, vibra } = Pesca, c = dati.carte;
        el.innerHTML = `<div class="p-testa"><div role="tablist"><button role="tab" id="k-t1" data-tab="bustine" aria-controls="k-corpo">Bustine</button><button role="tab" id="k-t2" data-tab="album" aria-controls="k-corpo"></button></div><span class="m-monete" role="status"></span><button class="p-chiudi" aria-label="Chiudi le carte">✕</button></div>
            <p class="z-msg" role="status"></p><div class="z-corpo" id="k-corpo" role="tabpanel" tabindex="-1"></div><div class="m-conto" hidden><button class="btn" data-vendi></button></div>`;
        const q = (s) => el.querySelector(s), corpo = q('.z-corpo'), msg = q('.z-msg');
        const scelte = new Set(); // doppioni da vendere
        let vista = 'bustine', versione = 'n', giorno = '', mano = null; // mano: le carte appena uscite

        const testata = () => {
            const { monete, carte } = PesciStore.leggi(), tutte = ['n', 's', 'a', 'm'].flatMap(elenco);
            q('.m-monete').innerHTML = `<span aria-hidden="true">🪙</span> ${monete}<span hidden> monete</span>`;
            q('#k-t2').textContent = `Album ${tutte.filter((k) => carte.mie[k]).length}/${tutte.length}`;
            el.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === (vista === 'doppioni' ? 'album' : vista))));
            corpo.setAttribute('aria-labelledby', vista === 'bustine' ? 'k-t1' : 'k-t2');
        };
        const percento = (x) => `${String(Math.round(x * 1000) / 10).replace('.', ',')}%`;
        const vediBustine = () => {
            const { carte } = PesciStore.leggi(), gratis = carte.gratis !== Tornei.motore.oggiQui(), vinte = carte.bustine, mancano = c.garanzia - carte.attesa;
            corpo.innerHTML = `<div class="k-banco"><button class="k-bustina" data-apri aria-label="Apri una bustina: ${gratis || vinte ? 'gratis' : `${c.prezzo} monete`}"><i></i><img src="assets/chicco.png?v=f4cf9786" alt=""><b>Pesci delle<br>5 Terre</b><small>${c.perBustina} carte</small></button>
                <button class="btn" data-apri>${gratis ? '🎁 Apri: oggi è gratis' : vinte ? `🎁 Apri: ne hai ${vinte}` : `Apri · 🪙 ${c.prezzo}`}</button>
                <p class="m-nota">${mancano <= 1 ? '✨ Nella prossima c\'è una carta speciale!' : `✨ Carta speciale sicura entro ${mancano} bustine`}</p>
                <details class="r-tendina"><summary>Cosa può uscire</summary><table class="r-ciclo"><tr><th></th><th>Prime ${c.perBustina - 1}</th><th>Ultima</th></tr>${Object.keys(c.pesi).map((r) => `<tr><td>${e(r[0].toUpperCase() + r.slice(1))}</td><td>${percento(c.pesi[r] / 100)}</td><td>${percento((c.ultima[r] ?? 0) / 100)}</td></tr>`).join('')}</table>
                <p>Una rara o leggendaria può uscire secret (${percento(c.secret)})${c.alternative.length ? ` o alternativa (${percento(c.alternativa)}, se c'è)` : ''}. Le animate sono le più rare: ${percento(c.animata)}, solo per ${c.animate.map((id) => PesciStore.specie(id).nome).join(' e ')}. I doppioni diventano 🐟 scaglie: nell'album le scambi con le carte che ti mancano. Le copie in più si vendono per 🪙 monete.</p></details></div>`;
        };
        const vediMano = () => {
            const chiuse = mano.filter((x) => !x.girata).length;
            corpo.innerHTML = `<div class="k-mano">${mano.map((x, i) => `<button class="k-gira${x.girata ? ' girata' : ''}" data-gira="${i}" aria-label="${x.girata ? 'Guarda la carta' : 'Gira la carta'}"><span class="k-faccia">${dorso}</span><span class="k-faccia k-fronte">${carta(x.k, { mini: true })}</span><em>${x.nuova ? 'Nuova!' : `Doppia · +${x.scaglie} 🐟`}</em></button>`).join('')}</div>
                <div class="k-dopo"><button class="btn" ${chiuse ? 'data-tutte' : 'data-tab="bustine"'}>${chiuse ? 'Gira tutte' : 'Fatto'}</button></div>`;
            riempi(corpo);
        };
        const gira = (i) => {
            const x = mano[i], b = q(`[data-gira="${i}"]`);
            if (x.girata) return grande(x.k);
            x.girata = true;
            b.classList.add('girata');
            b.setAttribute('aria-label', 'Guarda la carta');
            if (x.k.includes('*') || leggi(x.k).p.rarita === 'leggendario') { suoni.carta(); suoni.brilla(); vibra([40, 40, 40, 40, 160]); b.classList.add('festa'); } else { suoni.carta(); vibra(15); }
            if (mano.every((y) => y.girata)) { const d = q('.k-dopo .btn'); d.textContent = 'Fatto'; delete d.dataset.tutte; d.dataset.tab = 'bustine'; }
        };
        const vediAlbum = () => {
            const { carte } = PesciStore.leggi(), doppie = doppioni(carte.mie).reduce((n, k) => n + carte.mie[k] - 1, 0);
            corpo.innerHTML = `<div class="k-filtri" role="group" aria-label="Versione">${Object.entries(VERSIONI).map(([v, n]) => { const t = elenco(v); return `<button data-versione="${v}" aria-pressed="${v === versione}">${{ n: 'Normali', s: 'Secret', a: 'Alternative', m: 'Animate' }[v]}<small>${t.filter((k) => carte.mie[k]).length}/${t.length}</small></button>`; }).join('')}</div>
                <p class="m-nota">🐟 ${carte.scaglie} scaglie${versione === 'a' && c.alternative.length < elenco('s').length ? ' · altre illustrazioni in arrivo' : ''}</p>
                ${doppie ? `<button class="btn alt k-doppie" data-tab="doppioni">🪙 Vendi i doppioni (${doppie})</button>` : ''}
                ${suAmici ? '<button class="btn alt k-doppie" data-amici>🤝 Scambia con un amico</button>' : ''}
                <div class="k-album">${elenco(versione).map((k) => { const { p } = leggi(k), n = carte.mie[k], numero = String(posizione(p)).padStart(2, '0'); return n ? `<button data-carta="${e(k)}">${carta(k, { mini: true, ferma: true })}${n > 1 ? `<em>×${n}</em>` : ''}</button>` : `<button class="k-vuota" data-carta="${e(k)}" aria-label="Carta ${numero}, manca"><b>${numero}</b><small>${'★'.repeat(Pesca.RARITA[p.rarita].stelle)}</small></button>`; }).join('')}</div>`;
            riempi(corpo);
        };
        const cambio = ({ ora, segno }) => `🪙 ${ora}${segno ? ` <i class="${segno > 0 ? 'su' : 'giu'}" aria-label="${segno > 0 ? 'più del solito' : 'meno del solito'}">${segno > 0 ? '▲' : '▼'}</i>` : ''}`;
        const vediDoppioni = () => {
            const { carte } = PesciStore.leggi(), tutte = doppioni(carte.mie).sort((a, b) => prezzo(b, giorno).ora - prezzo(a, giorno).ora);
            corpo.innerHTML = `<button class="k-indietro" data-tab="album">‹ Album</button>${tutte.length ? `<p class="m-nota">I prezzi cambiano ogni giorno.<br>▲ oggi vale di più · ▼ oggi vale di meno</p>
                <div class="k-album">${tutte.map((k) => `<button data-doppia="${e(k)}" aria-pressed="${scelte.has(k)}">${carta(k, { mini: true, ferma: true })}<em>×${carte.mie[k] - 1}</em><b class="k-prezzo">${cambio(prezzo(k, giorno))}</b></button>`).join('')}</div>` : '<p class="z-niente">Nessun doppione da vendere.<br>Una copia di ogni carta resta sempre nel tuo album.</p>'}`;
            riempi(corpo);
        };
        /** Il tasto in fondo: quante copie sono scelte e quanto valgono oggi. */
        const conto = () => {
            const { carte } = PesciStore.leggi(), b = q('[data-vendi]');
            q('.m-conto').hidden = vista !== 'doppioni' || !doppioni(carte.mie).length;
            const copie = [...scelte].reduce((n, k) => n + carte.mie[k] - 1, 0);
            b.disabled = !copie;
            b.textContent = copie ? `Vendi ${copie === 1 ? '1 carta' : `${copie} carte`} · 🪙 ${[...scelte].reduce((n, k) => n + (carte.mie[k] - 1) * prezzo(k, giorno).ora, 0)}` : 'Tocca le carte da vendere';
        };
        const venduto = (r) => { if (r.ok) { suoni.monete(); vibra(30); document.dispatchEvent(new CustomEvent('villaggio', { detail: ['carte', 'doppioni venduti'] })); } return r.ok ? `Venduto! +${r.incasso} 🪙` : r.motivo; };
        /** Carta a tutto schermo: col dito s'inclina e la luce si sposta. Se manca, si può prendere con le scaglie. */
        const grande = (k, testo = '') => {
            const { carte } = PesciStore.leggi(), mia = carte.mie[k], costo = valore(k, c.scambio), scoperta = Pesca.collezione()[leggi(k).p.id];
            q('.k-grande')?.remove();
            el.insertAdjacentHTML('beforeend', `<div class="k-grande">${mia ? `<div class="k-inclina">${carta(k)}</div>${mia > 1 && !leggi(k).p.leggenda ? `<button class="btn" data-una="${e(k)}">Vendi un doppione · ${cambio(prezzo(k, giorno))}</button>` : ''}${testo ? `<p class="k-esito" role="status">${e(testo)}</p>` : ''}` : `<div class="p-scheda">${Pesca.figura(leggi(k).p, true)}<h2>${scoperta ? e(leggi(k).p.nome) : '???'}</h2>${leggi(k).p.leggenda ? `<p>🗣️ ${e(Leggende.indizio(leggi(k).p))}</p><p><small>Pesca la leggenda e la carta è tua.</small></p>` : `<p>Questa carta ti manca.</p><button class="btn" data-scambia="${e(k)}"${carte.scaglie < costo ? ' disabled' : ''}>Prendila · 🐟 ${costo}</button><p><small>Hai ${carte.scaglie} scaglie: arrivano dai doppioni.</small></p>`}</div>`}<button class="btn alt" data-via>Chiudi</button></div>`);
            const g = q('.k-grande');
            riempi(g); Pesca.riempiFigure(g);
            g.querySelector('[data-via]').focus({ preventScroll: true });
            const x = g.querySelector('.k-inclina');
            if (!x) return;
            const muovi = (ev) => { const r = x.getBoundingClientRect(), a = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), b = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)); x.style.setProperty('--a', a.toFixed(3)); x.style.setProperty('--b', b.toFixed(3)); x.classList.add('mossa'); };
            x.onpointerdown = (ev) => { x.setPointerCapture(ev.pointerId); muovi(ev); };
            x.onpointermove = (ev) => { if (ev.pointerType === 'mouse' || ev.buttons) muovi(ev); };
            x.onpointerup = x.onpointercancel = x.onpointerleave = () => { x.classList.remove('mossa'); x.style.removeProperty('--a'); x.style.removeProperty('--b'); };
        };
        const vedi = (quale, testo = '') => { vista = quale; mano = null; giorno = Tornei.motore.oggiQui(); scelte.clear(); msg.textContent = testo; testata(); ({ bustine: vediBustine, album: vediAlbum, doppioni: vediDoppioni })[vista](); conto(); };
        const strappa = () => {
            const r = apriBustina();
            if (!r.ok) { msg.textContent = r.motivo; return; }
            msg.textContent = '';
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['carte', r.gratis ? 'bustina gratis' : r.vinta ? 'bustina vinta' : 'bustina comprata'] }));
            mano = r.carte;
            testata();
            q('.k-bustina').classList.add('aperta');
            suoni.bustina(); vibra(40);
            corpo.querySelectorAll('[data-apri]').forEach((b) => { b.disabled = true; });
            setTimeout(() => { if (el.open && mano === r.carte) { vediMano(); q('[data-gira]').focus({ preventScroll: true }); } }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
        };
        el.addEventListener('cancel', (ev) => { if (q('.k-grande')) { ev.preventDefault(); q('.k-grande').remove(); } });
        el.onclick = ({ target }) => {
            if (target.matches('.k-grande')) return target.remove();
            const b = target.closest('button');
            if (!b) return;
            suoni.sveglia();
            const d = b.dataset;
            if (b.matches('.p-chiudi')) chiudi();
            else if ('amici' in d) { chiudi(); suAmici(); }
            else if ('via' in d) q('.k-grande').remove();
            else if (d.scambia) { const r = scambia(d.scambia); if (!r.ok) { msg.textContent = r.motivo; q('.k-grande').remove(); return; } suoni.brilla(); vibra([30, 30, 80]); const su = corpo.scrollTop; vedi('album'); corpo.scrollTop = su; grande(d.scambia); }
            else if (d.tab) { vedi(d.tab); corpo.scrollTop = 0; }
            else if ('apri' in d) strappa();
            else if (d.gira) gira(Number(d.gira));
            else if ('tutte' in d) mano.forEach((x, i) => { if (!x.girata) setTimeout(() => { if (el.open && mano?.[i] === x && !x.girata) gira(i); }, i * 220); });
            else if (d.versione) { versione = d.versione; vediAlbum(); corpo.scrollTop = 0; q(`[data-versione=${versione}]`).focus({ preventScroll: true }); }
            else if (d.carta) grande(d.carta);
            else if (d.doppia) { if (!scelte.delete(d.doppia)) scelte.add(d.doppia); b.setAttribute('aria-pressed', String(scelte.has(d.doppia))); conto(); }
            else if ('vendi' in d) { const { mie } = PesciStore.leggi().carte, testo = venduto(vendi(Object.fromEntries([...scelte].map((k) => [k, mie[k] - 1])), giorno)); vedi('doppioni', testo); corpo.scrollTop = 0; }
            else if (d.una) { const testo = venduto(vendi({ [d.una]: 1 }, giorno)), su = corpo.scrollTop; vedi('album', testo); corpo.scrollTop = su; grande(d.una, testo); }
        };
        vedi('bustine');
        q('.btn[data-apri]').focus({ preventScroll: true });
    }

    const pezzi = { usaDati(x) { dati = x; }, carta, riempi, doppioni, valida, baratta, nome: (k) => { const { p, v } = leggi(k); return `${p.nome}${v === 'n' ? '' : ` ${VERSIONI[v].toLowerCase()}`}`; } }; // per lo scambio

    return { apri, pezzi, motore: { usaDati(x) { dati = x; }, estrai, apriBustina, scambia, vendi, prezzo, elenco }, get aperto() { return aperto; } };
})();
