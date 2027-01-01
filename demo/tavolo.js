'use strict';
/* Il tavolo della cirulla, alla Stazione: Tavolo.apri(). Le regole stanno in cirulla.js, le stanze fra amici in amici.js e rete.js.
   Contro il computer si può puntare: le monete (solo del gioco) si pagano all'inizio e chi vince prende il doppio; la partita resta salvata, si riprende da dove si era.
   Fra amici non si punta. L'Host tiene la partita e manda a ognuno solo quello che può vedere; se qualcuno se ne va, al suo posto gioca il computer. */
const Tavolo = (() => {
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const MEMORIA = 'five2go-cirulla';
    const RIVALI = [
        { id: 'bambino', nome: 'Il bambino', volto: 'volto-bambino', come: 'Sta imparando', posta: 5 },
        { id: 'bottegaia', nome: 'La bottegaia', volto: 'volto-bottegaia', come: 'Guarda bene il tavolo', posta: 15 },
        { id: 'oste', nome: 'L\'oste', volto: 'volto-oste', come: 'Ci gioca da una vita', posta: 30 }
    ];
    const SEMI = ['♦', '♥', '♣', '♠'], NOMI_SEMI = ['quadri', 'cuori', 'fiori', 'picche'], FIGURE = { 8: 'J', 9: 'Q', 10: 'K' };
    const NOMI = { 1: 'Asso', 8: 'Fante', 9: 'Donna', 10: 'Re' };
    const segno = (v) => (v === 1 ? 'A' : FIGURE[v] ?? v);
    const nomeCarta = (id) => `${NOMI[Cirulla.valore(id)] ?? Cirulla.valore(id)} di ${NOMI_SEMI[Cirulla.seme(id)]}`;
    const corta = (c) => `<span class="cr-corta" data-rosso="${Cirulla.seme(c.id) < 2}">${segno(Cirulla.valore(c.id))}${SEMI[Cirulla.seme(c.id)]}</span>`;
    let aperto = false, partita = null; // partita: per le prove

    /* ── Il mazzo genovese: semi francesi, figure doppie allo specchio, disegnate qui ── */
    const DISEGNI = [
        ['....#....', '...###...', '..#####..', '.#######.', '#########', '.#######.', '..#####..', '...###...', '....#....'],
        ['.##...##.', '####.####', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
        ['...###...', '..#####..', '..#####..', '.#.###.#.', '#########', '#########', '.##.#.##.', '....#....', '...###...'],
        ['....#....', '...###...', '..#####..', '.#######.', '#########', '#########', '.##.#.##.', '....#....', '...###...']
    ];
    const ROSSO = '#c23a2b', NERO = '#26313b';
    const POSTI = { 1: [[20, 27]], 2: [[20, 14], [20, 40]], 3: [[20, 11], [20, 27], [20, 43]], 4: [[12, 14], [28, 14], [12, 40], [28, 40]], 5: [[12, 14], [28, 14], [20, 27], [12, 40], [28, 40]], 6: [[12, 12], [28, 12], [12, 27], [28, 27], [12, 42], [28, 42]], 7: [[12, 12], [28, 12], [20, 19], [12, 27], [28, 27], [12, 42], [28, 42]] };
    const fatte = {};
    const immagine = (id) => fatte[id] ??= (() => {
        const t = Object.assign(document.createElement('canvas'), { width: 40, height: 54 }), c = t.getContext('2d'), s = Cirulla.seme(id), v = Cirulla.valore(id), col = s < 2 ? ROSSO : NERO;
        const r = (x, y, w, h, k) => { c.fillStyle = k; c.fillRect(x, y, w, h); };
        const pip = (x, y, grande = 1, giu = false) => DISEGNI[s].forEach((riga, j) => [...riga].forEach((p, i) => { if (p === '#') r(x + (i - 4) * grande - Math.floor(grande / 2), y + ((giu ? 8 - j : j) - 4) * grande - Math.floor(grande / 2), grande, grande, col); }));
        if (v === 1) { pip(20, 27, 3); return t; }
        if (v <= 7) { for (const [x, y] of POSTI[v]) pip(x, y, 1, y > 30); return t; }
        // Mezza figura, poi la stessa capovolta sotto.
        const [veste, manica, oro] = [['#c23a2b', '#e9c46a', '#f7dd94'], ['#a8322a', '#2f6675', '#f7dd94'], ['#2f6675', '#e9c46a', '#f7dd94'], ['#34506b', '#c23a2b', '#f7dd94']][s];
        const pelle = '#f3c9a0', capelli = ['#8a5a2b', '#5d3a24', '#d99a1e', '#3b2a20'][s];
        const mezza = () => {
            r(8, 19, 24, 8, NERO); r(9, 20, 22, 7, veste); // spalle
            r(9, 20, 4, 7, manica); r(27, 20, 4, 7, manica); r(18, 20, 4, 7, oro); for (let y = 21; y < 27; y += 2) r(19, y, 2, 1, veste);
            r(14, 7, 12, 13, NERO); r(15, 8, 10, 11, pelle); // viso
            r(17, 12, 2, 2, NERO); r(22, 12, 2, 2, NERO); r(18, 16, 4, 1, ROSSO); r(16, 14, 1, 1, '#e79a80'); r(24, 14, 1, 1, '#e79a80');
            if (v === 10) { r(14, 15, 12, 5, capelli); r(18, 16, 4, 1, ROSSO); r(13, 9, 2, 8, capelli); r(25, 9, 2, 8, capelli); r(13, 4, 14, 5, NERO); r(14, 5, 12, 3, '#e9c46a'); for (const x of [14, 19, 24]) { r(x, 2, 2, 4, '#e9c46a'); r(x, 1, 2, 1, ROSSO); } r(29, 8, 2, 14, oro); r(27, 11, 6, 2, oro); }
            else if (v === 9) { r(12, 8, 3, 13, capelli); r(25, 8, 3, 13, capelli); r(14, 5, 12, 4, capelli); r(15, 3, 10, 3, '#e9c46a'); r(17, 2, 2, 1, '#e9c46a'); r(21, 2, 2, 1, '#e9c46a'); r(16, 20, 8, 1, '#ffffff'); r(30, 13, 3, 3, ROSSO); r(31, 16, 1, 5, '#3f9268'); }
            else { r(13, 9, 2, 7, capelli); r(25, 9, 2, 7, capelli); r(12, 4, 16, 5, NERO); r(13, 5, 14, 3, veste); r(24, 1, 5, 5, manica); r(25, 0, 3, 3, oro); r(9, 6, 2, 15, '#8a5a2b'); r(8, 3, 4, 4, '#b8c4cc'); }
        };
        mezza();
        c.save(); c.translate(40, 54); c.rotate(Math.PI); mezza(); c.restore();
        r(8, 26, 24, 2, oro);
        return t;
    })();
    /** Una carta sul tavolo. `tasto`: si può toccare. */
    const carta = (c, { tasto = false, classe = '' } = {}) => {
        const s = Cirulla.seme(c.id), v = Cirulla.valore(c.id), matta = c.id === Cirulla.MATTA, dentro = `<canvas data-cr="${c.id}" aria-hidden="true"></canvas><b>${segno(v)}<i>${SEMI[s]}</i></b><b class="giu">${segno(v)}<i>${SEMI[s]}</i></b>${matta ? `<em>${c.v === 7 ? 'Matta' : `Vale ${segno(c.v)}`}</em>` : ''}`;
        const nome = `${nomeCarta(c.id)}${matta ? `, la matta${c.v === 7 ? '' : `, vale ${c.v}`}` : ''}`, cl = `cr-carta ${classe}`;
        return tasto ? `<button class="${cl}" data-id="${c.id}" data-rosso="${s < 2}" aria-label="${nome}">${dentro}</button>` : `<span class="${cl}" data-id="${c.id}" data-rosso="${s < 2}" role="img" aria-label="${nome}">${dentro}</span>`;
    };
    const dipingi = (dove) => dove.querySelectorAll('canvas[data-cr]').forEach((t) => { const m = immagine(Number(t.dataset.cr)); t.width = m.width; t.height = m.height; t.getContext('2d').drawImage(m, 0, 0); });

    /* ── Partita salvata contro il computer: { rivale, posta, s, uscite } ── */
    const leggi = () => { try { const x = JSON.parse(localStorage.getItem(MEMORIA)); return x?.s?.mani?.length === 2 && RIVALI[x.rivale] ? x : null; } catch { return null; } };
    const salva = (x) => { try { if (x) localStorage.setItem(MEMORIA, JSON.stringify(x)); else localStorage.removeItem(MEMORIA); } catch { /* vale fino alla chiusura */ } };

    /** Chi fa girare la partita (da soli o da Host). `bravure[g]`: null = persona, altrimenti quanto è bravo il computer. */
    const regista = ({ s, uscite = [], bravure, suNovita }) => {
        const viste = new Set(uscite.length ? uscite : s.fatto.tavola?.map((c) => c.id));
        let ferma = false, pausa = null;
        const nota = () => { const f = s.fatto; if (f.che === 'smazza') { viste.clear(); f.tavola.forEach((c) => viste.add(c.id)); } else if (f.che === 'gioca') viste.add(f.carta.id); };
        const novita = () => { nota(); suNovita(); tocca(); };
        const tocca = () => {
            clearTimeout(pausa);
            if (ferma || s.fase !== 'gioca' || bravure[s.turno] === null) return;
            pausa = setTimeout(() => { const g = s.turno, m = Cirulla.pensa(Cirulla.vista(s, g), bravure[g], [...viste]); fai(g, m); }, s.fatto.che === 'gioca' ? (s.fatto.scopa ? 2500 : 1900) : s.fatto.che === 'bussa' ? 2300 : 1700); // il tempo di vedere la mossa di prima
        };
        const fai = (g, m) => { const ok = m?.che === 'bussa' ? Cirulla.bussa(s, g, m.v ?? null) : m?.che === 'gioca' && Cirulla.gioca(s, g, m.id, m.prese); if (ok) novita(); return ok; };
        return { s, fai, tocca, prossima() { if (Cirulla.prossima(s)) novita(); }, bravure, get uscite() { return [...viste]; }, pausa(si) { ferma = si; if (si) clearTimeout(pausa); else tocca(); }, smetti() { ferma = true; clearTimeout(pausa); } };
    };

    async function apri({ dove = document.body, chiusa = () => {}, suAmici = null, stanza = null } = {}) {
        if (aperto) return;
        aperto = true;
        const el = document.createElement('dialog');
        el.className = 'pesca slot cirulla';
        el.setAttribute('aria-label', 'Cirulla');
        el.innerHTML = '<p class="p-attendi">Mescolo le carte…</p>';
        dove.append(el);
        let r = null, tempi = [];
        const chiudi = () => { if (!aperto) return; aperto = false; partita = null; r?.smetti(); tempi.forEach(clearTimeout); stanza?.st.chiudi(); removeEventListener('hashchange', chiudi); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi);
        el.showModal();
        try { await Pesca.carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">Il tavolo è chiuso. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (!el.open) return;
        const { suoni, vibra } = Pesca, svelto = matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.innerHTML = `<div class="p-testa"><h2>Cirulla</h2><button data-regole>Regole</button><button data-audio></button><span class="m-monete" role="status"></span><button class="p-chiudi" aria-label="Lascia il tavolo">✕</button></div><div class="cr-campo"></div>`;
        const q = (x) => el.querySelector(x), campo = q('.cr-campo');
        const testata = () => { q('.m-monete').innerHTML = `<span aria-hidden="true">🪙</span> ${PesciStore.leggi().monete}<span hidden> monete</span>`; q('.m-monete').hidden = Boolean(stanza); const b = q('[data-audio]'); b.textContent = suoni.muto ? '🔇' : '🔊'; b.setAttribute('aria-label', suoni.muto ? 'Accendi i suoni' : 'Spegni i suoni'); };
        const racconta = (cosa) => document.dispatchEvent(new CustomEvent('villaggio', { detail: ['cirulla', cosa] }));

        /* ── Scelta dell'avversario ── */
        let rivale = 0, modo = 'veloce', gioco = null; // gioco: { rivale, posta } contro il computer
        const posta = () => RIVALI[rivale].posta * (modo === 'classica' ? 2 : 1);
        const menu = (testo = '') => {
            testata();
            const vecchia = leggi(), monete = PesciStore.leggi().monete;
            campo.innerHTML = `<div class="cr-menu"><div class="p-scheda">${testo ? `<p><b>${e(testo)}</b></p>` : ''}${vecchia ? `<h2>Hai una partita aperta</h2><p>Contro ${e(RIVALI[vecchia.rivale].nome.toLowerCase())}, ${vecchia.s.punti[0]} a ${vecchia.s.punti[1]}${vecchia.posta ? ` · in palio 🪙 ${vecchia.posta * 2}` : ''}</p><button class="btn" data-riprendi>Riprendi</button><button class="btn alt" data-abbandona>${vecchia.posta ? 'Abbandona e perdi la posta' : 'Abbandona'}</button>`
                : `<h2>Con chi giochi?</h2><div class="cr-rivali">${RIVALI.map((x, i) => `<button data-rivale="${i}" aria-pressed="${i === rivale}"><img src="assets/${x.volto}.png?v=365f208b" alt=""><b>${e(x.nome)}</b><small>${e(x.come)}</small></button>`).join('')}</div>
                <div class="am-modi" role="group" aria-label="Durata"><button data-modo="veloce" aria-pressed="${modo === 'veloce'}">Veloce<small>una smazzata</small></button><button data-modo="classica" aria-pressed="${modo === 'classica'}">Classica<small>a ${Cirulla.TRAGUARDO} punti</small></button></div>
                <button class="btn" data-gioca="${posta()}"${monete < posta() ? ' disabled' : ''}>Punta 🪙 ${posta()} · vinci ${posta() * 2}</button><button class="btn alt" data-gioca="0">Gioca senza puntare</button>${suAmici ? '<button class="btn alt" data-amici>🤝 Gioca con gli amici</button>' : ''}`}</div></div>`;
        };
        const inizia = (punta) => {
            if (punta) { const p = PesciStore.cambia((a) => (a.monete < punta ? { ok: false } : (a.monete -= punta, { ok: true }))); if (!p.ok) return menu('Non hai abbastanza monete.'); suoni.monete(); }
            racconta(`${modo} ${RIVALI[rivale].id}`);
            siedi({ rivale, posta: punta, s: Cirulla.nuova({ n: 2, modo }), uscite: [] });
        };
        const siedi = (x) => {
            gioco = { rivale: x.rivale, posta: x.posta };
            nomi = ['Tu', RIVALI[x.rivale].nome];
            const ricorda = () => salva(r.s.fase === 'fine' ? null : { ...gioco, s: r.s, uscite: r.uscite });
            r = regista({ s: x.s, uscite: x.uscite, bravure: [null, x.rivale], suNovita() { ricorda(); if (r.s.fase === 'fine') { paga(); Obiettivi.segna('cirulla'); } arriva(Cirulla.vista(r.s, 0)); } });
            partita = r;
            ricorda();
            tavolo();
            arriva(Cirulla.vista(r.s, 0));
            r.tocca();
        };
        /** Le monete entrano appena la partita è decisa, anche se si chiude prima di vedere il conto. */
        const paga = () => { const { vince } = r.s, p = gioco.posta; gioco.incasso = !p ? 0 : vince === 0 ? p * 2 : vince === -1 ? p : 0; if (gioco.incasso) PesciStore.premia({ monete: gioco.incasso }); };

        /* ── Il tavolo ── */
        let nomi = [], v = null, scelta = null, coda = [], occupato = false, avviso = '', inViaggio = false; // inViaggio: la mia mossa è partita per l'Host
        const nome = (g) => (g === v.io ? 'Tu' : nomi[g] ?? 'Giocatore'), minuscolo = (t) => (gioco ? t[0].toLowerCase() + t.slice(1) : t); // "Vince l'oste", ma i soprannomi restano com'è
        const nomeLato = (l) => (v.n === 4 ? (l === v.io % 2 ? 'Voi due' : 'Loro due') : nome(l));
        const mioLato = () => (v.n === 4 ? v.io % 2 : v.io);
        const tavolo = () => { testata(); coda = []; occupato = false; v = null; campo.innerHTML = `<div class="cr-gioco"><div class="cr-altri"></div><div class="cr-panno"><div class="cr-tavola" aria-label="Carte in tavola"></div><p class="cr-grido" hidden></p></div><p class="s-msg" role="status"></p><div class="cr-mano" aria-label="Le tue carte"></div><div class="cr-comandi"></div></div>`; };
        const dici = (t, tono = '') => { const m = q('.s-msg'); if (m) { m.textContent = t; m.dataset.tono = tono; } };
        const grida = (t) => { const g = q('.cr-grido'); g.textContent = t; g.hidden = false; g.style.animation = 'none'; void g.offsetWidth; g.style.animation = ''; };
        const punteggio = (l) => `${v.modo === 'classica' ? `<b>${v.punti[l]}</b> punti · ` : ''}${v.prese[l]} carte${v.scope[l] ? ` · <u>${v.scope[l]} ${v.scope[l] === 1 ? 'scopa' : 'scope'}</u>` : ''}`;
        const disegna = () => {
            const mioTurno = v.fase === 'gioca' && v.turno === v.io && !occupato;
            q('.cr-altri').innerHTML = v.altri.map((x, g) => (x ? `<div class="cr-altro${v.turno === g && v.fase === 'gioca' ? ' tocca' : ''}">${gioco ? `<img src="assets/${RIVALI[gioco.rivale].volto}.png?v=365f208b" alt="">` : ''}<div><b>${e(nome(g))}${v.n === 4 && g % 2 === v.io % 2 ? ' 🤝' : ''}</b><small>${v.n === 4 && g !== [0, 1, 2, 3].find((k) => k !== v.io && k % 2 === g % 2) ? 'in coppia' : punteggio(v.n === 4 ? g % 2 : g)}</small></div><span class="cr-dorsi" aria-label="${x.quante} carte in mano">${x.scoperte ? x.scoperte.map(corta).join('') : '<i></i>'.repeat(x.quante)}</span></div>` : '')).join('');
            q('.cr-tavola').innerHTML = v.tavola.map((c) => carta(c, { tasto: true })).join('') || `<p>${v.fase === 'gioca' ? 'Tavolo vuoto' : ''}</p>`;
            q('.cr-mano').innerHTML = v.mano.map((c) => carta(c, { tasto: true, classe: mioTurno ? '' : 'spenta' })).join('');
            q('.cr-gioco').dataset.tante = v.tavola.length > 8 ? 'si' : v.tavola.length > 5 ? '' : 'poche';
            comandi();
            dipingi(campo);
        };
        const TIPI = { uguale: 'carta uguale', somma: 'somma', quindici: 'fa 15', asso: 'l\'asso prende tutto' };
        const comandi = () => {
            const mioTurno = v.fase === 'gioca' && v.turno === v.io && !occupato, c = mioTurno && v.mano.find((x) => x.id === scelta), modi = c ? Cirulla.modi(c, v.tavola) : [];
            const di = q('.cr-comandi'), io = `<p class="cr-io">${v.n === 4 ? 'Voi due' : 'Tu'}: ${punteggio(mioLato())} · nel mazzo ${v.mazzo}</p>`;
            el.querySelectorAll('.cr-mano [data-id]').forEach((b) => b.classList.toggle('scelta', Boolean(c) && Number(b.dataset.id) === c.id));
            const unica = modi.length === 1 ? modi[0].prese : [];
            el.querySelectorAll('.cr-tavola [data-id]').forEach((b) => { const id = Number(b.dataset.id); b.classList.toggle('presa', unica.includes(id)); b.classList.toggle('forse', modi.length > 1 && modi.some((m) => m.prese.includes(id))); });
            const bussa = mioTurno && v.bussate.length ? `<div class="cr-bussa"><b>${v.bussate[0].punti === 3 ? 'Meno di dieci' : 'Tre uguali'}: puoi bussare! +${v.bussate[0].punti}</b>${v.bussate.length > 1 ? `<span>La matta vale ${v.bussate.map((x) => `<button data-bussa="${x.v}">${segno(x.v)}</button>`).join('')}</span>` : `<button data-bussa="${v.bussate[0].v ?? ''}">✊ Bussa</button>`}</div>` : '';
            di.innerHTML = `${bussa}<div class="cr-modi">${modi.map((m, i) => `<button class="s-gira" data-modo-presa="${i}">${m.prese.length ? `Prendi ${m.tipo === 'asso' ? 'tutto' : m.prese.map((id) => corta({ id })).join('')}<small>${TIPI[m.tipo]}${m.prese.length === v.tavola.length ? ' · scopa!' : ''}</small>` : `Posa ${corta(c)}<small>non prende niente</small>`}</button>`).join('')}</div>${io}`;
            if (mioTurno && !c) dici(v.bussate.length ? 'Tocca a te: bussa prima di giocare!' : 'Tocca a te: scegli una carta', 'buono');
            else if (modi.length > 1) dici('Scegli come prendere');
            else if (!mioTurno && !occupato && v.fase === 'gioca') dici(avviso || `Tocca a ${minuscolo(nome(v.turno))}…`);
            if (c) dici(modi.length > 1 ? 'Scegli come prendere' : modi[0].prese.length ? 'Le carte illuminate sono tue' : 'Questa carta resta in tavola');
        };
        const dopo = (ms, f) => { const t = setTimeout(() => { tempi = tempi.filter((x) => x !== t); if (el.open) f(); }, svelto ? ms * 0.6 : ms); tempi.push(t); };
        /** Una novità alla volta: prima si vede la mossa, poi il tavolo com'è adesso. */
        const arriva = (nuova) => { coda.push(nuova); if (!occupato || inViaggio) { inViaggio = false; avanti(); } };
        const avanti = () => {
            const x = coda.shift();
            if (!x) { occupato = false; if (v?.fase === 'gioca') disegna(); return; }
            occupato = true; scelta = null;
            const f = x.fatto, prima = v;
            const fine = (ms) => { v = x; disegna(); dopo(ms, () => (x.fase === 'gioca' ? avanti() : conto())); };
            if (!prima || f.che === 'smazza') {
                v = { ...x, tavola: f.tavola ?? x.tavola };
                if (f.che !== 'smazza') return fine(0);
                disegna(); suoni.carta();
                dici(v.mazziere === v.io ? 'Dai tu le carte' : `Dà le carte ${minuscolo(nome(v.mazziere))}`);
                if (!f.scope) return fine(700);
                grida(f.scope === 2 ? 'Trenta!' : 'Quindici!'); suoni.preso();
                dici(`In tavola c'è ${f.scope === 2 ? '30' : '15'}: ${f.scope === 1 ? 'una scopa' : 'due scope'} ${f.chi === v.io ? 'a te' : `a ${minuscolo(nome(f.chi))}`}`, 'buono');
                return dopo(1700, () => fine(300));
            }
            if (f.che === 'bussa') {
                v = x; disegna(); grida(`Bussa! +${f.punti}`); suoni.preso(); vibra([50, 50, 50]);
                dici(f.chi === v.io ? 'Hai bussato: ora le tue carte sono scoperte' : `${nome(f.chi)} bussa e scopre le carte`, f.chi === v.io ? 'buono' : 'rosso');
                return dopo(1500, avanti);
            }
            // Una carta giocata: la si vede scendere, con quello che prende.
            const mano = f.chi === x.io ? prima.mano.filter((c) => c.id !== f.carta.id) : prima.mano;
            v = { ...prima, mano, turno: f.chi, bussate: [], altri: prima.altri.map((a, g) => (g === f.chi && a ? { quante: a.quante - 1, scoperte: a.scoperte?.filter((c) => c.id !== f.carta.id) ?? null } : a)) };
            disegna();
            const t = q('.cr-tavola');
            if (!prima.tavola.length) t.innerHTML = '';
            t.insertAdjacentHTML('beforeend', carta(f.carta, { classe: f.prese.length ? 'calata prende' : 'calata' }));
            dipingi(t);
            for (const id of f.prese) t.querySelector(`[data-id="${id}"]`)?.classList.add('presa');
            suoni.carta();
            const chi = f.chi === x.io ? 'Prendi' : `${nome(f.chi)} prende`;
            dici(f.prese.length ? `${chi}: ${TIPI[f.tipo]}` : f.chi === x.io ? 'Carta in tavola' : `${nome(f.chi)} posa ${nomeCarta(f.carta.id)}`);
            if (f.scopa) { grida('Scopa!'); suoni.preso(); vibra([40, 40, 90]); }
            dopo(f.scopa ? 1500 : f.prese.length ? 1100 : 600, () => { if (f.prese.length) { suoni.monete(); } fine(f.nuove ? 500 : 150); });
        };

        /* ── Conto di fine smazzata ── */
        const conto = () => {
            occupato = false;
            const c = v.conto, lati = v.punti.map((_, i) => i), finita = v.fase === 'fine', io = mioLato(), vinta = v.vince === io;
            if (finita) { if (vinta) { suoni.preso(); vibra([60, 40, 120]); } else if (v.vince !== -1) suoni.perso(); racconta(vinta ? 'vinta' : v.vince === -1 ? 'pari' : 'persa'); }
            testata();
            const riga = (titolo, valori, extra = '') => `<tr${extra}><th>${titolo}</th>${valori.map((x) => `<td>${x}</td>`).join('')}</tr>`;
            q('.cr-conto')?.remove();
            campo.insertAdjacentHTML('beforeend', `<div class="cr-conto"><div class="p-scheda"><h2>${finita ? (v.vince === -1 ? 'Pari!' : vinta ? '🏆 Hai vinto!' : `Vince ${e(minuscolo(nomeLato(v.vince)))}`) : `Fine smazzata ${v.giro}`}</h2>${c.cappotto ? '<p><b>Cappotto: tutti i denari!</b></p>' : ''}${gioco?.incasso && finita ? `<p><b>+${gioco.incasso} 🪙</b>${v.vince === -1 ? ' la posta torna a te' : ''}</p>` : ''}
                <table><tr><th></th>${lati.map((l) => `<th>${e(nomeLato(l))}</th>`).join('')}</tr>${c.voci.map((x) => riga(x.nome, lati.map((l) => (x.punti[l] ? `<b>+${x.punti[l]}</b>` : '–') + (x.dettagli ? ` <small>(${x.dettagli[l] || '–'})</small>` : '')))).join('')}${riga('Smazzata', c.totale.map((x) => `<b>${x}</b>`), ' class="cr-totale"')}${v.modo === 'classica' ? riga('Partita', v.punti.map((x) => `<b>${x}</b>`), ' class="cr-totale"') : ''}</table>
                ${finita ? (stanza ? (r ? '<button class="btn" data-ancora>Un\'altra partita</button>' : `<p>Se ${e(nome(0))} ne inizia un'altra, sei già al tavolo.</p>`) : '<button class="btn" data-menu>Gioca ancora</button>') : r ? '<button class="btn" data-prossima>Prossima smazzata</button>' : `<p>${e(nome(0))} dà le carte fra poco…</p>`}<button class="btn alt" data-via>Lascia il tavolo</button></div></div>`);
            q('.cr-conto .btn').focus({ preventScroll: true });
            if (coda.length) { q('.cr-conto').remove(); avanti(); }
        };

        /* ── Fra amici ── */
        const siediInRete = () => {
            const { st, posti } = stanza;
            nomi = stanza.nomi.map((x) => Calendario.nomi.scritto(Array.isArray(x) ? x : []));
            const viaggio = (g) => { const p = posti[g - 1]; if (r.bravure[g] === null) st.invia({ k: 'vista', v: Cirulla.vista(r.s, g), nomi }, p); };
            const aTutti = () => { for (let g = 1; g < nomi.length; g++) viaggio(g); arriva(Cirulla.vista(r.s, 0)); };
            const nuova = () => { r?.smetti(); r = partita = regista({ s: Cirulla.nuova({ n: nomi.length, modo: stanza.modo }), bravure: r?.bravure ?? nomi.map(() => null), suNovita: aTutti }); aTutti(); r.tocca(); };
            const fine = (testo) => { r?.smetti(); tempi.forEach(clearTimeout); coda = []; campo.innerHTML = `<div class="cr-menu"><div class="p-scheda"><h2>${e(testo)}</h2><button class="btn" data-via>Chiudi</button></div></div>`; };
            tavolo();
            if (!st.host) {
                st.affida({
                    messaggio(m) { if (m.k !== 'vista' || !buona(m.v)) return; nomi = (Array.isArray(m.nomi) ? m.nomi : []).slice(0, 4).map((x) => String(x).slice(0, 40)); if (m.v.fase === 'gioca') q('.cr-conto:not(.cr-regole)')?.remove(); if (JSON.stringify(m.v) !== ultima) { ultima = JSON.stringify(m.v); arriva(m.v); } },
                    manca() { avviso = 'La linea è lenta: aspetto…'; dici(avviso, 'rosso'); }, torna() { avviso = ''; if (v && !occupato) disegna(); st.invia({ k: 'rivedi' }); },
                    fine: (motivo) => fine(motivo === 'perso' ? 'La linea si è persa.' : `${nomi[0] ?? 'Chi ha creato la stanza'} ha chiuso il tavolo.`)
                });
                st.invia({ k: 'rivedi' });
                return;
            }
            const posto = (p) => posti.indexOf(p) + 1;
            nuova();
            st.affida({
                messaggio(m, p) { const g = posto(p); if (!g) return; if (m.k === 'mossa' && m.m && typeof m.m === 'object') { if (!r.fai(g, m.m)) viaggio(g); } else if (m.k === 'rivedi') viaggio(g); },
                manca(p) { avviso = `Aspetto ${nomi[posto(p)]}…`; if (!occupato && v.turno === posto(p)) dici(avviso, 'rosso'); }, torna(p) { avviso = ''; viaggio(posto(p)); if (!occupato && v.fase === 'gioca') disegna(); },
                esce(p) { const g = posto(p); avviso = ''; nomi[g] = `🤖 ${nomi[g]}`; r.bravure[g] = 1; for (let k = 1; k < nomi.length; k++) viaggio(k); if (!occupato && v.fase === 'gioca') disegna(); dici(`${nomi[g].slice(3)} ha lasciato il tavolo: gioca il computer`, 'rosso'); r.tocca(); }
            });
            stanza.nuova = nuova;
        };
        let ultima = '';
        /** Quello che manda l'Host deve avere la forma giusta, o si ignora. */
        const buona = (x) => { const c = (y) => Array.isArray(y) && y.length <= 40 && y.every((k) => k && Number.isInteger(k.id) && k.id >= 0 && k.id < 40 && Number.isInteger(k.v) && k.v > 0 && k.v < 11), num = (y) => Array.isArray(y) && y.length <= 4 && y.every(Number.isInteger); return Boolean(x && [2, 3, 4].includes(x.n) && Number.isInteger(x.io) && x.io > 0 && x.io < x.n && Number.isInteger(x.turno) && Number.isInteger(x.mazzo) && Number.isInteger(x.giro) && c(x.tavola) && c(x.mano) && num(x.punti) && num(x.prese) && num(x.scope) && Array.isArray(x.altri) && x.altri.length === x.n && x.altri.every((a) => a === null || (Number.isInteger(a.quante) && a.quante >= 0 && a.quante < 4 && (a.scoperte === null || c(a.scoperte)))) && Array.isArray(x.bussate) && x.bussate.every((b) => b && Number.isInteger(b.punti) && (b.v === null || Number.isInteger(b.v))) && ['smazza', 'bussa', 'gioca'].includes(x.fatto?.che) && (x.fatto.che !== 'gioca' || (c([x.fatto.carta]) && Array.isArray(x.fatto.prese) && x.fatto.prese.every(Number.isInteger) && Object.hasOwn(TIPI, x.fatto.tipo === 'posa' ? 'somma' : x.fatto.tipo))) && (x.fatto.che !== 'bussa' || Number.isInteger(x.fatto.punti)) && (x.fatto.che !== 'smazza' || c(x.fatto.tavola)) && (x.conto === null || (Array.isArray(x.conto?.voci) && num(x.conto.totale) && x.conto.voci.every((y) => typeof y.nome === 'string' && /^[\w ]{1,30}$/.test(y.nome) && num(y.punti) && (y.dettagli === undefined || num(y.dettagli)))))); };
        /** Una mossa mia: qui se la partita è su questo telefono, altrimenti la decide l'Host. */
        const muovi = (m) => { if (occupato) return; scelta = null; if (r) r.fai(v.io, m); else { occupato = inViaggio = true; q('.cr-comandi').innerHTML = ''; dici('…'); stanza.st.invia({ k: 'mossa', m }); dopo(4000, () => { if (inViaggio) { occupato = inViaggio = false; stanza.st.invia({ k: 'rivedi' }); disegna(); } }); } };

        const regole = () => {
            if (q('.cr-regole')) return q('.cr-regole').remove();
            campo.insertAdjacentHTML('beforeend', `<div class="cr-conto cr-regole"><div class="p-scheda"><h2>Come si gioca</h2><ul class="l-regole">
                <li><i>🃏</i><span>Tre carte a testa, quattro in tavola. Fante vale 8, Donna 9, Re 10.</span></li>
                <li><i>🫳</i><span>Prendi una carta <b>uguale</b>, una <b>somma</b> uguale alla tua, o quello che con la tua fa <b>15</b>. Se puoi prendere, devi.</span></li>
                <li><i>🅰️</i><span>L'<b>asso</b> prende tutto${Cirulla.VARIANTI.assoPrendeSempre ? '' : ', se in tavola non c\'è già un asso'}.</span></li>
                <li><i>🧹</i><span><b>Scopa:</b> svuoti il tavolo, 1 punto. Non vale con l'ultima carta della smazzata.</span></li>
                <li><i>✊</i><span><b>Bussa</b> prima di giocare: tre carte che sommano meno di 10 valgono 3 punti, tre uguali 10. Poi restano scoperte.</span></li>
                <li><i>🎭</i><span>La <b>matta</b> è il 7 di cuori: per bussare vale quello che vuoi.</span></li>
                <li><i>1️⃣</i><span>1 punto a chi ha più <b>carte</b>, più <b>quadri</b> (i denari), il <b>7 di quadri</b> e la <b>primiera</b> migliore.</span></li>
                <li><i>👑</i><span><b>Grande</b>, 5 punti: Fante, Donna e Re di quadri. <b>Piccola</b>, almeno 3: Asso, 2 e 3 di quadri, più 1 per ogni carta di fila fino al 7.</span></li>
                <li><i>🏁</i><span>Classica: vince chi arriva a ${Cirulla.TRAGUARDO}. Con <b>tutti i quadri</b> si vince subito.</span></li></ul><button class="btn" data-regole>Ho capito</button></div></div>`);
        };
        el.addEventListener('cancel', (ev) => { if (q('.cr-regole')) { ev.preventDefault(); q('.cr-regole').remove(); } });
        el.onclick = ({ target }) => {
            const b = target.closest('button'), d = b?.dataset;
            if (!b) return;
            suoni.sveglia();
            if (b.matches('.p-chiudi') || 'via' in d) chiudi();
            else if ('audio' in d) { suoni.cambia(); suoni.sveglia(); testata(); }
            else if ('regole' in d) regole();
            else if ('amici' in d) { chiudi(); suAmici(); }
            else if (d.rivale) { rivale = Number(d.rivale); menu(); q(`[data-rivale="${rivale}"]`).focus({ preventScroll: true }); }
            else if (d.modo) { modo = d.modo; menu(); q(`[data-modo=${modo}]`).focus({ preventScroll: true }); }
            else if (d.gioca) inizia(Number(d.gioca));
            else if ('riprendi' in d) siedi(leggi());
            else if ('abbandona' in d) { salva(null); menu(); }
            else if ('menu' in d) { r = partita = null; menu(); }
            else if ('prossima' in d) { q('.cr-conto').remove(); r.prossima(); }
            else if ('ancora' in d) { q('.cr-conto').remove(); stanza.nuova(); }
            else if ('bussa' in d) muovi({ che: 'bussa', v: d.bussa === '' ? null : Number(d.bussa) });
            else if (d.modoPresa) { const c = v.mano.find((x) => x.id === scelta); if (c) muovi({ che: 'gioca', id: c.id, prese: Cirulla.modi(c, v.tavola)[Number(d.modoPresa)].prese }); }
            else if (b.closest('.cr-mano') && v?.turno === v?.io && v.fase === 'gioca' && !occupato) { const id = Number(d.id); scelta = scelta === id ? null : id; suoni.carta(); comandi(); }
            else if (b.closest('.cr-tavola') && scelta !== null && !occupato) { // toccare una carta illuminata vale come il pulsante, se non ci sono dubbi
                const c = v.mano.find((x) => x.id === scelta), buoni = Cirulla.modi(c, v.tavola).filter((m) => m.prese.includes(Number(d.id)));
                if (buoni.length === 1) muovi({ che: 'gioca', id: c.id, prese: buoni[0].prese });
            }
        };
        if (stanza) siediInRete(); else menu();
    }

    return { apri, immagine, get aperto() { return aperto; }, get partita() { return partita; } };
})();
