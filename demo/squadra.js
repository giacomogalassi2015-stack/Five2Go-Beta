'use strict';
/* Zaino: la cassetta da pesca con la squadra (5 posti) e il deposito (100). Si apre con Squadra.apri().
   Qui c'è solo lo schermo: regole e salvataggio stanno in pesciStore.js, i disegni dei pesci in pesca.js. */
const Squadra = (() => {
    const ORDINI = {
        recenti: ['Ultimi arrivati', () => 0],
        livello: ['Livello', (a, b) => b.livello - a.livello],
        peso: ['Peso', (a, b) => b.peso - a.peso],
        nome: ['Nome', (a, b) => specie(a).nome.localeCompare(specie(b).nome)]
    };
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const specie = (p) => PesciStore.specie(p.specieId);

    let aperta = false;

    const tipo = (t) => `<span class="z-tipo" data-tipo="${e(t)}">${e(t)}</span>`;
    const barra = (nome, valore, massimo, classe, testo) => `<div class="z-barra ${classe}"><span>${nome}</span><i style="--v:${massimo ? Math.min(100, valore / massimo * 100) : 100}%"></i><b>${testo}</b></div>`;
    const barraXp = (p) => {
        const s = specie(p), da = PesciStore.xpPerLivello(s, p.livello), a = PesciStore.xpPerLivello(s, p.livello + 1);
        return p.livello >= 100 ? barra('XP', 1, 1, 'xp', 'max') : barra('XP', p.xp - da, a - da, 'xp', `${p.xp - da}/${a - da}`);
    };

    async function apri({ dove = document.body, chiusa = () => {}, borgo = '' } = {}) {
        if (aperta) return;
        aperta = true;
        const el = document.createElement('dialog');
        el.className = 'pesca zaino';
        el.setAttribute('aria-label', 'Zaino: squadra e deposito');
        el.innerHTML = '<p class="p-attendi">Apro lo zaino…</p>';
        dove.append(el);
        const chiudi = () => { if (!aperta) return; aperta = false; removeEventListener('hashchange', chiudi); el.remove(); chiusa(); };
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi); // cambiata pagina con il tasto Indietro
        el.showModal();
        let dati;
        try { dati = await Pesca.carica(); } catch (errore) {
            console.error(errore);
            if (!el.open) return;
            el.innerHTML = '<p class="p-attendi">Lo zaino non si apre. Controlla la connessione e riprova.<button class="btn">Chiudi</button></p>';
            el.querySelector('button').onclick = chiudi;
            return;
        }
        if (!el.open) return;

        el.innerHTML = `<div class="p-testa"><div role="tablist"><button role="tab" id="z-t1" data-tab="squadra" aria-controls="z-corpo"><i aria-hidden="true">🎒 </i>Squadra <b></b></button><button role="tab" id="z-t2" data-tab="deposito" aria-controls="z-corpo"><i aria-hidden="true">📦 </i>Deposito <b></b></button></div><button class="p-chiudi" aria-label="Chiudi lo zaino">✕</button></div>
            <p class="z-msg" role="status"></p><div class="z-corpo" id="z-corpo" role="tabpanel" tabindex="-1"></div>`;
        const q = (s) => el.querySelector(s);
        const corpo = q('.z-corpo'), msg = q('.z-msg');
        const filtri = { borgo: '', tipo: '', rarita: '', ordine: 'recenti' };
        let vista = 'squadra';

        const mostra = (html, fuoco) => {
            const { squadra, deposito } = PesciStore.leggi();
            q('#z-t1 b').textContent = `${squadra.length}/${PesciStore.MAX_SQUADRA}`;
            q('#z-t2 b').textContent = `${deposito.length}/${PesciStore.MAX_DEPOSITO}`;
            el.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === vista)));
            corpo.setAttribute('aria-labelledby', vista === 'squadra' ? 'z-t1' : 'z-t2');
            corpo.innerHTML = html;
            corpo.scrollTop = 0;
            Pesca.riempiFigure(corpo);
            (corpo.querySelector(fuoco) ?? corpo).focus({ preventScroll: true });
        };
        const avvisa = (testo = '') => { msg.textContent = testo; };

        /* ── Squadra ── */
        const vediSquadra = () => {
            vista = 'squadra';
            const { squadra, deposito, monete, borsa, attrezzi, tesori } = PesciStore.leggi();
            const vuoti = PesciStore.MAX_SQUADRA - squadra.length;
            mostra(`<p class="z-borsa"><b>🪙 ${monete}</b>${Object.entries(dati.mercato.aiuti).filter(([k]) => borsa[k]).map(([k, x]) => `<span title="${e(x.nome)}">${x.icona} ${borsa[k]}</span>`).join('')}${Object.entries(dati.mercato.attrezzi).filter(([k]) => attrezzi[k].livello).map(([k, x]) => `<span title="${e(x.livelli[attrezzi[k].livello - 1].nome)}">${x.icona} ${attrezzi[k].resta}</span>`).join('')}${Object.entries(Obiettivi.TESORI).filter(([k]) => tesori[k]).map(([k, x]) => `<span title="${e(x.nome)}">${x.icona} ${tesori[k]}</span>`).join('')}</p>${squadra.length ? '' : '<p class="z-niente">🎣 Non hai ancora pesci.<br>Vai alla Spiaggia e pesca il primo!</p>'}<ol class="z-squadra">${squadra.map((p) => {
                const s = specie(p);
                return `<li class="z-pesce"><button class="z-foto" data-scheda="${e(p.uid)}" aria-label="Scheda di ${e(s.nome)}">${Pesca.figura(s, false, p.borgoCattura)}</button>
                    <div class="z-dati"><h2>${e(s.nome)} <small>Liv. ${p.livello}</small></h2>${Pesca.badge(p.borgoCattura)} ${tipo(s.tipo)}${barraXp(p)}</div>
                    ${PesciStore.evoluzionePronta(p, borgo) ? `<button class="z-impara" data-scheda="${e(p.uid)}">✨ Può evolversi: guarda come</button>` : ''}<div class="z-comandi"><button data-deposita="${e(p.uid)}">📦 Deposito</button><button data-scheda="${e(p.uid)}">🔍 Scheda</button></div></li>`;
            }).join('')}${vuoti ? `<li class="z-vuoto">${vuoti === 1 ? '1 posto libero' : `${vuoti} posti liberi`}${deposito.length ? '<button data-tab="deposito">Scegli dal deposito</button>' : '<span>Vai in spiaggia e pesca!</span>'}</li>` : ''}</ol>${squadra.length ? '<p class="m-nota">La squadra cresce a ogni pesce che prendi.</p>' : ''}`);
        };

        /* ── Deposito ── */
        const vediDeposito = (fuoco) => {
            vista = 'deposito';
            const { deposito } = PesciStore.leggi();
            if (!deposito.length) return mostra('<p class="z-niente">📦 Il deposito è vuoto.<br>Con la squadra al completo, i nuovi pesci arrivano qui.</p>');
            const scelti = deposito.filter((p) => (!filtri.borgo || p.borgoCattura === filtri.borgo) && (!filtri.tipo || specie(p).tipo === filtri.tipo) && (!filtri.rarita || specie(p).rarita === filtri.rarita)).sort(ORDINI[filtri.ordine][1]);
            const menu = (nome, etichetta, voci) => `<label>${etichetta}<select data-filtro="${nome}">${voci.map(([v, n]) => `<option value="${e(v)}"${v === filtri[nome] ? ' selected' : ''}>${e(n)}</option>`).join('')}</select></label>`;
            mostra(`<div class="z-filtri">${menu('borgo', 'Borgo', [['', 'Tutti'], ...Object.entries(dati.regioni).map(([b, r]) => [b, r.nome])])}${menu('tipo', 'Tipo', [['', 'Tutti'], ...['Acqua', 'Scoglio', 'Sabbia', 'Profondo'].map((t) => [t, t])])}${menu('rarita', 'Rarità', [['', 'Tutte'], ...Object.keys(Pesca.RARITA).map((r) => [r, r[0].toUpperCase() + r.slice(1)])])}${menu('ordine', 'Ordina', Object.entries(ORDINI).map(([k, [n]]) => [k, n]))}</div>
                ${scelti.length ? `<div class="z-box">${scelti.map((p) => {
                    const s = specie(p);
                    return `<button data-scheda="${e(p.uid)}" style="--r:${Pesca.RARITA[s.rarita].colore}">${Pesca.figura(s, false, p.borgoCattura)}<b>${e(s.nome)}</b><small>Liv. ${p.livello}</small>${Pesca.badge(p.borgoCattura)}</button>`;
                }).join('')}</div>` : '<p class="z-niente">Nessun pesce con questi filtri.</p>'}`, fuoco);
        };

        /* ── Crescita: dove può arrivare e cosa manca ── */
        const requisito = (r, p) => ({
            livello: () => `Livello ${r.valore}`, pesoMin: () => `Almeno ${Pesca.peso(r.valore)} (ora ${Pesca.peso(p.peso)})`, pesoMax: () => `Non più di ${Pesca.peso(r.valore)} (ora ${Pesca.peso(p.peso)})`,
            borgo: () => `Portalo a ${r.valore.map((b) => dati.regioni[b].nome).join(', ').replace(/, ([^,]*)$/, ' o $1')}`
        })[r.che]();
        const crescita = (p) => {
            const strade = specie(p).evoluzioni ?? [], visti = Pesca.collezione();
            return strade.length ? `<h3>✨ ${strade.length > 1 ? 'Può diventare' : 'Diventerà'}</h3><ul class="z-strade">${strade.map((v) => {
                const s = PesciStore.specie(v.in), noto = visti[s.id];
                return `<li>${Pesca.figura(s, !noto, noto ? p.borgoCattura : '')}<div><b>${noto ? e(s.nome) : '???'}</b>${PesciStore.requisiti(p, v, borgo).map((r) => `<span${r.ok ? ' class="fatto"' : ''}>${r.ok ? '✓' : r.che === 'pesoMax' ? '✗' : '○'} ${e(requisito(r, p))}</span>`).join('')}</div></li>`;
            }).join('')}</ul>` : '';
        };

        /** Evoluzione e premi del pass, solo se servono a questo pesce. */
        const premi = (p) => {
            const { tesori } = PesciStore.leggi(), visti = Pesca.collezione(), strade = tesori.pietra && !PesciStore.evoluzionePronta(p, borgo) ? PesciStore.stradePietra(p) : [];
            const pronta = PesciStore.evoluzionePronta(p, borgo);
            return `${pronta ? `<button class="forte" data-evolvi="${e(pronta.in)}" data-di="${e(p.uid)}">✨ Fallo evolvere</button>` : ''}${tesori.caramella && p.livello < 100 ? `<button class="forte" data-caramella="${e(p.uid)}">🍬 Dai la Caramella rara (${tesori.caramella})</button>` : ''}${strade.map((v) => `<button class="forte" data-pietra="${e(v.in)}" data-di="${e(p.uid)}">💎 Usa la Pietra${strade.length > 1 ? `: ${visti[v.in] ? e(PesciStore.specie(v.in).nome) : `strada ${strade.indexOf(v) + 1}`}` : ` evolutiva (${tesori.pietra})`}</button>`).join('')}`;
        };
        /** Le due sagome si alternano, sempre più in fretta. */
        const alterna = async (m, prima, dopo) => {
            const a = [Pesca.figura(prima, true), Pesca.figura(dopo, true)], quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
            for (let i = 0; i < (quieto ? 2 : 13) && m.isConnected; i++) {
                m.innerHTML = a[i % 2]; Pesca.riempiFigure(m);
                m.style.setProperty('--luce', i / 13);
                Pesca.suoni.mulinello();
                await new Promise((r) => { setTimeout(r, 420 - i * 28); });
            }
        };
        /** `verso`: la specie nuova. `pietra`: si usa la Pietra al posto di peso e borgo. */
        const evolvi = async (uid, verso, pietra) => {
            const { squadra, deposito } = PesciStore.leggi(), p = [...squadra, ...deposito].find((x) => x.uid === uid);
            if (!p) return vediSquadra();
            mostra('<article class="p-scheda"><div class="l-muta"></div></article>');
            const m = q('.l-muta');
            await alterna(m, specie(p), PesciStore.specie(verso));
            if (!m.isConnected) return; // chiuso o cambiata scheda: non è successo niente
            const r = PesciStore.evolvi(uid, borgo, pietra ? verso : null);
            if (!r.ok) { avvisa(r.motivo); return vediScheda(uid); }
            Pesca.registra(r.dopo, r.pesce.peso, r.pesce.borgoCattura);
            Pesca.suoni.preso(); Pesca.vibra([60, 40, 60, 40, 160]);
            document.dispatchEvent(new CustomEvent('villaggio', { detail: ['evoluzione', r.dopo.nome] }));
            mostra(`<article class="p-scheda"><div class="l-muta fatta">${Pesca.figura(r.dopo, false, r.pesce.borgoCattura)}</div><b class="p-nuovo">✨ Evoluzione!</b><h2>${e(r.dopo.nome)}</h2><p>${Pesca.stelle(r.dopo)} ${tipo(r.dopo.tipo)}</p><p>${e(r.dopo.nota)}</p><button class="btn" data-scheda="${e(uid)}">Avanti</button></article>`, '.btn');
        };

        /* ── Scheda di un pesce ── */
        const vediScheda = (uid) => {
            const { squadra, deposito } = PesciStore.leggi();
            const posto = squadra.findIndex((x) => x.uid === uid), p = squadra[posto] ?? deposito.find((x) => x.uid === uid);
            if (!p) return vista === 'squadra' ? vediSquadra() : vediDeposito();
            const s = specie(p);
            const manca = PesciStore.xpPerLivello(s, p.livello + 1) - p.xp;
            mostra(`<button class="btn alt z-torna" data-tab="${vista}">← ${vista === 'squadra' ? 'Squadra' : 'Deposito'}</button><article class="p-scheda">${Pesca.figura(s, false, p.borgoCattura)}<h2>${e(s.nome)} <small>Liv. ${p.livello}</small></h2><p>${Pesca.badge(p.borgoCattura)} ${Pesca.stelle(s)} ${tipo(s.tipo)}</p>
                ${barraXp(p)}${p.livello < 100 ? `<p><small>Al livello ${p.livello + 1} mancano ${manca} XP</small></p>` : ''}
                <dl><div><dt>Peso</dt><dd>${Pesca.peso(p.peso)}</dd></div><div><dt>Pescato a</dt><dd>${e(dati.regioni[p.borgoCattura]?.nome ?? '—')}</dd></div><div><dt>Al Mercato vale</dt><dd>🪙 ${PesciStore.prezzo(p)}</dd></div></dl>
                ${crescita(p)}
                <div class="z-comandi">${premi(p)}${posto < 0 ? `<button class="forte" data-schiera="${e(uid)}">🎒 Metti in squadra</button>` : `<button data-deposita="${e(uid)}">📦 Deposito</button>`}<button data-libera="${e(uid)}">🌊 Libera</button></div></article>`, '.z-torna');
        };
        const vediCambio = (uid) => {
            const { squadra, deposito } = PesciStore.leggi(), nuovo = deposito.find((p) => p.uid === uid);
            if (!nuovo) return vediDeposito();
            mostra(`<button class="btn alt z-torna" data-scheda="${e(uid)}">← ${e(specie(nuovo).nome)}</button><h2 class="z-titolo">Chi torna nel deposito?</h2><div class="z-scambio">${squadra.map((p) => `<button data-fuori="${e(p.uid)}" data-entra="${e(uid)}">${Pesca.figura(specie(p), false, p.borgoCattura)}<b>${e(specie(p).nome)}${Pesca.badge(p.borgoCattura)}</b><small>Liv. ${p.livello}</small></button>`).join('')}</div>`, '.z-torna');
        };

        const nome = (uid) => { const { squadra, deposito } = PesciStore.leggi(); const p = [...squadra, ...deposito].find((x) => x.uid === uid); return p ? specie(p).nome : ''; };
        /** Dopo un comando: messaggio e ritorno alla squadra, oppure il motivo del rifiuto. */
        const esito = (r, testo, poi = vediSquadra) => { avvisa(r.ok ? testo : r.motivo); if (r.ok) poi(); };
        el.onclick = ({ target }) => {
            const b = target.closest('button');
            if (!b) return;
            const { tab, scheda, deposita, schiera, libera, fuori, entra, caramella, pietra, di, evolvi: verso } = b.dataset;
            if (b.matches('.p-chiudi')) return chiudi();
            avvisa();
            if (tab) (tab === 'squadra' ? vediSquadra : vediDeposito)();
            else if (scheda) vediScheda(scheda);
            else if (deposita) { const n = nome(deposita); esito(PesciStore.inDeposito(deposita), `${n} riposa nel deposito.`); }
            else if (schiera) {
                if (PesciStore.leggi().squadra.length >= PesciStore.MAX_SQUADRA) vediCambio(schiera);
                else { const n = nome(schiera); esito(PesciStore.inSquadra(schiera), `${n} entra in squadra!`); }
            } else if (fuori) { const n = nome(entra); esito(PesciStore.inSquadra(entra, fuori), `${n} entra in squadra!`); }
            else if ((caramella || pietra || verso) && !b.matches('.certo')) { b.classList.add('certo'); b.textContent = caramella ? '🍬 Tocca ancora per dargliela' : `${pietra ? '💎' : '✨'} Tocca ancora: non si torna indietro`; }
            else if (caramella) {
                const r = PesciStore.caramella(caramella);
                if (r.ok) { Pesca.suoni.sveglia(); Pesca.suoni.preso(); }
                vediScheda(caramella);
                avvisa(r.ok ? `Gnam! ${nome(caramella)} sale al livello ${r.pesce.livello}.` : r.motivo);
            } else if (pietra || verso) { Pesca.suoni.sveglia(); evolvi(di, pietra || verso, Boolean(pietra)); }
            else if (libera) {
                if (!b.matches('.sicuro')) { b.classList.add('sicuro'); b.textContent = 'Tocca ancora per liberarlo'; return; }
                const n = nome(libera);
                esito(PesciStore.libera(libera), `${n} torna in mare.`, vista === 'squadra' ? vediSquadra : vediDeposito);
            }
        };
        el.onchange = ({ target }) => { const f = target.dataset.filtro; if (f) { filtri[f] = target.value; vediDeposito(`[data-filtro=${f}]`); } };

        vediSquadra();
        document.dispatchEvent(new CustomEvent('villaggio', { detail: ['zaino', 'aperto'] }));
    }

    return { apri, get aperta() { return aperta; } };
})();
