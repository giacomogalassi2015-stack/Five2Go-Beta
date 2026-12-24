'use strict';
/* Obiettivi: tre al giorno, uguali per tutti (li sceglie la data), e il pass della settimana da lunedì a domenica.
   Ogni obiettivo dà monete e un bollino sul pass; il traguardo finale fa scegliere fra Caramella rara e Pietra evolutiva.
   Gli altri moduli raccontano cosa succede con Obiettivi.segna('pesca', {...}); i premi arrivano da soli. Si legge nel passaporto (villaggio.js). */
const Obiettivi = (() => {
    const CHIAVE = 'five2go-obiettivi', MONETE = 15;
    /** Traguardi del pass: bollini necessari e premio. Le posizioni sono salvate: non cambiare l'ordine. */
    const PASS = [
        { a: 3, icona: '🪙', nome: '25 monete', premio: { monete: 25 } },
        { a: 6, icona: '🪱', nome: '2 esche saporite', premio: { aiuti: { esca: 2 } } },
        { a: 9, icona: '🪙', nome: '50 monete', premio: { monete: 50 } },
        { a: 12, icona: '✨', nome: 'Esca luccicante', premio: { aiuti: { lustrino: 1 } } },
        { a: 15, icona: '🎁', nome: 'Caramella o Pietra', scelta: true }
    ];
    const TESORI = {
        caramella: { icona: '🍬', nome: 'Caramella rara', testo: 'Un pesce sale subito di un livello.' },
        pietra: { icona: '💎', nome: 'Pietra evolutiva', testo: 'Un pesce al livello giusto si evolve subito: non contano peso, borgo e sfide.' }
    };
    /* Un modello: su = cosa succede, quanti, se = condizione, chiave = conta solo cose diverse. `b` è il borgo del giorno. */
    const MODELLI = [
        [ // per scaldarsi
            { id: 'pesci', icona: '🎣', t: 'Pesca 4 pesci', su: 'pesca', quanti: 4 },
            { id: 'specie', icona: '🐠', t: 'Pesca 3 specie diverse', su: 'pesca', quanti: 3, chiave: (x) => x.specie },
            { id: 'lanci', icona: '🎯', t: 'Fai 3 lanci perfetti', su: 'lancio', quanti: 3 },
            { id: 'acqua', icona: '🌊', t: 'Pesca 2 pesci di tipo Acqua', su: 'pesca', quanti: 2, se: (x) => x.tipo === 'Acqua' },
            { id: 'scoglio', icona: '🪨', t: 'Pesca 2 pesci di tipo Scoglio', su: 'pesca', quanti: 2, se: (x) => x.tipo === 'Scoglio' }
        ],
        [ // serve un po' di mestiere
            { id: 'borgo', icona: '📍', t: (b) => `Pesca 2 pesci a ${b}`, su: 'pesca', quanti: 2, se: (x, b) => x.borgo === b },
            { id: 'stelle', icona: '⭐', t: 'Pesca un pesce da 2 stelle in su', su: 'pesca', quanti: 1, se: (x) => x.stelle > 1 },
            { id: 'grosso', icona: '🐋', t: 'Pesca un bestione: almeno 1 kg', su: 'pesca', quanti: 1, se: (x) => Pesca.bestione(x.kg) },
            { id: 'tempo', icona: '🌦️', t: 'Pesca un pesce che ama il tempo di oggi', su: 'pesca', quanti: 1, se: (x) => x.gradito > 0 },
            { id: 'sabbia', icona: '🏖️', t: 'Pesca un pesce di tipo Sabbia', su: 'pesca', quanti: 1, se: (x) => x.tipo === 'Sabbia' }
        ],
        [ // lontano dalla canna
            { id: 'sfida', icona: '⚔️', t: (b) => `Vinci la sfida di ${b}`, su: 'sfida', quanti: 1, se: (x, b) => x.borgo === b },
            { id: 'sfide', icona: '⚔️', t: 'Vinci 2 sfide', su: 'sfida', quanti: 2 },
            { id: 'vendi', icona: '🧺', t: 'Vendi 3 pesci al Mercato', su: 'vendi', quanti: 3 },
            { id: 'torneo', icona: '🏆', t: 'Vinci un torneo', su: 'torneo', quanti: 1 },
            { id: 'luoghi', icona: '🗺️', t: 'Entra in 5 luoghi diversi', su: 'luogo', quanti: 5, chiave: (x) => x.id },
            { id: 'borghi', icona: '🚆', t: 'Passa da 3 borghi', su: 'borgo', quanti: 3, chiave: (x) => x.id }
        ]
    ];
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

    /** I tre obiettivi di una data. Dentro la settimana si gira la lista, così non si ripetono due giorni di fila; ogni lunedì l'ordine cambia. */
    const delGiorno = (data) => {
        const { seme, mescola, manca, spostata } = Tornei.motore, settimana = lunedi(data, manca, spostata), i = (4 - manca(data) + 6) % 7; // 0 = lunedì
        const borghi = Object.keys(Pesca.NOMI), b = borghi[Math.floor(seme(`borgo ${data}`)() * borghi.length)];
        return MODELLI.map((lista, n) => { const m = mescola(lista, seme(`obiettivi ${settimana} ${n}`))[i % lista.length]; return { ...m, borgo: b, testo: typeof m.t === 'function' ? m.t(Pesca.NOMI[b]) : m.t }; });
    };
    const lunedi = (data, manca = Tornei.motore.manca, spostata = Tornei.motore.spostata) => { const g = (4 - manca(data) + 6) % 7; return spostata(data, -g); };

    /* ── Memoria: { giorno, passi: [[cose già fatte]], fatti: [bool], settimana, timbri, presi: [traguardi], scelte } ── */
    const intero = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
    let riserva = null; // se il browser non salva, vale fino alla chiusura della pagina
    const leggi = () => {
        let v = riserva;
        if (!v) try { v = JSON.parse(localStorage.getItem(CHIAVE)); } catch { /* si riparte */ }
        v = v && typeof v === 'object' ? v : {};
        const giorno = Tornei.motore.oggiQui(), settimana = lunedi(giorno), oggi = v.giorno === giorno, ora = v.settimana === settimana;
        return {
            giorno, settimana, scelte: intero(v.scelte, 99), avviso: v.avviso === giorno ? giorno : null,
            passi: [0, 1, 2].map((n) => (oggi && Array.isArray(v.passi?.[n]) ? v.passi[n].slice(0, 9).map((x) => String(x).slice(0, 40)) : [])),
            fatti: [0, 1, 2].map((n) => oggi && v.fatti?.[n] === true), timbri: ora ? intero(v.timbri, 21) : 0,
            presi: ora && Array.isArray(v.presi) ? PASS.map((_, i) => i).filter((i) => v.presi.includes(i)) : []
        };
    };
    const salva = (s) => { try { localStorage.setItem(CHIAVE, JSON.stringify(s)); riserva = null; } catch { riserva = s; } };

    /* ── Cartellino che scende dall'alto, sopra qualunque finestra aperta ── */
    const coda = [];
    let mostrato = false;
    const prossimo = () => {
        const testo = coda.shift(), dove = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.villaggio');
        mostrato = Boolean(testo && dove);
        if (!mostrato) return;
        const n = Object.assign(document.createElement('p'), { className: 'o-avviso', innerHTML: testo });
        n.setAttribute('role', 'status');
        dove.append(n);
        setTimeout(() => { n.remove(); prossimo(); }, 3200);
    };
    const avvisa = (html) => { coda.push(html); if (!mostrato) prossimo(); };

    /** Racconta qualcosa che è successo; `quante` volte in un colpo solo. */
    const segna = async (cosa, dettagli = {}, quante = 1) => {
        try { await PesciStore.carica(); } catch { return; } // senza dati non si possono dare i premi
        const s = leggi(), lista = delGiorno(s.giorno), avvisi = [], premi = [];
        lista.forEach((o, n) => {
            if (s.fatti[n] || o.su !== cosa || (o.se && !o.se(dettagli, o.borgo))) return;
            const voce = o.chiave ? String(o.chiave(dettagli)) : null;
            if (voce !== null && s.passi[n].includes(voce)) return;
            for (let i = 0; i < quante && s.passi[n].length < o.quanti; i++) s.passi[n].push(voce ?? '1');
            if (s.passi[n].length < o.quanti) return;
            s.fatti[n] = true;
            s.timbri = Math.min(21, s.timbri + 1);
            premi.push({ monete: MONETE });
            avvisi.push(`<b>${o.icona} Obiettivo raggiunto!</b> ${e(o.testo)} · 🪙 +${MONETE}`);
        });
        PASS.forEach((x, i) => {
            if (s.timbri < x.a || s.presi.includes(i)) return;
            s.presi.push(i);
            if (x.scelta) s.scelte += 1; else premi.push(x.premio);
            avvisi.push(`<b>🎟️ Pass della settimana</b> ${x.scelta ? 'Completato! Scegli il premio nel passaporto 📖' : `Premio: ${x.icona} ${e(x.nome)}`}`);
        });
        salva(s);
        premi.forEach(PesciStore.premia);
        avvisi.forEach(avvisa);
        if (avvisi.length) document.dispatchEvent(new CustomEvent('villaggio', { detail: ['obiettivo', `${s.timbri} bollini`] }));
    };
    /** Riscuote il premio finale scelto. */
    const scegli = async (quale) => {
        if (!TESORI[quale]) return false;
        try { await PesciStore.carica(); } catch { return false; }
        const s = leggi();
        if (!s.scelte) return false;
        s.scelte -= 1;
        salva(s);
        PesciStore.premia({ tesori: { [quale]: 1 } });
        return true;
    };
    /** Vero una volta al giorno: serve a ricordare che ci sono obiettivi nuovi. */
    const daAnnunciare = () => { const s = leggi(); if (s.avviso || s.fatti.every(Boolean)) return false; salva({ ...s, avviso: s.giorno }); return true; };

    /** Pagina "Oggi" del passaporto. */
    const pagina = () => {
        const s = leggi(), lista = delGiorno(s.giorno), restano = 7 - (4 - Tornei.motore.manca(s.giorno) + 6) % 7, ultimo = PASS.at(-1).a;
        return `${s.scelte ? `<section class="o-premio"><h3>🎁 Pass completato! Scegli il premio</h3>${Object.entries(TESORI).map(([k, x]) => `<button data-tesoro="${k}"><i aria-hidden="true">${x.icona}</i><b>${x.nome}</b><small>${x.testo}</small></button>`).join('')}</section>` : ''}
            <ul class="o-lista">${lista.map((o, n) => { const v = s.fatti[n] ? o.quanti : s.passi[n].length; return `<li${s.fatti[n] ? ' class="fatto"' : ''}><i aria-hidden="true">${o.icona}</i><div><b>${e(o.testo)}</b><span class="o-barra" style="--v:${v / o.quanti * 100}%"></span></div><strong>${s.fatti[n] ? '✅' : `${v}/${o.quanti}`}<small>🪙 ${MONETE}</small></strong></li>`; }).join('')}</ul>
            <h3 class="v-titoletto">🎟️ Pass della settimana</h3>
            <p class="o-conto"><b>${Math.min(s.timbri, ultimo)} bollini su ${ultimo}</b><span>${restano === 1 ? 'ultimo giorno' : `ancora ${restano} giorni`}</span></p>
            <ol class="o-pass">${PASS.map((x, i) => `<li class="${s.presi.includes(i) ? 'preso' : ''}${x.scelta ? ' finale' : ''}"><i aria-hidden="true">${x.icona}</i><b>${x.nome}</b><small>${s.presi.includes(i) ? 'preso ✓' : `${x.a} bollini`}</small></li>`).join('')}</ol>`;
    };

    return { segna, scegli, pagina, daAnnunciare, delGiorno, leggi, TESORI, PASS, get daScegliere() { return leggi().scelte > 0; }, get mancano() { return leggi().fatti.filter((x) => !x).length; } };
})();
