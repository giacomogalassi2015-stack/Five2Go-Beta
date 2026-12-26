'use strict';
/* Tornei fra pesci: Tornei.apri('riomaggiore'). Le sfide si giocano in lotta.js, qui si sceglie il torneo e si preparano i turni.
   Lampo: 3 sfide, quando si vuole. Del giorno: 5 borghi, una sola partecipazione al giorno, vinta o persa (chi si ritira l'ha usata).
   Del giovedì: online. Squadra in prestito e avversari uguali per tutti, conta il punteggio; la classifica sta nel database (tools/torneo.sql).
   I nomi in classifica si compongono da due liste: niente testo libero, niente dati personali. */
const Tornei = (() => {
    const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const CHIAVE = 'five2go-tornei', TENTATIVI = 3;
    const PREMI = { lampo: { monete: 20 }, giorno: { monete: 100, aiuti: { lustrino: 1 } }, giovedi: { monete: 50 } };
    // Le posizioni finiscono in classifica: si aggiunge solo in fondo.
    const PESCI = ['Acciuga', 'Orata', 'Murena', 'Triglia', 'Cernia', 'Salpa', 'Boga', 'Sogliola', 'Ricciola', 'Tracina', 'Mormora', 'Occhiata'];
    const DOTI = ['Veloce', 'Audace', 'Felice', 'Tenace', 'Ribelle', 'Gentile', 'Volante', 'Brillante', 'Gigante', 'Elegante', 'Invincibile', 'Notturna'];

    let dati = null, aperto = false;

    /* ── Caso con seme: stessa data, stesso torneo ── */
    const seme = (testo) => {
        let a = 2166136261;
        for (const c of testo) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
        return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    };
    const mescola = (lista, rnd) => { const v = [...lista]; for (let i = v.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [v[i], v[k]] = [v[k], v[i]]; } return v; };
    /** Oggi in Italia, anche se il telefono è su un altro fuso. */
    const oggiQui = (quando = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(quando);
    const spostata = (data, giorni) => { const d = new Date(`${data}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + giorni); return d.toISOString().slice(0, 10); };
    /** Giorni che mancano a giovedì: 0 se è oggi. */
    const manca = (data) => (4 - new Date(`${data}T12:00:00Z`).getUTCDay() + 7) % 7;

    /* ── Preparazione ── */
    const borghi = () => Object.keys(dati.regioni);
    const turno = (borgo, livello, quanti, rnd) => ({ borgo, rivali: Duello.squadraRivale(borgo, Math.max(1, livello), quanti, { rnd, esatti: true }) });
    const prepara = {
        lampo: (capo, n) => mescola(borghi(), Math.random).slice(0, 3).map((b, i) => turno(b, capo + [-1, 0, 0][i], Math.min(n, [1, 2, 2][i]), Math.random)),
        giorno: (capo, n, data) => { const rnd = seme(`giorno ${data}`); return mescola(borghi(), rnd).map((b, i) => turno(b, capo + [-3, -2, -2, -1, 0][i], Math.min(n, [1, 1, 2, 2, 3][i]), rnd)); },
        giovedi: (data) => { const rnd = seme(`giovedi ${data}`); return mescola(borghi(), rnd).map((b, i) => turno(b, [21, 22, 23, 24, 26][i], [1, 2, 2, 3, 3][i], rnd)); }
    };
    /** Squadra del giovedì: tre pesci di tipo diverso, gli stessi per tutti. */
    const prestito = (data) => {
        const rnd = seme(`squadra ${data}`), usati = new Set();
        return mescola(dati.pesci.filter((p) => !p.evoluta && ['non comune', 'raro'].includes(p.rarita)), rnd).filter((p) => !usati.has(p.tipo) && usati.add(p.tipo)).slice(0, 3)
            .map((p) => ({ uid: null, specieId: p.id, livello: 25, borgoCattura: borghi()[Math.floor(rnd() * 5)] }));
    };
    /** Punti di un turno vinto: vittoria, salute rimasta, velocità, contro-onde perfette. Al massimo 2600, come controlla il database. */
    const punti = ({ salute, tempo, perfette }) => Math.round(1000 + 500 * salute + Math.max(0, 600 - 6 * tempo) + 50 * Math.min(10, perfette));

    /* ── Memoria di questo dispositivo ── */
    const leggi = () => { try { const v = JSON.parse(localStorage.getItem(CHIAVE)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
    const salva = (piu) => { try { localStorage.setItem(CHIAVE, JSON.stringify({ ...leggi(), ...piu })); } catch { /* vale solo per ora */ } };
    const giovedi = (data) => { const g = leggi().giovedi; return g?.data === data ? g : { data, tentativi: 0, punti: 0, chiave: crypto.randomUUID?.() ?? null, inviati: 0 }; };
    const aCaso = () => [Math.floor(Math.random() * PESCI.length), Math.floor(Math.random() * DOTI.length), 1 + Math.floor(Math.random() * 99)];
    const mioNome = () => { const n = leggi().nome; if (Array.isArray(n) && PESCI[n[0]] && DOTI[n[1]]) return n; const nuovo = aCaso(); salva({ nome: nuovo }); return nuovo; };
    const scritto = ([a, b, n]) => `${PESCI[a] ?? 'Pesce'} ${DOTI[b] ?? 'Misterioso'} ${n}`;

    /* ── Classifica online ── */
    const chiedi = async (funzione, corpo) => {
        const r = await fetch(`${DATABASE}rpc/${funzione}`, { method: 'POST', headers: { apikey: CHIAVE_PUBBLICA, Authorization: `Bearer ${CHIAVE_PUBBLICA}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw Error(`${funzione}: ${r.status}`);
        return r.json();
    };
    /** Manda il miglior punteggio di oggi; se la rete manca si riprova alla prossima apertura. */
    const invia = async (data) => {
        const g = giovedi(data);
        if (!g.punti || !g.chiave || g.inviati >= g.punti || manca(oggiQui()) || oggiQui() !== data) return;
        const [a, b, n] = mioNome();
        await chiedi('torneo_invia', { p_chiave: g.chiave, p_pesce: a, p_dote: b, p_numero: n, p_punti: g.punti });
        salva({ giovedi: { ...giovedi(data), inviati: g.punti } });
    };

    /* ── Finestra ── */
    async function apri(borgo, { dove = document.body, chiusa = () => {}, suSpiaggia = () => {} } = {}) {
        if (aperto) return;
        aperto = true;
        const el = document.createElement('dialog'), fine = new AbortController();
        el.className = 'pesca lotta';
        el.setAttribute('aria-label', 'Tornei');
        el.innerHTML = '<div class="p-testa"><h2>🏆 Tornei</h2><button class="p-chiudi" aria-label="Chiudi i tornei">✕</button></div><div class="l-campo"><p class="p-attendi">Leggo il tabellone…</p></div>';
        dove.append(el);
        const togli = () => { if (fine.signal.aborted) return false; fine.abort(); aperto = false; el.remove(); return true; };
        const chiudi = () => { if (togli()) chiusa(); };
        el.addEventListener('close', chiudi);
        addEventListener('hashchange', chiudi, { signal: fine.signal });
        el.showModal();
        const campo = el.querySelector('.l-campo');
        try { dati = await Pesca.carica(); Duello.usaDati(dati); } catch (errore) {
            console.error(errore);
            if (!fine.signal.aborted) campo.innerHTML = '<p class="p-attendi">Il tabellone non si apre. Controlla la connessione e riprova.</p>';
        }
        if (fine.signal.aborted || !dati) { el.querySelector('.p-chiudi').onclick = chiudi; return; }

        let data, attesa, ultimo;
        const aggiornaData = () => { data = oggiQui(); attesa = manca(data); ultimo = attesa ? spostata(data, attesa - 7) : data; };
        const premio = ({ monete, aiuti = {} }) => [`🪙 ${monete}`, ...Object.entries(aiuti).map(([k, n]) => `${dati.mercato.aiuti[k].icona} ${n} ${e(dati.mercato.aiuti[k].nome)}`)].join(' · ');
        const menu = () => {
            aggiornaData(); // la finestra può restare aperta oltre mezzanotte
            const { squadra } = PesciStore.leggi(), fatto = leggi().giorno === data, vinto = leggi().vinto !== false, g = giovedi(ultimo), restano = TENTATIVI - g.tentativi;
            const mia = (tipo, testo) => (squadra.length ? `<button class="btn" data-via="${tipo}">${testo}</button>` : '<button class="btn alt" data-spiaggia>🎣 Prima pesca un pesce</button>');
            campo.innerHTML = `<div class="l-carta"><div class="t-lista">
                <section class="p-scheda"><h3>⚡ Torneo lampo</h3><p>3 sfide di fila con la tua squadra. Quando vuoi.</p><p class="t-premio">${premio(PREMI.lampo)}</p>${mia('lampo', 'Gioca')}</section>
                <section class="p-scheda"><h3>☀️ Torneo del giorno</h3><p>5 borghi, 5 allenatori. Si partecipa una volta al giorno.</p><p class="t-premio">${fatto ? `${vinto ? '✅ Vinto oggi!' : 'Oggi hai già giocato.'} Il prossimo è domani.` : premio(PREMI.giorno)}</p>${fatto ? '' : mia('giorno', 'Gioca')}</section>
                <section class="p-scheda t-online"><h3>🌐 Torneo del giovedì</h3><p>Online: tutti con la stessa squadra in prestito. Vince chi fa più punti.</p>
                    <div class="t-squadra">${prestito(attesa ? spostata(data, attesa) : data).map((p) => { const s = PesciStore.specie(p.specieId); return `<span>${Pesca.figura(s, attesa > 0, p.borgoCattura)}<small>${attesa ? '???' : e(s.nome)}</small></span>`; }).join('')}</div>
                    ${attesa ? `<p class="t-premio">Si gioca ${attesa === 1 ? 'domani' : `fra ${attesa} giorni`}</p>` : `<p class="t-premio">${g.punti ? `Il tuo record: <b>${g.punti}</b> · ` : ''}${restano ? `${restano === 1 ? 'resta 1 tentativo' : `${restano} tentativi`}` : 'tentativi finiti'}</p>
                    <p>In classifica sei <b class="t-nome">${e(scritto(mioNome()))}</b> ${g.inviati ? '' : '<button class="t-cambia" data-nome>🎲 Cambia</button>'}</p>${restano ? '<button class="btn" data-via="giovedi">Gioca</button>' : ''}`}
                    <button class="btn alt" data-classifica>📊 Classifica${attesa ? ' di giovedì scorso' : ''}</button></section></div></div>`;
            Pesca.riempiFigure(campo);
            campo.querySelector('.btn')?.focus({ preventScroll: true });
        };
        const classifica = async () => {
            const mostra = (html) => { campo.innerHTML = `<div class="l-carta"><div class="p-scheda"><h3>📊 Torneo del giovedì</h3>${html}<button class="btn alt" data-menu>← Tornei</button></div></div>`; campo.querySelector('.btn').focus({ preventScroll: true }); };
            mostra('<p>Leggo la classifica…</p>');
            const g = giovedi(ultimo);
            try {
                await invia(ultimo);
                const righe = await chiedi('torneo_classifica', { p_giorno: ultimo });
                if (fine.signal.aborted) return;
                const io = mioNome().join(), mio = giovedi(ultimo).inviati;
                mostra(righe.length ? `<ol class="t-classifica">${righe.map((r) => `<li${mio && [r.pesce, r.dote, r.numero].join() === io && r.punti === mio ? ' class="io"' : ''}><b>${['🥇', '🥈', '🥉'][r.posizione - 1] ?? r.posizione}</b><span>${e(scritto([r.pesce, r.dote, r.numero]))}</span><b>${r.punti}</b></li>`).join('')}</ol>` : '<p>Ancora nessuno in classifica.</p>');
            } catch (errore) {
                console.warn(errore);
                if (!fine.signal.aborted) mostra(`<p>La classifica adesso non risponde.${g.punti ? ` Il tuo record è salvo qui: <b>${g.punti}</b> punti.` : ''}</p>`);
            }
        };
        const gioca = (tipo) => {
            const { squadra } = PesciStore.leggi(), online = tipo === 'giovedi';
            const g = online ? giovedi(data) : null;
            if (online && (attesa || g.tentativi >= TENTATIVI || oggiQui() !== data)) return menu();
            if (!online && !squadra.length) return menu();
            if (tipo === 'giorno' && (oggiQui() !== data || leggi().giorno === data)) return menu();
            const turni = online ? prepara.giovedi(data) : prepara[tipo](squadra[0].livello, squadra.length, data);
            let totale = 0;
            togli();
            Lotta.apri(turni[0].borgo, { dove, suSpiaggia, chiusa: () => (dove.isConnected ? apri(borgo, { dove, chiusa, suSpiaggia }) : chiusa()), gara: {
                nome: { lampo: 'Torneo lampo', giorno: 'Torneo del giorno', giovedi: 'Torneo del giovedì' }[tipo], turni, squadra: online ? prestito(data) : null,
                parte: () => { if (tipo === 'giorno') salva({ giorno: data, vinto: false }); if (online) salva({ giovedi: { ...g, tentativi: g.tentativi + 1 } }); },
                turnoVinto: (x) => { if (!online) return ''; const n = punti(x); totale += n; return `<p class="t-premio">+${n} punti · totale <b>${totale}</b></p>`; },
                /** A torneo finito o lasciato a metà (i punti fatti restano): dà il premio e dice cosa scrivere. */
                fine: (vinto) => {
                    document.dispatchEvent(new CustomEvent('villaggio', { detail: ['torneo', `${tipo} ${vinto ? 'vinto' : 'perso'}`] }));
                    if (vinto) Obiettivi.segna('torneo');
                    if (online) {
                        const ora = giovedi(data), record = totale > ora.punti, prima = !ora.premio && vinto;
                        salva({ giovedi: { ...ora, punti: Math.max(ora.punti, totale), premio: ora.premio || vinto } });
                        if (prima) PesciStore.premia(PREMI.giovedi);
                        invia(data).catch(() => { /* resta da inviare: si riprova dalla classifica */ });
                        return `<p class="t-premio"><b>${totale}</b> punti${record ? ' · 🎉 nuovo record!' : ''}</p>${prima ? `<p>Premio: ${premio(PREMI.giovedi)}</p>` : ''}`;
                    }
                    if (!vinto) return '';
                    if (tipo === 'giorno') salva({ giorno: data, vinto: true });
                    PesciStore.premia(PREMI[tipo]);
                    return `<p class="t-premio">Premio: ${premio(PREMI[tipo])}</p>`;
                }
            } });
        };
        el.onclick = ({ target }) => {
            const b = target.closest('button');
            if (!b) return;
            const d = b.dataset;
            if (b.matches('.p-chiudi')) chiudi();
            else if (d.via) gioca(d.via);
            else if ('spiaggia' in d) { chiudi(); suSpiaggia(); }
            else if ('classifica' in d) classifica();
            else if ('menu' in d) menu();
            else if ('nome' in d) { salva({ nome: aCaso() }); el.querySelector('.t-nome').textContent = scritto(mioNome()); }
        };
        menu();
    }

    return { apri, get aperto() { return aperto; }, nomi: { mio: mioNome, scritto }, motore: { usaDati(d) { dati = d; }, prepara, prestito, punti, manca, oggiQui, spostata, seme, mescola } };
})();
