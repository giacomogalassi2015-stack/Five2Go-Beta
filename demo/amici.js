'use strict';
/* Giocare con gli amici: Amici.apri('cirulla' | 'scambio' | 'duello', …). Qui ci sono la sala d'attesa (crea la stanza o scrivi il codice) e lo scambio delle carte;
   il duello continua in lotta.js, la cirulla in tavolo.js. Il collegamento fra i telefoni è in rete.js.
   I nomi sono quelli dei tornei, composti da due liste: niente testo libero e niente dati personali. */
const Amici = (() => {
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const GIOCHI = {
        cirulla: { nome: 'Cirulla', icona: '🃏', posti: 4, testo: 'Da 2 a 4 giocatori. In quattro si gioca a coppie.' },
        scambio: { nome: 'Scambio di carte', icona: '🤝', posti: 2, testo: 'Un doppione tuo per uno del tuo amico.' },
        duello: { nome: 'Sfida un amico', icona: '⚔️', posti: 2, testo: 'I tuoi pesci contro i suoi, tutti allo stesso livello.' }
    };
    const nomeDi = (st, posto) => { const n = st.nomi[posto]; return n ? Tornei.nomi.scritto(n) : 'Il tuo amico'; };
    let aperto = false;

    /** Finestra a tutto schermo; `chiudi` vale una volta sola. */
    const finestra = (dove, titolo, classe, chiusa) => {
        const el = document.createElement('dialog');
        let viva = true;
        el.className = `pesca zaino amici ${classe}`;
        el.setAttribute('aria-label', titolo);
        dove.append(el);
        const chiudi = () => { if (!viva) return; viva = false; aperto = false; removeEventListener('hashchange', chiudi); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi);
        el.showModal();
        return { el, chiudi, get viva() { return viva; } };
    };
    /** In due: se l'altro si allontana si aspetta con un velo sopra, se esce davvero si chiude. */
    const lega = (st, el, { messaggio, lontano = () => {}, fine }) => {
        const nome = () => nomeDi(st, st.host ? 1 : 0), togli = () => el.querySelector('.am-velo')?.remove();
        const manca = () => { togli(); lontano(true); el.insertAdjacentHTML('beforeend', `<div class="am-velo" role="status"><div class="p-scheda"><i class="am-gira" aria-hidden="true"></i><h2>Aspetto ${e(nome())}…</h2><p>Ha messo da parte il gioco o ha perso la linea. Appena torna si riprende da qui.</p><button class="btn alt" data-lascia>Esci</button></div></div>`); };
        const via = (motivo) => { togli(); fine(motivo === 'perso' ? 'La linea si è persa.' : `${nome()} ha lasciato la stanza.`); };
        st.affida({ messaggio, manca, torna() { togli(); lontano(false); }, esce: () => { via(); st.chiudi(); }, fine: via });
    };

    /* ── Sala d'attesa ── */
    async function apri(gioco, { dove = document.body, chiusa = () => {}, borgo = 'riomaggiore' } = {}) {
        if (aperto) return;
        aperto = true;
        let st = null, passata = false; // passata: la stanza è già in mano al gioco
        const f = finestra(dove, 'Gioca con gli amici', 'am-sala', () => { if (!passata) { st?.chiudi(); chiusa(); } }), { el, chiudi } = f;
        el.innerHTML = '<p class="p-attendi">Preparo la stanza…</p>';
        try { await Pesca.carica(); } catch (errore) { console.error(errore); if (f.viva) { el.innerHTML = '<p class="p-attendi">Non riesco ad aprire. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>'; el.querySelector('button').onclick = chiudi; } return; }
        if (!f.viva) return;
        const { suoni, vibra } = Pesca, nome = Tornei.nomi.mio();
        let g = GIOCHI[gioco], modo = 'veloce', lavoro = false;
        el.innerHTML = `<div class="p-testa"><h2></h2><button class="p-chiudi" aria-label="Chiudi">✕</button></div><p class="z-msg" role="status"></p><div class="z-corpo"></div>`;
        const q = (s) => el.querySelector(s), corpo = q('.z-corpo'), dici = (t) => { q('.z-msg').textContent = t; };
        const titolo = () => { q('h2').textContent = `${g.icona} ${g.nome}`; };
        const scelta = (codice = '') => {
            titolo();
            corpo.innerHTML = `<div class="p-scheda am-scheda"><p>${e(g.testo)}</p><p>Qui ti chiami <b>${e(Tornei.nomi.scritto(nome))}</b></p>
                <button class="btn" data-crea>Crea una stanza</button><p class="am-oppure">oppure</p>
                <label for="am-codice">Hai il codice di un amico?</label><input id="am-codice" class="am-codice" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="•••••" value="${e(codice)}"><button class="btn alt" data-entra>Entra</button>
                <p class="am-nota">Dovete essere tutti in linea. I dati del gioco passano solo fra i vostri telefoni; per farli incontrare si usa il servizio PeerJS.</p></div>`;
        };
        const passa = (m, posti, nomi) => {
            passata = true;
            st.affida({}); // quello che arriva mentre si apre il gioco aspetta in coda
            const sopra = { dove, chiusa };
            const vero = st.gioco;
            chiudi();
            if (vero === 'cirulla') Tavolo.apri({ ...sopra, stanza: { st, modo: m, posti, nomi } });
            else if (vero === 'duello') Lotta.apri(borgo, { ...sopra, amico: { st, nome: nomeDi(st, st.host ? 1 : 0) } });
            else scambio(st, sopra);
        };
        const puoGiocare = (quale) => (quale !== 'duello' || PesciStore.leggi().squadra.length ? '' : 'Prima ti serve un pesce: vai alla Spiaggia e pescane uno!');
        const attesa = () => {
            titolo();
            const quanti = st.nomi.filter(Boolean).length;
            corpo.innerHTML = `<div class="p-scheda am-scheda">${st.host ? `<p>Il codice della stanza</p><p class="am-grande" aria-label="${[...st.codice].join(' ')}">${st.codice}</p><div class="am-due"><button class="btn alt" data-copia>📋 Copia</button>${navigator.share ? '<button class="btn alt" data-invia>📤 Invia</button>' : ''}</div>` : '<p>Sei dentro!</p>'}
                <ul class="am-lista">${Array.from({ length: g.posti }, (_, i) => `<li${st.nomi[i] ? ' class="qui"' : ''}>${st.nomi[i] ? `${i === st.posto ? '🙂' : '🐟'} ${e(Tornei.nomi.scritto(st.nomi[i]))}${i === st.posto ? ' <small>tu</small>' : ''}` : '<small>posto libero</small>'}</li>`).join('')}</ul>
                ${st.host && gioco === 'cirulla' ? `<div class="am-modi" role="group" aria-label="Durata"><button data-modo="veloce" aria-pressed="${modo === 'veloce'}">Veloce<small>una smazzata</small></button><button data-modo="classica" aria-pressed="${modo === 'classica'}">Classica<small>a ${Cirulla.TRAGUARDO} punti</small></button></div><button class="btn" data-inizia${quanti < 2 ? ' disabled' : ''}>${quanti < 2 ? 'Aspetto gli amici…' : `Si gioca in ${quanti}!`}</button>` : `<p class="am-nota">${st.host ? 'Di\' il codice al tuo amico: appena entra si comincia.' : `Aspetta che ${e(nomeDi(st, 0))} faccia iniziare la partita.`}</p>`}</div>`;
        };
        const inizia = () => { if (st.iniziata) return; const { posti, nomi } = st.inizia(); if (!posti.length) return; posti.forEach((p, i) => st.invia({ k: 'via', modo, nomi, io: i + 1 }, p)); passa(modo, posti, nomi); };
        const crea = async () => {
            const no = puoGiocare(gioco);
            if (no) return dici(no);
            dici('Creo la stanza…');
            const s = await Rete.crea({ gioco, posti: g.posti, nome });
            if (!f.viva) return s.chiudi();
            st = s;
            dici('');
            st.affida({ entra() { suoni.preso(); vibra(40); if (g.posti === 2) inizia(); else attesa(); }, esce: attesa, messaggio() {} });
            attesa();
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['amici', `stanza ${gioco}`] }));
        };
        const entra = async () => {
            const codice = Rete.pulisci(q('.am-codice').value);
            dici('Cerco la stanza…');
            const s = await Rete.entra(codice, { nome });
            if (!f.viva) return s.chiudi();
            if (!Object.hasOwn(GIOCHI, s.gioco) || puoGiocare(s.gioco)) { dici(puoGiocare(s.gioco) || 'Questa stanza è di un\'altra versione del gioco.'); return s.chiudi(); }
            st = s; gioco = s.gioco; g = GIOCHI[gioco];
            dici('');
            st.affida({
                messaggio(m) { if (m.k !== 'via') return; const nomi = (Array.isArray(m.nomi) ? m.nomi : []).slice(0, 4); suoni.preso(); passa(m.modo === 'classica' ? 'classica' : 'veloce', null, nomi); },
                nomi: attesa, fine(motivo) { st = null; scelta(); dici(motivo === 'perso' ? 'La linea si è persa.' : 'La stanza è stata chiusa.'); }
            });
            if (f.viva) attesa();
        };
        const prova = async (cosa) => { if (lavoro) return; lavoro = true; el.toggleAttribute('data-lavoro', true); try { await cosa(); } catch (x) { if (!x.quale && !/codice/.test(x.message)) console.error(x); if (f.viva) dici(x.message); } lavoro = false; el.removeAttribute('data-lavoro'); };
        el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.matches('.am-codice')) { ev.preventDefault(); prova(entra); } });
        el.onclick = async ({ target }) => {
            const b = target.closest('button'), d = b?.dataset;
            if (!b) return;
            suoni.sveglia();
            const invito = `Giochiamo a Five2Go? ${g.nome}: il codice della stanza è ${st?.codice}`;
            if (b.matches('.p-chiudi')) chiudi();
            else if ('crea' in d) prova(crea);
            else if ('entra' in d) prova(entra);
            else if (d.modo) { modo = d.modo; attesa(); q(`[data-modo=${modo}]`).focus({ preventScroll: true }); }
            else if ('inizia' in d) inizia();
            else if ('copia' in d) { try { await navigator.clipboard.writeText(st.codice); dici('Codice copiato!'); } catch { dici('Qui non si può copiare: scrivilo a mano.'); } }
            else if ('invia' in d) navigator.share({ text: invito }).catch(() => {});
        };
        scelta();
        q('[data-crea]').focus({ preventScroll: true });
    }

    /* ── Scambio di carte: un doppione per un doppione ──
       Tutti e due dicono di sì alle stesse due carte; poi l'Host fa scambiare prima l'ospite e, alla sua risposta, scambia anche lui.
       Se la linea cade a metà nessuno perde una carta: al ritorno l'ospite ripete la risposta. */
    async function scambio(st, { dove, chiusa }) {
        aperto = true;
        const f = finestra(dove, 'Scambio di carte', 'carte am-scambio', () => { st.chiudi(); chiusa(); }), { el, chiudi } = f, { suoni, vibra } = Pesca, P = Carte.pezzi;
        P.usaDati(await Pesca.carica());
        if (!f.viva) return;
        const lui = nomeDi(st, st.host ? 1 : 0), listaBuona = (v) => (Array.isArray(v) ? v.slice(0, 400).filter((k) => typeof k === 'string' && P.valida(k)) : []);
        let loro = null, mia = null, sua = null, okMio = false, okSuo = false, sospeso = null, ultimo = null, numero = 0, finito = false;
        el.innerHTML = `<div class="p-testa"><h2>🤝 ${e(lui)}</h2><button class="p-chiudi" aria-label="Esci dallo scambio">✕</button></div><p class="z-msg" role="status"></p><div class="am-banco"></div><div class="z-corpo"></div>`;
        const q = (s) => el.querySelector(s), dici = (t) => { q('.z-msg').textContent = t; };
        const offri = () => { const { mie } = PesciStore.leggi().carte; st.invia({ k: 'carte', doppie: P.doppioni(mie), mie: Object.keys(mie) }); };
        const posto = (k, chi) => `<div class="am-posto"><small>${chi}</small>${k ? P.carta(k, { mini: true, ferma: true }) : '<div class="am-vuoto">?</div>'}</div>`;
        const vedi = () => {
            if (finito) return;
            const { mie } = PesciStore.leggi().carte, miei = P.doppioni(mie), nuovaPerMe = sua && !mie[sua], pronti = mia && sua;
            q('.am-banco').innerHTML = `${posto(mia, `Dai${mia && loro && !loro.mie.includes(mia) ? ' · gli manca!' : ''}`)}<div class="am-mezzo"><i aria-hidden="true">⇄</i><button class="btn" data-ok${pronti && !okMio && !sospeso ? '' : ' disabled'}>${okMio ? 'Aspetto…' : 'Scambia'}</button>${okSuo && pronti && !okMio ? '<small>Per l\'altro va bene!</small>' : ''}</div>${posto(sua, `Ricevi${nuovaPerMe ? ' · ti manca!' : ''}`)}`;
            corpoCarte(miei);
            P.riempi(el);
        };
        const corpoCarte = (miei) => {
            const su = q('.z-corpo').scrollTop;
            q('.z-corpo').innerHTML = `<p class="m-nota">I tuoi doppioni: tocca quello che offri</p>${miei.length ? `<div class="k-album">${miei.map((k) => `<button data-offri="${e(k)}" aria-pressed="${k === mia}">${P.carta(k, { mini: true, ferma: true })}${loro && !loro.mie.includes(k) ? '<em>gli manca</em>' : ''}</button>`).join('')}</div>` : '<p class="z-niente">Non hai doppioni.<br>Apri qualche bustina e torna!</p>'}
                ${loro ? `<p class="m-nota">I suoi doppioni: tocca quello che vorresti</p>${loro.doppie.length ? `<div class="k-album">${loro.doppie.map((k) => `<button data-chiedi="${e(k)}">${P.carta(k, { mini: true, ferma: true })}${PesciStore.leggi().carte.mie[k] ? '' : '<em>ti manca</em>'}</button>`).join('')}</div>` : '<p class="z-niente">Non ha doppioni.</p>'}` : ''}`;
            q('.z-corpo').scrollTop = su;
        };
        const cambiato = () => { okMio = okSuo = false; vedi(); };
        const fatto = (da, per) => {
            mia = sua = null; okMio = okSuo = false; sospeso = null;
            suoni.carta(); suoni.brilla(); vibra([30, 30, 80]);
            dici(`Scambio fatto! ${P.nome(per)} è tua.`);
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['amici', 'carta scambiata'] }));
            offri(); vedi();
        };
        /** L'Host fa partire lo scambio quando tutti e due hanno detto di sì. */
        const concludi = () => { if (!st.host || !okMio || !okSuo || sospeso) return; sospeso = { n: ++numero, da: mia, per: sua }; st.invia({ k: 'esegui', n: numero, da: sua, per: mia }); };
        lega(st, el, {
            lontano(si) { if (si) return; offri(); st.invia({ k: 'scelta', c: mia }); if (ultimo) st.invia({ k: 'fatto', n: ultimo }); if (sospeso) st.invia({ k: 'esegui', n: sospeso.n, da: sospeso.per, per: sospeso.da }); },
            fine(testo) { finito = true; q('.am-banco').innerHTML = ''; q('.z-corpo').innerHTML = `<div class="p-scheda am-scheda"><h2>${e(testo)}</h2><p>Le carte scambiate restano tue.</p><button class="btn" data-lascia>Chiudi</button></div>`; dici(''); },
            messaggio(m) {
                if (m.k === 'carte') { loro = { doppie: listaBuona(m.doppie), mie: listaBuona(m.mie) }; if (sua && !loro.doppie.includes(sua) && !sospeso) { sua = null; cambiato(); } else vedi(); }
                else if (m.k === 'scelta') { if (sospeso) return; const c = m.c === null ? null : listaBuona([m.c])[0] ?? null; if (c !== sua) { sua = c; cambiato(); } }
                else if (m.k === 'vorrei') { const [c] = listaBuona([m.c]); if (c) dici(`${lui} vorrebbe: ${P.nome(c)}`); }
                else if (m.k === 'ok') { if (m.da !== sua || m.per !== mia) return; okSuo = true; vedi(); concludi(); }
                else if (m.k === 'esegui' && !st.host) {
                    if (m.n === ultimo) return st.invia({ k: 'fatto', n: ultimo });
                    if (!okMio || m.da !== mia || m.per !== sua) return st.invia({ k: 'annulla', n: m.n });
                    if (!P.baratta(mia, sua).ok) { dici('Lo scambio non è riuscito.'); cambiato(); return st.invia({ k: 'annulla', n: m.n }); }
                    ultimo = m.n; st.invia({ k: 'fatto', n: m.n }); fatto(mia, sua);
                } else if (m.k === 'fatto' && sospeso?.n === m.n) { const { da, per } = sospeso; if (P.baratta(da, per).ok) fatto(da, per); else { sospeso = null; cambiato(); } }
                else if (m.k === 'annulla' && sospeso?.n === m.n) { sospeso = null; dici('Lo scambio non è riuscito.'); cambiato(); }
            }
        });
        el.onclick = ({ target }) => {
            const b = target.closest('button'), d = b?.dataset;
            if (!b) return;
            suoni.sveglia();
            if (b.matches('.p-chiudi') || 'lascia' in d) chiudi();
            else if (d.offri) { if (sospeso || okMio && okSuo) return; mia = mia === d.offri ? null : d.offri; suoni.carta(); st.invia({ k: 'scelta', c: mia }); cambiato(); }
            else if (d.chiedi) { st.invia({ k: 'vorrei', c: d.chiedi }); dici('Gliel\'ho chiesta!'); }
            else if ('ok' in d) { okMio = true; st.invia({ k: 'ok', da: mia, per: sua }); vedi(); concludi(); }
        };
        offri(); vedi();
    }

    return { apri, lega, nomeDi, get aperto() { return aperto; } };
})();
