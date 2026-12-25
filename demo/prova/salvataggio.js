'use strict';
/* Codice per salvare: tutti i progressi in una riga di testo da incollare su un altro telefono. Niente account, niente server.
   Forma: F2G1.<z o t>.<dati>.<controllo>, dove z = compresso, t = testo semplice (browser vecchi).
   Chi incolla un codice non è fidato: qui si tiene solo ciò che ha la forma giusta, il resto lo rimettono in regola PesciStore e Obiettivi. */
const Salvataggio = (() => {
    const CHIAVI = { passaporto: 'five2go-passaporto', squadra: 'five2go-squadra', pesca: 'five2go-pesca', tornei: 'five2go-tornei', obiettivi: 'five2go-obiettivi' };
    const PRIMA = 'five2go-prima', MASSIMO = 400000; // lettere dopo la decompressione
    const BORGHI = Object.keys(Pesca.NOMI), DATA = /^\d{4}-\d\d-\d\d$/;
    const oggetto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
    const intero = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
    const memoria = (k) => { try { return oggetto(JSON.parse(localStorage.getItem(k))); } catch { return {}; } };

    const somma = (testo) => { let a = 2166136261; for (let i = 0; i < testo.length; i++) a = Math.imul(a ^ testo.charCodeAt(i), 16777619); return (a >>> 0).toString(36); };
    const inLettere = (byte) => { let s = ''; for (let i = 0; i < byte.length; i += 8192) s += String.fromCharCode(...byte.subarray(i, i + 8192)); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
    const inByte = (testo) => Uint8Array.from(atob(testo.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    /** Legge un flusso fino al limite, così un codice malizioso non riempie la memoria. */
    const scarica = async (flusso) => {
        const lettore = flusso.getReader(), pezzi = [];
        for (let n = 0; ;) {
            const { done, value } = await lettore.read();
            if (done) break;
            if ((n += value.length) > MASSIMO) { lettore.cancel().catch(() => {}); throw Error('troppo lungo'); }
            pezzi.push(value);
        }
        return new Uint8Array(await new Blob(pezzi).arrayBuffer());
    };

    /* ── Scrivere ── */
    const raccogli = () => {
        const { squadra, deposito, monete, borsa, attrezzi, tesori, canne, canna, medaglie, carte, leggende, richiesta } = PesciStore.leggi(), t = memoria(CHIAVI.tornei);
        const corto = (p) => [p.specieId, p.livello, p.xp, p.peso, BORGHI.indexOf(p.borgoCattura), p.talenti];
        return { s: squadra.map(corto), d: deposito.map(corto), m: monete, b: borsa, a: attrezzi, g: tesori, k: canne, h: canna, e: medaglie, f: carte, l: leggende, r: richiesta, c: memoria(CHIAVI.pesca).pesci ?? {}, p: memoria(CHIAVI.passaporto), t: { nome: t.nome, giorno: t.giorno, vinto: t.vinto !== false }, o: Obiettivi.leggi() };
    };
    const crea = async () => {
        await PesciStore.carica();
        const byte = new TextEncoder().encode(JSON.stringify(raccogli()));
        let tipo = 't', corpo = byte;
        try { corpo = await scarica(new Blob([byte]).stream().pipeThrough(new CompressionStream('deflate-raw'))); tipo = 'z'; } catch { corpo = byte; /* browser senza compressione: codice più lungo */ }
        const dati = inLettere(corpo);
        return `F2G1.${tipo}.${dati}.${somma(dati)}`;
    };

    /* ── Leggere ── */
    /** Dal codice ai dati puliti; se non va, un errore con la spiegazione da mostrare. */
    const apri = async (codice) => {
        const [sigla, tipo, dati, controllo, altro] = String(codice).replace(/\s+/g, '').split('.');
        if (sigla !== 'F2G1' || !['z', 't'].includes(tipo) || !dati) throw Error('Questo non è un codice di Five2Go.');
        if (altro !== undefined || dati.length > MASSIMO || somma(dati) !== controllo) throw Error('Il codice è incompleto: copialo tutto, dall\'inizio alla fine.');
        await PesciStore.carica();
        let v;
        try {
            const byte = inByte(dati);
            v = oggetto(JSON.parse(new TextDecoder().decode(tipo === 't' ? byte : await scarica(new Blob([byte]).stream().pipeThrough(new DecompressionStream('deflate-raw'))))));
        } catch { throw Error('Questo telefono non riesce a leggere il codice.'); }
        const pesci = (x, max) => lista(x, max).filter((p) => Array.isArray(p) && PesciStore.specie(p[0])).map(([specieId, livello, xp, peso, b, talenti]) => ({ uid: crypto.getRandomValues(new Uint32Array(2)).join('-'), specieId, livello: intero(livello, 100) || 1, xp: intero(xp, 1e8), peso: Number(peso) || 0, borgoCattura: BORGHI[b] ?? null, talenti: lista(talenti, 9).map(String) }));
        const collezione = Object.fromEntries(Object.entries(oggetto(v.c)).filter(([id]) => PesciStore.specie(id)).map(([id, x]) => { const y = oggetto(x); return [id, { n: intero(y.n, 1e6) || 1, record: Math.max(0, Number(y.record) || 0), primo: DATA.test(y.primo) ? y.primo : null, borghi: BORGHI.filter((b) => lista(y.borghi, 5).includes(b)) }]; }));
        const passaporto = Object.fromEntries(BORGHI.map((b) => { const y = oggetto(oggetto(v.p)[b]); return [b, { timbri: lista(y.timbri, 30).filter((x) => /^[a-z-]{2,20}$/.test(x)), limoni: [...new Set(lista(y.limoni, 9).filter((x) => Number.isInteger(x) && x >= 0 && x < PIANTE[b].limoni.length))] }]; }));
        const t = oggetto(v.t), nome = lista(t.nome, 3);
        const tornei = { ...(nome.length === 3 && nome.every((x) => Number.isInteger(x) && x >= 0 && x < 100) ? { nome } : {}), ...(DATA.test(t.giorno) ? { giorno: t.giorno, vinto: t.vinto !== false } : {}) };
        return { squadra: { versione: 2, squadra: pesci(v.s, 5), deposito: pesci(v.d, 100), monete: v.m, borsa: oggetto(v.b), attrezzi: oggetto(v.a), tesori: oggetto(v.g), canne: lista(v.k, 9).map(String), canna: String(v.h), medaglie: oggetto(v.e), carte: oggetto(v.f), leggende: oggetto(v.l), richiesta: v.r }, pesca: { versione: 1, pesci: collezione }, passaporto, tornei, obiettivi: oggetto(v.o) };
    };
    const riassunto = (v) => ({ pesci: v.squadra.squadra.length + v.squadra.deposito.length, monete: intero(v.squadra.monete, 999999), specie: Object.keys(v.pesca.pesci).length, timbri: Object.values(v.passaporto).reduce((n, x) => n + x.timbri.length + x.limoni.length, 0) });
    /** Mette i progressi al posto di quelli di adesso, che restano da parte per un ripensamento. Il torneo del giovedì resta di questo telefono. */
    const applica = async (v, ricorda = true) => {
        const vecchio = ricorda ? await crea() : null, { giovedi } = memoria(CHIAVI.tornei);
        const nuovi = { ...v, tornei: { ...v.tornei, ...(giovedi ? { giovedi } : {}) } }, prima = Object.values(CHIAVI).map((k) => [k, localStorage.getItem(k)]);
        try {
            if (vecchio) localStorage.setItem(PRIMA, vecchio); else localStorage.removeItem(PRIMA);
            for (const [k, chiave] of Object.entries(CHIAVI)) localStorage.setItem(chiave, JSON.stringify(nuovi[k]));
        } catch (errore) { // memoria piena o vietata: tutto come prima
            for (const [k, x] of prima) { try { if (x === null) localStorage.removeItem(k); else localStorage.setItem(k, x); } catch { /* niente da fare */ } }
            console.error(errore);
            throw Error('Questo telefono non lascia salvare i progressi.');
        }
    };

    /* ── Pagina "Salva" del passaporto ── */
    const pagina = () => {
        let prima = null;
        try { prima = localStorage.getItem(PRIMA); } catch { /* niente */ }
        return `<p>I progressi stanno solo su questo telefono. Con il codice li tieni al sicuro o li porti su un altro.</p>
            <button class="btn" data-salva="copia">📋 Copia il mio codice</button>${navigator.share ? '<button class="btn alt" data-salva="invia">📤 Invia</button>' : ''}
            <h3 class="v-titoletto">Hai già un codice?</h3><textarea class="o-codice" rows="3" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Incolla qui il codice" placeholder="F2G1…"></textarea>
            <button class="btn" data-salva="leggi">Carica i progressi</button>${prima ? '<button class="btn alt" data-salva="torna">↩️ Torna a com\'era prima</button>' : ''}
            <div class="o-esito" role="status"></div>`;
    };
    let pronti = null; // progressi letti, in attesa del sì
    /** Risponde ai pulsanti della pagina. */
    const premi = async (cosa, dove) => {
        const esito = dove.querySelector('.o-esito'), casella = dove.querySelector('.o-codice');
        const di = (html) => { esito.innerHTML = html; esito.scrollIntoView({ block: 'nearest' }); };
        try {
            if (cosa === 'copia') {
                const codice = crea();
                try {
                    // Safari vuole la copia dentro al tocco: gli si dà la promessa.
                    if (window.ClipboardItem && navigator.clipboard?.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': codice.then((x) => new Blob([x], { type: 'text/plain' })) })]);
                    else await navigator.clipboard.writeText(await codice);
                    di('<p><b>✅ Codice copiato!</b> Incollalo in un messaggio o nelle note.</p>');
                } catch {
                    di('<p><b>Copialo da qui:</b></p><textarea class="o-codice" rows="4" readonly aria-label="Il tuo codice"></textarea>');
                    const c = esito.querySelector('textarea');
                    c.value = await codice;
                    c.focus(); c.select();
                }
            } else if (cosa === 'invia') await navigator.share({ title: 'I miei progressi su Five2Go', text: await crea() }).catch((x) => { if (x.name !== 'AbortError') di('<p>Qui non si può inviare: usa Copia.</p>'); });
            else if (cosa === 'leggi' || cosa === 'torna') {
                pronti = { v: await apri(cosa === 'torna' ? localStorage.getItem(PRIMA) : casella.value), torna: cosa === 'torna' };
                const r = riassunto(pronti.v);
                di(`<p><b>Trovati:</b> 🐟 ${r.pesci} pesci · 📖 ${r.specie} specie · 🪙 ${r.monete} monete · 🍋 ${r.timbri} fra timbri e limoni.</p><p>Prendono il posto dei progressi di adesso.</p><button class="btn" data-salva="si">Sì, usa questi</button><button class="btn alt" data-salva="no">Annulla</button>`);
            } else if (cosa === 'si' && pronti) { await applica(pronti.v, !pronti.torna); location.reload(); }
            else if (cosa === 'no') { pronti = null; esito.innerHTML = ''; }
        } catch (errore) { di('<p></p>'); esito.firstChild.textContent = `⚠️ ${errore.message}`; }
    };
    return { crea, apri, applica, riassunto, pagina, premi };
})();
