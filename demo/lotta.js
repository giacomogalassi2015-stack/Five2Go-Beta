'use strict';
/* Duello fra pesci, dentro le Attrazioni: Lotta.apri('riomaggiore'). Qui c'è lo schermo: le regole stanno in duello.js.
   Un dito sul mare porta il pesce a galla, a mezz'acqua o sul fondo; i pulsanti lanciano le mosse (ritoccare a tempo = affondo); 🌊 è la contro-onda.
   Con `amico` (amici.js) dall'altra parte c'è una persona: l'Host fa girare il duello, l'altro telefono manda i comandi e mostra lo stato che riceve.
   Dopo una vittoria chi ha livello, peso e posto giusti può evolversi (regole in pesciStore.js, strade in pesci.json). */
const Lotta = (() => {
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const caso = (lista) => lista[Math.floor(Math.random() * lista.length)];
    const fra = (a, b) => a + Math.random() * (b - a);
    const stringi = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const VISTA = 'five2go-lotta-vista'; // le istruzioni sono aperte solo la prima volta
    const SCURO = '#2b1f33';

    let dati = null, aperta = false, partita = null;

    const PAROLE = {
        veleno: ['Veleno!', 'è avvelenato'], stordisce: ['Stordito!', 'ha la testa che gira'], rallenta: ['Lento…', 'si muove più piano'], indebolisce: ['Attacco ▼', 'perde forza'], scopre: ['Difesa ▼', 'abbassa la guardia'],
        acceca: ['Non vede!', 'non vede più i colpi'], corazza: ['Difesa ▲', 'si corazza'], grinta: ['Attacco ▲', 'si carica'], sprint: ['Veloce ▲', 'è un lampo']
    };

    /* ── Talenti: li usano la lotta e lo Zaino ── */
    const talenti = {
        icone: (p) => p.talenti.map((x) => `<span class="z-talento" title="${e(dati.talenti[x].testo)}">${dati.talenti[x].icona} ${e(dati.talenti[x].nome)}</span>`).join(''),
        /** Le tre carte fra cui scegliere; '' se non c'è niente da imparare. */
        scelta(p) {
            const tre = PesciStore.offertaTalenti(p);
            return tre ? `<div class="l-talenti">${tre.map((x) => `<button data-talento="${x}" data-di="${e(p.uid)}"><i aria-hidden="true">${dati.talenti[x].icona}</i><b>${e(dati.talenti[x].nome)}</b><small>${e(dati.talenti[x].testo)}</small></button>`).join('')}</div>` : '';
        },
        usaDati(x) { dati = x; }
    };

    /* ── Evoluzione: la usano la lotta e lo Zaino (con la Pietra) ── */
    const STATISTICHE = [['ps', 'PS'], ['att', 'Attacco'], ['dif', 'Difesa'], ['vel', 'Velocità']];
    const evoluzione = {
        /** Le due sagome si alternano in `m`, sempre più in fretta. */
        async alterna(m, prima, dopo) {
            const a = [Pesca.figura(prima, true), Pesca.figura(dopo, true)], quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
            for (let i = 0; i < (quieto ? 2 : 13) && m.isConnected; i++) {
                m.innerHTML = a[i % 2]; Pesca.riempiFigure(m);
                m.style.setProperty('--luce', i / 13);
                Pesca.suoni.mulinello();
                await new Promise((r) => { setTimeout(r, 420 - i * 28); });
            }
        },
        evolvi(uid, borgo, pietra) {
            const r = PesciStore.evolvi(uid, borgo, pietra);
            if (!r.ok) return r;
            Pesca.registra(r.dopo, r.pesce.peso, r.pesce.borgoCattura);
            Pesca.suoni.preso(); Pesca.vibra([60, 40, 60, 40, 160]);
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['evoluzione', r.dopo.nome] }));
            return r;
        },
        /** Com'è diventato, da mettere in una scheda. */
        nuovaForma(r) {
            const nuove = r.dopo.mosse.filter((x) => !r.prima.mosse.some((y) => y.nome === x.nome));
            return `<div class="l-muta fatta">${Pesca.figura(r.dopo, false, r.pesce.borgoCattura)}</div><b class="p-nuovo">✨ Evoluzione!</b><h2>${e(r.dopo.nome)}</h2><p>${Pesca.stelle(r.dopo)} <span class="z-tipo" data-tipo="${e(r.dopo.tipo)}">${e(r.dopo.tipo)}</span></p><p>${e(r.dopo.nota)}</p>
                <p class="p-dove">${STATISTICHE.map(([k, n]) => `${n} ${r.a[k] >= r.da[k] ? '+' : ''}${r.a[k] - r.da[k]}`).join(' · ')}</p>${nuove.length ? `<p>Mosse nuove: <b>${nuove.map((x) => e(x.nome)).join(', ')}</b></p>` : ''}`;
        }
    };

    async function apri(borgo, { dove = document.body, chiusa = () => {}, suSpiaggia = () => {}, gara = null, amico = null, suAmici = null } = {}) {
        if (aperta) return;
        aperta = true;
        const el = document.createElement('dialog'), fine = new AbortController();
        el.className = 'pesca lotta';
        el.setAttribute('aria-label', 'Sfida Allenatore');
        el.innerHTML = '<p class="p-attendi">Arriva l\'allenatore…</p>';
        dove.append(el);
        const { suoni, vibra } = Pesca;
        const chiudi = () => { if (fine.signal.aborted) return; fine.abort(); aperta = false; partita = null; suoni.dormi(); el.remove(); amico?.st.chiudi(); if (gara?.inCorso) { gara.inCorso = false; gara.fine(false); } chiusa(); };
        el.addEventListener('close', chiudi);
        const ascolta = (chi, nome, f, opzioni) => chi.addEventListener(nome, f, { signal: fine.signal, ...opzioni });
        ascolta(window, 'hashchange', chiudi);
        el.showModal();
        try { dati = await Pesca.carica(); Duello.usaDati(dati); } catch (errore) {
            console.error(errore);
            if (fine.signal.aborted) return;
            el.innerHTML = '<p class="p-attendi">L\'allenatore non risponde. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (fine.signal.aborted) return;

        const CORRENTI = dati.mare.correnti;
        el.innerHTML = `<div class="p-testa"><h2></h2><button class="l-suono"></button><button class="p-chiudi" aria-label="Chiudi la sfida">✕</button></div><div class="l-campo"></div>`;
        const q = (s) => el.querySelector(s), campo = q('.l-campo'), audio = q('.l-suono');
        const mostraAudio = () => { audio.textContent = suoni.muto ? '🔇' : '🔊'; audio.setAttribute('aria-label', suoni.muto ? 'Attiva i suoni' : 'Togli i suoni'); };
        mostraAudio();
        const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const carta = (html) => { campo.innerHTML = `<div class="l-carta"><div class="p-scheda">${html}</div></div>`; Pesca.riempiFigure(campo); campo.querySelector('.btn')?.focus({ preventScroll: true }); };
        const immagine = (nome) => Object.assign(new Image(), { src: `assets/${nome}.png?v=f4cf9786` }), fondo = immagine('fondale');
        let chi, regione, allenatore, paese;
        /** Chi si sfida: nei tornei cambia a ogni turno. */
        const vaiDa = (b) => {
            borgo = b;
            [chi, regione, paese] = [dati.allenatori[b], dati.regioni[b], immagine(`pesca-${b}`)];
            allenatore = `<i class="l-allenatore" style="--n:${Object.keys(dati.regioni).indexOf(b)}" aria-hidden="true"></i>`;
            if (amico) chi = { nome: amico.nome };
            q('.p-testa h2').innerHTML = `⚔️ ${e(chi.nome)} <small>${e(regione.nome)}</small>`;
        };
        vaiDa(borgo);
        const pronta = (img) => img.complete && img.naturalWidth;

        let l = null; // il duello
        let vista = null; // quello che serve solo allo schermo
        let fermo = false; // in pausa: scelta del pesce o domanda aperta

        let giornata = 'serena';
        const inizio = () => {
            l = partita = null;
            giornata = caso(Object.keys(dati.giornate).filter((x) => x !== giornata));
            if (gara) return prossimo();
            if (amico) return sala();
            const { squadra } = PesciStore.leggi();
            if (!squadra.length) return carta(`${allenatore}<h2>Non hai ancora pesci!</h2><p>«Senza pesci non si lotta. Vai alla <b>Spiaggia</b>, pesca il primo e torna da me!»</p><button class="btn" data-spiaggia>🎣 Vai alla Spiaggia</button><button class="btn alt" data-esci>Non ora</button>`);
            let gia = false;
            try { gia = localStorage.getItem(VISTA) === '1'; } catch { /* istruzioni aperte */ }
            carta(`${allenatore}<h2>${e(chi.nome)}</h2><p>${e(chi.titolo)}</p><p class="p-dove">«${e(caso(chi.sfida))}»</p>
                <p>🥊 ${e(chi.come)}</p>${tempo()}${medagliere()}
                <button class="btn" data-inizia>⚔️ Inizia la sfida!</button>${suAmici ? '<button class="btn alt" data-amici>🤝 Sfida un amico</button>' : ''}<button class="btn alt" data-esci>Non ora</button>
                <details class="r-tendina"${gia ? '' : ' open'}><summary>Come si lotta</summary><ul class="l-regole">
                    <li><i>👆</i><span>Scivola sul mare: il pesce va <b>a galla</b>, a <b>mezz'acqua</b> o sul <b>fondo</b>.</span></li>
                    <li><i>⚔️</i><span>I colpi prendono solo chi è alla <b>stessa quota</b>. Se il pulsante è <b>dorato</b>, da lì fa più male.</span></li>
                    <li><i>🚨</i><span>Striscia rossa? <b>Spostati</b>, oppure premi <b>🌊</b> all'ultimo momento.</span></li>
                    <li><i>🎯</i><span><b>Affondo:</b> mentre carichi, <b>ritocca</b> quando il cerchio si chiude sul pesce.</span></li>
                    <li><i>🎭</i><span><b>Finta:</b> mentre carichi, scivola su un'altra quota e sorprendilo lì.</span></li>
                    <li><i>⛓️</i><span><b>Catena:</b> alterna mosse diverse e ogni colpo fa più male. Se ripeti sempre la stessa, impara a schivarla.</span></li>
                    <li><i>🌟</i><span><b>Onda grande:</b> riempi la barra dorata giocando bene. Contro la sua, cerca la quota libera!</span></li>
                    <li><i>💨</i><span>Ogni mossa costa <b>fiato</b>. A casa sua, dove fa le bollicine, il pesce lo riprende prima.</span></li>
                    <li><i>🪢</i><span>Colpi insieme? <b>Tiro alla fune</b>: tocca in fretta! Il pesce più forte tira di più.</span></li></ul></details>${Pesca.ciclo()}`);
        };

        const tempo = () => { const g = dati.giornate[giornata]; return `<p class="l-giornata"><i aria-hidden="true">${g.icona}</i><span><b>${e(g.nome)}</b> ${e(g.testo)}</span></p>`; };
        /** Le cinque medaglie di questo allenatore e la prossima da tentare. */
        const medagliere = () => {
            const mie = PesciStore.leggi().medaglie[borgo], tutte = Object.entries(dati.medaglie), manca = tutte.find(([k]) => !mie.includes(k));
            return `<div class="l-medaglie">${tutte.map(([k, m]) => `<span class="${mie.includes(k) ? 'presa' : ''}" title="${e(m.testo)}" role="img" aria-label="${e(m.nome)}: ${mie.includes(k) ? 'presa' : 'da prendere'}">${m.icona}</span>`).join('')}</div><p class="l-obiettivo">${manca ? `<b>${e(manca[1].nome)}</b> ${e(manca[1].testo)}` : '<b>Tutte le medaglie!</b>'}</p>`;
        };

        /* ── Fra amici: tutti allo stesso livello, tanti pesci quanti ne ha chi ne ha meno. Niente XP e niente da perdere ── */
        const ospite = Boolean(amico) && !amico.st.host;
        let loro = null, pronti = { io: false, lui: false }, lontano = false, finita = false, daDire = [], ritmo = 0, mia = null, risultato = '';
        const parlaA = (m) => amico.st.invia(m);
        /** I comandi: sul telefono ospite partono per l'Host, che decide. */
        const M = !ospite ? Duello : {
            muovi(d, _, n) { const v = Math.round(stringi(n, 0, 2)); mia = { v, fino: performance.now() + 250 + amico.st.giro() * 1000 }; if (Duello.attivo(d, 'io').stato !== 'carica') Duello.attivo(d, 'io').vuole = v; parlaA({ k: 'muovi', n: v }); },
            attacca(d, _, i) { const x = Duello.attivo(d, 'io'), si = Duello.puo(d, 'io', x.specie.mosse[i]); if (si) parlaA({ k: 'attacca', n: i }); return si; },
            onda(d) { const si = d.marea.io >= 100 && Duello.attivo(d, 'io').stato === 'libero'; if (si) parlaA({ k: 'onda' }); return si; },
            affonda() { parlaA({ k: 'affonda' }); }, para() { parlaA({ k: 'para' }); }, cambia(d, i) { parlaA({ k: 'entra', n: i }); }
        };
        const mieiPesci = () => PesciStore.leggi().squadra;
        const controlla = (v) => (Array.isArray(v) ? v.slice(0, 5) : []).filter((p) => Array.isArray(p) && typeof p[0] === 'string' && PesciStore.specie(p[0]) && Object.hasOwn(dati.regioni, p[2])).map(([specieId, livello, borgoCattura, talenti, peso]) => ({ uid: null, specieId, livello: stringi(Math.floor(Number(livello)) || 1, 1, dati.crescita.livelloMax), borgoCattura, talenti: (Array.isArray(talenti) ? talenti : []).filter((x) => typeof x === 'string' && Object.hasOwn(dati.talenti, x)).slice(0, 5), peso: Number(peso) > 0 ? Number(peso) : null }));
        const manda = () => parlaA({ k: 'squadra', p: mieiPesci().map((p) => [p.specieId, p.livello, p.borgoCattura ?? borgo, p.talenti, p.peso]) });
        const sala = () => {
            const fila = (v) => `<div class="t-squadra">${v.map((p) => `<span>${Pesca.figura(PesciStore.specie(p.specieId), false, p.borgoCattura)}<small>${e(PesciStore.specie(p.specieId).nome)}</small></span>`).join('')}</div>`;
            if (!mieiPesci().length) return carta('<h2>Ti serve un pesce!</h2><p>Vai alla Spiaggia, pesca il primo e poi sfida i tuoi amici.</p><button class="btn" data-esci>Chiudi</button>');
            carta(`${risultato}<h2>${e(amico.nome)}</h2>${loro ? fila(loro) : '<p>Sceglie la squadra…</p>'}<b class="am-contro">contro</b>${fila(mieiPesci())}
                <p>Tutti allo stesso livello, tanti pesci per parte. Si gioca per l'onore: niente XP e niente da perdere.</p>
                <button class="btn" data-pronto${pronti.io || !loro ? ' disabled' : ''}>${pronti.io ? `Aspetto ${e(amico.nome)}…` : risultato ? '⚔️ Rivincita!' : '⚔️ Sono pronto!'}</button>${pronti.lui && !pronti.io ? `<p><small>${e(amico.nome)} è già pronto</small></p>` : ''}<button class="btn alt" data-esci>Esci</button>`);
        };
        const parte = ({ livello, quanti, dove: b, giorno }) => {
            const pari = (v) => v.slice(0, quanti).map((p) => ({ ...p, borgoCattura: p.borgoCattura ?? borgo, livello, talenti: p.talenti.slice(0, dati.livelliTalento.filter((x) => x <= livello).length) }));
            pronti = { io: false, lui: false };
            giornata = giorno;
            vaiDa(b);
            daDire = []; ritmo = 0; mia = null;
            inAcqua(Duello.nuovo(pari(mieiPesci()), pari(loro), b, giorno, true));
        };
        const seSiParte = () => {
            if (ospite || l || !pronti.io || !pronti.lui || !loro?.length) return;
            const miei = mieiPesci(), via = { livello: Math.max(10, Math.round((miei[0].livello + loro[0].livello) / 2)), quanti: Math.min(miei.length, loro.length), dove: caso(Object.keys(dati.regioni)), giorno: caso(Object.keys(dati.giornate)) };
            parlaA({ k: 'via', ...via });
            parte(via);
        };
        const collega = () => Amici.lega(amico.st, el, {
            lontano(si) { lontano = si; if (!si && !l) { manda(); if (pronti.io) parlaA({ k: 'pronto' }); } },
            fine(testo) { finita = true; l = partita = null; carta(`<h2>${e(testo)}</h2><p>Alla prossima sfida!</p><button class="btn" data-esci>Chiudi</button>`); },
            messaggio(m) {
                const n = Number.isInteger(m.n) ? m.n : -1;
                if (m.k === 'squadra') { const v = controlla(m.p); if (v.length && !l) { loro = v; sala(); } }
                else if (m.k === 'pronto') { pronti.lui = true; if (!l) sala(); seSiParte(); }
                else if (ospite && m.k === 'via') { if (loro && Object.hasOwn(dati.regioni, m.dove) && Object.hasOwn(dati.giornate, m.giorno)) parte({ livello: stringi(Math.floor(Number(m.livello)) || 10, 1, dati.crescita.livelloMax), quanti: stringi(Math.floor(Number(m.quanti)) || 1, 1, Math.min(mieiPesci().length, loro.length)), dove: m.dove, giorno: m.giorno }); }
                else if (ospite && m.k === 'stato') { if (l && !l.esito && typeof m.s === 'string') try { Duello.ricevi(l, m.s, mia && performance.now() < mia.fino ? mia.v : null); } catch (x) { console.warn(x); } }
                else if (ospite || !l || lontano) return;
                else if (m.k === 'muovi') Duello.muovi(l, 'lui', n);
                else if (m.k === 'attacca') Duello.attacca(l, 'lui', n);
                else if (m.k === 'affonda') Duello.affonda(l, 'lui');
                else if (m.k === 'para') Duello.para(l, 'lui');
                else if (m.k === 'onda') Duello.onda(l, 'lui');
                else if (m.k === 'entra') Duello.cambia(l, n, 'lui');
            }
        });
        /** Un passo del duello a due. L'Host manda lo stato venti volte al secondo. */
        const passoInDue = (s) => {
            if (lontano) return;
            if (ospite) return Duello.scorri(l, s);
            l.ritardo = Math.min(0.15, amico.st.giro());
            Duello.avanza(l, s);
        };
        const spedisci = (s) => { if (!amico || ospite) return; daDire.push(...l.eventi); if ((ritmo -= s) <= 0 || l.esito) { ritmo = 0.05; if (parlaA({ k: 'stato', s: Duello.scatta(l, daDire) })) daDire = []; } };
        const finitaInDue = () => {
            const vinta = l.esito === 'vinta';
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['amici', 'duello finito'] }));
            if (vinta) { suoni.preso(); vibra([60, 40, 120]); } else suoni.perso();
            l = partita = null;
            risultato = `<b class="p-nuovo">${vinta ? '🏆 Hai vinto!' : `Ha vinto ${e(amico.nome)}`}</b>`;
            sala(); seSiParte();
        };

        /* ── Torneo (tornei.js): turni di fila, la squadra si riprende solo in parte ── */
        let giro = 0, salute = [], finito = false;
        const scesi = new Set(); // chi ha lottato in tutto il torneo: alla fine può evolversi
        const RIPRESA = 0.35;
        const tabellone = () => `<div class="t-turni" aria-label="Turno ${giro + 1} di ${gara.turni.length}">${gara.turni.map((x, i) => `<span class="${i < giro ? 'vinto' : i === giro ? 'ora' : ''}">${i < giro ? '✓' : dati.regioni[x.borgo].icona}</span>`).join('')}</div>`;
        const prossimo = (piu = '') => {
            if (finito) return chiudi();
            vaiDa(gara.turni[giro].borgo);
            const squadra = gara.squadra ?? PesciStore.leggi().squadra;
            carta(`<h3>🏆 ${e(gara.nome)}</h3>${tabellone()}${piu}${allenatore}<h2>${e(chi.nome)}</h2><p class="p-dove">«${e(caso(chi.sfida))}»</p><p>🥊 ${e(chi.come)}</p>
                <div class="t-squadra">${squadra.map((p, i) => `<span>${Pesca.figura(PesciStore.specie(p.specieId), false, p.borgoCattura)}<small>${Math.round((salute[i] ?? 1) * 100)}%</small></span>`).join('')}</div>
                <button class="btn" data-inizia>⚔️ Turno ${giro + 1} di ${gara.turni.length}</button><button class="btn alt" data-esci>${giro ? 'Mi ritiro' : 'Non ora'}</button>`);
        };
        const turnoFinito = () => {
            const vinta = l.esito === 'vinta', xp = gara.squadra ? 0 : Duello.premio(l), quota = l.miei.map((x) => Math.max(0, x.ps) / x.psMax);
            for (const i of l.scesi) { scesi.add(i); if (xp) PesciStore.aggiungiXp(l.miei[i].uid, xp); }
            const piu = vinta ? gara.turnoVinto({ salute: quota.reduce((a, b) => a + b, 0) / quota.length, tempo: l.t, perfette: vista.perfette ?? 0 }) : '';
            const uid = l.miei.map((x) => x.uid);
            l = partita = null;
            salute = quota.map((x) => Math.min(1, x + RIPRESA));
            if (vinta) { suoni.preso(); vibra([60, 40, 120]); } else suoni.perso();
            const guadagno = xp ? `<p>+${xp} XP a chi ha lottato</p>` : '';
            if (vinta && giro + 1 < gara.turni.length) { giro += 1; return prossimo(`<b class="p-nuovo">Turno vinto!</b>${piu}${guadagno}`); }
            finito = true;
            gara.inCorso = false;
            if (!gara.squadra) PesciStore.cura();
            const premio = gara.fine(vinta), pronti = vinta && !gara.squadra ? [...scesi].map((i) => uid[i]).filter((u) => PesciStore.evoluzionePronta(u, borgo)) : [];
            if (vinta) giro += 1;
            carta(`<h3>🏆 ${e(gara.nome)}</h3>${tabellone()}${allenatore}<b class="p-nuovo">${vinta ? '🏆 Torneo vinto!' : `Eliminato al turno ${giro + 1}`}</b><p class="p-dove">«${e(vinta ? chi.perde : chi.vince)}»</p>${vinta ? piu : ''}${guadagno}${premio}
                <button class="btn" data-poi>${pronti.length ? '✨ Sta succedendo qualcosa…' : 'Avanti'}</button>`);
            poi = () => { if (pronti.length) trasforma(pronti.shift()); else chiudi(); };
        };

        /* ── In acqua ── */
        const inizia = () => {
            const squadra = gara?.squadra ?? PesciStore.leggi().squadra;
            if (!squadra.length) return inizio();
            try { localStorage.setItem(VISTA, '1'); } catch { /* si rivedranno */ }
            if (gara && !gara.inCorso) { gara.inCorso = true; gara.parte(); }
            inAcqua(Duello.nuovo(squadra, gara ? gara.turni[giro].rivali : Duello.squadraRivale(borgo, squadra[0].livello, squadra.length), borgo, gara ? Object.keys(dati.giornate)[Object.keys(dati.regioni).indexOf(borgo)] : giornata));
        };
        const inAcqua = (d) => {
            l = partita = d;
            l.miei.forEach((x, i) => { x.ps = Math.max(1, Math.round(x.psMax * (salute[i] ?? 1))); });
            fermo = false;
            vista = { gocce: [], onde: [], scossa: 0, blocco: 0, attesa: 0, finito: false, msg: 0, dito: null, zoom: 0, rallenta: 0, buio: 0, coda: null, io: { lampo: 0 }, lui: { lampo: 0 } };
            campo.innerHTML = `<div class="l-gioco"><div class="l-mare"><canvas class="l-tela" aria-hidden="true"></canvas>
                    <div class="l-box io"></div><div class="l-box lui"></div><p class="l-corrente"></p><p class="l-catena" hidden></p><p class="l-msg" role="status"></p><div class="l-fune" hidden><i></i></div></div>
                <div class="l-plancia"><button class="l-grande" data-onda><i></i><b></b></button><div class="l-mosse"></div><div class="l-lato"><button class="l-onda" data-para aria-label="Contro-onda: premi quando il colpo sta arrivando"><i>🌊</i><b>Contro-onda</b></button><button class="l-cambia" data-cambio>🔄 Cambia</button></div></div></div>`;
            tela = q('.l-tela'); c = tela.getContext('2d'); mare = q('.l-mare');
            occhio.disconnect(); occhio.observe(mare);
            misura();
            for (const lato of ['io', 'lui']) scheda(lato);
            mosse();
            corrente();
            dici(`${chi.nome} schiera ${l.suoi.length === 1 ? 'un pesce' : `${l.suoi.length} pesci`}!`);
            suoni.tuffo();
            q('.l-gioco').addEventListener('touchstart', (ev) => ev.preventDefault(), { passive: false }); // niente zoom, selezione o menu mentre si gioca
        };
        const nome = (lato) => Duello.attivo(l, lato).specie.nome;
        const dici = (testo, tono = '') => { const m = q('.l-msg'); if (!m) return; m.textContent = testo; m.dataset.tono = tono; m.hidden = !testo; vista.msg = testo ? 1.9 : 0; };
        const scheda = (lato) => {
            const x = Duello.attivo(l, lato), tutti = lato === 'io' ? l.miei : l.suoi, v = PesciStore.vantaggioRegione(x.regione, Duello.attivo(l, lato === 'io' ? 'lui' : 'io').regione), r = dati.regioni[x.regione];
            q(`.l-box.${lato}`).innerHTML = `<b>${e(x.specie.nome)}</b><span class="l-dati"><small>Liv. ${x.livello}</small>${r ? `<small class="r-borgo" style="--rc:${r.colore};--rt:${r.testo}" title="${e(r.nome)}">${r.icona}${v > 1 ? '▲' : v < 1 ? '▼' : ''}</small>` : ''}<small class="z-tipo" data-tipo="${e(x.specie.tipo)}">${e(x.specie.tipo)}</small></span>
                <div class="l-ps"><i></i><b></b></div><div class="l-fiato" title="Fiato"><i></i></div><div class="l-marea" title="Onda grande"><i></i></div><span class="l-palle" aria-label="Pesci ancora in forze: ${tutti.filter((y) => y.ps > 0).length} su ${tutti.length}">${tutti.map((y) => `<i${y.ps > 0 ? '' : ' class="ko"'}></i>`).join('')}<em></em></span>`;
        };
        const mosse = () => {
            const x = Duello.attivo(l, 'io'), a = Duello.attivo(l, 'lui'), grande = dati.onde[x.specie.tipo];
            q('.l-grande b').textContent = `🌟 ${grande.nome}`;
            q('.l-grande').title = grande.testo;
            q('.l-mosse').innerHTML = x.specie.mosse.map((m, i) => {
                const v = m.potenza ? PesciStore.vantaggioTipo(m.tipo, a.specie.tipo) : 1;
                return `<button data-mossa="${i}" data-tipo="${e(m.tipo)}"><b>${e(m.nome)}</b><small>${m.potenza ? `<span class="l-quota" data-q="${m.quota}"><i></i><i></i><i></i></span><span class="l-dove">${e(dati.mare.quote[m.quota])}</span>${v > 1 ? ' <u>▲</u>' : v < 1 ? ' <u class="giu">▼</u>' : ''}` : e(dati.effetti[m.effetto].nome)}</small><i class="l-costo" style="--v:${Duello.costo(m)}%"></i></button>`;
            }).join('');
        };
        const corrente = () => { const { tipo, prossimo, verso } = l.mare, x = CORRENTI[prossimo ?? tipo]; const p = q('.l-corrente'); p.textContent = `${prossimo ? 'Arriva: ' : ''}${x.icona} ${x.nome}${!prossimo && tipo === 'forte' ? (verso > 0 ? ' ▶▶' : ' ◀◀') : ''}`; p.toggleAttribute('data-arriva', Boolean(prossimo)); p.title = x.testo; };

        /* ── Quello che succede, raccontato con suoni, scritte e schizzi ── */
        const posto = { io: [44, 120], lui: [136, 120] };
        const fluttua = (lato, testo, tono = '') => {
            const z = mare.clientWidth / L, n = document.createElement('b'), [x, y] = posto[lato];
            n.className = 'l-num'; n.textContent = testo; n.dataset.tono = tono;
            n.style.left = `${stringi(x * z, 46, mare.clientWidth - 46)}px`; n.style.top = `${(y - 16) * z}px`;
            n.addEventListener('animationend', () => n.remove());
            mare.append(n);
        };
        const schizza = (lato, n, col = '#ffffff') => { const [x, y] = posto[lato]; for (let i = 0; i < n && vista.gocce.length < 90; i++) vista.gocce.push([x + fra(-6, 6), y + fra(-6, 6), fra(-60, 60), fra(-60, 30), fra(0.3, 0.7), col]); };
        const COSE = { bolla: ['+fiato', 'parato'], plancton: ['+onda', 'forte'], alga: ['Alga!', 'cura'], medusa: ['Medusa!', 'rosso'] };
        const FATTI = {
            carica: (v) => { if (v.chi === 'lui' && v.m.potenza) { dici(`${nome('lui')}: ${v.m.nome}!`, 'rosso'); suoni.allarme(); } },
            scatto: (v) => { suoni.mulinello(); if (Duello.attivo(l, v.chi).mossa?.onda) { suoni.tuffo(); vibra(60); vista.scossa = Math.max(vista.scossa, quieto ? 0 : 0.8); } },
            onda: (v) => { vista.buio = 1; suoni.strappo(1.5); suoni.abbocca(); vibra([40, 30, 40]); if (!quieto) vista.blocco = 0.12; dici(v.chi === 'io' ? `${v.m.nome}!` : v.m.segue ? `${v.m.nome}! Ti insegue: spostati all'ultimo!` : `${v.m.nome}! Cerca la quota libera!`, v.chi === 'io' ? 'buono' : 'rosso'); },
            piena: (v) => { fluttua(v.chi, '🌟', 'buono'); if (v.chi === 'io') { suoni.preso(); vibra(30); dici('Onda grande pronta!', 'buono'); } else dici(`${nome('lui')} ha l'Onda grande pronta!`, 'rosso'); },
            affondo: (v) => { suoni.abbocca(); vibra(25); vista.onde.push([...posto[v.chi], 0.4]); fluttua(v.chi, 'Perfetto!', 'buono'); },
            presto: (v) => { suoni.mulinello(); fluttua(v.chi, 'Presto!', 'parato'); },
            finta: (v) => { suoni.tuffo(); schizza(v.chi, 8); fluttua(v.chi, 'Finta!', v.chi === 'io' ? 'buono' : 'rosso'); },
            catena: (v) => { if (v.chi === 'io') suoni.catena(v.n); },
            spezzata: () => {},
            ultima: (v) => { fluttua(v.chi, 'Ultima bolla!', 'buono'); dici(`${nome(v.chi)} resta in piedi per un soffio!`); suoni.abbocca(); },
            cosa: (v) => { const x = COSE[v.tipo]; fluttua(v.chi, x[0], x[1]); if (v.tipo !== 'medusa') suoni.abbocca(); if (v.chi === 'io') vibra(v.tipo === 'medusa' ? 60 : 15); },
            colpo: (v) => {
                fluttua(v.chi, `-${v.quanto}`, v.veleno ? 'veleno' : v.parato ? 'parato' : v.tipo > 1 || v.giusta ? 'forte' : '');
                if (v.veleno) return;
                schizza(v.chi, v.parato ? 6 : 16);
                vista[v.chi].lampo = 0.3;
                if (v.parato) return;
                suoni.strappo(v.tipo > 1 || v.giusta ? 1.4 : 0.8);
                if (!quieto) { const forte = v.onda || v.perfetto; vista.scossa = v.onda ? 1.6 : v.chi === 'io' ? 1 : 0.6; vista.blocco = v.onda ? 0.16 : forte ? 0.11 : 0.07; vista.zoom = v.onda ? 1 : forte ? 0.6 : 0.25; vista.fuoco = v.chi; }
                if (v.chi === 'io') vibra(45);
                else if (v.finta) dici('Ci è cascato!', 'buono');
                else if (v.tipo > 1) dici('Molto efficace!', 'buono'); else if (v.scoperto) dici('Colpito mentre era scoperto!', 'buono');
            },
            schivato: (v) => { fluttua(v.chi, 'Schivato!', 'buono'); if (v.chi === 'io') dici('Schivato! Adesso è scoperto: colpisci!', 'buono'); },
            parata: (v) => { if (v.chi === 'io') suoni.mulinello(); },
            contro: (v) => {
                vista.onde.push([...posto[v.chi], 0]);
                if (!v.perfetta) { suoni.tuffo(); return fluttua(v.chi, 'Parato', 'parato'); }
                suoni.abbocca(); schizza(v.chi, 20, '#bff4ff');
                fluttua(v.chi, 'Contro-onda!', 'buono');
                if (!quieto) vista.blocco = 0.14;
                if (v.chi === 'io') { vista.perfette = (vista.perfette ?? 0) + 1; vibra([20, 30, 40]); dici('Perfetto! È stordito: vai!', 'buono'); }
            },
            affanno: (v) => { fluttua(v.chi, 'Senza fiato!', 'rosso'); dici(v.chi === 'io' ? 'Senza fiato! Resisti…' : 'È senza fiato: colpisci forte!', v.chi === 'io' ? 'rosso' : 'buono'); },
            effetto: (v) => { fluttua(v.chi, PAROLE[v.effetto][0], v.chi === 'lui' ? 'buono' : ''); dici(`${nome(v.chi)} ${PAROLE[v.effetto][1]}.`); },
            cura: (v) => { fluttua(v.chi, `+${v.quanto}`, 'cura'); suoni.abbocca(); },
            interrotto: (v) => fluttua(v.chi, 'Interrotto!', 'rosso'),
            presa: (v) => { dici(v.rapporto > 1.2 ? 'Il tuo è più forte: tocca!' : v.rapporto < 0.83 ? 'È più forte lui: tocca velocissimo!' : 'Forze pari: tocca, tocca, tocca!', v.rapporto > 1.2 ? 'buono' : 'rosso'); suoni.strappo(1.5); vibra(80); vista.scossa = 1; },
            strappo: (v) => dici(v.chi === 'io' ? 'Hai vinto il tiro alla fune!' : 'Ha tirato più forte lui…', v.chi === 'io' ? 'buono' : 'rosso'),
            mareArriva: corrente,
            mare: (v) => { corrente(); dici(CORRENTI[v.tipo].testo); suoni.tuffo(); },
            ondata: () => { suoni.tuffo(); vista.scossa = Math.max(vista.scossa, 0.4); },
            ko: (v) => { suoni.perso(); if (l.esito && !quieto) vista.rallenta = 0.9; schizza(v.chi, 24); vista[v.chi].ko = 0; scheda(v.chi); dici(`${nome(v.chi)} non ha più forze!`, v.chi === 'lui' ? 'buono' : 'rosso'); },
            entra: (v) => { vista[v.chi] = { lampo: 0 }; scheda('io'); scheda('lui'); mosse(); suoni.tuffo(); dici(v.chi === 'io' ? `Vai, ${nome('io')}!` : `${chi.nome} manda in acqua ${nome('lui')}!`); }
        };

        /* ── Comandi ── */
        const quota = (y) => { const r = mare.getBoundingClientRect(), u = (y - r.top) / r.height * H; return Math.round(stringi((u - corsia(0)) / (corsia(2) - corsia(0)), 0, 1) * 2); };
        const attivi = () => l && !fermo && !l.esito && !l.cambio && !l.cambioLui && !lontano;
        const gioca = (b) => {
            if (!attivi()) return;
            if (l.presa) { M.para(l, 'io'); suoni.mulinello(); vibra(12); if (!quieto) vista.scossa = Math.max(vista.scossa, 0.25); return; }
            const io = Duello.attivo(l, 'io');
            if (b?.dataset.mossa && io.stato === 'carica') { M.affonda(l, 'io'); return; } // ritocco: affondo
            // Premuto un attimo prima di poterlo fare: parte appena si può.
            if (b && ('mossa' in b.dataset || 'onda' in b.dataset) && ['scatto', 'rientro', 'stordito', 'entra'].includes(io.stato)) { vista.coda = { b, resta: 0.4 }; return; }
            if (b && 'onda' in b.dataset) { if (!M.onda(l, 'io') && io.stato === 'libero') dici('Si riempie con colpi diversi, schivate e contro-onde.'); return; }
            if (b?.dataset.mossa) {
                const m = Duello.attivo(l, 'io').specie.mosse[b.dataset.mossa];
                if (!M.attacca(l, 'io', Number(b.dataset.mossa)) && Duello.attivo(l, 'io').stato === 'libero') dici(Duello.usiRimasti(Duello.attivo(l, 'io'), m) > 0 ? 'Poco fiato: aspetta un attimo!' : 'Questa mossa è finita.');
            } else if (b && 'para' in b.dataset) M.para(l, 'io');
            else if (b && 'cambio' in b.dataset) { if (l.miei.filter((x) => x.ps > 0).length > 1 && !l.attesaCambio) vediCambio(); }
        };
        ascolta(campo, 'pointerdown', (ev) => {
            if (!ev.target.closest('.l-gioco') || ev.button) return;
            suoni.sveglia();
            const b = ev.target.closest('button');
            if (b || l?.presa) return gioca(b);
            if (ev.target.closest('.l-mare') && attivi()) { vista.dito = ev.pointerId; M.muovi(l, 'io', quota(ev.clientY)); }
        });
        ascolta(window, 'pointermove', (ev) => { if (vista?.dito === ev.pointerId && attivi()) { const n = quota(ev.clientY); if (!ospite || n !== Duello.attivo(l, 'io').vuole) M.muovi(l, 'io', n); } });
        for (const n of ['pointerup', 'pointercancel']) ascolta(window, n, (ev) => { if (vista?.dito === ev.pointerId) vista.dito = null; });
        for (const n of ['selectstart', 'contextmenu']) ascolta(el, n, (ev) => ev.preventDefault());
        // Da tastiera: frecce per la quota, 1-4 le mosse, Spazio la contro-onda.
        ascolta(el, 'keydown', (ev) => {
            if (!attivi() || ev.repeat) return;
            const x = Duello.attivo(l, 'io');
            if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') M.muovi(l, 'io', x.vuole + (ev.key === 'ArrowUp' ? -1 : 1));
            else if (ev.key === '5') gioca(q('.l-grande'));
            else if (/^[1-4]$/.test(ev.key)) gioca(q(`[data-mossa="${ev.key - 1}"]`));
            else if (ev.key === ' ' && !ev.target.closest('.p-testa')) gioca(q('.l-onda'));
            else return;
            ev.preventDefault();
        });
        ascolta(document, 'visibilitychange', () => { if (document.hidden && !amico && attivi()) vediFuga(); });

        const velo = (html) => { q('.l-velo')?.remove(); fermo = true; campo.insertAdjacentHTML('beforeend', `<div class="l-velo"><div class="p-scheda l-azioni">${html}</div></div>`); Pesca.riempiFigure(q('.l-velo')); q('.l-velo button:not(:disabled)')?.focus({ preventScroll: true }); };
        const riprendi = () => { q('.l-velo')?.remove(); fermo = false; };
        const vediCambio = () => {
            vista.obbligo = l.cambio;
            const a = Duello.attivo(l, 'lui');
            velo(`<h3>Chi mandi in acqua?</h3><div class="l-panchina">${l.miei.map((x, i) => {
                const v = PesciStore.vantaggioRegione(x.regione, a.regione);
                return `<button data-entra="${i}"${x.ps > 0 && i !== l.io ? '' : ' disabled'}>${Pesca.figura(x.specie, false, x.regione)}<span><b>${e(x.specie.nome)} <small>Liv. ${x.livello}</small></b>${Pesca.badge(x.regione)}</span><small>${!(x.ps > 0) ? 'senza forze' : i === l.io ? 'in acqua' : `${x.ps}/${x.psMax} PS`}${v > 1 ? '<br>▲ forte' : v < 1 ? '<br>▼ debole' : ''}</small></button>`;
            }).join('')}</div>${l.cambio ? '' : '<div class="l-altro"><button data-resta>↩️ Torna in acqua</button></div>'}`);
        };
        const vediFuga = () => velo(`<h3>Pausa</h3><p>${amico ? 'Il mare non si ferma: se esci la sfida finisce.' : gara ? 'Se scappi ora il torneo finisce qui.' : 'Se scappi ora non guadagni XP.'}</p><div class="l-altro"><button data-resta>💪 Continuo</button><button data-fuga>🏃 Scappo</button></div>`);

        /* ── Fine: XP, livelli, evoluzioni e cura ── */
        const conclusione = () => {
            if (gara) return turnoFinito();
            if (amico) return finitaInDue();
            const vinta = l.esito === 'vinta', xp = Duello.premio(l), voto = Duello.stile(l), nuove = PesciStore.medaglie(borgo, Duello.medaglie(l));
            const cresciuti = [...l.scesi].map((i) => PesciStore.aggiungiXp(l.miei[i].uid, xp)).filter((r) => r.ok);
            PesciStore.cura();
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['sfida', `${l.esito} ${regione.nome}`] }));
            if (vinta) Obiettivi.segna('sfida', { borgo });
            if (vinta) { suoni.preso(); vibra([60, 40, 120]); } else suoni.perso();
            const pronti = vinta ? cresciuti.filter((r) => PesciStore.evoluzionePronta(r.pesce.uid, borgo)).map((r) => r.pesce.uid) : [];
            l = partita = null;
            const riassunto = () => carta(`${allenatore}<b class="p-nuovo">${vinta ? '🏆 Hai vinto!' : 'Hai perso…'}</b><p class="p-dove">«${e(vinta ? chi.perde : chi.vince)}»</p>
                ${vinta ? `<p class="l-voto" data-voto="${voto.voto}"><b>${voto.voto}</b><span>Stile${voto.bonus ? ` · +${Math.round(voto.bonus * 100)}% XP` : ': varia i colpi, usa finte e affondi'}</span></p>` : ''}${nuove.nuove.map((k) => `<p class="l-nuova"><i aria-hidden="true">${dati.medaglie[k].icona}</i><span><b>Medaglia: ${e(dati.medaglie[k].nome)}</b> +${dati.premioMedaglia} 🪙</span></p>`).join('')}${nuove.tutte ? '<p class="l-nuova"><i aria-hidden="true">🍬</i><span><b>Tutte le medaglie!</b> Una Caramella rara è nello zaino.</span></p>' : ''}
                ${xp ? `<ul class="l-crescita">${cresciuti.map(({ pesce: p, da, a }) => {
                    const s = PesciStore.specie(p.specieId);
                    return `<li>${Pesca.figura(s, false, p.borgoCattura)}<div><b>${e(s.nome)}</b> <span>+${xp} XP</span>${a.livello > da.livello ? `<strong>⬆️ Livello ${da.livello} → ${a.livello}!</strong><small>${STATISTICHE.filter(([k]) => a.stat[k] > da.stat[k]).map(([k, n]) => `${n} +${a.stat[k] - da.stat[k]}`).join(' · ')}</small>`
                        : p.livello < dati.crescita.livelloMax ? `<small>Al livello ${p.livello + 1} mancano ${PesciStore.xpPerLivello(s, p.livello + 1) - p.xp} XP</small>` : '<small>Livello massimo!</small>'}</div></li>`;
                }).join('')}</ul>` : ''}
                <p>💚 La squadra è di nuovo in piena forma.</p>${pronti.length ? '<button class="btn" data-evolvi>✨ Sta succedendo qualcosa…</button>' : daImparare().length ? '<button class="btn" data-evolvi>🎓 Talento nuovo!</button>' : '<button class="btn" data-ancora>⚔️ Altra sfida</button><button class="btn alt" data-esci>Torna al borgo</button>'}`);
            poi = () => { if (pronti.length) trasforma(pronti.shift()); else if (daImparare().length) insegna(daImparare()[0]); else inizio(); };
            riassunto();
        };
        let poi = null, scelta = null;
        /** Chi in squadra può imparare un talento. */
        const daImparare = () => PesciStore.leggi().squadra.filter((p) => PesciStore.offertaTalenti(p));
        const insegna = (p) => {
            const s = PesciStore.specie(p.specieId);
            carta(`${Pesca.figura(s, false, p.borgoCattura)}<h2>${e(s.nome)} impara qualcosa</h2><p>Scegli un talento: resta per sempre.</p>${talenti.scelta(p)}<button class="btn alt" data-esci>Decido dopo</button>`);
        };
        /** Il momento dell'evoluzione: prima si chiede, poi la sagoma cambia. */
        const trasforma = (uid) => {
            const strada = PesciStore.evoluzionePronta(uid, borgo), { squadra, deposito } = PesciStore.leggi(), p = [...squadra, ...deposito].find((x) => x.uid === uid);
            if (!strada) return poi();
            const prima = PesciStore.specie(p.specieId), dopo = PesciStore.specie(strada.in);
            carta(`<div class="l-muta">${Pesca.figura(prima, false, p.borgoCattura)}</div><h2>${e(prima.nome)} vuole cambiare!</h2><p>Se evolve adesso non torna più indietro.</p><button class="btn" data-si>✨ Sì, evolvi!</button><button class="btn alt" data-no>Per ora resta così</button>`);
            scelta = async (si) => {
                if (!si) return poi();
                const m = q('.l-muta');
                q('.p-scheda').querySelectorAll('h2, p, button').forEach((n) => n.remove());
                await evoluzione.alterna(m, prima, dopo);
                if (fine.signal.aborted) return;
                const r = evoluzione.evolvi(uid, borgo);
                if (!r.ok) return poi();
                carta(`${evoluzione.nuovaForma(r)}<button class="btn" data-poi>Avanti</button>`);
            };
        };

        const esci = () => { if (!l || l.esito) chiudi(); else if (l.cambio) vediFuga(); else if (fermo) riprendi(); else vediFuga(); };
        el.addEventListener('cancel', (ev) => { if (l) { ev.preventDefault(); esci(); } });
        el.onclick = ({ target, detail }) => {
            const b = target.closest('button');
            suoni.sveglia();
            if (!b) return;
            if (b === audio) { suoni.cambia(); suoni.sveglia(); return mostraAudio(); }
            if (b.matches('.p-chiudi')) return esci();
            if (b.closest('.l-gioco')) { if (!detail) gioca(b); return; } // qui comanda il dito appena tocca; il clic vale solo da tastiera
            const d = b.dataset;
            if ('esci' in d || 'lascia' in d) chiudi();
            else if ('amici' in d) { chiudi(); suAmici(); }
            else if ('pronto' in d) { pronti.io = true; parlaA({ k: 'pronto' }); sala(); seSiParte(); }
            else if ('spiaggia' in d) { chiudi(); suSpiaggia(); }
            else if ('inizia' in d || 'ancora' in d) inizia();
            else if (d.entra) { riprendi(); M.cambia(l, Number(d.entra)); }
            else if ('resta' in d) { if (l.cambio) vediCambio(); else riprendi(); }
            else if ('fuga' in d) chiudi();
            else if ('evolvi' in d || 'poi' in d) poi();
            else if (d.talento) { if (PesciStore.impara(d.di, d.talento).ok) { suoni.preso(); vibra([30, 30, 60]); } poi(); }
            else if ('si' in d) scelta(true);
            else if ('no' in d) scelta(false);
        };

        /* ── Disegno: 180 unità di larghezza, due pixel l'una, come nella pesca ── */
        const L = 180;
        let H = 260, tela = null, c = null, mare = null, tetto = 60;
        const misura = () => {
            if (!mare?.clientWidth) return;
            const z = mare.clientWidth / L;
            H = Math.max(150, Math.round(mare.clientHeight / z));
            tetto = q('.l-box.io').offsetHeight / z + 6; // sotto le schede
            tela.width = L * 2; tela.height = H * 2;
            c.scale(2, 2);
            c.imageSmoothingEnabled = false;
        };
        const occhio = new ResizeObserver(misura);
        fine.signal.addEventListener('abort', () => occhio.disconnect());
        const corsia = (n) => { const a = tetto + 34, b = H - 24; return a + (b - a) * n / 2; };
        const riquadro = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
        const anello = (x, y, r, col, w = 1) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, Math.max(0.5, r), 0, 7); c.stroke(); };
        const ACQUA = ['#58c8d2', '#46b6cf', '#389fc6', '#2f88b8', '#2872a4', '#235f90'];
        const vasca = Object.assign(document.createElement('canvas'), { width: 46, height: 44 }), v2 = vasca.getContext('2d');
        /** Pesce che nuota: il corpo ondeggia dalla testa alla coda. */
        const nuota = (img, { x, y, kx, ky, verso, china, guizzo, alfa, o }) => {
            v2.clearRect(0, 0, 46, 44);
            for (let i = 0; i < img.width; i++) { const v = i / img.width; v2.drawImage(img, i, 0, 1, img.height, i + 2, 8 + Math.round(Math.sin(o * 8 * Math.max(0.7, guizzo) - v * 4.2) * v * v * 5 * Math.min(1.5, guizzo)), 1, img.height); }
            c.save();
            c.translate(x, y); c.scale(verso < 0 ? 1 : -1, 1); c.rotate(china); c.scale(kx, ky);
            c.globalAlpha = alfa;
            c.drawImage(vasca, -23, -22);
            c.restore();
        };
        /** Quello che passa in acqua: bolla, plancton, alga, medusa. */
        const cosa = ({ tipo, q: n, x: dove }, o) => {
            const x = dove * L, y = corsia(n) + Math.sin(o * 2.4 + n) * 3;
            if (tipo === 'bolla') { c.globalAlpha = 0.35; c.fillStyle = '#e8fbff'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.globalAlpha = 1; anello(x, y, 8, '#ffffff', 1.5); riquadro(x - 4, y - 4, 3, 2, '#ffffff'); anello(x + 8, y - 8, 3, '#ffffff'); }
            else if (tipo === 'plancton') for (let i = 0; i < 11; i++) { const g = o * 1.6 + i * 2.4, r = 3 + (i * 5) % 9; riquadro(x + Math.cos(g) * r, y + Math.sin(g) * r * 0.7, 2 + i % 2, 2 + i % 2, i % 3 ? '#ffe15a' : '#fff8cf'); }
            else if (tipo === 'alga') for (let i = 0; i < 9; i++) { const a = Math.sin(o * 3 + i * 0.7) * 2.5; riquadro(x - 1 + a, y + 9 - i * 2, 3, 3, '#1f6b46'); if (i % 2) riquadro(x + a + (i % 4 === 1 ? 2 : -5), y + 8 - i * 2, 5, 3, '#5fc27e'); }
            else {
                const p = 1 + Math.sin(o * 4) * 0.12;
                for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) riquadro(x - 6 + i * 4 + Math.sin(o * 4 + k * 0.8 + i) * 1.6, y + 2 + k * 2, 1, 2, '#f7b6e6');
                c.fillStyle = SCURO; c.beginPath(); c.ellipse(x, y + 2, 10 * p, 9, 0, Math.PI, 0); c.fill();
                c.fillStyle = '#e07ac8'; c.beginPath(); c.ellipse(x, y + 1.5, 9 * p, 8, 0, Math.PI, 0); c.fill();
                riquadro(x - 5, y - 3, 3, 2, '#ffd9f3'); riquadro(x + 2, y - 4, 2, 2, '#ffd9f3');
            }
        };
        const taglia = (s) => stringi(1.42 + 0.2 * Math.log10(s.pesoMax) + (s.evoluta ? 0.1 : 0), 1.08, 1.78);
        /** Dove si trova un pesce sullo schermo, secondo quello che sta facendo. */
        const figura = (lato, o) => {
            const x = Duello.attivo(l, lato), v = vista[lato], segno = lato === 'io' ? 1 : -1, p = x.durata ? stringi(1 - x.resta / x.durata) : 0, casa = lato === 'io' ? 42 : 138;
            const f = { x: casa, y: corsia(x.y) + Math.sin(o * 2.2 + (lato === 'io' ? 0 : 2)) * 1.6, china: stringi((x.vuole - x.y) * 0.45, -0.5, 0.5), guizzo: 1, alfa: 1, k: taglia(x.specie), sx: 1, sy: 1, x0: casa };
            const corsa = 96 - 14 * f.k;
            if (x.stato === 'carica') { f.x -= segno * 9 * p; f.guizzo = 1.5; f.sx = 1 - 0.14 * p; f.sy = 1 + 0.1 * p; if (!quieto) f.x += Math.sin(o * 60) * p; }
            else if (x.stato === 'scatto') { f.x += segno * (corsa * p ** 1.4 - 9 * (1 - p)); f.guizzo = 1.6; f.sx = 1.18; f.sy = 0.9; f.china = 0; }
            else if (x.stato === 'rientro') f.x += segno * corsa * (1 - stringi(p * 1.25)) ** 1.6;
            else if (x.stato === 'entra') f.x -= segno * 60 * stringi(x.resta / 0.9 - 0.25) ** 2;
            else if (x.stato === 'presa' && l.presa) { f.x = 90 - l.presa.forza * 26 - segno * (15 + 8 * f.k); f.guizzo = 1.6; if (!quieto) f.x += Math.sin(o * 50) * 1.1; }
            else if (x.stato === 'stordito') { f.china = Math.sin(o * 6) * 0.3; f.guizzo = 0.4; }
            else if (x.stato === 'affanno') { f.china = 0.18; f.y += 3; f.guizzo = 0.35; }
            else if (x.stato === 'ko') { f.china = 2.8 * stringi(v.ko * 1.5); f.y -= 26 * v.ko; f.alfa = stringi(1.1 - v.ko); f.guizzo = 0.1; }
            if (v.lampo > 0 && x.stato !== 'ko') { f.x -= segno * 7 * v.lampo / 0.3; f.china += 0.3; }
            return f;
        };
        const disegna = (ora, s) => {
            const o = ora / 1000, m = l.mare, cima = tetto + 12;
            c.save();
            if (vista.zoom > 0.01 && !quieto) { const z = 1 + 0.14 * vista.zoom, [fx, fy] = posto[vista.fuoco ?? 'lui']; c.translate(fx, fy); c.scale(z, z); c.translate(-fx, -fy); }
            if (vista.scossa > 0) c.translate(Math.round(fra(-2, 2) * vista.scossa), Math.round(fra(-2, 2) * vista.scossa));
            // Sopra: il borgo. Sotto: l'acqua, sempre più scura.
            riquadro(-4, -4, L + 8, cima + 8, '#6fbfe2');
            if (pronta(paese)) c.drawImage(paese, 0, cima - 110, L, 110);
            ACQUA.forEach((col, i) => { const y = cima + (H - cima) * i / ACQUA.length; for (let x = -4; x < L + 4; x += 4) { const g = Math.sin(x / 15 + o * (i ? 0.6 : 1.5) + i * 2) * (i ? 2 : 1.6); riquadro(x, y + g, 4, H - y + 6, col); } });
            for (let x = -4; x < L + 4; x += 4) riquadro(x, cima + Math.sin(x / 15 + o * 1.5) * 1.6, 4, 1, '#e8fbf8');
            // Raggi di sole
            c.globalAlpha = 0.1;
            for (let i = 0; i < 4; i++) { const x = 18 + i * 48 + Math.sin(o * 0.3 + i) * 8; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x, cima + 2); c.lineTo(x + 12, cima + 2); c.lineTo(x + 40, H); c.lineTo(x + 4, H); c.fill(); }
            c.globalAlpha = 1;
            if (pronta(fondo)) { c.globalAlpha = 0.92; c.drawImage(fondo, -14, H - 88, 208, 95); c.globalAlpha = 1; }
            // La corrente si vede: strisce di lato, oppure onde su e giù
            if (m.tipo === 'forte') for (let i = 0; i < 22; i++) { const y = corsia(0) - 16 + ((i * 37) % 100) / 100 * (corsia(1.4) - corsia(0) + 16), x = ((i * 53 + o * 95 * m.verso) % 220 + 220) % 220 - 20; riquadro(x, y, 9 + i % 3 * 6, 1, '#ffffff66'); }
            if (m.tipo === 'risacca') { const forza = m.onda < 0.9 ? 1 : 0.3, giu = m.verso > 0 ? 1 : -1; c.globalAlpha = forza; for (let i = 0; i < 7; i++) { const x = 14 + i * 25, y = corsia(1) + (((o * 40 * forza + i * 31) % 90) - 45) * giu; for (let k = 0; k < 4; k++) { riquadro(x - k * 2, y - k * 2 * giu, 2, 2, '#ffffff'); riquadro(x + k * 2, y - k * 2 * giu, 2, 2, '#ffffff'); } } c.globalAlpha = 1; }

            const io = Duello.attivo(l, 'io'), lui = Duello.attivo(l, 'lui'), cieco = io.effetti.precisione?.resta > 0;
            const passoQ = corsia(1) - corsia(0);
            // Le tre quote, e quella dove sta andando il mio pesce
            for (let n = 0; n < 3; n++) for (let x = (n * 4) % 9; x < L; x += 9) riquadro(x, corsia(n) + 17, 3, 1, '#ffffff38');
            // Striscia del colpo in arrivo: si riempie finché parte
            if (vista.buio > 0) { c.globalAlpha = 0.45 * vista.buio; riquadro(-4, cima, L + 8, H, '#071c33'); c.globalAlpha = 1; }
            for (const o2 of l.cose) cosa(o2, o);
            for (const [lato, x, col] of [['io', io, '#ffe08a'], ['lui', lui, '#ff4a3a']]) {
                // Onda grande: una striscia per ogni quota colpita, e la schiuma che l'attraversa
                if (['carica', 'scatto'].includes(x.stato) && x.mossa.onda) {
                    const via = x.stato === 'scatto', p = stringi(1 - x.resta / x.durata);
                    for (const n of x.mossa.corsie ?? [x.mira]) {
                        const y = corsia(n), a = Math.max(cima + 2, y - passoQ * 0.47), b = Math.min(H, y + passoQ * 0.47), fronte = lato === 'io' ? L * p : L * (1 - p);
                        c.globalAlpha = via ? 0.5 : 0.22 + 0.16 * Math.sin(o * 22); riquadro(0, a, L, b - a, col);
                        c.globalAlpha = 0.95; riquadro(0, a, L, 1, col); riquadro(0, b - 1, L, 1, col);
                        if (via) for (let k = a; k < b; k += 4) { const w = 16 + Math.sin(k + o * 30) * 7; riquadro(lato === 'io' ? fronte - w : fronte, k, w, 4, '#ffffff'); riquadro(lato === 'io' ? fronte - w - 14 : fronte + w, k, 10, 2, '#bff4ff'); }
                        c.globalAlpha = 1;
                    }
                    continue;
                }
                if (!['carica', 'scatto'].includes(x.stato) || !x.mossa.potenza || (lato === 'lui' && cieco)) continue;
                const p = x.stato === 'scatto' ? 1 : stringi(1 - x.resta / x.durata), meta = Math.min(passoQ * (x.mossa.larga ? 1.35 : 0.46), passoQ * 1.4), y = corsia(x.y), a = Math.max(cima + 2, y - meta), b = Math.min(H, y + meta);
                c.globalAlpha = lato === 'lui' ? 0.2 + 0.12 * Math.sin(o * 20) : 0.14; riquadro(0, a, L, b - a, col);
                c.globalAlpha = lato === 'lui' ? 0.42 : 0.26; const w = L * p; riquadro(lato === 'io' ? 0 : L - w, a, w, b - a, col);
                c.globalAlpha = 0.9; riquadro(0, a, L, 1, col); riquadro(0, b - 1, L, 1, col); c.globalAlpha = 1;
            }
            if (io.stato === 'libero' && Math.abs(io.vuole - io.y) > 0.1) { c.globalAlpha = 0.7; anello(42, corsia(io.vuole), 9 + Math.sin(o * 12), '#ffffff'); c.globalAlpha = 1; }

            // Il cerchio dell'affondo: quando tocca il bordo del pesce si ritocca
            if (io.stato === 'carica' && io.mossa.potenza && !io.provato) {
                const ora2 = io.resta <= Duello.finestra(io), [x, y] = posto.io, r = 17 * taglia(io.specie) * 0.8;
                anello(x, y, r, ora2 ? '#8dff9a' : '#ffffff', 1); anello(x, y, r + Math.max(0, io.resta - 0.06) * 46, ora2 ? '#8dff9a' : '#ffe08a', ora2 ? 3.5 : 2);
            }
            const ordine = lui.stato === 'scatto' ? ['io', 'lui'] : ['lui', 'io'];
            for (const lato of ordine) {
                const x = Duello.attivo(l, lato), f = figura(lato, o), segno = lato === 'io' ? 1 : -1, v = vista[lato];
                posto[lato] = [f.x, f.y];
                c.globalAlpha = 0.18 * f.alfa; c.fillStyle = '#0b2f4a'; c.beginPath(); c.ellipse(f.x, H - 9, 16 * f.k, 3, 0, 0, 7); c.fill(); c.globalAlpha = 1;
                if (x.stato === 'scatto') for (let i = 1; i < 9; i++) { c.globalAlpha = 0.6 - i * 0.06; riquadro(f.x - segno * (i * 6 + 8), f.y + Math.sin(i * 2.3) * 7, 7, 1, '#ffffff'); c.globalAlpha = 1; }
                if (x.effetti.dif?.valore > 1 && x.effetti.dif.resta > 0) { c.globalAlpha = 0.5; anello(f.x, f.y, 21 * f.k, '#ffe08a', 1.5); c.globalAlpha = 1; }
                if (v.lampo <= 0 || Math.floor(o * 24) % 2) nuota(Pesca.sprite(x.specie, false, x.regione), { x: f.x, y: f.y, kx: f.k * f.sx, ky: f.k * f.sy, verso: segno, china: segno > 0 ? f.china * -1 : f.china, guizzo: f.guizzo, alfa: f.alfa, o });
                if (l.marea[lato] >= 100) for (let i = 0; i < 5; i++) { const g = o * 3 + i * 1.26; riquadro(f.x + Math.cos(g) * 23 * f.k, f.y + Math.sin(g) * 13 * f.k, 2, 2, '#ffe15a'); }
                if (x.veleno) for (let i = 0; i < 3; i++) { const p = (o * 0.7 + i / 3) % 1; c.globalAlpha = 1 - p; anello(f.x - 8 + i * 8, f.y - 6 - p * 14, 1.5, '#b56ad8', 1.4); c.globalAlpha = 1; }
                if (x.effetti.att?.valore > 1 && x.effetti.att.resta > 0) for (let i = 0; i < 3; i++) { const p = (o * 1.6 + i / 3) % 1; riquadro(f.x - 10 + i * 10, f.y + 12 - p * 26, 2, 3, '#ffb03a'); }
                // A casa sua riprende fiato: bollicine
                if (['libero', 'rientro'].includes(x.stato) && Duello.quota(x) === x.casa && x.fiato < 99) for (let i = 0; i < 4; i++) { const p = (o * 0.9 + i / 4) % 1; c.globalAlpha = 0.9 * (1 - p); anello(f.x + segno * 14 + Math.sin(i * 3 + o * 2) * 4, f.y - 4 - p * 20, 1 + i % 2, '#ffffff'); c.globalAlpha = 1; }
                if (['stordito', 'affanno'].includes(x.stato)) for (let i = 0; i < 3; i++) { const g = o * 5 + i * 2.1, sx = f.x + Math.cos(g) * 13, sy = f.y - 15 * f.k + Math.sin(g) * 3; if (x.stato === 'stordito') { riquadro(sx - 1, sy, 3, 1, '#ffe15a'); riquadro(sx, sy - 1, 1, 3, '#ffe15a'); } else { riquadro(sx, sy, 2, 3, '#bff4ff'); } }
                if (x.parata > 0) { const r = 20 * f.k; c.strokeStyle = '#e8fbff'; for (const [d, w] of [[0, 3], [4, 1.5]]) { c.lineWidth = w; c.beginPath(); c.arc(f.x, f.y, r + d, segno > 0 ? -1 : Math.PI - 1, segno > 0 ? 1 : Math.PI + 1); c.stroke(); } }
                if (lato === 'lui' && cieco) for (let i = 0; i < 26; i++) { c.globalAlpha = 0.75; riquadro(96 + (i * 37) % 84 + Math.sin(o + i) * 4, cima + 14 + (i * 53) % (H - cima - 24), 14, 9, i % 2 ? '#d9c48e' : '#c2ab76'); c.globalAlpha = 1; }
            }
            for (const w of vista.onde) { c.globalAlpha = 1 - w[2]; anello(w[0], w[1], 8 + w[2] * 38, '#ffffff', 2.5); anello(w[0], w[1], 4 + w[2] * 28, '#bff4ff', 1.5); c.globalAlpha = 1; }
            for (const g of vista.gocce) riquadro(g[0], g[1], 2, 2, g[5]);
            c.restore();
        };

        /* ── Le schede si aggiornano solo quando cambia qualcosa ── */
        const metti = (n, k, v) => { if (n && n.dataset[k] !== v) n.dataset[k] = v; };
        const aggiorna = () => {
            for (const lato of ['io', 'lui']) {
                const x = Duello.attivo(l, lato), b = q(`.l-box.${lato}`), w = x.ps / x.psMax;
                b.style.setProperty('--ps', `${(w * 100).toFixed(1)}%`);
                b.style.setProperty('--marea', `${l.marea[lato]}%`);
                b.style.setProperty('--fiato', `${stringi(x.fiato, 0, 100).toFixed(0)}%`);
                metti(b, 'ps', w > 0.5 ? 'bene' : w > 0.2 ? 'meta' : 'poco');
                metti(b, 'fiato', x.stato === 'affanno' ? 'zero' : x.fiato < 30 ? 'poco' : '');
                const n = b.querySelector('.l-ps b'), t = `${x.ps}`; if (n.textContent !== t) n.textContent = t;
                const st = `${x.veleno ? '☠️' : ''}${x.effetti.att?.resta > 0 ? (x.effetti.att.valore > 1 ? '⚔️▲' : '⚔️▼') : ''}${x.effetti.dif?.resta > 0 ? (x.effetti.dif.valore > 1 ? '🛡️▲' : '🛡️▼') : ''}${x.effetti.vel?.resta > 0 ? (x.effetti.vel.valore > 1 ? '💨▲' : '💨▼') : ''}`, em = b.querySelector('em');
                if (em.textContent !== st) em.textContent = st;
            }
            const io = Duello.attivo(l, 'io'), qui = Duello.quota(io);
            el.querySelectorAll('[data-mossa]').forEach((b, i) => {
                const m = io.specie.mosse[i];
                if (!m) return;
                metti(b, 'stato', io.stato === 'carica' && io.mossa === m && m.potenza && !io.provato ? (io.resta <= Duello.finestra(io) ? 'ora' : 'carica') : !Duello.puo(l, 'io', m) ? 'no' : m.potenza && m.quota === qui ? 'oro' : '');
                metti(b, 'rischio', io.fiato < Duello.costo(m) ? 'si' : '');
            });
            const grande = q('.l-grande');
            grande.style.setProperty('--v', `${l.marea.io}%`);
            metti(grande, 'stato', l.marea.io < 100 ? '' : io.stato === 'libero' ? 'pronta' : 'aspetta');
            const k = l.catena.io, chip = q('.l-catena');
            chip.hidden = !k.n;
            if (k.n && chip.dataset.n !== String(k.n)) { chip.dataset.n = k.n; chip.textContent = `⛓️ Catena ×${k.n + 1}`; chip.style.animation = 'none'; void chip.offsetWidth; chip.style.animation = ''; }
            chip.style.setProperty('--v', `${stringi(k.resta / 7) * 100}%`);
            metti(q('.l-onda'), 'stato', l.presa ? 'tira' : io.stato !== 'libero' || io.ripara > 0 || io.fiato < 8 ? 'no' : '');
            const scritta = l.presa ? 'TIRA!' : 'Contro-onda', b = q('.l-onda b');
            if (b.textContent !== scritta) b.textContent = scritta;
            const cambio = q('.l-cambia'), altri = l.miei.filter((x) => x.ps > 0).length > 1, t = !altri || !l.attesaCambio ? '🔄 Cambia' : `🔄 ${Math.ceil(l.attesaCambio)} s`;
            if (cambio.textContent !== t) cambio.textContent = t;
            metti(cambio, 'stato', altri && !l.attesaCambio && io.stato === 'libero' ? '' : 'no');
            const fune = q('.l-fune');
            fune.hidden = !l.presa;
            if (l.presa) fune.classList.toggle('giu', qui === 0); // mai sopra i pesci
            if (l.presa) fune.style.setProperty('--v', `${50 + l.presa.forza * 50}%`);
        };
        let prima = performance.now();
        requestAnimationFrame(function ciclo(ora) {
            if (fine.signal.aborted) return;
            if (!el.isConnected) return chiudi();
            const s = stringi((ora - prima) / 1000, 0, 0.05);
            prima = ora;
            if (l && (!fermo || amico)) {
                if (vista.blocco > 0) vista.blocco -= s; else if (amico) passoInDue(s); else Duello.avanza(l, s);
                spedisci(s);
                if (vista.coda && Duello.attivo(l, 'io').stato === 'libero') { const { b } = vista.coda; vista.coda = null; gioca(b); }
                else if (vista.coda && (vista.coda.resta -= s) <= 0) vista.coda = null;
                vista.zoom = Math.max(0, vista.zoom - s * 3.2 * (vista.rallenta > 0 ? 0.4 : 1));
                vista.rallenta -= s;
                vista.buio = ['io', 'lui'].some((x) => Duello.attivo(l, x).mossa?.onda) ? 1 : Math.max(0, vista.buio - s * 3);
                for (const v of l.eventi.splice(0)) FATTI[v.che]?.(v);
                for (const lato of ['io', 'lui']) { vista[lato].lampo -= s; if (vista[lato].ko !== undefined) vista[lato].ko += s; }
                vista.scossa = Math.max(0, vista.scossa - s * 4);
                for (const g of vista.gocce) { g[0] += g[2] * s; g[1] += g[3] * s; g[3] += 70 * s; g[4] -= s; }
                vista.gocce = vista.gocce.filter((g) => g[4] > 0);
                for (const w of vista.onde) w[2] += s * 2;
                vista.onde = vista.onde.filter((w) => w[2] < 1);
                if (vista.msg > 0 && (vista.msg -= s) <= 0) dici('');
                disegna(ora, s);
                aggiorna();
                // Dopo un KO si lascia il tempo di vederlo.
                if (l.esito || l.cambio) { vista.attesa += s; if (vista.attesa > 1.3) { vista.attesa = 0; if (l.esito) conclusione(); else if (!(q('.l-velo') && vista.obbligo)) vediCambio(); } }
                else if (l.cambioLui && !vista.msg) dici(`${chi.nome} sceglie il prossimo pesce…`);
            }
            requestAnimationFrame(ciclo);
        });
        if (amico) { collega(); manda(); }
        if (!finita) inizio();
    }

    return { apri, evoluzione, talenti, get aperta() { return aperta; }, get partita() { return partita; } };
})();
