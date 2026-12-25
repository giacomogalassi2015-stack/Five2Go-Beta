'use strict';
/* Zaino: la cassetta da pesca con la squadra (5 posti) e il deposito (100). Si apre con Squadra.apri().
   Qui c'è solo lo schermo: regole e salvataggio stanno in pesciStore.js, i disegni dei pesci in pesca.js. */
const Squadra = (() => {
    const STATISTICHE = [['ps', 'PS'], ['att', 'Attacco'], ['dif', 'Difesa'], ['vel', 'Velocità']];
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
    const barraPs = (p) => barra('PS', p.psAttuali, p.psMax, p.psAttuali / p.psMax > 0.5 ? 'ps' : p.psAttuali / p.psMax > 0.2 ? 'ps meta' : 'ps poco', `${p.psAttuali}/${p.psMax}`);
    const barraXp = (p) => {
        const s = specie(p), da = PesciStore.xpPerLivello(s, p.livello), a = PesciStore.xpPerLivello(s, p.livello + 1);
        return p.livello >= 100 ? barra('XP', 1, 1, 'xp', 'max') : barra('XP', p.xp - da, a - da, 'xp', `${p.xp - da}/${a - da}`);
    };

    async function apri({ dove = document.body, chiusa = () => {} } = {}) {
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
        try { dati = await Pesca.carica(); Lotta.talenti.usaDati(dati); } catch (errore) {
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
            mostra(`<p class="z-borsa"><b>🪙 ${monete}</b>${Object.entries(dati.mercato.aiuti).filter(([k]) => borsa[k]).map(([k, x]) => `<span title="${e(x.nome)}">${x.icona} ${borsa[k]}</span>`).join('')}${Object.entries(dati.mercato.attrezzi).filter(([k]) => attrezzi[k].livello).map(([k, x]) => `<span title="${e(x.livelli[attrezzi[k].livello - 1].nome)}">${x.icona} ${attrezzi[k].resta}</span>`).join('')}${Object.entries(Obiettivi.TESORI).filter(([k]) => tesori[k]).map(([k, x]) => `<span title="${e(x.nome)}">${x.icona} ${tesori[k]}</span>`).join('')}</p>${squadra.length ? '' : '<p class="z-niente">🎣 Non hai ancora pesci.<br>Vai alla Spiaggia e pesca il primo!</p>'}<ol class="z-squadra">${squadra.map((p, i) => {
                const s = specie(p);
                return `<li class="z-pesce${i ? '' : ' capo'}"><button class="z-foto" data-scheda="${e(p.uid)}" aria-label="Scheda di ${e(s.nome)}">${Pesca.figura(s, false, p.borgoCattura)}</button>
                    <div class="z-dati">${i ? '' : '<b class="z-capo">👑 Caposquadra</b>'}<h2>${e(s.nome)} <small>Liv. ${p.livello}</small></h2>${Pesca.badge(p.borgoCattura)} ${tipo(s.tipo)}${barraPs(p)}${barraXp(p)}</div>
                    <p class="z-mosse" aria-label="Mosse">${s.mosse.map((m) => `<span data-tipo="${e(m.tipo)}">${e(m.nome)}</span>`).join('')}</p>
                    ${PesciStore.offertaTalenti(p) ? `<button class="z-impara" data-scheda="${e(p.uid)}">🎓 Può imparare un talento: scegli</button>` : ''}<div class="z-comandi">${i ? `<button data-primo="${e(p.uid)}" aria-label="Metti primo ${e(s.nome)}">👑 Primo</button>` : ''}<button data-deposita="${e(p.uid)}">📦 Deposito</button><button data-scheda="${e(p.uid)}">🔍 Scheda</button></div></li>`;
            }).join('')}${vuoti ? `<li class="z-vuoto">${vuoti === 1 ? '1 posto libero' : `${vuoti} posti liberi`}${deposito.length ? '<button data-tab="deposito">Scegli dal deposito</button>' : '<span>Vai in spiaggia e pesca!</span>'}</li>` : ''}</ol>${Pesca.ciclo()}`);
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
            vittoria: () => `Vinci una sfida${r.valore ? ` a ${r.valore.map((b) => dati.regioni[b].nome).join(' o ')}` : ''}`
        })[r.che]();
        const crescita = (p) => {
            const strade = specie(p).evoluzioni ?? [], visti = Pesca.collezione();
            return strade.length ? `<h3>✨ ${strade.length > 1 ? 'Può diventare' : 'Diventerà'}</h3><ul class="z-strade">${strade.map((v) => {
                const s = PesciStore.specie(v.in), noto = visti[s.id];
                return `<li>${Pesca.figura(s, !noto, noto ? p.borgoCattura : '')}<div><b>${noto ? e(s.nome) : '???'}</b>${PesciStore.requisiti(p, v).map((r) => `<span${r.ok ? ' class="fatto"' : ''}>${r.ok ? '✓' : r.che === 'pesoMax' ? '✗' : '○'} ${e(requisito(r, p))}</span>`).join('')}</div></li>`;
            }).join('')}</ul>` : '';
        };

        /** Pulsanti per i premi del pass, solo se servono a questo pesce. */
        const premi = (p) => {
            const { tesori } = PesciStore.leggi(), visti = Pesca.collezione(), strade = tesori.pietra ? PesciStore.stradePietra(p) : [];
            return `${tesori.caramella && p.livello < 100 ? `<button class="forte" data-caramella="${e(p.uid)}">🍬 Dai la Caramella rara (${tesori.caramella})</button>` : ''}${strade.map((v) => `<button class="forte" data-pietra="${e(v.in)}" data-di="${e(p.uid)}">💎 Usa la Pietra${strade.length > 1 ? `: ${visti[v.in] ? e(PesciStore.specie(v.in).nome) : `strada ${strade.indexOf(v) + 1}`}` : ` evolutiva (${tesori.pietra})`}</button>`).join('')}`;
        };
        const evolvi = async (uid, pietra) => {
            const { squadra, deposito } = PesciStore.leggi(), p = [...squadra, ...deposito].find((x) => x.uid === uid);
            if (!p) return vediSquadra();
            const prima = specie(p), dopo = PesciStore.specie(pietra);
            mostra(`<article class="p-scheda"><div class="l-muta">${Pesca.figura(prima, false, p.borgoCattura)}</div></article>`);
            const m = q('.l-muta');
            await Lotta.evoluzione.alterna(m, prima, dopo);
            if (!m.isConnected) return; // chiuso o cambiata scheda: la Pietra non è stata usata
            const r = Lotta.evoluzione.evolvi(uid, null, pietra);
            if (!r.ok) { avvisa(r.motivo); return vediScheda(uid); }
            mostra(`<article class="p-scheda">${Lotta.evoluzione.nuovaForma(r)}<button class="btn" data-scheda="${e(uid)}">Avanti</button></article>`, '.btn');
        };

        /** Talenti: quelli che ha, quello da scegliere e a che livello arriva il prossimo. */
        const talenti = (p) => {
            const scelta = Lotta.talenti.scelta(p), prossimo = dati.livelliTalento.find((x) => x > p.livello);
            return `<h3>🎓 Talenti</h3>${p.talenti.length ? `<p class="z-talenti">${Lotta.talenti.icone(p)}</p>` : ''}${scelta ? `<p>Può imparare un talento: resta per sempre.</p>${scelta}` : prossimo ? `<p><small>Il prossimo al livello ${prossimo}.</small></p>` : ''}`;
        };

        /* ── Scheda di un pesce ── */
        const vediScheda = (uid) => {
            const { squadra, deposito } = PesciStore.leggi();
            const posto = squadra.findIndex((x) => x.uid === uid), p = squadra[posto] ?? deposito.find((x) => x.uid === uid);
            if (!p) return vista === 'squadra' ? vediSquadra() : vediDeposito();
            const s = specie(p), forza = PesciStore.statistiche(s, p.livello), massima = Math.max(...Object.values(forza));
            const manca = PesciStore.xpPerLivello(s, p.livello + 1) - p.xp;
            mostra(`<button class="btn alt z-torna" data-tab="${vista}">← ${vista === 'squadra' ? 'Squadra' : 'Deposito'}</button><article class="p-scheda">${Pesca.figura(s, false, p.borgoCattura)}<h2>${e(s.nome)} <small>Liv. ${p.livello}</small></h2><p>${Pesca.badge(p.borgoCattura)} ${Pesca.stelle(s)} ${tipo(s.tipo)}</p>
                ${barraPs(p)}${barraXp(p)}${p.livello < 100 ? `<p><small>Al livello ${p.livello + 1} mancano ${manca} XP</small></p>` : ''}
                <dl><div><dt>Peso</dt><dd>${Pesca.peso(p.peso)}</dd></div><div><dt>Pescato a</dt><dd>${e(dati.regioni[p.borgoCattura]?.nome ?? '—')}</dd></div></dl>${Pesca.forteDebole(p.borgoCattura)}
                <ul class="p-stats">${STATISTICHE.map(([k, n]) => `<li><span>${n}</span><i style="--v:${forza[k] / massima * 100}%"></i><b>${forza[k]}</b></li>`).join('')}</ul>
                ${talenti(p)}${crescita(p)}<h3>Mosse</h3><ul class="z-elenco">${s.mosse.map((m) => `<li data-tipo="${e(m.tipo)}"><b>${e(m.nome)}</b>${tipo(m.tipo)}<small>${m.potenza ? `Forza ${m.potenza} · ${e(dati.mare.quote[m.quota])}${m.larga ? ' · larga' : ''} · ` : ''}fiato ${Duello.costo(m)}${m.effetto ? `<br>${e(dati.effetti[m.effetto].testo)}` : ''}</small></li>`).join('')}</ul>
                <div class="z-comandi">${premi(p)}${posto < 0 ? `<button class="forte" data-schiera="${e(uid)}">🎒 Metti in squadra</button>` : `${posto ? `<button data-primo="${e(uid)}">👑 Metti primo</button>` : ''}<button data-deposita="${e(uid)}">📦 Deposito</button>`}<button data-libera="${e(uid)}">🌊 Libera</button></div></article>`, '.z-torna');
        };
        const vediCambio = (uid) => {
            const { squadra, deposito } = PesciStore.leggi(), nuovo = deposito.find((p) => p.uid === uid);
            if (!nuovo) return vediDeposito();
            mostra(`<button class="btn alt z-torna" data-scheda="${e(uid)}">← ${e(specie(nuovo).nome)}</button><h2 class="z-titolo">Chi torna nel deposito?</h2><div class="z-scambio">${squadra.map((p, i) => `<button data-fuori="${e(p.uid)}" data-entra="${e(uid)}">${Pesca.figura(specie(p), false, p.borgoCattura)}<b>${i ? '' : '👑 '}${e(specie(p).nome)}${Pesca.badge(p.borgoCattura)}</b><small>Liv. ${p.livello}</small></button>`).join('')}</div>`, '.z-torna');
        };

        const nome = (uid) => { const { squadra, deposito } = PesciStore.leggi(); const p = [...squadra, ...deposito].find((x) => x.uid === uid); return p ? specie(p).nome : ''; };
        /** Dopo un comando: messaggio e ritorno alla squadra, oppure il motivo del rifiuto. */
        const esito = (r, testo, poi = vediSquadra) => { avvisa(r.ok ? testo : r.motivo); if (r.ok) poi(); };
        el.onclick = ({ target }) => {
            const b = target.closest('button');
            if (!b) return;
            const { tab, scheda, primo, deposita, schiera, libera, fuori, entra, caramella, pietra, di, talento } = b.dataset;
            if (b.matches('.p-chiudi')) return chiudi();
            avvisa();
            if (tab) (tab === 'squadra' ? vediSquadra : vediDeposito)();
            else if (scheda) (vediScheda(scheda), b.matches('.z-impara') && corpo.querySelector('.l-talenti')?.scrollIntoView({ block: 'center' }));
            else if (talento) { const r = PesciStore.impara(di, talento); if (r.ok) { Pesca.suoni.sveglia(); Pesca.suoni.preso(); } vediScheda(di); avvisa(r.ok ? `${nome(di)} ha imparato ${dati.talenti[talento].nome}!` : r.motivo); }
            else if (primo) { const n = nome(primo); esito(PesciStore.riordina(primo, 0), `${n} è il nuovo caposquadra!`); }
            else if (deposita) { const n = nome(deposita); esito(PesciStore.inDeposito(deposita), `${n} riposa nel deposito.`); }
            else if (schiera) {
                if (PesciStore.leggi().squadra.length >= PesciStore.MAX_SQUADRA) vediCambio(schiera);
                else { const n = nome(schiera); esito(PesciStore.inSquadra(schiera), `${n} entra in squadra!`); }
            } else if (fuori) { const n = nome(entra); esito(PesciStore.inSquadra(entra, fuori), `${n} entra in squadra!`); }
            else if ((caramella || pietra) && !b.matches('.certo')) { b.classList.add('certo'); b.textContent = caramella ? '🍬 Tocca ancora per dargliela' : '💎 Tocca ancora: non si torna indietro'; }
            else if (caramella) {
                const r = PesciStore.caramella(caramella);
                if (r.ok) { Pesca.suoni.sveglia(); Pesca.suoni.preso(); }
                vediScheda(caramella);
                avvisa(r.ok ? `Gnam! ${nome(caramella)} sale al livello ${r.a.livello}.` : r.motivo);
            } else if (pietra) { Pesca.suoni.sveglia(); evolvi(di, pietra); }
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
